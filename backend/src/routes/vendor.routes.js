import express from 'express';
import { ROLES } from '../constants/enums.js';
import { authenticate, requireApprovedPartner, requireRole } from '../middleware/auth.js';
import { validate, validateObjectIdParam } from '../middleware/validate.js';
import {
  Equipment,
  EquipmentOrder,
  PartnerApplication,
  Payout,
  User,
  VendorProfile,
} from '../models/index.js';
import {
  acceptEquipmentOrder,
  arriveEquipmentOrder,
  collectEquipmentOrder,
  createVendorEquipment,
  dispatchEquipmentOrder,
  getVendorEarningsSummary,
  recordConditionInspection,
  rejectEquipmentOrder,
  submitDamageReport,
  submitVendorOnboarding,
  updateVendorEquipment,
  verifyHandoverOtp,
} from '../services/vendor.service.js';
import { runSimulatedPayout } from '../services/payment.service.js';
import { asyncHandler, sendSuccess } from '../utils/errors.js';
import {
  conditionSchema,
  damageReportSchema,
  equipmentCreateSchema,
  equipmentUpdateSchema,
  vendorOnboardingSchema,
  verifyHandoverSchema,
} from '../validators/schemas.js';

const router = express.Router();

router.post(
  '/vendors/onboarding',
  validate(vendorOnboardingSchema),
  asyncHandler(async (req, res) => {
    const result = await submitVendorOnboarding({
      userId: req.user?.id || null,
      payload: req.body,
    });
    return sendSuccess(
      res,
      {
        application: result.application,
        approvalStatus: result.user.approvalStatus,
      },
      'Vendor application submitted for review',
      201
    );
  })
);

router.get(
  '/vendors/me',
  authenticate,
  requireRole(ROLES.VENDOR),
  asyncHandler(async (req, res) => {
    const [user, profile, application, equipmentCount] = await Promise.all([
      User.findById(req.user.id).select('-passwordHash').lean(),
      VendorProfile.findOne({ userId: req.user.id }).lean(),
      PartnerApplication.findOne({ userId: req.user.id }).lean(),
      Equipment.countDocuments({ vendorId: req.user.id }),
    ]);
    return sendSuccess(res, { user, profile, application, equipmentCount });
  })
);

router.get(
  '/vendors/me/equipment',
  authenticate,
  requireRole(ROLES.VENDOR),
  requireApprovedPartner,
  asyncHandler(async (req, res) => {
    const { category, q } = req.query;
    const filter = { vendorId: req.user.id };
    if (category && category !== 'ALL') filter.category = String(category).toUpperCase();
    if (q) filter.name = { $regex: String(q).trim().slice(0, 60), $options: 'i' };
    const items = await Equipment.find(filter).sort({ createdAt: -1 }).lean();
    return sendSuccess(res, items);
  })
);

router.post(
  '/vendors/me/equipment',
  authenticate,
  requireRole(ROLES.VENDOR),
  requireApprovedPartner,
  validate(equipmentCreateSchema),
  asyncHandler(async (req, res) => {
    const item = await createVendorEquipment({ vendorId: req.user.id, payload: req.body });
    return sendSuccess(res, item, 'Equipment added', 201);
  })
);

router.patch(
  '/equipment/:id',
  authenticate,
  requireRole(ROLES.VENDOR),
  requireApprovedPartner,
  validateObjectIdParam('id'),
  validate(equipmentUpdateSchema),
  asyncHandler(async (req, res) => {
    const item = await updateVendorEquipment({
      vendorId: req.user.id,
      equipmentId: req.params.id,
      payload: req.body,
    });
    return sendSuccess(res, item, 'Equipment updated');
  })
);

router.get(
  '/vendors/me/orders',
  authenticate,
  requireRole(ROLES.VENDOR),
  requireApprovedPartner,
  asyncHandler(async (req, res) => {
    const { status } = req.query;
    const filter = { vendorId: req.user.id };
    if (status) filter.status = String(status).toUpperCase();
    const orders = await EquipmentOrder.find(filter)
      .populate('bookingId', 'bookingRef status scheduledStartAt')
      .populate('customerId', 'name')
      .sort({ createdAt: -1 })
      .lean();
    return sendSuccess(res, orders);
  })
);

router.post(
  '/equipment-orders/:id/accept',
  authenticate,
  requireRole(ROLES.VENDOR),
  requireApprovedPartner,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const order = await acceptEquipmentOrder({ vendorId: req.user.id, orderId: req.params.id });
    return sendSuccess(res, order, 'Equipment order accepted');
  })
);

router.post(
  '/equipment-orders/:id/reject',
  authenticate,
  requireRole(ROLES.VENDOR),
  requireApprovedPartner,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const order = await rejectEquipmentOrder({ vendorId: req.user.id, orderId: req.params.id });
    return sendSuccess(res, order, 'Equipment order rejected');
  })
);

router.post(
  '/equipment-orders/:id/dispatch',
  authenticate,
  requireRole(ROLES.VENDOR),
  requireApprovedPartner,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const order = await dispatchEquipmentOrder({ vendorId: req.user.id, orderId: req.params.id });
    return sendSuccess(res, order, 'Order dispatched');
  })
);

router.post(
  '/equipment-orders/:id/arrive',
  authenticate,
  requireRole(ROLES.VENDOR),
  requireApprovedPartner,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const order = await arriveEquipmentOrder({ vendorId: req.user.id, orderId: req.params.id });
    return sendSuccess(res, order, 'Arrived at delivery location');
  })
);

router.post(
  '/equipment-orders/:id/verify-handover',
  authenticate,
  requireRole(ROLES.VENDOR),
  requireApprovedPartner,
  validateObjectIdParam('id'),
  validate(verifyHandoverSchema),
  asyncHandler(async (req, res) => {
    const order = await verifyHandoverOtp({
      vendorId: req.user.id,
      orderId: req.params.id,
      otp: req.body.otp,
    });
    return sendSuccess(res, order, 'Handover verified; equipment delivered');
  })
);

router.post(
  '/equipment-orders/:id/collect',
  authenticate,
  requireRole(ROLES.VENDOR),
  requireApprovedPartner,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const order = await collectEquipmentOrder({ vendorId: req.user.id, orderId: req.params.id });
    return sendSuccess(res, order, 'Equipment collection started');
  })
);

router.post(
  '/equipment-orders/:id/condition',
  authenticate,
  requireRole(ROLES.VENDOR),
  requireApprovedPartner,
  validateObjectIdParam('id'),
  validate(conditionSchema),
  asyncHandler(async (req, res) => {
    const result = await recordConditionInspection({
      vendorId: req.user.id,
      orderId: req.params.id,
      ...req.body,
    });
    return sendSuccess(res, result, 'Condition report recorded');
  })
);

router.post(
  '/equipment-orders/:id/damage-report',
  authenticate,
  requireRole(ROLES.VENDOR),
  requireApprovedPartner,
  validateObjectIdParam('id'),
  validate(damageReportSchema),
  asyncHandler(async (req, res) => {
    const result = await submitDamageReport({
      vendorId: req.user.id,
      orderId: req.params.id,
      payload: req.body,
    });
    return sendSuccess(res, result, 'Damage report submitted for review', 201);
  })
);

router.get(
  '/vendors/me/earnings',
  authenticate,
  requireRole(ROLES.VENDOR),
  requireApprovedPartner,
  asyncHandler(async (req, res) => {
    const summary = await getVendorEarningsSummary(req.user.id);
    return sendSuccess(res, summary);
  })
);

router.get(
  '/vendors/me/payouts',
  authenticate,
  requireRole(ROLES.VENDOR),
  requireApprovedPartner,
  asyncHandler(async (req, res) => {
    const payouts = await Payout.find({ partnerUserId: req.user.id }).sort({ createdAt: -1 }).lean();
    return sendSuccess(res, payouts);
  })
);

router.post(
  '/vendors/me/payouts/request',
  authenticate,
  requireRole(ROLES.VENDOR),
  requireApprovedPartner,
  asyncHandler(async (req, res) => {
    const profile = await VendorProfile.findOne({ userId: req.user.id }).lean();
    const payout = await runSimulatedPayout({
      partnerUserId: req.user.id,
      partnerRole: ROLES.VENDOR,
      maskedDestination: profile?.maskedBankAccount || 'XXXX-9012',
    });
    return sendSuccess(res, payout, 'Simulated payout settled', 201);
  })
);

export default router;

