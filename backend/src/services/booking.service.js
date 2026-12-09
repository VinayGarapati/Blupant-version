import PDFDocument from 'pdfkit';
import { withOptionalTransaction } from '../config/database.js';
import {
  APPROVAL_STATUS,
  BOOKING_STATUS,
  BOOKING_TRANSITIONS,
  EQUIPMENT_ORDER_STATUS,
  PAYMENT_STATUS,
  ROLES,
  SERVICE_CODES,
} from '../constants/enums.js';
import {
  Address,
  AppConfiguration,
  Booking,
  BookingEvent,
  ConsentRecord,
  Conversation,
  Equipment,
  EquipmentOrder,
  EquipmentReservation,
  Invoice,
  ProviderLocation,
  ProviderProfile,
  ProviderRequest,
  Review,
  ScheduledJob,
  ServiceCategory,
  ServiceConfiguration,
  ServiceTask,
  ServiceVerification,
  User,
} from '../models/index.js';
import { getNotificationAdapter } from '../integrations/notifications/notifications.adapter.js';
import { haversineKm, HYDERABAD_ROUTES } from '../integrations/maps/maps.adapter.js';
import { generateNumericOtp, generateToken, hmacOtp } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';
import { queueAndPublishOutbox } from './outbox.service.js';
import { initiateRefund, recordPartnerEarnings } from './payment.service.js';

export function assertValidTransition(fromStatus, toStatus) {
  const allowed = BOOKING_TRANSITIONS[fromStatus] || [];
  if (!allowed.includes(toStatus)) {
    throw new AppError(
      `Invalid booking transition from ${fromStatus} to ${toStatus}`,
      400,
      'INVALID_STATE_TRANSITION'
    );
  }
}

export async function calculateBookingPricing({ serviceCategory, durationMinutes, equipmentItems = [], promoCode = '' }) {
  const baseAmountPaise = serviceCategory.basePricePaise;
  const extraHours = Math.max(0, Math.ceil((durationMinutes - 60) / 60));
  const durationChargePaise =
    serviceCategory.code === SERVICE_CODES.HOURLY_ASSISTANCE ||
    serviceCategory.code === SERVICE_CODES.PHYSIOTHERAPIST
      ? extraHours * (serviceCategory.hourlyRatePaise || 30000)
      : 0;

  let equipmentAmountPaise = 0;
  let equipmentDepositPaise = 0;
  for (const item of equipmentItems) {
    equipmentAmountPaise += item.unitPricePaise * item.quantity * (item.durationUnits || 1);
    equipmentDepositPaise += (item.depositPaise || 0) * item.quantity;
  }

  const platformFeePaise = serviceCategory.platformFeePaise || 2900;
  const subtotalBeforeDiscount = baseAmountPaise + durationChargePaise + equipmentAmountPaise + platformFeePaise;

  let discountPaise = 0;
  const cleanPromo = String(promoCode || '').trim().toUpperCase();
  if (cleanPromo === 'BLUPANT50') {
    discountPaise = Math.min(5000, subtotalBeforeDiscount);
  } else if (cleanPromo === 'CARE10') {
    discountPaise = Math.round(subtotalBeforeDiscount * 0.1);
  }

  const taxablePaise = Math.max(0, subtotalBeforeDiscount - discountPaise);
  const taxPaise = Math.round((taxablePaise * (serviceCategory.taxRateBps || 1800)) / 10000);
  const totalPaise = taxablePaise + taxPaise + equipmentDepositPaise;
  const providerEarningPaise = Math.round((baseAmountPaise + durationChargePaise) * 0.8);

  return {
    currency: 'INR',
    baseAmountPaise,
    durationChargePaise,
    equipmentAmountPaise,
    equipmentDepositPaise,
    platformFeePaise,
    discountPaise,
    taxPaise,
    totalPaise,
    providerEarningPaise,
    promoCode: cleanPromo,
  };
}

export function validateServiceSpecificDetails(serviceCode, details = {}) {
  if (serviceCode === SERVICE_CODES.HOSPITAL_APPOINTMENT) {
    if (!details.hospitalName || !details.patientName) {
      throw new AppError('Hospital name and patient name are required', 400, 'VALIDATION_ERROR');
    }
  } else if (serviceCode === SERVICE_CODES.MEDICINES_REPORTS) {
    if (!details.pickupAddressText || !details.dropoffAddressText || !details.itemDescription) {
      throw new AppError('Pickup address, drop-off address, and item description are required', 400, 'VALIDATION_ERROR');
    }
    if (!details.ownedItemDeclared) {
      throw new AppError(
        'Customer-owned item declaration is required (no prescription medicine purchase)',
        400,
        'OWNED_ITEM_DECLARATION_REQUIRED'
      );
    }
  } else if (serviceCode === SERVICE_CODES.NURSE_WOUND_DRESSING) {
    if (!details.patientName || !details.woundType) {
      throw new AppError('Patient details and wound type are required', 400, 'VALIDATION_ERROR');
    }
    if (!details.medicalConsentGranted) {
      throw new AppError('Medical information consent is required for nursing service', 400, 'CONSENT_REQUIRED');
    }
  } else if (serviceCode === SERVICE_CODES.PHYSIOTHERAPIST) {
    if (!details.conditionNotes) {
      throw new AppError('Condition notes are required for physiotherapy', 400, 'VALIDATION_ERROR');
    }
  } else if (serviceCode === SERVICE_CODES.HOURLY_ASSISTANCE) {
    if (!details.taskDescription) {
      throw new AppError('Task description is required for hourly assistance', 400, 'VALIDATION_ERROR');
    }
  }
}

export async function createBooking({ customerId, payload }) {
  const category = await ServiceCategory.findOne({ code: payload.serviceCode, isActive: true }).lean();
  if (!category) throw new AppError('Service category not found', 404, 'SERVICE_NOT_FOUND');

  validateServiceSpecificDetails(payload.serviceCode, payload.serviceDetails);

  let addressSnapshot = payload.addressSnapshot;
  if (payload.addressId) {
    const addr = await Address.findOne({ _id: payload.addressId, userId: customerId }).lean();
    if (!addr) throw new AppError('Address not found', 404, 'ADDRESS_NOT_FOUND');
    addressSnapshot = {
      addressId: addr._id,
      label: addr.label,
      line1: addr.line1,
      area: addr.area,
      city: addr.city,
      pincode: addr.pincode,
      coordinates: addr.coordinates,
    };
  }
  if (!addressSnapshot) {
    addressSnapshot = {
      label: 'Hyderabad Demo Address',
      line1: 'Road No 36, Jubilee Hills',
      area: 'Jubilee Hills',
      city: 'Hyderabad',
      pincode: '500033',
      coordinates: [78.4071, 17.4326],
    };
  }

  const startAt = payload.scheduledStartAt ? new Date(payload.scheduledStartAt) : new Date();
  const endAt = new Date(startAt.getTime() + payload.durationMinutes * 60 * 1000);
  const pricing = await calculateBookingPricing({
    serviceCategory: category,
    durationMinutes: payload.durationMinutes,
  });

  const bookingRef = `BP-${Math.floor(100000 + Math.random() * 899999)}`;
  const booking = await Booking.create({
    bookingRef,
    customerId,
    serviceCode: payload.serviceCode,
    status: BOOKING_STATUS.DRAFT,
    bookingMode: payload.bookingMode,
    scheduledStartAt: startAt,
    scheduledEndAt: endAt,
    durationMinutes: payload.durationMinutes,
    serviceDetails: payload.serviceDetails,
    addressSnapshot,
    preferences: payload.preferences || {},
    pricing,
    shareToken: generateToken(12),
  });

  if (payload.serviceDetails?.medicalConsentGranted) {
    await ConsentRecord.create({
      userId: customerId,
      bookingId: booking._id,
      consentType: 'MEDICAL_INFO',
      granted: true,
    });
  }
  if (payload.serviceDetails?.ownedItemDeclared) {
    await ConsentRecord.create({
      userId: customerId,
      bookingId: booking._id,
      consentType: 'OWNED_ITEMS_DECLARATION',
      granted: true,
    });
  }

  await BookingEvent.create({
    bookingId: booking._id,
    eventType: 'BOOKING_CREATED',
    toStatus: BOOKING_STATUS.DRAFT,
    actorUserId: customerId,
    actorRole: ROLES.CUSTOMER,
  });

  await queueAndPublishOutbox({
    eventType: 'booking.created',
    rooms: [`user:${customerId}`],
    payload: { bookingId: String(booking._id), bookingRef: booking.bookingRef },
  });

  return booking;
}

export async function attachEquipmentToBooking({ customerId, bookingId, items }) {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
  if (String(booking.customerId) !== String(customerId)) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }
  if (![BOOKING_STATUS.DRAFT, BOOKING_STATUS.PAYMENT_PENDING].includes(booking.status)) {
    throw new AppError('Equipment can only be attached before payment', 400, 'INVALID_BOOKING_STATE');
  }

  const category = await ServiceCategory.findOne({ code: booking.serviceCode }).lean();

  const updated = await withOptionalTransaction(async (session) => {
    // Release any previous draft reservations for this booking
    const prevReservations = await EquipmentReservation.find({
      bookingId: booking._id,
      status: 'RESERVED',
    }).session(session);

    for (const prev of prevReservations) {
      await Equipment.updateOne(
        { _id: prev.equipmentId },
        { $inc: { availableQuantity: prev.quantity } },
        { session }
      );
      prev.status = 'RELEASED';
      await prev.save({ session });
    }
    await EquipmentOrder.deleteMany({ bookingId: booking._id, status: EQUIPMENT_ORDER_STATUS.REQUESTED }).session(session);

    const reservedItems = [];
    for (const reqItem of items) {
      // Atomic conditional decrement prevents over-allocation under concurrent requests
      const eq = await Equipment.findOneAndUpdate(
        {
          _id: reqItem.equipmentId,
          isAvailable: true,
          availableQuantity: { $gte: reqItem.quantity },
        },
        { $inc: { availableQuantity: -reqItem.quantity } },
        { new: true, session }
      );
      if (!eq) {
        throw new AppError(
          'Requested equipment quantity is no longer available',
          409,
          'EQUIPMENT_OUT_OF_STOCK'
        );
      }

      const reservation = await EquipmentReservation.create(
        [
          {
            bookingId: booking._id,
            equipmentId: eq._id,
            vendorId: eq.vendorId,
            quantity: reqItem.quantity,
            durationUnits: reqItem.durationUnits,
            unitPricePaise: eq.rentalPricePaise,
            depositPaise: eq.depositEnabled ? eq.depositPaise : 0,
            status: 'RESERVED',
            expiresAt: new Date(Date.now() + 30 * 60 * 1000),
          },
        ],
        session ? { session } : {}
      );
      reservedItems.push(reservation[0]);

      const rentalAmountPaise = eq.rentalPricePaise * reqItem.quantity * reqItem.durationUnits;
      const handoverOtp = generateNumericOtp(4);
      const orderRef = `EQO-${Date.now().toString().slice(-5)}-${generateToken(2).toUpperCase()}`;

      await EquipmentOrder.create(
        [
          {
            orderRef,
            bookingId: booking._id,
            customerId: booking.customerId,
            vendorId: eq.vendorId,
            equipmentId: eq._id,
            equipmentName: eq.name,
            category: eq.category,
            quantity: reqItem.quantity,
            durationUnits: reqItem.durationUnits,
            rentalAmountPaise,
            depositPaise: eq.depositEnabled ? eq.depositPaise * reqItem.quantity : 0,
            vendorEarningPaise: Math.round(rentalAmountPaise * 0.85),
            status: EQUIPMENT_ORDER_STATUS.REQUESTED,
            deliveryAddress: booking.addressSnapshot,
            handoverOtpDemo: handoverOtp,
            handoverOtpHash: hmacOtp(orderRef, 'HANDOVER', handoverOtp),
            expiresAt: new Date(Date.now() + 30 * 60 * 1000),
          },
        ],
        session ? { session } : {}
      );
    }

    booking.pricing = await calculateBookingPricing({
      serviceCategory: category,
      durationMinutes: booking.durationMinutes,
      equipmentItems: reservedItems,
      promoCode: booking.pricing.promoCode,
    });
    await booking.save({ session });
    return { booking, reservedItems };
  });

  return updated;
}

export async function dispatchMatchingRequests(bookingId) {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
  if (booking.paymentStatus !== PAYMENT_STATUS.PAID) {
    throw new AppError('Cannot dispatch providers before confirmed payment', 400, 'PAYMENT_REQUIRED');
  }

  const category = await ServiceCategory.findOne({ code: booking.serviceCode }).lean();
  const config = await ServiceConfiguration.findOne({ serviceCode: booking.serviceCode }).lean();
  const offerTimeoutSec = config?.providerOfferTimeoutSeconds || 30;

  const coords = booking.addressSnapshot?.coordinates || [78.4071, 17.4326];

  const query = {
    subtype: category.eligibleSubtype,
    isOnline: true,
    currentLocation: {
      $near: {
        $geometry: { type: 'Point', coordinates: coords },
        $maxDistance: 25000,
      },
    },
  };
  if (booking.preferences?.providerGender && booking.preferences.providerGender !== 'NO_PREFERENCE') {
    query.gender = booking.preferences.providerGender;
  }

  let candidates = await ProviderProfile.find(query).limit(10).lean();
  if (!candidates.length) {
    // Fallback without strict gender filter because preferences are non-guaranteed matching preferences
    delete query.gender;
    candidates = await ProviderProfile.find(query).limit(10).lean();
  }

  const approvedUsers = await User.find({
    _id: { $in: candidates.map((c) => c.userId) },
    role: ROLES.PROVIDER,
    approvalStatus: APPROVAL_STATUS.APPROVED,
    isActive: true,
  })
    .select('_id')
    .lean();
  const approvedSet = new Set(approvedUsers.map((u) => String(u._id)));

  const createdRequests = [];
  for (const cand of candidates) {
    if (!approvedSet.has(String(cand.userId))) continue;
    // Check scheduled job overlap
    const conflict = await ScheduledJob.findOne({
      providerId: cand.userId,
      status: { $in: ['RESERVED', 'ACTIVE'] },
      startAt: { $lt: booking.scheduledEndAt },
      endAt: { $gt: booking.scheduledStartAt },
    }).lean();
    if (conflict) continue;

    const existingReq = await ProviderRequest.findOne({
      bookingId: booking._id,
      providerId: cand.userId,
    }).lean();
    if (existingReq) continue;

    const distanceKm = haversineKm(cand.currentLocation?.coordinates || [78.4867, 17.385], coords);
    const reqDoc = await ProviderRequest.create({
      bookingId: booking._id,
      providerId: cand.userId,
      status: 'PENDING',
      estimatedEarningPaise: booking.pricing.providerEarningPaise,
      distanceKm,
      expiresAt: new Date(Date.now() + offerTimeoutSec * 1000),
    });
    createdRequests.push(reqDoc);

    await queueAndPublishOutbox({
      eventType: 'provider.request.created',
      rooms: [`provider:${cand.userId}`, `user:${cand.userId}`],
      payload: {
        requestId: String(reqDoc._id),
        bookingId: String(booking._id),
        bookingRef: booking.bookingRef,
        serviceCode: booking.serviceCode,
        estimatedEarningPaise: reqDoc.estimatedEarningPaise,
        distanceKm,
        expiresAt: reqDoc.expiresAt,
      },
    });
  }

  // Also notify vendors of any requested equipment orders once payment is verified
  const eqOrders = await EquipmentOrder.find({
    bookingId: booking._id,
    status: EQUIPMENT_ORDER_STATUS.REQUESTED,
  }).lean();
  for (const ord of eqOrders) {
    await queueAndPublishOutbox({
      eventType: 'equipment.request.created',
      rooms: [`vendor:${ord.vendorId}`, `user:${ord.vendorId}`],
      payload: {
        orderId: String(ord._id),
        orderRef: ord.orderRef,
        equipmentName: ord.equipmentName,
        quantity: ord.quantity,
      },
    });
  }

  return createdRequests;
}

export async function handleNoProviderFound(bookingId, actorUserId = null) {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
  if (![BOOKING_STATUS.SEARCHING_PROVIDER, BOOKING_STATUS.PAID, BOOKING_STATUS.SCHEDULED].includes(booking.status)) {
    throw new AppError('Booking is not searching for provider', 400, 'INVALID_STATE');
  }

  await ProviderRequest.updateMany(
    { bookingId: booking._id, status: 'PENDING' },
    { $set: { status: 'EXPIRED' } }
  );

  booking.status = BOOKING_STATUS.NO_PROVIDER_FOUND;
  booking.matchingState.outcome = 'NO_PROVIDER_FOUND';
  await booking.save();

  await BookingEvent.create({
    bookingId: booking._id,
    eventType: 'NO_PROVIDER_FOUND',
    fromStatus: BOOKING_STATUS.SEARCHING_PROVIDER,
    toStatus: BOOKING_STATUS.NO_PROVIDER_FOUND,
    actorUserId,
    actorRole: 'SYSTEM',
  });

  const refund = await initiateRefund({
    booking,
    amountPaise: booking.pricing.totalPaise,
    reason: 'No provider available within search window (full refund policy)',
    triggerType: 'NO_PROVIDER_FOUND',
    autoApprove: true,
  });

  await queueAndPublishOutbox({
    eventType: 'booking.status.updated',
    rooms: [`user:${booking.customerId}`, `booking:${booking._id}`],
    payload: { bookingId: String(booking._id), status: BOOKING_STATUS.NO_PROVIDER_FOUND, refundRef: refund?.refundRef },
  });

  return { booking, refund };
}

export async function getCancellationQuote({ customerId, bookingId }) {
  const booking = await Booking.findById(bookingId).lean();
  if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
  if (String(booking.customerId) !== String(customerId)) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }
  if ([BOOKING_STATUS.COMPLETED, BOOKING_STATUS.CANCELLED, BOOKING_STATUS.NO_PROVIDER_FOUND].includes(booking.status)) {
    throw new AppError('Booking cannot be cancelled in its current state', 400, 'CANNOT_CANCEL');
  }

  const feePolicy = await AppConfiguration.findOne({ key: 'demo_customer_cancel_fee_bps' }).lean();
  const lateCancelBps = feePolicy?.value ?? 1000; // 10% demo fee after assignment
  const afterAssignment = [
    BOOKING_STATUS.PROVIDER_ASSIGNED,
    BOOKING_STATUS.PROVIDER_EN_ROUTE,
    BOOKING_STATUS.PROVIDER_ARRIVED,
  ].includes(booking.status);

  const feePaise =
    booking.paymentStatus !== PAYMENT_STATUS.PAID
      ? 0
      : afterAssignment
        ? Math.round((booking.pricing.totalPaise * lateCancelBps) / 10000)
        : 0;
  const refundPaise = booking.paymentStatus === PAYMENT_STATUS.PAID ? Math.max(0, booking.pricing.totalPaise - feePaise) : 0;

  return {
    bookingId: String(booking._id),
    bookingRef: booking.bookingRef,
    totalPaidPaise: booking.paymentStatus === PAYMENT_STATUS.PAID ? booking.pricing.totalPaise : 0,
    cancellationFeePaise: feePaise,
    estimatedRefundPaise: refundPaise,
    policyNote: 'Fictional demo cancellation policy; final fee rules pending business confirmation.',
  };
}

export async function cancelBookingByCustomer({ customerId, bookingId, reason }) {
  const quote = await getCancellationQuote({ customerId, bookingId });
  const booking = await Booking.findById(bookingId);
  const prevStatus = booking.status;

  booking.status = BOOKING_STATUS.CANCELLED;
  booking.cancellationReason = reason;
  booking.cancelledByRole = ROLES.CUSTOMER;
  await booking.save();

  await ProviderRequest.updateMany(
    { bookingId: booking._id, status: 'PENDING' },
    { $set: { status: 'CANCELLED' } }
  );
  await ScheduledJob.updateOne(
    { bookingId: booking._id },
    { $set: { status: 'CANCELLED' } }
  );

  // Release reserved equipment if not delivered yet
  const reservations = await EquipmentReservation.find({ bookingId: booking._id, status: 'RESERVED' });
  for (const resv of reservations) {
    await Equipment.updateOne({ _id: resv.equipmentId }, { $inc: { availableQuantity: resv.quantity } });
    resv.status = 'CANCELLED';
    await resv.save();
  }
  await EquipmentOrder.updateMany(
    { bookingId: booking._id, status: { $in: [EQUIPMENT_ORDER_STATUS.REQUESTED, EQUIPMENT_ORDER_STATUS.ACCEPTED] } },
    { $set: { status: EQUIPMENT_ORDER_STATUS.CANCELLED } }
  );

  let refund = null;
  if (booking.paymentStatus === PAYMENT_STATUS.PAID && quote.estimatedRefundPaise > 0) {
    refund = await initiateRefund({
      booking,
      amountPaise: quote.estimatedRefundPaise,
      reason: `Customer cancellation: ${reason}`,
      triggerType: 'CUSTOMER_CANCELLED',
      requestedByUserId: customerId,
      autoApprove: true,
    });
  }

  await BookingEvent.create({
    bookingId: booking._id,
    eventType: 'CUSTOMER_CANCELLED',
    fromStatus: prevStatus,
    toStatus: BOOKING_STATUS.CANCELLED,
    actorUserId: customerId,
    actorRole: ROLES.CUSTOMER,
    metadata: { reason, feePaise: quote.cancellationFeePaise },
  });

  const rooms = [`user:${booking.customerId}`, `booking:${booking._id}`];
  if (booking.assignedProviderId) rooms.push(`provider:${booking.assignedProviderId}`);
  await queueAndPublishOutbox({
    eventType: 'booking.status.updated',
    rooms,
    payload: { bookingId: String(booking._id), status: BOOKING_STATUS.CANCELLED },
  });

  return { booking, refund, quote };
}

export async function confirmCompletionByCustomer({ customerId, bookingId }) {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
  if (String(booking.customerId) !== String(customerId)) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }
  assertValidTransition(booking.status, BOOKING_STATUS.COMPLETED);

  await withOptionalTransaction(async (session) => {
    booking.status = BOOKING_STATUS.COMPLETED;
    booking.completionConfirmedAt = new Date();
    await booking.save({ session });

    await ScheduledJob.updateOne(
      { bookingId: booking._id },
      { $set: { status: 'COMPLETED' } },
      { session }
    );

    if (booking.assignedProviderId) {
      await ProviderProfile.updateOne(
        { userId: booking.assignedProviderId },
        { $inc: { completedJobsCount: 1 } },
        { session }
      );
    }

    // Move delivered equipment orders to COLLECTION_PENDING
    const eqOrders = await EquipmentOrder.find({
      bookingId: booking._id,
      status: EQUIPMENT_ORDER_STATUS.DELIVERED,
    }).session(session);

    for (const ord of eqOrders) {
      ord.status = EQUIPMENT_ORDER_STATUS.COLLECTION_PENDING;
      ord.collectionRequestedAt = new Date();
      await ord.save({ session });
      await queueAndPublishOutbox({
        eventType: 'equipment.collection.requested',
        rooms: [`vendor:${ord.vendorId}`, `order:${ord._id}`, `booking:${booking._id}`],
        payload: { orderId: String(ord._id), orderRef: ord.orderRef, bookingId: String(booking._id) },
        session,
      });
    }

    await recordPartnerEarnings({ booking, session });

    await BookingEvent.create(
      [
        {
          bookingId: booking._id,
          eventType: 'COMPLETION_CONFIRMED',
          fromStatus: BOOKING_STATUS.COMPLETION_REQUESTED,
          toStatus: BOOKING_STATUS.COMPLETED,
          actorUserId: customerId,
          actorRole: ROLES.CUSTOMER,
        },
      ],
      session ? { session } : {}
    );

    const rooms = [`user:${booking.customerId}`, `booking:${booking._id}`];
    if (booking.assignedProviderId) rooms.push(`provider:${booking.assignedProviderId}`);
    await queueAndPublishOutbox({
      eventType: 'completion.confirmed',
      rooms,
      payload: { bookingId: String(booking._id), status: BOOKING_STATUS.COMPLETED },
      session,
    });
  });

  return booking;
}

export async function generateInvoicePdfBuffer(invoice, booking) {
  return new Promise((resolve) => {
    const doc = new PDFDocument({ margin: 40 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));

    doc.fontSize(20).fillColor('#1456C0').text('Blupant Healthcare Assistance', { align: 'left' });
    doc.fontSize(10).fillColor('#465B73').text('Demo Prototype Tax Invoice (Fictional Data)', { align: 'left' });
    doc.moveDown();

    doc.fontSize(11).fillColor('#13243B');
    doc.text(`Invoice Number: ${invoice.invoiceNumber}`);
    doc.text(`Booking Reference: ${booking.bookingRef}`);
    doc.text(`Billing Name: ${invoice.billingName}`);
    doc.text(`Payment Status: ${invoice.paymentStatus}`);
    doc.text(`Issued At: ${new Date(invoice.issuedAt).toISOString()}`);
    doc.moveDown();

    doc.fontSize(12).text('Itemized Charges:');
    doc.moveDown(0.5);
    for (const item of invoice.lineItems) {
      doc.fontSize(10).text(`${item.label} (x${item.quantity}) — INR ${(item.totalPaise / 100).toFixed(2)}`);
    }
    doc.moveDown();
    doc.text(`Taxes (GST Demo): INR ${(invoice.taxPaise / 100).toFixed(2)}`);
    doc.text(`Discount: -INR ${(invoice.discountPaise / 100).toFixed(2)}`);
    if (invoice.refundAdjustmentPaise > 0) {
      doc.text(`Refund Adjustment: -INR ${(invoice.refundAdjustmentPaise / 100).toFixed(2)}`);
    }
    doc.fontSize(13).fillColor('#1456C0').text(`Total: INR ${(invoice.totalPaise / 100).toFixed(2)}`);
    doc.end();
  });
}

export async function createStartOtpForBooking({ bookingId, providerId, session = null }) {
  const otp = generateNumericOtp(4);
  await ServiceVerification.updateMany(
    { bookingId, purpose: 'SERVICE_START', used: false },
    { $set: { used: true } },
    session ? { session } : {}
  );
  const [doc] = await ServiceVerification.create(
    [
      {
        bookingId,
        assignedProviderId: providerId,
        purpose: 'SERVICE_START',
        otpPlainDemo: otp,
        otpHash: hmacOtp(String(bookingId), 'SERVICE_START', otp),
        expiresAt: new Date(Date.now() + 4 * 60 * 60 * 1000),
      },
    ],
    session ? { session } : {}
  );
  return doc;
}

export async function buildDefaultChecklistForService(serviceCode) {
  const cfg = await ServiceConfiguration.findOne({ serviceCode }).lean();
  const items = cfg?.defaultChecklist || [
    'Confirm patient & location details',
    'Verify assistance requirements',
    'Complete primary task',
    'Record completion notes',
  ];
  return items.map((label, idx) => ({
    itemId: `step_${idx + 1}`,
    label,
    completed: false,
  }));
}

