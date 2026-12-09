import express from 'express';
import { STAFF_PERMISSIONS } from '../constants/enums.js';
import { env } from '../config/env.js';
import { authenticate, requireStaffPermission } from '../middleware/auth.js';
import { validate, validateObjectIdParam } from '../middleware/validate.js';
import {
  Booking,
  DamageReport,
  Equipment,
  EquipmentOrder,
  PartnerApplication,
  Refund,
  SupportTicket,
} from '../models/index.js';
import { getOtpAdapter } from '../integrations/otp/otp.adapter.js';
import {
  approvePartnerApplication,
  runDemoSimulationAction,
} from '../services/demo.service.js';
import { approveOrRejectRefund, initiateRefund } from '../services/payment.service.js';
import { handleCrmWebhookUpdate } from '../services/communication.service.js';
import { normalizeIndianPhone } from '../utils/crypto.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/errors.js';
import { crmUpdateTicketSchema } from '../validators/schemas.js';

const router = express.Router();

// Internal Staff CRM routes (strictly blocked for ordinary users)
router.get(
  '/crm/tickets',
  authenticate,
  requireStaffPermission(STAFF_PERMISSIONS.CRM_SUPPORT),
  asyncHandler(async (req, res) => {
    const { status } = req.query;
    const filter = status ? { status: String(status).toUpperCase() } : {};
    const tickets = await SupportTicket.find(filter)
      .populate('userId', 'name role')
      .populate('bookingId', 'bookingRef serviceCode status pricing')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return sendSuccess(res, tickets);
  })
);

router.patch(
  '/crm/tickets/:id',
  authenticate,
  requireStaffPermission(STAFF_PERMISSIONS.CRM_SUPPORT),
  validateObjectIdParam('id'),
  validate(crmUpdateTicketSchema),
  asyncHandler(async (req, res) => {
    const ticket = await SupportTicket.findById(req.params.id);
    if (!ticket) throw new AppError('Ticket not found', 404, 'TICKET_NOT_FOUND');
    const updated = await handleCrmWebhookUpdate({
      ticketRef: ticket.ticketRef,
      status: req.body.status,
      staffNotes: req.body.staffNotes,
      agentMessage: req.body.agentMessage,
    });
    return sendSuccess(res, updated, 'CRM ticket updated');
  })
);

router.get(
  '/crm/refunds',
  authenticate,
  requireStaffPermission(STAFF_PERMISSIONS.REFUND_MAKER, STAFF_PERMISSIONS.REFUND_CHECKER, STAFF_PERMISSIONS.CRM_SUPPORT),
  asyncHandler(async (_req, res) => {
    const refunds = await Refund.find()
      .populate('bookingId', 'bookingRef serviceCode status')
      .populate('customerId', 'name')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return sendSuccess(res, refunds);
  })
);

router.post(
  '/crm/refunds',
  authenticate,
  requireStaffPermission(STAFF_PERMISSIONS.REFUND_MAKER),
  asyncHandler(async (req, res) => {
    const { bookingId, amountPaise, reason } = req.body;
    const booking = await Booking.findById(bookingId);
    if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
    const refund = await initiateRefund({
      booking,
      amountPaise: Number(amountPaise) || booking.pricing.totalPaise,
      reason: reason || 'Manual CRM dispute refund',
      triggerType: 'DISPUTE_MANUAL',
      requestedByUserId: req.user._id,
      autoApprove: false,
    });
    return sendSuccess(res, refund, 'Manual refund request created (awaiting checker approval)', 201);
  })
);

router.post(
  '/crm/refunds/:id/decision',
  authenticate,
  requireStaffPermission(STAFF_PERMISSIONS.REFUND_CHECKER),
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const refund = await approveOrRejectRefund({
      refundId: req.params.id,
      approverUserId: req.user._id,
      approve: Boolean(req.body.approve),
      notes: req.body.notes || '',
    });
    return sendSuccess(res, refund, 'Refund decision recorded');
  })
);

router.get(
  '/crm/applications',
  authenticate,
  requireStaffPermission(STAFF_PERMISSIONS.PARTNER_APPROVAL),
  asyncHandler(async (_req, res) => {
    const apps = await PartnerApplication.find()
      .populate('userId', 'name phone role providerSubtype approvalStatus')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return sendSuccess(res, apps);
  })
);

router.post(
  '/crm/applications/:id/decision',
  authenticate,
  requireStaffPermission(STAFF_PERMISSIONS.PARTNER_APPROVAL),
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const app = await approvePartnerApplication({
      applicationId: req.params.id,
      staffUserId: req.user._id,
      status: req.body.status,
      reviewerNotes: req.body.reviewerNotes || '',
    });
    return sendSuccess(res, app, 'Partner application updated');
  })
);

router.get(
  '/crm/damage-reports',
  authenticate,
  requireStaffPermission(STAFF_PERMISSIONS.CRM_SUPPORT),
  asyncHandler(async (_req, res) => {
    const reports = await DamageReport.find()
      .populate('orderId', 'orderRef equipmentName status')
      .populate('vendorId', 'name')
      .sort({ createdAt: -1 })
      .lean();
    return sendSuccess(res, reports);
  })
);

router.post(
  '/crm/damage-reports/:id/decision',
  authenticate,
  requireStaffPermission(STAFF_PERMISSIONS.CRM_SUPPORT),
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const report = await DamageReport.findById(req.params.id);
    if (!report) throw new AppError('Damage report not found', 404, 'NOT_FOUND');
    report.reviewStatus = req.body.reviewStatus || 'RESOLVED';
    report.reviewedBy = req.user._id;
    report.reviewNotes = req.body.reviewNotes || '';
    await report.save();

    if (req.body.restoreEquipmentAvailability) {
      const ord = await EquipmentOrder.findById(report.orderId);
      if (ord) {
        ord.status = 'COMPLETED';
        await ord.save();
        await Equipment.updateOne(
          { _id: ord.equipmentId },
          { $inc: { availableQuantity: ord.quantity, damagedUnits: -ord.quantity } }
        );
      }
    }
    return sendSuccess(res, report, 'Damage review updated');
  })
);

// Demo-only endpoints (strictly disabled when DEMO_MODE is false)
function ensureDemoMode(_req, _res, next) {
  if (!env.demoMode) {
    return next(new AppError('Demo endpoints are disabled in production mode', 404, 'DEMO_DISABLED'));
  }
  return next();
}

router.get(
  '/demo/otp-preview',
  ensureDemoMode,
  asyncHandler(async (req, res) => {
    const phone = normalizeIndianPhone(req.query.phone);
    const purpose = String(req.query.purpose || 'LOGIN');
    const data = getOtpAdapter().getDemoOtp(phone, purpose);
    return sendSuccess(res, data ? { ...data, demoOnly: true } : null);
  })
);

router.post(
  '/demo/actions',
  ensureDemoMode,
  authenticate,
  requireStaffPermission(STAFF_PERMISSIONS.DEMO_OPERATOR),
  asyncHandler(async (req, res) => {
    const { action, payload } = req.body;
    const result = await runDemoSimulationAction({
      action,
      payload,
      staffUser: req.user,
    });
    return sendSuccess(res, result, `Demo action ${action} executed`);
  })
);

export default router;

