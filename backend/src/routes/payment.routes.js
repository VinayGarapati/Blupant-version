import express from 'express';
import { ROLES } from '../constants/enums.js';
import { getPaymentAdapter, MockPaymentAdapter, RazorpayTestAdapter } from '../integrations/payment/payment.adapter.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { idempotencyMiddleware } from '../middleware/idempotency.js';
import { validate, validateObjectIdParam } from '../middleware/validate.js';
import { PaymentOrder, Refund } from '../models/index.js';
import {
  confirmPaymentFromVerifiedEvent,
  createPaymentOrder,
  verifyClientPaymentAndTriggerWebhook,
} from '../services/payment.service.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/errors.js';
import { createPaymentOrderSchema, verifyPaymentSchema } from '../validators/schemas.js';

const router = express.Router();

router.post(
  '/payments/create-order',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  idempotencyMiddleware(),
  validate(createPaymentOrderSchema),
  asyncHandler(async (req, res) => {
    const result = await createPaymentOrder({
      userId: req.user.id,
      bookingId: req.body.bookingId,
      paymentMethod: req.body.paymentMethod,
      maskedInstrument: req.body.maskedInstrument,
      idempotencyKey: req.headers['idempotency-key'],
    });
    return sendSuccess(res, result, 'Payment order created', 201);
  })
);

router.post(
  '/payments/verify',
  authenticate,
  requireRole(ROLES.CUSTOMER),
  idempotencyMiddleware(),
  validate(verifyPaymentSchema),
  asyncHandler(async (req, res) => {
    const result = await verifyClientPaymentAndTriggerWebhook({
      userId: req.user.id,
      ...req.body,
    });
    return sendSuccess(res, result, 'Payment state reconciled');
  })
);

router.get(
  '/payments/:id/status',
  authenticate,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const order = await PaymentOrder.findById(req.params.id).lean();
    if (!order) throw new AppError('Payment order not found', 404, 'PAYMENT_ORDER_NOT_FOUND');
    if (String(order.customerId) !== req.user.id && !req.user.isInternalStaff) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }
    return sendSuccess(res, order);
  })
);

router.post(
  '/payments/webhooks/mock',
  asyncHandler(async (req, res) => {
    const signature = req.headers['x-blupant-signature'];
    const rawBody = req.rawBody || JSON.stringify(req.body);
    const adapter = new MockPaymentAdapter();
    if (!adapter.verifyWebhookSignature(rawBody, signature)) {
      throw new AppError('Invalid mock webhook signature', 401, 'INVALID_WEBHOOK_SIGNATURE');
    }
    const { orderRef, providerTxnId, amountPaise, currency = 'INR', eventId } = req.body;
    const paymentOrder = await PaymentOrder.findOne({ orderRef });
    if (!paymentOrder) throw new AppError('Payment order not found', 404, 'PAYMENT_ORDER_NOT_FOUND');

    const result = await confirmPaymentFromVerifiedEvent({
      paymentOrder,
      providerTxnId,
      amountPaise,
      currency,
      source: 'MOCK_WEBHOOK',
      eventKey: eventId || `mock_${orderRef}_${providerTxnId}`,
      signatureVerified: true,
      rawPayload: req.body,
    });
    return sendSuccess(res, result, 'Mock webhook processed');
  })
);

router.post(
  '/payments/webhooks/razorpay',
  asyncHandler(async (req, res) => {
    const signature = req.headers['x-razorpay-signature'];
    const rawBody = req.rawBody || JSON.stringify(req.body);
    const adapter = getPaymentAdapter();
    if (!(adapter instanceof RazorpayTestAdapter)) {
      throw new AppError('Razorpay Test Mode not configured', 400, 'RAZORPAY_NOT_CONFIGURED');
    }
    if (!adapter.verifyWebhookSignature(rawBody, signature)) {
      throw new AppError('Invalid Razorpay webhook signature', 401, 'INVALID_WEBHOOK_SIGNATURE');
    }
    const entity = req.body?.payload?.payment?.entity;
    if (!entity) return sendSuccess(res, { ignored: true });

    const paymentOrder = await PaymentOrder.findOne({ providerOrderId: entity.order_id });
    if (!paymentOrder) return sendSuccess(res, { ignored: true });

    const result = await confirmPaymentFromVerifiedEvent({
      paymentOrder,
      providerTxnId: entity.id,
      amountPaise: entity.amount,
      currency: entity.currency || 'INR',
      source: 'RAZORPAY_WEBHOOK',
      eventKey: `rzp_wh_${entity.id}`,
      signatureVerified: true,
      rawPayload: req.body,
    });
    return sendSuccess(res, result, 'Razorpay webhook processed');
  })
);

router.get(
  '/refunds/:id',
  authenticate,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const refund = await Refund.findById(req.params.id).lean();
    if (!refund) throw new AppError('Refund not found', 404, 'REFUND_NOT_FOUND');
    if (String(refund.customerId) !== req.user.id && !req.user.isInternalStaff) {
      throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }
    return sendSuccess(res, refund);
  })
);

export default router;

