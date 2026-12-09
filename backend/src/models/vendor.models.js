import mongoose from 'mongoose';
import {
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_ORDER_STATUS,
} from '../constants/enums.js';

const { Schema } = mongoose;

const equipmentSchema = new Schema(
  {
    vendorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    sku: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: Object.values(EQUIPMENT_CATEGORIES),
      required: true,
      index: true,
    },
    description: { type: String, default: '' },
    imageUrl: { type: String, default: '/assets/equipment-wheelchair.svg' },
    priceUnit: { type: String, enum: ['PER_HOUR', 'PER_DAY', 'PER_TRIP'], default: 'PER_DAY' },
    rentalPricePaise: { type: Number, required: true, min: 0 },
    depositEnabled: { type: Boolean, default: false },
    depositPaise: { type: Number, default: 0 },
    totalQuantity: { type: Number, required: true, min: 0 },
    availableQuantity: { type: Number, required: true, min: 0 },
    isAvailable: { type: Boolean, default: true, index: true },
    damagedUnits: { type: Number, default: 0 },
    city: { type: String, default: 'Hyderabad' },
  },
  { timestamps: true }
);

equipmentSchema.index({ category: 1, isAvailable: 1, availableQuantity: 1 });

const equipmentReservationSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    equipmentId: { type: Schema.Types.ObjectId, ref: 'Equipment', required: true, index: true },
    vendorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    quantity: { type: Number, required: true, min: 1 },
    durationUnits: { type: Number, required: true, min: 1, default: 1 },
    unitPricePaise: { type: Number, required: true },
    depositPaise: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['RESERVED', 'CONFIRMED', 'RELEASED', 'CANCELLED'],
      default: 'RESERVED',
    },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);

const equipmentOrderSchema = new Schema(
  {
    orderRef: { type: String, required: true, unique: true, index: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    vendorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    equipmentId: { type: Schema.Types.ObjectId, ref: 'Equipment', required: true },
    equipmentName: { type: String, required: true },
    category: { type: String, enum: Object.values(EQUIPMENT_CATEGORIES), required: true },
    quantity: { type: Number, required: true, min: 1 },
    durationUnits: { type: Number, default: 1 },
    rentalAmountPaise: { type: Number, required: true },
    depositPaise: { type: Number, default: 0 },
    vendorEarningPaise: { type: Number, required: true },
    status: {
      type: String,
      enum: Object.values(EQUIPMENT_ORDER_STATUS),
      default: EQUIPMENT_ORDER_STATUS.REQUESTED,
      index: true,
    },
    deliveryAddress: {
      line1: String,
      area: String,
      city: String,
      coordinates: { type: [Number], default: [78.4071, 17.4326] },
    },
    handoverOtpDemo: { type: String, select: false },
    handoverOtpHash: { type: String, default: '' },
    handoverVerifiedAt: { type: Date, default: null },
    dispatchedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    collectionRequestedAt: { type: Date, default: null },
    collectedAt: { type: Date, default: null },
    returnedAt: { type: Date, default: null },
    vendorLocationCoordinates: { type: [Number], default: [78.4483, 17.4156] },
    etaMinutes: { type: Number, default: 18 },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true }
);

equipmentOrderSchema.index({ vendorId: 1, status: 1, createdAt: -1 });

const equipmentConditionReportSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'EquipmentOrder', required: true, index: true },
    equipmentId: { type: Schema.Types.ObjectId, ref: 'Equipment', required: true },
    vendorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    stage: { type: String, enum: ['HANDOVER', 'RETURN'], required: true },
    condition: { type: String, enum: ['OK', 'MINOR_WEAR', 'DAMAGED'], required: true },
    notes: { type: String, default: '' },
    photoAttachmentId: { type: Schema.Types.ObjectId, ref: 'Attachment', default: null },
  },
  { timestamps: true }
);

const damageReportSchema = new Schema(
  {
    orderId: { type: Schema.Types.ObjectId, ref: 'EquipmentOrder', required: true, unique: true },
    equipmentId: { type: Schema.Types.ObjectId, ref: 'Equipment', required: true },
    vendorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    severity: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'], default: 'MEDIUM' },
    description: { type: String, required: true },
    evidenceAttachmentIds: [{ type: Schema.Types.ObjectId, ref: 'Attachment' }],
    reviewStatus: {
      type: String,
      enum: ['UNDER_REVIEW', 'APPROVED_DEDUCTION', 'REJECTED', 'RESOLVED'],
      default: 'UNDER_REVIEW',
    },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    reviewNotes: { type: String, default: '' },
    proposedChargePaise: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Equipment = mongoose.model('Equipment', equipmentSchema);
export const EquipmentReservation = mongoose.model('EquipmentReservation', equipmentReservationSchema);
export const EquipmentOrder = mongoose.model('EquipmentOrder', equipmentOrderSchema);
export const EquipmentConditionReport = mongoose.model('EquipmentConditionReport', equipmentConditionReportSchema);
export const DamageReport = mongoose.model('DamageReport', damageReportSchema);

