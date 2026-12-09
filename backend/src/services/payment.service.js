import { withOptionalTransaction } from '../config/database.js';
import {
  BOOKING_STATUS,
  EARNINGS_STATUS,
  EQUIPMENT_ORDER_STATUS,
  PAYMENT_STATUS,
  REFUND_STATUS,
} from '../constants/enums.js';
import { getPaymentAdapter } from '../integrations/payment/payment.adapter.js';
import { getNotificationAdapter } from '../integrations/notifications/notifications.adapter.js';
import {
  AppConfiguration,
  Booking,
  BookingEvent,
  EquipmentOrder,
  Invoice,
  LedgerEntry,
  PaymentEvent,
  PaymentOrder,
  PaymentTransaction,
  Payout,
  Refund,
} from '../models/index.js';
import { generateToken } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';
import { queueAndPublishOutbox } from './outbox.service.js';

export async function createPaymentOrder({ userId, bookingId, paymentMethod = 'UPI', maskedInstrument = 'demo@upi', idempotencyKey }) {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
  if (String(booking.customerId) !== String(userId)) {
    throw new AppError('Forbidden booking access', 403, 'FORBIDDEN');
  }
  if (![BOOKING_STATUS.DRAFT, BOOKING_STATUS.PAYMENT_PENDING].includes(booking.status)) {
    throw new AppError('Booking is not awaiting payment', 400, 'INVALID_BOOKING_STATE');
  }
  if (booking.paymentStatus === PAYMENT_STATUS.PAID) {
    throw new AppError('Booking is already paid', 409, 'ALREADY_PAID');
  }

  const orderRef = `PAY-${Date.now().toString().slice(-6)}-${generateToken(3).toUpperCase()}`;
  const adapter = getPaymentAdapter();
  const gatewayOrder = await adapter.createOrder({
    orderRef,
    amountPaise: booking.pricing.totalPaise,
    currency: booking.pricing.currency || 'INR',
    paymentMethod,
  });

  const paymentOrder = await PaymentOrder.create({
    orderRef,
    bookingId: booking._id,
    customerId: booking.customerId,
    providerGateway: gatewayOrder.providerGateway,
    providerOrderId: gatewayOrder.providerOrderId,
    amountPaise: booking.pricing.totalPaise,
    currency: booking.pricing.currency || 'INR',
    paymentMethod,
    paymentTokenRef: gatewayOrder.paymentTokenRef,
    maskedInstrument,
    status: PAYMENT_STATUS.CREATED,
    idempotencyKey: idempotencyKey || `${bookingId}:${orderRef}`,
  });

  booking.status = BOOKING_STATUS.PAYMENT_PENDING;
  booking.paymentOrderId = paymentOrder._id;
  booking.paymentStatus = PAYMENT_STATUS.CREATED;
  await booking.save();

  return {
    paymentOrder,
    checkoutConfig: gatewayOrder,
  };
}

export async function confirmPaymentFromVerifiedEvent({
  paymentOrder,
  providerTxnId,
  amountPaise,
  currency = 'INR',
  source = 'MOCK_WEBHOOK',
  eventKey,
  signatureVerified = true,
  rawPayload = {},
}) {
  if (paymentOrder.amountPaise !== amountPaise || paymentOrder.currency !== currency) {
    throw new AppError('Payment amount or currency mismatch', 400, 'PAYMENT_AMOUNT_MISMATCH');
  }

  // Deduplicate webhook / callback events
  const existingEvt = await PaymentEvent.findOne({ eventKey });
  if (existingEvt && paymentOrder.status === PAYMENT_STATUS.PAID) {
    return { paymentOrder, duplicate: true };
  }

  const result = await withOptionalTransaction(async (session) => {
    const freshOrder = await PaymentOrder.findOneAndUpdate(
      {
        _id: paymentOrder._id,
        status: { $ne: PAYMENT_STATUS.PAID },
      },
      {
        $set: {
          status: PAYMENT_STATUS.PAID,
          paidAt: new Date(),
        },
      },
      { new: true, session }
    );

    if (!freshOrder) {
      return { paymentOrder, duplicate: true };
    }

    await PaymentTransaction.create(
      [
        {
          paymentOrderId: freshOrder._id,
          bookingId: freshOrder.bookingId,
          providerTxnId,
          amountPaise: freshOrder.amountPaise,
          currency: freshOrder.currency,
          status: PAYMENT_STATUS.PAID,
          paymentMethod: freshOrder.paymentMethod,
          paymentTokenRef: freshOrder.paymentTokenRef,
          rawSummary: rawPayload,
        },
      ],
      session ? { session } : {}
    );

    await PaymentEvent.create(
      [
        {
          paymentOrderId: freshOrder._id,
          eventKey,
          eventType: 'payment.captured',
          source,
          signatureVerified,
          payload: rawPayload,
        },
      ],
      session ? { session } : {}
    );

    const booking = await Booking.findById(freshOrder.bookingId).session(session);
    const nextStatus =
      booking.bookingMode === 'SCHEDULED'
        ? BOOKING_STATUS.SCHEDULED
        : BOOKING_STATUS.SEARCHING_PROVIDER;

    booking.paymentStatus = PAYMENT_STATUS.PAID;
    booking.status = nextStatus;
    if (nextStatus === BOOKING_STATUS.SEARCHING_PROVIDER) {
      booking.matchingState = {
        searchStartedAt: new Date(),
        searchExpiresAt: new Date(Date.now() + 120 * 1000),
        attempts: 1,
        outcome: 'SEARCHING',
      };
    }
    await booking.save({ session });

    await BookingEvent.create(
      [
        {
          bookingId: booking._id,
          eventType: 'PAYMENT_VERIFIED',
          fromStatus: BOOKING_STATUS.PAYMENT_PENDING,
          toStatus: nextStatus,
          actorUserId: booking.customerId,
          actorRole: 'CUSTOMER',
          metadata: { orderRef: freshOrder.orderRef, providerTxnId },
        },
      ],
      session ? { session } : {}
    );

    // Record immutable payment ledger entry
    await LedgerEntry.create(
      [
        {
          entryRef: `LED-${generateToken(6).toUpperCase()}`,
          accountUserId: booking.customerId,
          accountRole: 'CUSTOMER',
          bookingId: booking._id,
          paymentOrderId: freshOrder._id,
          entryType: 'PAYMENT',
          direction: 'CREDIT',
          amountPaise: freshOrder.amountPaise,
          earningStatus: 'N/A',
          description: `Prepaid booking payment for ${booking.bookingRef}`,
        },
      ],
      session ? { session } : {}
    );

    // Create invoice record
    const existingInvoice = await Invoice.findOne({ bookingId: booking._id }).session(session);
    if (!existingInvoice) {
      const items = [
        {
          label: `${booking.serviceCode} Assistance`,
          quantity: 1,
          unitPaise: booking.pricing.baseAmountPaise + booking.pricing.durationChargePaise,
          totalPaise: booking.pricing.baseAmountPaise + booking.pricing.durationChargePaise,
        },
      ];
      if (booking.pricing.equipmentAmountPaise > 0) {
        items.push({
          label: 'Equipment Rental Add-on',
          quantity: 1,
          unitPaise: booking.pricing.equipmentAmountPaise,
          totalPaise: booking.pricing.equipmentAmountPaise,
        });
      }
      if (booking.pricing.platformFeePaise > 0) {
        items.push({
          label: 'Platform & Coordination Fee',
          quantity: 1,
          unitPaise: booking.pricing.platformFeePaise,
          totalPaise: booking.pricing.platformFeePaise,
        });
      }
      await Invoice.create(
        [
          {
            invoiceNumber: `INV-${booking.bookingRef}`,
            bookingId: booking._id,
            customerId: booking.customerId,
            billingName: booking.serviceDetails?.patientName || 'Blupant Customer',
            lineItems: items,
            subtotalPaise:
              booking.pricing.baseAmountPaise +
              booking.pricing.durationChargePaise +
              booking.pricing.equipmentAmountPaise +
              booking.pricing.platformFeePaise,
            taxPaise: booking.pricing.taxPaise,
            discountPaise: booking.pricing.discountPaise,
            totalPaise: booking.pricing.totalPaise,
            paymentStatus: 'PAID',
          },
        ],
        session ? { session } : {}
      );
    }

    await queueAndPublishOutbox({
      eventType: 'payment.status.updated',
      rooms: [`user:${booking.customerId}`, `booking:${booking._id}`],
      payload: {
        bookingId: String(booking._id),
        paymentOrderId: String(freshOrder._id),
        status: PAYMENT_STATUS.PAID,
        bookingStatus: nextStatus,
      },
      session,
    });

    await queueAndPublishOutbox({
      eventType: 'booking.status.updated',
      rooms: [`user:${booking.customerId}`, `booking:${booking._id}`],
      payload: {
        bookingId: String(booking._id),
        status: nextStatus,
      },
      session,
    });

    return { paymentOrder: freshOrder, booking, duplicate: false };
  });

  if (!result.duplicate && result.booking) {
    await getNotificationAdapter().send({
      userId: result.booking.customerId,
      category: 'PAYMENT',
      title: 'Payment received',
      preview: `Payment confirmed for booking ${result.booking.bookingRef}.`,
      linkRoute:
        result.booking.status === BOOKING_STATUS.SEARCHING_PROVIDER
          ? `/customer/bookings/${result.booking._id}/finding`
          : `/customer/bookings`,
      referenceId: result.booking.bookingRef,
    });
  }

  return result;
}

export async function verifyClientPaymentAndTriggerWebhook({ userId, paymentOrderId, outcome, providerTxnId, razorpaySignature, razorpayOrderId, razorpayPaymentId }) {
  const paymentOrder = await PaymentOrder.findById(paymentOrderId);
  if (!paymentOrder) throw new AppError('Payment order not found', 404, 'PAYMENT_ORDER_NOT_FOUND');
  if (String(paymentOrder.customerId) !== String(userId)) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }

  if (paymentOrder.status === PAYMENT_STATUS.PAID) {
    const booking = await Booking.findById(paymentOrder.bookingId);
    return { paymentOrder, booking, duplicate: true };
  }

  if (outcome === 'FAILED' || outcome === 'CANCELLED') {
    paymentOrder.status = outcome === 'CANCELLED' ? PAYMENT_STATUS.CANCELLED : PAYMENT_STATUS.FAILED;
    paymentOrder.failureReason = outcome === 'CANCELLED' ? 'Cancelled by user' : 'Simulated payment failure';
    await paymentOrder.save();
    await queueAndPublishOutbox({
      eventType: 'payment.status.updated',
      rooms: [`user:${paymentOrder.customerId}`, `booking:${paymentOrder.bookingId}`],
      payload: {
        bookingId: String(paymentOrder.bookingId),
        paymentOrderId: String(paymentOrder._id),
        status: paymentOrder.status,
      },
    });
    const booking = await Booking.findById(paymentOrder.bookingId);
    return { paymentOrder, booking, duplicate: false };
  }

  if (outcome === 'PENDING') {
    paymentOrder.status = PAYMENT_STATUS.VERIFICATION_PENDING;
    await paymentOrder.save();
    const booking = await Booking.findById(paymentOrder.bookingId);
    return { paymentOrder, booking, duplicate: false };
  }

  const adapter = getPaymentAdapter();
  if (paymentOrder.providerGateway === 'RAZORPAY_TEST') {
    const verification = adapter.verifyCallback({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    });
    if (!verification.verified) {
      throw new AppError('Invalid Razorpay signature', 400, 'INVALID_PAYMENT_SIGNATURE');
    }
    return confirmPaymentFromVerifiedEvent({
      paymentOrder,
      providerTxnId: verification.providerTxnId,
      amountPaise: paymentOrder.amountPaise,
      currency: paymentOrder.currency,
      source: 'API',
      eventKey: `rzp_cb_${verification.providerTxnId}`,
      signatureVerified: true,
    });
  }

  // Mock gateway simulates signed webhook delivery to verify and capture payment
  const signedEvent = adapter.buildSignedWebhookEvent({
    eventType: 'payment.captured',
    orderRef: paymentOrder.orderRef,
    providerOrderId: paymentOrder.providerOrderId,
    providerTxnId,
    amountPaise: paymentOrder.amountPaise,
    currency: paymentOrder.currency,
    status: 'PAID',
  });

  const sigValid = adapter.verifyWebhookSignature(signedEvent.rawBody, signedEvent.signature);
  if (!sigValid) {
    throw new AppError('Mock webhook signature verification failed', 400, 'INVALID_WEBHOOK_SIGNATURE');
  }

  return confirmPaymentFromVerifiedEvent({
    paymentOrder,
    providerTxnId: signedEvent.payload.providerTxnId,
    amountPaise: signedEvent.payload.amountPaise,
    currency: signedEvent.payload.currency,
    source: 'MOCK_WEBHOOK',
    eventKey: signedEvent.payload.eventId,
    signatureVerified: true,
    rawPayload: signedEvent.payload,
  });
}

export async function initiateRefund({
  booking,
  amountPaise,
  reason,
  triggerType,
  requestedByUserId = null,
  autoApprove = false,
}) {
  const paymentOrder = await PaymentOrder.findById(booking.paymentOrderId);
  if (!paymentOrder || paymentOrder.status !== PAYMENT_STATUS.PAID) {
    return null;
  }

  const existing = await Refund.findOne({
    bookingId: booking._id,
    status: { $in: [REFUND_STATUS.REFUNDED, REFUND_STATUS.PROCESSING, REFUND_STATUS.APPROVED] },
  });
  if (existing) return existing;

  const limitConfig = await AppConfiguration.findOne({ key: 'demo_refund_auto_limit_paise' }).lean();
  const autoLimit = limitConfig?.value ?? 500000; // ₹5,000 demo threshold
  const canAutoComplete = autoApprove || (amountPaise <= autoLimit && ['NO_PROVIDER_FOUND', 'PROVIDER_CANCELLED', 'CUSTOMER_CANCELLED'].includes(triggerType));

  const refund = await Refund.create({
    refundRef: `RFD-${Date.now().toString().slice(-6)}-${generateToken(3).toUpperCase()}`,
    bookingId: booking._id,
    paymentOrderId: paymentOrder._id,
    customerId: booking.customerId,
    amountPaise,
    reason,
    triggerType,
    status: canAutoComplete ? REFUND_STATUS.PROCESSING : REFUND_STATUS.APPROVAL_PENDING,
    maskedDestination: paymentOrder.maskedInstrument || 'Original demo method',
    requestedByUserId,
  });

  if (canAutoComplete) {
    return executeApprovedRefund(refund._id);
  }

  booking.refundStatus = REFUND_STATUS.APPROVAL_PENDING;
  await booking.save();

  await queueAndPublishOutbox({
    eventType: 'refund.status.updated',
    rooms: [`user:${booking.customerId}`, `booking:${booking._id}`, 'staff:crm'],
    payload: { refundId: String(refund._id), status: refund.status, amountPaise: refund.amountPaise },
  });

  return refund;
}

export async function approveOrRejectRefund({ refundId, approverUserId, approve, notes = '' }) {
  const refund = await Refund.findById(refundId);
  if (!refund) throw new AppError('Refund not found', 404, 'REFUND_NOT_FOUND');

  // Maker-checker control: requester cannot approve their own refund request
  if (refund.requestedByUserId && String(refund.requestedByUserId) === String(approverUserId)) {
    throw new AppError(
      'Maker-checker violation: requester cannot approve their own refund.',
      403,
      'MAKER_CHECKER_VIOLATION'
    );
  }

  if (![REFUND_STATUS.REQUESTED, REFUND_STATUS.APPROVAL_PENDING].includes(refund.status)) {
    throw new AppError('Refund is not awaiting approval', 400, 'INVALID_REFUND_STATE');
  }

  refund.approvedByUserId = approverUserId;
  refund.approvalNotes = notes;

  if (!approve) {
    refund.status = REFUND_STATUS.REJECTED;
    await refund.save();
    await Booking.updateOne({ _id: refund.bookingId }, { $set: { refundStatus: REFUND_STATUS.REJECTED } });
    await queueAndPublishOutbox({
      eventType: 'refund.status.updated',
      rooms: [`user:${refund.customerId}`, `booking:${refund.bookingId}`],
      payload: { refundId: String(refund._id), status: refund.status },
    });
    return refund;
  }

  refund.status = REFUND_STATUS.APPROVED;
  await refund.save();
  return executeApprovedRefund(refund._id);
}

export async function executeApprovedRefund(refundId) {
  const refund = await Refund.findById(refundId);
  if (!refund) throw new AppError('Refund not found', 404, 'REFUND_NOT_FOUND');

  const paymentOrder = await PaymentOrder.findById(refund.paymentOrderId);
  const txn = await PaymentTransaction.findOne({ paymentOrderId: paymentOrder._id, status: PAYMENT_STATUS.PAID });
  const adapter = getPaymentAdapter();

  const gatewayRes = await adapter.createRefund({
    providerTxnId: txn?.providerTxnId || paymentOrder.providerOrderId,
    amountPaise: refund.amountPaise,
  });

  refund.status = REFUND_STATUS.REFUNDED;
  refund.providerRefundId = gatewayRes.providerRefundId;
  refund.processedAt = new Date();
  await refund.save();

  paymentOrder.status = PAYMENT_STATUS.REFUNDED;
  await paymentOrder.save();

  await Booking.updateOne({ _id: refund.bookingId }, { $set: { refundStatus: REFUND_STATUS.REFUNDED } });
  await Invoice.updateOne(
    { bookingId: refund.bookingId },
    { $set: { refundAdjustmentPaise: refund.amountPaise, paymentStatus: 'REFUNDED' } }
  );

  await LedgerEntry.create({
    entryRef: `LED-${generateToken(6).toUpperCase()}`,
    accountUserId: refund.customerId,
    accountRole: 'CUSTOMER',
    bookingId: refund.bookingId,
    paymentOrderId: refund.paymentOrderId,
    refundId: refund._id,
    entryType: 'REFUND',
    direction: 'DEBIT',
    amountPaise: refund.amountPaise,
    earningStatus: 'N/A',
    description: `Refund ${refund.refundRef} (${refund.triggerType})`,
  });

  await queueAndPublishOutbox({
    eventType: 'refund.status.updated',
    rooms: [`user:${refund.customerId}`, `booking:${refund.bookingId}`],
    payload: {
      refundId: String(refund._id),
      refundRef: refund.refundRef,
      status: refund.status,
      amountPaise: refund.amountPaise,
    },
  });

  await getNotificationAdapter().send({
    userId: refund.customerId,
    category: 'REFUND',
    title: 'Refund initiated',
    preview: `Refund ${refund.refundRef} of ₹${(refund.amountPaise / 100).toFixed(0)} processed to your demo payment method.`,
    linkRoute: `/customer/bookings/${refund.bookingId}`,
    referenceId: refund.refundRef,
  });

  return refund;
}

export async function recordPartnerEarnings({ booking, session = null }) {
  if (booking.assignedProviderId && booking.pricing.providerEarningPaise > 0) {
    const existing = await LedgerEntry.findOne({
      bookingId: booking._id,
      accountUserId: booking.assignedProviderId,
      entryType: 'SERVICE_EARNING',
    }).session(session);
    if (!existing) {
      await LedgerEntry.create(
        [
          {
            entryRef: `LED-${generateToken(6).toUpperCase()}`,
            accountUserId: booking.assignedProviderId,
            accountRole: 'PROVIDER',
            bookingId: booking._id,
            entryType: 'SERVICE_EARNING',
            direction: 'CREDIT',
            amountPaise: booking.pricing.providerEarningPaise,
            earningStatus: EARNINGS_STATUS.AVAILABLE,
            description: `Completed service earning for ${booking.bookingRef}`,
          },
        ],
        session ? { session } : {}
      );
      await queueAndPublishOutbox({
        eventType: 'earnings.updated',
        rooms: [`user:${booking.assignedProviderId}`, `provider:${booking.assignedProviderId}`],
        payload: { bookingId: String(booking._id), amountPaise: booking.pricing.providerEarningPaise },
        session,
      });
    }
  }

  const eqOrders = await EquipmentOrder.find({
    bookingId: booking._id,
    status: { $in: [EQUIPMENT_ORDER_STATUS.DELIVERED, EQUIPMENT_ORDER_STATUS.RETURNED, EQUIPMENT_ORDER_STATUS.COMPLETED] },
  }).session(session);

  for (const order of eqOrders) {
    const existing = await LedgerEntry.findOne({
      equipmentOrderId: order._id,
      accountUserId: order.vendorId,
      entryType: 'VENDOR_EQUIPMENT_EARNING',
    }).session(session);
    if (!existing) {
      await LedgerEntry.create(
        [
          {
            entryRef: `LED-${generateToken(6).toUpperCase()}`,
            accountUserId: order.vendorId,
            accountRole: 'VENDOR',
            bookingId: booking._id,
            equipmentOrderId: order._id,
            entryType: 'VENDOR_EQUIPMENT_EARNING',
            direction: 'CREDIT',
            amountPaise: order.vendorEarningPaise,
            earningStatus: order.status === EQUIPMENT_ORDER_STATUS.DAMAGE_REVIEW ? EARNINGS_STATUS.HELD : EARNINGS_STATUS.AVAILABLE,
            description: `Equipment order ${order.orderRef} earning`,
          },
        ],
        session ? { session } : {}
      );
    }
  }
}

export async function runSimulatedPayout({ partnerUserId, partnerRole, maskedDestination = 'XXXX-5678' }) {
  const availableEntries = await LedgerEntry.find({
    accountUserId: partnerUserId,
    earningStatus: EARNINGS_STATUS.AVAILABLE,
    direction: 'CREDIT',
  });

  const totalPaise = availableEntries.reduce((sum, e) => sum + e.amountPaise, 0);
  if (totalPaise <= 0) {
    throw new AppError('No available earnings ready for payout', 400, 'NO_AVAILABLE_BALANCE');
  }

  const payout = await Payout.create({
    payoutRef: `SET-${Date.now().toString().slice(-6)}-${generateToken(3).toUpperCase()}`,
    partnerUserId,
    partnerRole,
    amountPaise: totalPaise,
    status: 'PAID',
    maskedDestination,
    settlementRef: `DEMO-UTR-${generateToken(5).toUpperCase()}`,
    settledAt: new Date(),
  });

  await LedgerEntry.updateMany(
    { _id: { $in: availableEntries.map((e) => e._id) } },
    { $set: { earningStatus: EARNINGS_STATUS.PAID, payoutId: payout._id } }
  );

  await LedgerEntry.create({
    entryRef: `LED-${generateToken(6).toUpperCase()}`,
    accountUserId: partnerUserId,
    accountRole: partnerRole,
    payoutId: payout._id,
    entryType: 'SETTLEMENT',
    direction: 'DEBIT',
    amountPaise: totalPaise,
    earningStatus: EARNINGS_STATUS.PAID,
    description: `Simulated settlement ${payout.payoutRef}`,
  });

  return payout;
}

