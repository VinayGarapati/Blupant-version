import express from 'express';
import { ROLES, BOOKING_STATUS } from '../constants/enums.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { recordAudit } from '../middleware/audit.js';
import { idempotencyMiddleware } from '../middleware/idempotency.js';
import { validate, validateObjectIdParam } from '../middleware/validate.js';
import {
  Address,
  Booking,
  BookingEvent,
  CustomerProfile,
  EmergencyContact,
  Equipment,
  EquipmentOrder,
  Invoice,
  PaymentOrder,
  ProviderLocation,
  ProviderProfile,
  Refund,
  Review,
  ServiceCategory,
  ServiceConfiguration,
  ServiceTask,
  ServiceVerification,
  User,
} from '../models/index.js';
import {
  attachEquipmentToBooking,
  calculateBookingPricing,
  cancelBookingByCustomer,
  confirmCompletionByCustomer,
  createBooking,
  generateInvoicePdfBuffer,
  getCancellationQuote,
} from '../services/booking.service.js';
import { queueAndPublishOutbox } from '../services/outbox.service.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/errors.js';
import {
  addressSchema,
  attachEquipmentSchema,
  cancelBookingSchema,
  createBookingSchema,
  quoteBookingSchema,
  rescheduleBookingSchema,
  reviewSchema,
  updateCustomerSchema,
} from '../validators/schemas.js';

const router = express.Router();

let servicesCache = { data: null, expiresAt: 0 };

// Public/authenticated service catalog with short-lived 10s in-process reference cache
router.get(
  '/services',
  asyncHandler(async (_req, res) => {
    if (servicesCache.data && servicesCache.expiresAt > Date.now()) {
      return sendSuccess(res, servicesCache.data);
    }
    const [categories, configs] = await Promise.all([
      ServiceCategory.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
      ServiceConfiguration.find().lean(),
    ]);
    const configByCode = new Map(configs.map((c) => [c.serviceCode, c]));
    const services = categories.map((cat) => ({
      ...cat,
      config: configByCode.get(cat.code) || null,
    }));
    servicesCache = { data: services, expiresAt: Date.now() + 10000 };
    return sendSuccess(res, services);
  })
);

// Available equipment for C4 Add Equipment
router.get(
  '/equipment/available',
  authenticate,
  asyncHandler(async (req, res) => {
    const { category, q } = req.query;
    const filter = { isAvailable: true, availableQuantity: { $gt: 0 } };
    if (category) filter.category = String(category).toUpperCase();
    if (q) filter.name = { $regex: String(q).trim().slice(0, 60), $options: 'i' };
    const items = await Equipment.find(filter)
      .populate('vendorId', 'name')
      .sort({ rentalPricePaise: 1 })
      .limit(50)
      .lean();
    return sendSuccess(res, items);
  })
);

router.get(
  '/customers/me',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  asyncHandler(async (req, res) => {
    const [user, profile, addresses, emergencyContacts] = await Promise.all([
      User.findById(req.user.id).select('-passwordHash').lean(),
      CustomerProfile.findOne({ userId: req.user.id }).lean(),
      Address.find({ userId: req.user.id }).sort({ isDefault: -1, createdAt: -1 }).lean(),
      EmergencyContact.find({ userId: req.user.id }).lean(),
    ]);
    return sendSuccess(res, { user, profile, addresses, emergencyContacts });
  })
);

router.patch(
  '/customers/me',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  validate(updateCustomerSchema),
  asyncHandler(async (req, res) => {
    const { name, gender, preferredLanguage, city, medicalNotesConsent, medicalNotesSummary, notificationPrefs } = req.body;
    const userUpdates = {};
    if (name !== undefined) userUpdates.name = name;
    if (gender !== undefined) userUpdates.gender = gender;
    if (preferredLanguage !== undefined) userUpdates.preferredLanguage = preferredLanguage;
    if (Object.keys(userUpdates).length) {
      await User.updateOne({ _id: req.user.id }, { $set: userUpdates });
    }

    const profileUpdates = {};
    if (city !== undefined) profileUpdates.city = city;
    if (medicalNotesConsent !== undefined) profileUpdates.medicalNotesConsent = medicalNotesConsent;
    if (medicalNotesSummary !== undefined) profileUpdates.medicalNotesSummary = medicalNotesSummary;
    if (notificationPrefs !== undefined) profileUpdates.notificationPrefs = notificationPrefs;

    const profile = await CustomerProfile.findOneAndUpdate(
      { userId: req.user.id },
      { $set: profileUpdates },
      { upsert: true, new: true }
    ).lean();

    const user = await User.findById(req.user.id).select('-passwordHash').lean();
    return sendSuccess(res, { user, profile }, 'Profile updated');
  })
);

router.get(
  '/customers/me/addresses',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  asyncHandler(async (req, res) => {
    const addresses = await Address.find({ userId: req.user.id }).sort({ isDefault: -1, createdAt: -1 }).lean();
    return sendSuccess(res, addresses);
  })
);

router.post(
  '/customers/me/addresses',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  validate(addressSchema),
  asyncHandler(async (req, res) => {
    if (req.body.isDefault) {
      await Address.updateMany({ userId: req.user.id }, { $set: { isDefault: false } });
    }
    const addr = await Address.create({ ...req.body, userId: req.user.id });
    return sendSuccess(res, addr, 'Address added', 201);
  })
);

router.patch(
  '/customers/me/addresses/:id',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  validateObjectIdParam('id'),
  validate(addressSchema.partial()),
  asyncHandler(async (req, res) => {
    if (req.body.isDefault) {
      await Address.updateMany({ userId: req.user.id }, { $set: { isDefault: false } });
    }
    const addr = await Address.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: req.body },
      { new: true }
    );
    if (!addr) throw new AppError('Address not found', 404, 'ADDRESS_NOT_FOUND');
    return sendSuccess(res, addr, 'Address updated');
  })
);

router.delete(
  '/customers/me/addresses/:id',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const deleted = await Address.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!deleted) throw new AppError('Address not found', 404, 'ADDRESS_NOT_FOUND');
    return sendSuccess(res, null, 'Address removed');
  })
);

// Bookings
router.post(
  '/bookings',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  idempotencyMiddleware(),
  validate(createBookingSchema),
  asyncHandler(async (req, res) => {
    const booking = await createBooking({ customerId: req.user.id, payload: req.body });
    await recordAudit({
      actorUserId: req.user.id,
      actorRole: req.user.role,
      action: 'CREATE_BOOKING',
      entityType: 'Booking',
      entityId: booking._id,
      req,
    });
    return sendSuccess(res, booking, 'Booking draft created', 201);
  })
);

router.get(
  '/bookings',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  asyncHandler(async (req, res) => {
    const { tab, page = '1', limit = '20' } = req.query;
    const p = Math.max(1, Number.parseInt(String(page), 10) || 1);
    const l = Math.min(50, Math.max(1, Number.parseInt(String(limit), 10) || 20));

    const filter = { customerId: req.user.id };
    if (tab === 'upcoming') {
      filter.status = {
        $in: [
          BOOKING_STATUS.DRAFT,
          BOOKING_STATUS.PAYMENT_PENDING,
          BOOKING_STATUS.PAID,
          BOOKING_STATUS.SCHEDULED,
          BOOKING_STATUS.SEARCHING_PROVIDER,
          BOOKING_STATUS.PROVIDER_ASSIGNED,
          BOOKING_STATUS.PROVIDER_EN_ROUTE,
          BOOKING_STATUS.PROVIDER_ARRIVED,
          BOOKING_STATUS.AWAITING_START_OTP,
          BOOKING_STATUS.IN_PROGRESS,
          BOOKING_STATUS.COMPLETION_REQUESTED,
        ],
      };
    } else if (tab === 'completed') {
      filter.status = BOOKING_STATUS.COMPLETED;
    } else if (tab === 'cancelled') {
      filter.status = { $in: [BOOKING_STATUS.CANCELLED, BOOKING_STATUS.NO_PROVIDER_FOUND, BOOKING_STATUS.DISPUTED] };
    }

    const [items, total] = await Promise.all([
      Booking.find(filter)
        .populate('assignedProviderId', 'name providerSubtype')
        .sort({ createdAt: -1 })
        .skip((p - 1) * l)
        .limit(l)
        .lean(),
      Booking.countDocuments(filter),
    ]);

    return sendSuccess(res, items, 'Bookings fetched', 200, { page: p, limit: l, total });
  })
);

router.get(
  '/bookings/:id',
  authenticate,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const booking = await Booking.findById(req.params.id)
      .populate('assignedProviderId', 'name providerSubtype')
      .populate('customerId', 'name')
      .lean();
    if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');

    const isCustomerOwner = String(booking.customerId?._id || booking.customerId) === req.user.id;
    const isAssignedProvider =
      booking.assignedProviderId &&
      String(booking.assignedProviderId?._id || booking.assignedProviderId) === req.user.id;
    if (!isCustomerOwner && !isAssignedProvider && !req.user.isInternalStaff) {
      throw new AppError('Forbidden booking access', 403, 'FORBIDDEN');
    }

    const [events, eqOrders, paymentOrder, refund, task, latestLocation, review, startOtpDoc, providerProfile] =
      await Promise.all([
        BookingEvent.find({ bookingId: booking._id }).sort({ createdAt: 1 }).lean(),
        EquipmentOrder.find({ bookingId: booking._id }).lean(),
        booking.paymentOrderId ? PaymentOrder.findById(booking.paymentOrderId).lean() : null,
        Refund.findOne({ bookingId: booking._id }).sort({ createdAt: -1 }).lean(),
        ServiceTask.findOne({ bookingId: booking._id }).lean(),
        ProviderLocation.findOne({ bookingId: booking._id }).sort({ createdAt: -1 }).lean(),
        Review.findOne({ bookingId: booking._id }).lean(),
        isCustomerOwner
          ? ServiceVerification.findOne({ bookingId: booking._id, purpose: 'SERVICE_START', used: false })
              .select('+otpPlainDemo')
              .lean()
          : null,
        booking.assignedProviderId
          ? ProviderProfile.findOne({ userId: booking.assignedProviderId?._id || booking.assignedProviderId })
              .select('subtype ratingAvg ratingCount vehicleType')
              .lean()
          : null,
      ]);

    return sendSuccess(res, {
      booking,
      events,
      equipmentOrders: eqOrders.map((o) => ({ ...o, handoverOtpHash: undefined })),
      paymentOrder,
      refund,
      task,
      latestLocation,
      review,
      providerProfile,
      serviceStartOtp: isCustomerOwner && startOtpDoc ? startOtpDoc.otpPlainDemo : null,
    });
  })
);

router.patch(
  '/bookings/:id',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const booking = await Booking.findOne({ _id: req.params.id, customerId: req.user.id });
    if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
    if (booking.status !== BOOKING_STATUS.DRAFT) {
      throw new AppError('Only draft bookings can be edited directly', 400, 'INVALID_BOOKING_STATE');
    }
    if (req.body.preferences) booking.preferences = { ...booking.preferences, ...req.body.preferences };
    if (req.body.serviceDetails) booking.serviceDetails = { ...booking.serviceDetails, ...req.body.serviceDetails };
    await booking.save();
    return sendSuccess(res, booking, 'Booking updated');
  })
);

router.post(
  '/bookings/:id/equipment',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  validateObjectIdParam('id'),
  validate(attachEquipmentSchema),
  asyncHandler(async (req, res) => {
    const result = await attachEquipmentToBooking({
      customerId: req.user.id,
      bookingId: req.params.id,
      items: req.body.items,
    });
    return sendSuccess(res, result, 'Equipment reservation updated');
  })
);

router.post(
  '/bookings/:id/quote',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  validateObjectIdParam('id'),
  validate(quoteBookingSchema),
  asyncHandler(async (req, res) => {
    const booking = await Booking.findOne({ _id: req.params.id, customerId: req.user.id });
    if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
    const category = await ServiceCategory.findOne({ code: booking.serviceCode }).lean();
    const orders = await EquipmentOrder.find({ bookingId: booking._id }).lean();
    const eqItems = orders.map((o) => ({
      unitPricePaise: Math.round(o.rentalAmountPaise / (o.quantity * (o.durationUnits || 1))),
      quantity: o.quantity,
      durationUnits: o.durationUnits || 1,
      depositPaise: o.depositPaise ? Math.round(o.depositPaise / o.quantity) : 0,
    }));
    booking.pricing = await calculateBookingPricing({
      serviceCategory: category,
      durationMinutes: booking.durationMinutes,
      equipmentItems: eqItems,
      promoCode: req.body.promoCode,
    });
    await booking.save();
    return sendSuccess(res, booking.pricing, 'Price quote calculated');
  })
);

router.post(
  '/bookings/:id/cancel-quote',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const quote = await getCancellationQuote({
      customerId: req.user.id,
      bookingId: req.params.id,
    });
    return sendSuccess(res, quote);
  })
);

router.post(
  '/bookings/:id/cancel',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  validateObjectIdParam('id'),
  validate(cancelBookingSchema),
  asyncHandler(async (req, res) => {
    const result = await cancelBookingByCustomer({
      customerId: req.user.id,
      bookingId: req.params.id,
      reason: req.body.reason,
    });
    return sendSuccess(res, result, 'Booking cancelled');
  })
);

router.post(
  '/bookings/:id/reschedule',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  validateObjectIdParam('id'),
  validate(rescheduleBookingSchema),
  asyncHandler(async (req, res) => {
    const booking = await Booking.findOne({ _id: req.params.id, customerId: req.user.id });
    if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
    if (booking.bookingMode !== 'SCHEDULED' || ![BOOKING_STATUS.SCHEDULED, BOOKING_STATUS.PAID].includes(booking.status)) {
      throw new AppError('Only upcoming scheduled bookings can be rescheduled', 400, 'CANNOT_RESCHEDULE');
    }
    const newStart = new Date(req.body.scheduledStartAt);
    if (newStart <= new Date()) {
      throw new AppError('New scheduled time must be in the future', 400, 'INVALID_TIME');
    }
    booking.scheduledStartAt = newStart;
    booking.scheduledEndAt = new Date(newStart.getTime() + booking.durationMinutes * 60 * 1000);
    await booking.save();

    await queueAndPublishOutbox({
      eventType: 'booking.status.updated',
      rooms: [`user:${req.user.id}`, `booking:${booking._id}`],
      payload: { bookingId: String(booking._id), scheduledStartAt: booking.scheduledStartAt },
    });
    return sendSuccess(res, booking, 'Booking rescheduled');
  })
);

router.post(
  '/bookings/:id/confirm-completion',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const booking = await confirmCompletionByCustomer({
      customerId: req.user.id,
      bookingId: req.params.id,
    });
    return sendSuccess(res, booking, 'Service completion confirmed');
  })
);

router.post(
  '/bookings/:id/review',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  validateObjectIdParam('id'),
  validate(reviewSchema),
  asyncHandler(async (req, res) => {
    const booking = await Booking.findOne({ _id: req.params.id, customerId: req.user.id });
    if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
    if (booking.status !== BOOKING_STATUS.COMPLETED) {
      throw new AppError('Booking must be completed before reviewing', 400, 'BOOKING_NOT_COMPLETED');
    }
    if (!booking.assignedProviderId) {
      throw new AppError('No assigned provider to review', 400, 'NO_PROVIDER');
    }
    if (req.body.tipPaise > 0 && !req.body.tipConfirmed) {
      throw new AppError('Tip requires explicit confirmation', 400, 'TIP_CONFIRMATION_REQUIRED');
    }

    const review = await Review.findOneAndUpdate(
      { bookingId: booking._id },
      {
        $setOnInsert: {
          bookingId: booking._id,
          customerId: req.user.id,
          providerId: booking.assignedProviderId,
          rating: req.body.rating,
          tags: req.body.tags,
          comment: req.body.comment,
          tipPaise: req.body.tipConfirmed ? req.body.tipPaise : 0,
          tipConfirmed: Boolean(req.body.tipConfirmed),
        },
      },
      { upsert: true, new: true }
    );

    const stats = await Review.aggregate([
      { $match: { providerId: booking.assignedProviderId } },
      { $group: { _id: '$providerId', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    if (stats[0]) {
      await ProviderProfile.updateOne(
        { userId: booking.assignedProviderId },
        { $set: { ratingAvg: Number(stats[0].avg.toFixed(2)), ratingCount: stats[0].count } }
      );
    }

    return sendSuccess(res, review, 'Review submitted', 201);
  })
);

router.get(
  '/bookings/:id/invoice',
  authenticate,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const booking = await Booking.findById(req.params.id).lean();
    if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
    if (String(booking.customerId) !== req.user.id && !req.user.isInternalStaff) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }
    const invoice = await Invoice.findOne({ bookingId: booking._id }).lean();
    if (!invoice) throw new AppError('Invoice not issued yet', 404, 'INVOICE_NOT_FOUND');
    return sendSuccess(res, { invoice, booking });
  })
);

router.get(
  '/bookings/:id/invoice/pdf',
  authenticate,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const booking = await Booking.findById(req.params.id).lean();
    if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
    if (String(booking.customerId) !== req.user.id && !req.user.isInternalStaff) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }
    const invoice = await Invoice.findOne({ bookingId: booking._id }).lean();
    if (!invoice) throw new AppError('Invoice not issued yet', 404, 'INVOICE_NOT_FOUND');

    const pdfBuffer = await generateInvoicePdfBuffer(invoice, booking);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${invoice.invoiceNumber}.pdf"`);
    return res.send(pdfBuffer);
  })
);

export default router;

