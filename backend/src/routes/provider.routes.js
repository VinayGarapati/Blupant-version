import express from 'express';
import { ROLES, BOOKING_STATUS } from '../constants/enums.js';
import { authenticate, requireApprovedPartner, requireRole } from '../middleware/auth.js';
import { validate, validateObjectIdParam } from '../middleware/validate.js';
import {
  Booking,
  PartnerApplication,
  Payout,
  ProviderProfile,
  ProviderRequest,
  ScheduledJob,
  ServiceTask,
  User,
} from '../models/index.js';
import {
  acceptProviderRequest,
  cancelJobByProvider,
  completeJobByProvider,
  getProviderEarningsSummary,
  markProviderArrived,
  rejectProviderRequest,
  submitProviderOnboarding,
  toggleProviderAvailability,
  updateProviderLocation,
  verifyServiceStartOtp,
} from '../services/provider.service.js';
import { runSimulatedPayout } from '../services/payment.service.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/errors.js';
import {
  cancelBookingSchema,
  providerOnboardingSchema,
  updateTasksSchema,
  verifyStartOtpSchema,
} from '../validators/schemas.js';

const router = express.Router();

router.post(
  '/providers/onboarding',
  validate(providerOnboardingSchema),
  asyncHandler(async (req, res) => {
    const result = await submitProviderOnboarding({
      userId: req.user?.id || null,
      payload: req.body,
    });
    return sendSuccess(
      res,
      {
        application: result.application,
        approvalStatus: result.user.approvalStatus,
      },
      'Provider application submitted for review',
      201
    );
  })
);

router.get(
  '/providers/me',
  authenticate,
  requireRole(ROLES.PROVIDER),
  asyncHandler(async (req, res) => {
    const [user, profile, application, activeJobs, scheduledJobs, earnings] = await Promise.all([
      User.findById(req.user.id).select('-passwordHash').lean(),
      ProviderProfile.findOne({ userId: req.user.id }).lean(),
      PartnerApplication.findOne({ userId: req.user.id }).lean(),
      Booking.find({
        assignedProviderId: req.user.id,
        status: {
          $in: [
            BOOKING_STATUS.PROVIDER_ASSIGNED,
            BOOKING_STATUS.PROVIDER_EN_ROUTE,
            BOOKING_STATUS.PROVIDER_ARRIVED,
            BOOKING_STATUS.AWAITING_START_OTP,
            BOOKING_STATUS.IN_PROGRESS,
            BOOKING_STATUS.COMPLETION_REQUESTED,
          ],
        },
      })
        .sort({ scheduledStartAt: 1 })
        .lean(),
      ScheduledJob.find({ providerId: req.user.id, status: { $in: ['RESERVED', 'ACTIVE'] } })
        .populate('bookingId', 'bookingRef serviceCode scheduledStartAt durationMinutes pricing addressSnapshot')
        .sort({ startAt: 1 })
        .lean(),
      getProviderEarningsSummary(req.user.id),
    ]);
    return sendSuccess(res, { user, profile, application, activeJobs, scheduledJobs, earnings });
  })
);

router.patch(
  '/providers/me/availability',
  authenticate,
  requireRole(ROLES.PROVIDER),
  requireApprovedPartner,
  asyncHandler(async (req, res) => {
    const profile = await toggleProviderAvailability({
      providerId: req.user.id,
      isOnline: Boolean(req.body.isOnline),
      locationPermissionGranted: req.body.locationPermissionGranted !== false,
    });
    return sendSuccess(res, profile, 'Availability updated');
  })
);

router.patch(
  '/providers/me/location',
  authenticate,
  requireRole(ROLES.PROVIDER),
  requireApprovedPartner,
  asyncHandler(async (req, res) => {
    const { bookingId, coordinates, etaMinutes, distanceRemainingKm } = req.body;
    if (!Array.isArray(coordinates) || coordinates.length !== 2) {
      throw new AppError('Valid [lng, lat] coordinates required', 400, 'INVALID_COORDINATES');
    }
    const loc = await updateProviderLocation({
      providerId: req.user.id,
      bookingId: bookingId || null,
      coordinates,
      etaMinutes,
      distanceRemainingKm,
    });
    return sendSuccess(res, loc, 'Location updated');
  })
);

router.get(
  '/providers/me/requests',
  authenticate,
  requireRole(ROLES.PROVIDER),
  requireApprovedPartner,
  asyncHandler(async (req, res) => {
    // Expire stale requests before listing
    await ProviderRequest.updateMany(
      { providerId: req.user.id, status: 'PENDING', expiresAt: { $lte: new Date() } },
      { $set: { status: 'EXPIRED' } }
    );
    const requests = await ProviderRequest.find({
      providerId: req.user.id,
      status: 'PENDING',
    })
      .populate('bookingId', 'bookingRef serviceCode scheduledStartAt durationMinutes addressSnapshot serviceDetails')
      .sort({ createdAt: -1 })
      .lean();
    return sendSuccess(res, requests);
  })
);

router.post(
  '/provider-requests/:id/accept',
  authenticate,
  requireRole(ROLES.PROVIDER),
  requireApprovedPartner,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const booking = await acceptProviderRequest({
      providerId: req.user.id,
      requestId: req.params.id,
    });
    return sendSuccess(res, booking, 'Request accepted and job assigned');
  })
);

router.post(
  '/provider-requests/:id/reject',
  authenticate,
  requireRole(ROLES.PROVIDER),
  requireApprovedPartner,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const reqDoc = await rejectProviderRequest({
      providerId: req.user.id,
      requestId: req.params.id,
    });
    return sendSuccess(res, reqDoc, 'Request declined');
  })
);

router.get(
  '/providers/me/jobs',
  authenticate,
  requireRole(ROLES.PROVIDER),
  requireApprovedPartner,
  asyncHandler(async (req, res) => {
    const jobs = await Booking.find({ assignedProviderId: req.user.id })
      .populate('customerId', 'name')
      .sort({ scheduledStartAt: -1 })
      .limit(50)
      .lean();
    return sendSuccess(res, jobs);
  })
);

router.post(
  '/jobs/:id/arrive',
  authenticate,
  requireRole(ROLES.PROVIDER),
  requireApprovedPartner,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const booking = await markProviderArrived({
      providerId: req.user.id,
      bookingId: req.params.id,
    });
    return sendSuccess(res, booking, 'Arrival recorded; awaiting customer start OTP');
  })
);

router.post(
  '/jobs/:id/verify-otp',
  authenticate,
  requireRole(ROLES.PROVIDER),
  requireApprovedPartner,
  validateObjectIdParam('id'),
  validate(verifyStartOtpSchema),
  asyncHandler(async (req, res) => {
    const booking = await verifyServiceStartOtp({
      providerId: req.user.id,
      bookingId: req.params.id,
      otp: req.body.otp,
    });
    return sendSuccess(res, booking, 'Start OTP verified; service timer started');
  })
);

router.patch(
  '/jobs/:id/tasks',
  authenticate,
  requireRole(ROLES.PROVIDER),
  requireApprovedPartner,
  validateObjectIdParam('id'),
  validate(updateTasksSchema),
  asyncHandler(async (req, res) => {
    const booking = await Booking.findOne({ _id: req.params.id, assignedProviderId: req.user.id }).lean();
    if (!booking) throw new AppError('Assigned job not found', 404, 'JOB_NOT_FOUND');

    const update = {};
    if (req.body.checklist) update.checklist = req.body.checklist;
    if (req.body.notes !== undefined) update.notes = req.body.notes;
    if (req.body.appointmentConfirmedRef !== undefined) {
      update.appointmentConfirmedRef = req.body.appointmentConfirmedRef;
    }
    const op = { $set: update };
    if (req.body.proofAttachmentId) {
      op.$addToSet = { proofAttachments: req.body.proofAttachmentId };
    }
    const task = await ServiceTask.findOneAndUpdate({ bookingId: booking._id }, op, { new: true });
    return sendSuccess(res, task, 'Service task updated');
  })
);

router.post(
  '/jobs/:id/complete',
  authenticate,
  requireRole(ROLES.PROVIDER),
  requireApprovedPartner,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const booking = await completeJobByProvider({
      providerId: req.user.id,
      bookingId: req.params.id,
      completionNotes: req.body?.completionNotes || '',
      proofAttachmentId: req.body?.proofAttachmentId || null,
    });
    return sendSuccess(res, booking, 'Completion submitted; awaiting customer confirmation');
  })
);

router.post(
  '/jobs/:id/cancel',
  authenticate,
  requireRole(ROLES.PROVIDER),
  requireApprovedPartner,
  validateObjectIdParam('id'),
  validate(cancelBookingSchema),
  asyncHandler(async (req, res) => {
    const result = await cancelJobByProvider({
      providerId: req.user.id,
      bookingId: req.params.id,
      reason: req.body.reason,
    });
    return sendSuccess(res, result, 'Job cancelled');
  })
);

router.get(
  '/providers/me/schedule',
  authenticate,
  requireRole(ROLES.PROVIDER),
  requireApprovedPartner,
  asyncHandler(async (req, res) => {
    const jobs = await ScheduledJob.find({ providerId: req.user.id })
      .populate('bookingId', 'bookingRef serviceCode status scheduledStartAt scheduledEndAt durationMinutes pricing addressSnapshot')
      .sort({ startAt: 1 })
      .lean();
    return sendSuccess(res, jobs);
  })
);

router.get(
  '/providers/me/earnings',
  authenticate,
  requireRole(ROLES.PROVIDER),
  requireApprovedPartner,
  asyncHandler(async (req, res) => {
    const summary = await getProviderEarningsSummary(req.user.id);
    return sendSuccess(res, summary);
  })
);

router.get(
  '/providers/me/payouts',
  authenticate,
  requireRole(ROLES.PROVIDER),
  requireApprovedPartner,
  asyncHandler(async (req, res) => {
    const payouts = await Payout.find({ partnerUserId: req.user.id }).sort({ createdAt: -1 }).lean();
    return sendSuccess(res, payouts);
  })
);

router.post(
  '/providers/me/payouts/request',
  authenticate,
  requireRole(ROLES.PROVIDER),
  requireApprovedPartner,
  asyncHandler(async (req, res) => {
    const profile = await ProviderProfile.findOne({ userId: req.user.id }).lean();
    const payout = await runSimulatedPayout({
      partnerUserId: req.user.id,
      partnerRole: ROLES.PROVIDER,
      maskedDestination: profile?.maskedBankAccount || 'XXXX-5678',
    });
    return sendSuccess(res, payout, 'Simulated payout settled', 201);
  })
);

export default router;

