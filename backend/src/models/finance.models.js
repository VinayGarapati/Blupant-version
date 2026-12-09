import mongoose from 'mongoose';
import {
  EARNINGS_STATUS,
  PAYMENT_STATUS,
  REFUND_STATUS,
} from '../constants/enums.js';

const { Schema } = mongoose;

const paymentOrderSchema = new Schema(
  {
    orderRef: { type: String, required: true, unique: true, index: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    providerGateway: { type: String, enum: ['MOCK', 'RAZORPAY_TEST'], default: 'MOCK' },
    providerOrderId: { type: String, default: null },
    amountPaise: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    paymentMethod: {
      type: String,
      enum: ['UPI', 'CARD', 'NETBANKING', 'WALLET'],
      default: 'UPI',
    },
    paymentTokenRef: { type: String, required: true },
    maskedInstrument: { type: String, default: 'demo@upi' },
    status: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.CREATED,
      index: true,
    },
    idempotencyKey: { type: String, required: true, unique: true },
    paidAt: { type: Date, default: null },
    failureReason: { type: String, default: '' },
  },
  { timestamps: true }
);

const paymentTransactionSchema = new Schema(
  {
    paymentOrderId: { type: Schema.Types.ObjectId, ref: 'PaymentOrder', required: true, index: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
    providerTxnId: { type: String, required: true, unique: true },
    amountPaise: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    status: { type: String, enum: Object.values(PAYMENT_STATUS), required: true },
    paymentMethod: { type: String, default: 'UPI' },
    paymentTokenRef: { type: String, default: '' },
    rawSummary: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

const paymentEventSchema = new Schema(
  {
    paymentOrderId: { type: Schema.Types.ObjectId, ref: 'PaymentOrder', default: null },
    eventKey: { type: String, required: true, unique: true },
    eventType: { type: String, required: true },
    source: { type: String, enum: ['API', 'MOCK_WEBHOOK', 'RAZORPAY_WEBHOOK'], required: true },
    signatureVerified: { type: Boolean, default: false },
    payload: { type: Schema.Types.Mixed, default: {} },
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const refundSchema = new Schema(
  {
    refundRef: { type: String, required: true, unique: true, index: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    paymentOrderId: { type: Schema.Types.ObjectId, ref: 'PaymentOrder', required: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    amountPaise: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true },
    triggerType: {
      type: String,
      enum: ['NO_PROVIDER_FOUND', 'PROVIDER_CANCELLED', 'CUSTOMER_CANCELLED', 'DISPUTE_MANUAL'],
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(REFUND_STATUS),
      default: REFUND_STATUS.REQUESTED,
      index: true,
    },
    maskedDestination: { type: String, default: 'Original payment method (demo)' },
    requestedByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    approvedByUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    approvalNotes: { type: String, default: '' },
    providerRefundId: { type: String, default: null },
    expectedEtaText: { type: String, default: 'Simulated instant/demo confirmation' },
    processedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

const ledgerEntrySchema = new Schema(
  {
    entryRef: { type: String, required: true, unique: true },
    accountUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    accountRole: { type: String, enum: ['CUSTOMER', 'PROVIDER', 'VENDOR', 'PLATFORM'], required: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', default: null, index: true },
    equipmentOrderId: { type: Schema.Types.ObjectId, ref: 'EquipmentOrder', default: null },
    paymentOrderId: { type: Schema.Types.ObjectId, ref: 'PaymentOrder', default: null },
    refundId: { type: Schema.Types.ObjectId, ref: 'Refund', default: null },
    payoutId: { type: Schema.Types.ObjectId, ref: 'Payout', default: null },
    entryType: {
      type: String,
      enum: [
        'PAYMENT',
        'SERVICE_EARNING',
        'VENDOR_EQUIPMENT_EARNING',
        'REFUND',
        'EARNINGS_REVERSAL',
        'EARNINGS_HOLD',
        'EARNINGS_RELEASE',
        'SETTLEMENT',
      ],
      required: true,
    },
    direction: { type: String, enum: ['CREDIT', 'DEBIT'], required: true },
    amountPaise: { type: Number, required: true, min: 0 },
    earningStatus: {
      type: String,
      enum: [...Object.values(EARNINGS_STATUS), 'N/A'],
      default: 'N/A',
    },
    description: { type: String, required: true },
  },
  { timestamps: true }
);

ledgerEntrySchema.index({ accountUserId: 1, createdAt: -1 });
ledgerEntrySchema.index({ accountUserId: 1, earningStatus: 1 });

const payoutSchema = new Schema(
  {
    payoutRef: { type: String, required: true, unique: true },
    partnerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    partnerRole: { type: String, enum: ['PROVIDER', 'VENDOR'], required: true },
    amountPaise: { type: Number, required: true, min: 1 },
    status: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'PAID', 'FAILED'],
      default: 'PROCESSING',
    },
    maskedDestination: { type: String, default: 'XXXX-5678' },
    settlementRef: { type: String, default: null },
    settledAt: { type: Date, default: null },
    failureReason: { type: String, default: '' },
  },
  { timestamps: true }
);

const invoiceSchema = new Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    billingName: { type: String, required: true },
    lineItems: [
      {
        label: String,
        quantity: Number,
        unitPaise: Number,
        totalPaise: Number,
      },
    ],
    subtotalPaise: { type: Number, required: true },
    taxPaise: { type: Number, default: 0 },
    discountPaise: { type: Number, default: 0 },
    refundAdjustmentPaise: { type: Number, default: 0 },
    totalPaise: { type: Number, required: true },
    paymentStatus: { type: String, required: true },
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const PaymentOrder = mongoose.model('PaymentOrder', paymentOrderSchema);
export const PaymentTransaction = mongoose.model('PaymentTransaction', paymentTransactionSchema);
export const PaymentEvent = mongoose.model('PaymentEvent', paymentEventSchema);
export const Refund = mongoose.model('Refund', refundSchema);
export const LedgerEntry = mongoose.model('LedgerEntry', ledgerEntrySchema);
export const Payout = mongoose.model('Payout', payoutSchema);
export const Invoice = mongoose.model('Invoice', invoiceSchema);

