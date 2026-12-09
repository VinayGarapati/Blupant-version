import mongoose from 'mongoose';
import { TICKET_STATUS } from '../constants/enums.js';

const { Schema } = mongoose;

const notificationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    channel: {
      type: String,
      enum: ['IN_APP', 'SMS', 'WHATSAPP', 'EMAIL', 'PUSH'],
      default: 'IN_APP',
    },
    category: {
      type: String,
      enum: ['BOOKING', 'PAYMENT', 'REFUND', 'EQUIPMENT', 'SUPPORT', 'PARTNER', 'SYSTEM'],
      default: 'SYSTEM',
    },
    title: { type: String, required: true },
    preview: { type: String, required: true }, // Never store OTP or sensitive medical details
    linkRoute: { type: String, default: '/notifications' },
    referenceId: { type: String, default: '' },
    isRead: { type: Boolean, default: false, index: true },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, createdAt: -1 });

const conversationSchema = new Schema(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
    participants: [{ type: Schema.Types.ObjectId, ref: 'User', required: true }],
    lastMessageAt: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

conversationSchema.index({ participants: 1 });

const messageSchema = new Schema(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true, index: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    senderRole: { type: String, required: true },
    body: { type: String, required: true, maxlength: 1000 },
    readBy: [{ type: Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

const supportTicketSchema = new Schema(
  {
    ticketRef: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    userRole: { type: String, required: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', default: null },
    paymentOrderId: { type: Schema.Types.ObjectId, ref: 'PaymentOrder', default: null },
    category: {
      type: String,
      enum: ['BOOKING', 'PAYMENT_REFUND', 'SERVICE_ISSUE', 'EQUIPMENT', 'ACCOUNT', 'SAFETY', 'OTHER'],
      required: true,
    },
    subject: { type: String, required: true, maxlength: 200 },
    description: { type: String, required: true, maxlength: 2000 },
    callbackNumberMasked: { type: String, default: '' },
    attachments: [{ type: Schema.Types.ObjectId, ref: 'Attachment' }],
    status: {
      type: String,
      enum: Object.values(TICKET_STATUS),
      default: TICKET_STATUS.OPEN,
      index: true,
    },
    externalCrmId: { type: String, default: '' },
    staffNotes: { type: String, default: '' },
    assignedStaffId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

const supportMessageSchema = new Schema(
  {
    ticketId: { type: Schema.Types.ObjectId, ref: 'SupportTicket', required: true, index: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    senderType: { type: String, enum: ['USER', 'CRM_AGENT', 'SYSTEM'], required: true },
    body: { type: String, required: true, maxlength: 2000 },
    attachments: [{ type: Schema.Types.ObjectId, ref: 'Attachment' }],
  },
  { timestamps: true }
);

const attachmentSchema = new Schema(
  {
    ownerUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    authorizedUsers: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    purpose: {
      type: String,
      enum: ['EQUIPMENT_PHOTO', 'KYC_DOC', 'SERVICE_PROOF', 'DOCTOR_NOTE', 'SUPPORT_ATTACHMENT', 'DAMAGE_EVIDENCE', 'ITEM_PHOTO'],
      required: true,
    },
    originalName: { type: String, required: true },
    storedFilename: { type: String, required: true, unique: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    isPublicAsset: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const Notification = mongoose.model('Notification', notificationSchema);
export const Conversation = mongoose.model('Conversation', conversationSchema);
export const Message = mongoose.model('Message', messageSchema);
export const SupportTicket = mongoose.model('SupportTicket', supportTicketSchema);
export const SupportMessage = mongoose.model('SupportMessage', supportMessageSchema);
export const Attachment = mongoose.model('Attachment', attachmentSchema);

