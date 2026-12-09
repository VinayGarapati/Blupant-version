import { withOptionalTransaction } from '../config/database.js';
import {
  APPROVAL_STATUS,
  BOOKING_STATUS,
  PAYMENT_STATUS,
  ROLES,
} from '../constants/enums.js';
import {
  Booking,
  BookingEvent,
  Conversation,
  LedgerEntry,
  PartnerApplication,
  Payout,
  ProviderAvailability,
  ProviderLocation,
  ProviderProfile,
  ProviderRequest,
  ScheduledJob,
  ServiceTask,
  ServiceVerification,
  User,
} from '../models/index.js';
import { getNotificationAdapter } from '../integrations/notifications/notifications.adapter.js';
import { hmacOtp, normalizeIndianPhone, timingSafeHexEqual } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';
import {
  assertValidTransition,
  buildDefaultChecklistForService,
  createStartOtpForBooking,
} from './booking.service.js';
import { queueAndPublishOutbox } from './outbox.service.js';
import { initiateRefund } from './payment.service.js';

export async function submitProviderOnboarding({ userId = null, payload }) {
  let user = userId ? await User.findById(userId) : null;
  if (!user && payload.phone) {
    const phone = normalizeIndianPhone(payload.phone);
    const existing = await User.findOne({ phone });
    if (existing) {
      throw new AppError('Phone already registered. Please sign in first.', 409, 'PHONE_EXISTS');
    }
    user = await User.create({
      phone,
      name: payload.name,
      gender: payload.gender,
      role: ROLES.PROVIDER,
      providerSubtype: payload.subtype,
      approvalStatus: APPROVAL_STATUS.UNDER_REVIEW,
    });
  } else if (user) {
    if (user.role !== ROLES.PROVIDER && user.approvalStatus !== APPROVAL_STATUS.NONE) {
      throw new AppError('Cannot change locked account role via onboarding', 403, 'ROLE_LOCKED');
    }
    user.name = payload.name;
    user.role = ROLES.PROVIDER;
    user.providerSubtype = payload.subtype;
    user.approvalStatus = APPROVAL_STATUS.UNDER_REVIEW;
    await user.save();
  } else {
    throw new AppError('Phone number is required for new partner application', 400, 'PHONE_REQUIRED');
  }

  await ProviderProfile.findOneAndUpdate(
    { userId: user._id },
    {
      $set: {
        subtype: payload.subtype,
        gender: payload.gender,
        languagesSpoken: payload.languagesSpoken,
        maskedAadhaar: payload.maskedAadhaar,
        maskedPan: payload.maskedPan,
        maskedBankAccount: payload.maskedBankAccount,
        upiHandle: payload.upiHandle,
        registrationNumber: payload.registrationNumber || '',
      },
    },
    { upsert: true, new: true }
  );

  const app = await PartnerApplication.findOneAndUpdate(
    { userId: user._id },
    {
      $set: {
        targetRole: ROLES.PROVIDER,
        proposedSubtype: payload.subtype,
        status: APPROVAL_STATUS.UNDER_REVIEW,
        steps: {
          personalDetails: true,
          documentsUploaded: true,
          bankDetails: true,
          submitted: true,
        },
      },
    },
    { upsert: true, new: true }
  );

  return { user, application: app };
}

export async function acceptProviderRequest({ providerId, requestId }) {
  const reqDoc = await ProviderRequest.findById(requestId);
  if (!reqDoc) throw new AppError('Provider request not found', 404, 'REQUEST_NOT_FOUND');
  if (String(reqDoc.providerId) !== String(providerId)) {
    throw new AppError('Forbidden request access', 403, 'FORBIDDEN');
  }
  if (reqDoc.expiresAt <= new Date() && reqDoc.status === 'PENDING') {
    reqDoc.status = 'EXPIRED';
    await reqDoc.save();
    throw new AppError('This request has expired', 410, 'REQUEST_EXPIRED');
  }
  if (reqDoc.status !== 'PENDING') {
    throw new AppError(
      reqDoc.status === 'TAKEN_BY_OTHER' ? 'Already taken by another provider' : `Request is ${reqDoc.status}`,
      409,
      'ALREADY_TAKEN'
    );
  }

  const booking = await Booking.findById(reqDoc.bookingId);
  if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
  if (booking.paymentStatus !== PAYMENT_STATUS.PAID) {
    throw new AppError('Booking payment not confirmed', 400, 'PAYMENT_REQUIRED');
  }

  // Overlap check before transactional claim
  const overlapping = await ScheduledJob.findOne({
    providerId,
    status: { $in: ['RESERVED', 'ACTIVE'] },
    startAt: { $lt: booking.scheduledEndAt },
    endAt: { $gt: booking.scheduledStartAt },
  }).lean();
  if (overlapping) {
    throw new AppError('You have an overlapping scheduled job for this slot', 409, 'SCHEDULE_CONFLICT');
  }

  const result = await withOptionalTransaction(async (session) => {
    // Atomic first-accept-wins claim on the Booking document!
    const claimedBooking = await Booking.findOneAndUpdate(
      {
        _id: booking._id,
        assignedProviderId: null,
        status: { $in: [BOOKING_STATUS.SEARCHING_PROVIDER, BOOKING_STATUS.SCHEDULED, BOOKING_STATUS.PAID] },
      },
      {
        $set: {
          assignedProviderId: providerId,
          status: BOOKING_STATUS.PROVIDER_ASSIGNED,
          'matchingState.outcome': 'ASSIGNED',
        },
      },
      { new: true, session }
    );

    if (!claimedBooking) {
      await ProviderRequest.updateOne(
        { _id: reqDoc._id, status: 'PENDING' },
        { $set: { status: 'TAKEN_BY_OTHER', respondedAt: new Date() } },
        { session }
      );
      throw new AppError('Already taken by another provider', 409, 'ALREADY_TAKEN');
    }

    await ProviderRequest.updateOne(
      { _id: reqDoc._id },
      { $set: { status: 'ACCEPTED', respondedAt: new Date() } },
      { session }
    );

    await ProviderRequest.updateMany(
      { bookingId: booking._id, _id: { $ne: reqDoc._id }, status: 'PENDING' },
      { $set: { status: 'TAKEN_BY_OTHER' } },
      { session }
    );

    await ScheduledJob.create(
      [
        {
          bookingId: booking._id,
          providerId,
          startAt: booking.scheduledStartAt,
          endAt: booking.scheduledEndAt,
          status: 'RESERVED',
        },
      ],
      session ? { session } : {}
    );

    const checklist = await buildDefaultChecklistForService(booking.serviceCode);
    await ServiceTask.create(
      [
        {
          bookingId: booking._id,
          providerId,
          serviceCode: booking.serviceCode,
          checklist,
        },
      ],
      session ? { session } : {}
    );

    await createStartOtpForBooking({ bookingId: booking._id, providerId, session });

    await Conversation.findOneAndUpdate(
      { bookingId: booking._id },
      { $setOnInsert: { bookingId: booking._id, participants: [booking.customerId, providerId] } },
      { upsert: true, new: true, session }
    );

    await BookingEvent.create(
      [
        {
          bookingId: booking._id,
          eventType: 'PROVIDER_ASSIGNED',
          fromStatus: booking.status,
          toStatus: BOOKING_STATUS.PROVIDER_ASSIGNED,
          actorUserId: providerId,
          actorRole: ROLES.PROVIDER,
        },
      ],
      session ? { session } : {}
    );

    await queueAndPublishOutbox({
      eventType: 'provider.assigned',
      rooms: [`user:${booking.customerId}`, `booking:${booking._id}`, `provider:${providerId}`],
      payload: {
        bookingId: String(booking._id),
        bookingRef: booking.bookingRef,
        providerId: String(providerId),
        status: BOOKING_STATUS.PROVIDER_ASSIGNED,
      },
      session,
    });

    return claimedBooking;
  });

  await getNotificationAdapter().send({
    userId: booking.customerId,
    category: 'BOOKING',
    title: 'Provider assigned',
    preview: `A verified provider accepted your booking ${booking.bookingRef}.`,
    linkRoute: `/customer/bookings/${booking._id}/assigned`,
    referenceId: booking.bookingRef,
  });

  return result;
}

export async function rejectProviderRequest({ providerId, requestId }) {
  const reqDoc = await ProviderRequest.findOneAndUpdate(
    { _id: requestId, providerId, status: 'PENDING' },
    { $set: { status: 'REJECTED', respondedAt: new Date() } },
    { new: true }
  );
  if (!reqDoc) throw new AppError('Pending request not found', 404, 'REQUEST_NOT_FOUND');
  return reqDoc;
}

export async function markProviderArrived({ providerId, bookingId }) {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
  if (String(booking.assignedProviderId) !== String(providerId)) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }
  if (![BOOKING_STATUS.PROVIDER_ASSIGNED, BOOKING_STATUS.PROVIDER_EN_ROUTE].includes(booking.status)) {
    throw new AppError('Invalid status for arrival', 400, 'INVALID_STATE_TRANSITION');
  }

  const prevStatus = booking.status;
  booking.status = BOOKING_STATUS.AWAITING_START_OTP;
  await booking.save();

  await BookingEvent.create({
    bookingId: booking._id,
    eventType: 'PROVIDER_ARRIVED',
    fromStatus: prevStatus,
    toStatus: BOOKING_STATUS.AWAITING_START_OTP,
    actorUserId: providerId,
    actorRole: ROLES.PROVIDER,
  });

  await queueAndPublishOutbox({
    eventType: 'provider.arrived',
    rooms: [`user:${booking.customerId}`, `booking:${booking._id}`, `provider:${providerId}`],
    payload: { bookingId: String(booking._id), status: BOOKING_STATUS.AWAITING_START_OTP },
  });

  await getNotificationAdapter().send({
    userId: booking.customerId,
    category: 'BOOKING',
    title: 'Your provider has arrived',
    preview: `Share your 4-digit start code on the app screen for booking ${booking.bookingRef}.`,
    linkRoute: `/customer/bookings/${booking._id}/start-otp`,
    referenceId: booking.bookingRef,
  });

  return booking;
}

export async function verifyServiceStartOtp({ providerId, bookingId, otp }) {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
  if (String(booking.assignedProviderId) !== String(providerId)) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }
  if (![BOOKING_STATUS.PROVIDER_ARRIVED, BOOKING_STATUS.AWAITING_START_OTP].includes(booking.status)) {
    throw new AppError('Booking is not awaiting service start OTP', 400, 'INVALID_STATE_TRANSITION');
  }

  const verification = await ServiceVerification.findOne({
    bookingId: booking._id,
    assignedProviderId: providerId,
    purpose: 'SERVICE_START',
    used: false,
  });
  if (!verification) {
    throw new AppError('Start verification code not found', 404, 'START_OTP_NOT_FOUND');
  }
  if (verification.expiresAt <= new Date()) {
    throw new AppError('Start verification code expired', 400, 'START_OTP_EXPIRED');
  }
  if (verification.attempts >= verification.maxAttempts) {
    throw new AppError('Maximum start OTP attempts exceeded', 429, 'START_OTP_MAX_ATTEMPTS');
  }

  const candidateHash = hmacOtp(String(booking._id), 'SERVICE_START', otp);
  if (!timingSafeHexEqual(candidateHash, verification.otpHash)) {
    verification.attempts += 1;
    await verification.save();
    throw new AppError('Incorrect service start OTP', 400, 'INVALID_START_OTP', {
      remainingAttempts: Math.max(0, verification.maxAttempts - verification.attempts),
    });
  }

  verification.used = true;
  verification.verifiedAt = new Date();
  await verification.save();

  const prevStatus = booking.status;
  booking.status = BOOKING_STATUS.IN_PROGRESS;
  booking.serviceStartedAt = new Date();
  await booking.save();

  await ScheduledJob.updateOne(
    { bookingId: booking._id },
    { $set: { status: 'ACTIVE' } }
  );

  await BookingEvent.create({
    bookingId: booking._id,
    eventType: 'SERVICE_STARTED',
    fromStatus: prevStatus,
    toStatus: BOOKING_STATUS.IN_PROGRESS,
    actorUserId: providerId,
    actorRole: ROLES.PROVIDER,
  });

  await queueAndPublishOutbox({
    eventType: 'service.started',
    rooms: [`user:${booking.customerId}`, `booking:${booking._id}`, `provider:${providerId}`],
    payload: {
      bookingId: String(booking._id),
      status: BOOKING_STATUS.IN_PROGRESS,
      serviceStartedAt: booking.serviceStartedAt,
    },
  });

  return booking;
}

export async function completeJobByProvider({ providerId, bookingId, completionNotes = '', proofAttachmentId = null }) {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
  if (String(booking.assignedProviderId) !== String(providerId)) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }
  assertValidTransition(booking.status, BOOKING_STATUS.COMPLETION_REQUESTED);

  booking.status = BOOKING_STATUS.COMPLETION_REQUESTED;
  booking.serviceCompletedAt = new Date();
  booking.completionNotes = completionNotes;
  if (proofAttachmentId) booking.completionProofAttachmentId = proofAttachmentId;
  await booking.save();

  await BookingEvent.create({
    bookingId: booking._id,
    eventType: 'COMPLETION_REQUESTED',
    fromStatus: BOOKING_STATUS.IN_PROGRESS,
    toStatus: BOOKING_STATUS.COMPLETION_REQUESTED,
    actorUserId: providerId,
    actorRole: ROLES.PROVIDER,
  });

  await queueAndPublishOutbox({
    eventType: 'service.completed',
    rooms: [`user:${booking.customerId}`, `booking:${booking._id}`, `provider:${providerId}`],
    payload: { bookingId: String(booking._id), status: BOOKING_STATUS.COMPLETION_REQUESTED },
  });

  await getNotificationAdapter().send({
    userId: booking.customerId,
    category: 'BOOKING',
    title: 'Confirm service completion',
    preview: `Your provider marked booking ${booking.bookingRef} complete. Please review and confirm.`,
    linkRoute: `/customer/bookings/${booking._id}/confirm-completion`,
    referenceId: booking.bookingRef,
  });

  return booking;
}

export async function cancelJobByProvider({ providerId, bookingId, reason }) {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
  if (String(booking.assignedProviderId) !== String(providerId)) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }
  if (![BOOKING_STATUS.PROVIDER_ASSIGNED, BOOKING_STATUS.PROVIDER_EN_ROUTE].includes(booking.status)) {
    throw new AppError('Job cannot be cancelled after arrival/start via self-serve', 400, 'CANNOT_CANCEL_JOB');
  }

  const prevStatus = booking.status;
  // Default demo policy: full refund on provider cancellation (documented unresolved refund vs redispatch rule)
  booking.status = BOOKING_STATUS.CANCELLED;
  booking.cancellationReason = `Provider cancelled: ${reason}`;
  booking.cancelledByRole = ROLES.PROVIDER;
  await booking.save();

  await ScheduledJob.updateOne(
    { bookingId: booking._id },
    { $set: { status: 'CANCELLED' } }
  );

  const refund = await initiateRefund({
    booking,
    amountPaise: booking.pricing.totalPaise,
    reason: `Provider cancelled: ${reason} (default demo full-refund outcome)`,
    triggerType: 'PROVIDER_CANCELLED',
    autoApprove: true,
  });

  await BookingEvent.create({
    bookingId: booking._id,
    eventType: 'PROVIDER_CANCELLED',
    fromStatus: prevStatus,
    toStatus: BOOKING_STATUS.CANCELLED,
    actorUserId: providerId,
    actorRole: ROLES.PROVIDER,
    metadata: { reason, outcome: 'FULL_REFUND_DEMO_DEFAULT' },
  });

  await queueAndPublishOutbox({
    eventType: 'booking.status.updated',
    rooms: [`user:${booking.customerId}`, `booking:${booking._id}`, `provider:${providerId}`],
    payload: {
      bookingId: String(booking._id),
      status: BOOKING_STATUS.CANCELLED,
      refundRef: refund?.refundRef || null,
    },
  });

  return { booking, refund };
}

export async function updateProviderLocation({ providerId, bookingId = null, coordinates, etaMinutes = 10, distanceRemainingKm = 2.0 }) {
  await ProviderProfile.updateOne(
    { userId: providerId },
    { $set: { 'currentLocation.coordinates': coordinates } }
  );

  const loc = await ProviderLocation.create({
    providerId,
    bookingId,
    coordinates,
    etaMinutes,
    distanceRemainingKm,
    recordedAt: new Date(),
  });

  if (bookingId) {
    const booking = await Booking.findById(bookingId).lean();
    if (booking && String(booking.assignedProviderId) === String(providerId)) {
      if (booking.status === BOOKING_STATUS.PROVIDER_ASSIGNED) {
        await Booking.updateOne(
          { _id: booking._id },
          { $set: { status: BOOKING_STATUS.PROVIDER_EN_ROUTE } }
        );
      }
      await queueAndPublishOutbox({
        eventType: 'provider.location.updated',
        rooms: [`booking:${bookingId}`, `user:${booking.customerId}`],
        payload: {
          bookingId: String(bookingId),
          coordinates,
          etaMinutes,
          distanceRemainingKm,
          recordedAt: loc.recordedAt,
        },
      });
    }
  }
  return loc;
}

export async function toggleProviderAvailability({ providerId, isOnline, locationPermissionGranted = true }) {
  const profile = await ProviderProfile.findOneAndUpdate(
    { userId: providerId },
    { $set: { isOnline, locationPermissionGranted } },
    { new: true }
  );
  await ProviderAvailability.findOneAndUpdate(
    { providerId },
    { $set: { isOnline, lastOnlineAt: isOnline ? new Date() : null } },
    { upsert: true }
  );
  return profile;
}

export async function getProviderEarningsSummary(providerId) {
  const entries = await LedgerEntry.find({
    accountUserId: providerId,
    accountRole: 'PROVIDER',
    entryType: 'SERVICE_EARNING',
  })
    .sort({ createdAt: -1 })
    .lean();

  const payouts = await Payout.find({ partnerUserId: providerId })
    .sort({ createdAt: -1 })
    .lean();

  const totals = {
    pendingPaise: 0,
    heldPaise: 0,
    availablePaise: 0,
    paidPaise: 0,
  };
  for (const e of entries) {
    if (e.earningStatus === 'PENDING') totals.pendingPaise += e.amountPaise;
    if (e.earningStatus === 'HELD') totals.heldPaise += e.amountPaise;
    if (e.earningStatus === 'AVAILABLE') totals.availablePaise += e.amountPaise;
    if (e.earningStatus === 'PAID') totals.paidPaise += e.amountPaise;
  }

  return { totals, entries, payouts };
}

