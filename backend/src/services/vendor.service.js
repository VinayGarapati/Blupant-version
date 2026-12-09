import {
  APPROVAL_STATUS,
  EQUIPMENT_ORDER_STATUS,
  ROLES,
} from '../constants/enums.js';
import {
  DamageReport,
  Equipment,
  EquipmentConditionReport,
  EquipmentOrder,
  LedgerEntry,
  PartnerApplication,
  Payout,
  User,
  VendorProfile,
} from '../models/index.js';
import { generateToken, hmacOtp, normalizeIndianPhone, timingSafeHexEqual } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';
import { queueAndPublishOutbox } from './outbox.service.js';

export async function submitVendorOnboarding({ userId = null, payload }) {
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
      role: ROLES.VENDOR,
      approvalStatus: APPROVAL_STATUS.UNDER_REVIEW,
    });
  } else if (user) {
    if (user.role !== ROLES.VENDOR && user.approvalStatus !== APPROVAL_STATUS.NONE) {
      throw new AppError('Cannot change locked account role via onboarding', 403, 'ROLE_LOCKED');
    }
    user.name = payload.name;
    user.role = ROLES.VENDOR;
    user.approvalStatus = APPROVAL_STATUS.UNDER_REVIEW;
    await user.save();
  } else {
    throw new AppError('Phone number is required for vendor onboarding', 400, 'PHONE_REQUIRED');
  }

  const vendorProfile = await VendorProfile.findOneAndUpdate(
    { userId: user._id },
    {
      $set: {
        businessName: payload.businessName,
        gstNumber: payload.gstNumber || '',
        city: payload.city,
        addressLine: payload.addressLine,
        maskedBankAccount: payload.maskedBankAccount,
        upiHandle: payload.upiHandle,
      },
    },
    { upsert: true, new: true }
  );

  const application = await PartnerApplication.findOneAndUpdate(
    { userId: user._id },
    {
      $set: {
        targetRole: ROLES.VENDOR,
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

  return { user, vendorProfile, application };
}

export async function createVendorEquipment({ vendorId, payload }) {
  const sku = `EQ-${Date.now().toString().slice(-5)}-${generateToken(2).toUpperCase()}`;
  const defaultImages = {
    WHEELCHAIR: '/assets/equipment-wheelchair.svg',
    STRETCHER: '/assets/equipment-stretcher.svg',
    AMBULANCE: '/assets/equipment-ambulance.svg',
  };

  const eq = await Equipment.create({
    vendorId,
    sku,
    name: payload.name,
    category: payload.category,
    description: payload.description || '',
    imageUrl: payload.imageUrl || defaultImages[payload.category],
    priceUnit: payload.priceUnit,
    rentalPricePaise: payload.rentalPricePaise,
    depositEnabled: payload.depositEnabled,
    depositPaise: payload.depositEnabled ? payload.depositPaise : 0,
    totalQuantity: payload.totalQuantity,
    availableQuantity: payload.totalQuantity,
    isAvailable: payload.isAvailable,
  });

  await queueAndPublishOutbox({
    eventType: 'inventory.updated',
    rooms: [`vendor:${vendorId}`],
    payload: { equipmentId: String(eq._id), availableQuantity: eq.availableQuantity },
  });

  return eq;
}

export async function updateVendorEquipment({ vendorId, equipmentId, payload }) {
  const eq = await Equipment.findById(equipmentId);
  if (!eq) throw new AppError('Equipment not found', 404, 'EQUIPMENT_NOT_FOUND');
  if (String(eq.vendorId) !== String(vendorId)) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }

  if (payload.name !== undefined) eq.name = payload.name;
  if (payload.category !== undefined) eq.category = payload.category;
  if (payload.description !== undefined) eq.description = payload.description;
  if (payload.priceUnit !== undefined) eq.priceUnit = payload.priceUnit;
  if (payload.rentalPricePaise !== undefined) eq.rentalPricePaise = payload.rentalPricePaise;
  if (payload.depositEnabled !== undefined) eq.depositEnabled = payload.depositEnabled;
  if (payload.depositPaise !== undefined) eq.depositPaise = payload.depositPaise;
  if (payload.isAvailable !== undefined) eq.isAvailable = payload.isAvailable;
  if (payload.imageUrl !== undefined) eq.imageUrl = payload.imageUrl;

  if (payload.totalQuantity !== undefined) {
    const rentedCount = Math.max(0, eq.totalQuantity - eq.availableQuantity - eq.damagedUnits);
    eq.totalQuantity = payload.totalQuantity;
    eq.availableQuantity = Math.max(0, payload.totalQuantity - rentedCount - eq.damagedUnits);
  }

  await eq.save();
  await queueAndPublishOutbox({
    eventType: 'inventory.updated',
    rooms: [`vendor:${vendorId}`],
    payload: { equipmentId: String(eq._id), availableQuantity: eq.availableQuantity },
  });
  return eq;
}

export async function acceptEquipmentOrder({ vendorId, orderId }) {
  const order = await EquipmentOrder.findOneAndUpdate(
    { _id: orderId, vendorId, status: EQUIPMENT_ORDER_STATUS.REQUESTED },
    { $set: { status: EQUIPMENT_ORDER_STATUS.ACCEPTED } },
    { new: true }
  );
  if (!order) throw new AppError('Pending equipment order not found', 404, 'ORDER_NOT_FOUND');

  await queueAndPublishOutbox({
    eventType: 'equipment.status.updated',
    rooms: [`order:${order._id}`, `booking:${order.bookingId}`, `user:${order.customerId}`],
    payload: { orderId: String(order._id), status: order.status },
  });
  return order;
}

export async function rejectEquipmentOrder({ vendorId, orderId }) {
  const order = await EquipmentOrder.findOneAndUpdate(
    { _id: orderId, vendorId, status: EQUIPMENT_ORDER_STATUS.REQUESTED },
    { $set: { status: EQUIPMENT_ORDER_STATUS.CANCELLED } },
    { new: true }
  );
  if (!order) throw new AppError('Pending equipment order not found', 404, 'ORDER_NOT_FOUND');

  await Equipment.updateOne(
    { _id: order.equipmentId },
    { $inc: { availableQuantity: order.quantity } }
  );

  await queueAndPublishOutbox({
    eventType: 'equipment.status.updated',
    rooms: [`order:${order._id}`, `booking:${order.bookingId}`, `user:${order.customerId}`],
    payload: { orderId: String(order._id), status: order.status },
  });
  return order;
}

export async function dispatchEquipmentOrder({ vendorId, orderId }) {
  const order = await EquipmentOrder.findOneAndUpdate(
    { _id: orderId, vendorId, status: EQUIPMENT_ORDER_STATUS.ACCEPTED },
    { $set: { status: EQUIPMENT_ORDER_STATUS.OUT_FOR_DELIVERY, dispatchedAt: new Date() } },
    { new: true }
  );
  if (!order) throw new AppError('Accepted equipment order not found', 404, 'ORDER_NOT_FOUND');

  await queueAndPublishOutbox({
    eventType: 'equipment.status.updated',
    rooms: [`order:${order._id}`, `booking:${order.bookingId}`, `user:${order.customerId}`],
    payload: { orderId: String(order._id), status: order.status },
  });
  return order;
}

export async function arriveEquipmentOrder({ vendorId, orderId }) {
  const order = await EquipmentOrder.findOneAndUpdate(
    {
      _id: orderId,
      vendorId,
      status: { $in: [EQUIPMENT_ORDER_STATUS.ACCEPTED, EQUIPMENT_ORDER_STATUS.OUT_FOR_DELIVERY] },
    },
    { $set: { status: EQUIPMENT_ORDER_STATUS.AWAITING_HANDOVER } },
    { new: true }
  );
  if (!order) throw new AppError('Dispatched equipment order not found', 404, 'ORDER_NOT_FOUND');

  await queueAndPublishOutbox({
    eventType: 'equipment.status.updated',
    rooms: [`order:${order._id}`, `booking:${order.bookingId}`, `user:${order.customerId}`],
    payload: { orderId: String(order._id), status: order.status },
  });
  return order;
}

export async function verifyHandoverOtp({ vendorId, orderId, otp }) {
  const order = await EquipmentOrder.findById(orderId);
  if (!order) throw new AppError('Equipment order not found', 404, 'ORDER_NOT_FOUND');
  if (String(order.vendorId) !== String(vendorId)) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }
  if (![EQUIPMENT_ORDER_STATUS.OUT_FOR_DELIVERY, EQUIPMENT_ORDER_STATUS.AWAITING_HANDOVER].includes(order.status)) {
    throw new AppError('Order is not awaiting handover verification', 400, 'INVALID_ORDER_STATE');
  }

  const candidateHash = hmacOtp(order.orderRef, 'HANDOVER', otp);
  if (!timingSafeHexEqual(candidateHash, order.handoverOtpHash)) {
    throw new AppError('Invalid handover OTP code', 400, 'INVALID_HANDOVER_OTP');
  }

  order.status = EQUIPMENT_ORDER_STATUS.DELIVERED;
  order.handoverVerifiedAt = new Date();
  order.deliveredAt = new Date();
  await order.save();

  await queueAndPublishOutbox({
    eventType: 'equipment.status.updated',
    rooms: [`order:${order._id}`, `booking:${order.bookingId}`, `user:${order.customerId}`],
    payload: { orderId: String(order._id), status: order.status },
  });
  return order;
}

export async function collectEquipmentOrder({ vendorId, orderId }) {
  const order = await EquipmentOrder.findOneAndUpdate(
    {
      _id: orderId,
      vendorId,
      status: { $in: [EQUIPMENT_ORDER_STATUS.DELIVERED, EQUIPMENT_ORDER_STATUS.COLLECTION_PENDING, EQUIPMENT_ORDER_STATUS.COLLECTING] },
    },
    { $set: { status: EQUIPMENT_ORDER_STATUS.COLLECTING, collectedAt: new Date() } },
    { new: true }
  );
  if (!order) throw new AppError('Order not ready for collection', 404, 'ORDER_NOT_FOUND');

  await queueAndPublishOutbox({
    eventType: 'equipment.status.updated',
    rooms: [`order:${order._id}`, `booking:${order.bookingId}`, `user:${order.customerId}`],
    payload: { orderId: String(order._id), status: order.status },
  });
  return order;
}

export async function recordConditionInspection({ vendorId, orderId, stage, condition, notes = '', photoAttachmentId = null }) {
  const order = await EquipmentOrder.findById(orderId);
  if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
  if (String(order.vendorId) !== String(vendorId)) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }

  const report = await EquipmentConditionReport.create({
    orderId: order._id,
    equipmentId: order.equipmentId,
    vendorId,
    stage,
    condition,
    notes,
    photoAttachmentId,
  });

  if (stage === 'RETURN' && condition !== 'DAMAGED') {
    order.status = EQUIPMENT_ORDER_STATUS.RETURNED;
    order.returnedAt = new Date();
    await order.save();

    // Only restore availableQuantity when NOT damaged!
    await Equipment.updateOne(
      { _id: order.equipmentId },
      { $inc: { availableQuantity: order.quantity } }
    );
    await queueAndPublishOutbox({
      eventType: 'inventory.updated',
      rooms: [`vendor:${vendorId}`],
      payload: { equipmentId: String(order.equipmentId), restoredQuantity: order.quantity },
    });
  } else if (stage === 'RETURN' && condition === 'DAMAGED') {
    order.status = EQUIPMENT_ORDER_STATUS.DAMAGE_REVIEW;
    await order.save();
  }

  await queueAndPublishOutbox({
    eventType: 'equipment.status.updated',
    rooms: [`order:${order._id}`, `booking:${order.bookingId}`, `user:${order.customerId}`],
    payload: { orderId: String(order._id), status: order.status },
  });

  return { report, order };
}

export async function submitDamageReport({ vendorId, orderId, payload }) {
  const order = await EquipmentOrder.findById(orderId);
  if (!order) throw new AppError('Order not found', 404, 'ORDER_NOT_FOUND');
  if (String(order.vendorId) !== String(vendorId)) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }

  // Do NOT auto-make damaged equipment available and do NOT auto-deduct deposits!
  order.status = EQUIPMENT_ORDER_STATUS.DAMAGE_REVIEW;
  await order.save();

  await Equipment.updateOne(
    { _id: order.equipmentId },
    { $inc: { damagedUnits: order.quantity } }
  );

  const damage = await DamageReport.findOneAndUpdate(
    { orderId: order._id },
    {
      $set: {
        equipmentId: order.equipmentId,
        vendorId,
        severity: payload.severity,
        description: payload.description,
        proposedChargePaise: payload.proposedChargePaise || 0,
        evidenceAttachmentIds: payload.evidenceAttachmentIds || [],
        reviewStatus: 'UNDER_REVIEW',
      },
    },
    { upsert: true, new: true }
  );

  // Hold any vendor earning on this order while damage review is active
  await LedgerEntry.updateMany(
    { equipmentOrderId: order._id, accountUserId: vendorId, entryType: 'VENDOR_EQUIPMENT_EARNING' },
    { $set: { earningStatus: 'HELD' } }
  );

  await queueAndPublishOutbox({
    eventType: 'equipment.status.updated',
    rooms: [`order:${order._id}`, `booking:${order.bookingId}`, `user:${order.customerId}`, 'staff:crm'],
    payload: { orderId: String(order._id), status: order.status, damageReportId: String(damage._id) },
  });

  return { damage, order };
}

export async function getVendorEarningsSummary(vendorId) {
  const entries = await LedgerEntry.find({
    accountUserId: vendorId,
    accountRole: 'VENDOR',
    entryType: 'VENDOR_EQUIPMENT_EARNING',
  })
    .sort({ createdAt: -1 })
    .lean();

  const payouts = await Payout.find({ partnerUserId: vendorId })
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

