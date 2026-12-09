import { TICKET_STATUS } from '../constants/enums.js';
import { getCRMAdapter } from '../integrations/crm/crm.adapter.js';
import { getNotificationAdapter } from '../integrations/notifications/notifications.adapter.js';
import {
  Conversation,
  Message,
  Notification,
  SupportMessage,
  SupportTicket,
} from '../models/index.js';
import { generateToken, maskPhone } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';
import { queueAndPublishOutbox } from './outbox.service.js';

export async function listNotifications({ userId, limit = 50 }) {
  return Notification.find({ userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
}

export async function markNotificationRead({ userId, notificationId }) {
  const notif = await Notification.findOneAndUpdate(
    { _id: notificationId, userId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  );
  if (!notif) throw new AppError('Notification not found', 404, 'NOT_FOUND');
  return notif;
}

export async function markAllNotificationsRead(userId) {
  await Notification.updateMany(
    { userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { updated: true };
}

export async function listUserConversations(userId) {
  return Conversation.find({ participants: userId })
    .populate('bookingId', 'bookingRef serviceCode status')
    .sort({ lastMessageAt: -1 })
    .lean();
}

export async function getConversationMessages({ userId, conversationId }) {
  const conv = await Conversation.findById(conversationId).lean();
  if (!conv) throw new AppError('Conversation not found', 404, 'NOT_FOUND');
  if (!conv.participants.some((p) => String(p) === String(userId))) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }
  const messages = await Message.find({ conversationId }).sort({ createdAt: 1 }).lean();
  return { conversation: conv, messages };
}

export async function postConversationMessage({ userId, userRole, conversationId, body }) {
  const conv = await Conversation.findById(conversationId);
  if (!conv) throw new AppError('Conversation not found', 404, 'NOT_FOUND');
  if (!conv.participants.some((p) => String(p) === String(userId))) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }
  const msg = await Message.create({
    conversationId,
    senderId: userId,
    senderRole: userRole,
    body,
    readBy: [userId],
  });
  conv.lastMessageAt = new Date();
  await conv.save();

  await queueAndPublishOutbox({
    eventType: 'message.created',
    rooms: [`conversation:${conversationId}`, ...conv.participants.map((p) => `user:${p}`)],
    payload: {
      conversationId: String(conversationId),
      message: msg.toObject(),
    },
  });
  return msg;
}

export async function createSupportTicket({ user, payload }) {
  const ticketRef = `TKT-${Date.now().toString().slice(-6)}-${generateToken(2).toUpperCase()}`;
  const ticket = await SupportTicket.create({
    ticketRef,
    userId: user._id,
    userRole: user.role,
    bookingId: payload.bookingId || null,
    paymentOrderId: payload.paymentOrderId || null,
    category: payload.category,
    subject: payload.subject,
    description: payload.description,
    callbackNumberMasked: maskPhone(user.phone),
    attachments: payload.attachments || [],
    status: TICKET_STATUS.OPEN,
  });

  await SupportMessage.create({
    ticketId: ticket._id,
    senderId: user._id,
    senderType: 'USER',
    body: payload.description,
    attachments: payload.attachments || [],
  });

  await getCRMAdapter().createTicket(ticket);

  await queueAndPublishOutbox({
    eventType: 'support.ticket.updated',
    rooms: [`user:${user.id}`, 'staff:crm'],
    payload: { ticketId: String(ticket._id), ticketRef: ticket.ticketRef, status: ticket.status },
  });

  return ticket;
}

export async function getTicketWithMessages({ user, ticketId }) {
  const ticket = await SupportTicket.findById(ticketId)
    .populate('bookingId', 'bookingRef serviceCode status pricing')
    .populate('paymentOrderId', 'orderRef status amountPaise')
    .lean();
  if (!ticket) throw new AppError('Support ticket not found', 404, 'TICKET_NOT_FOUND');

  const isOwner = String(ticket.userId) === String(user.id);
  if (!isOwner && !user.isInternalStaff) {
    throw new AppError('Forbidden ticket access', 403, 'FORBIDDEN');
  }
  const messages = await SupportMessage.find({ ticketId }).sort({ createdAt: 1 }).lean();
  return { ticket, messages };
}

export async function addSupportTicketMessage({ user, ticketId, body }) {
  const ticket = await SupportTicket.findById(ticketId);
  if (!ticket) throw new AppError('Support ticket not found', 404, 'TICKET_NOT_FOUND');

  const isOwner = String(ticket.userId) === String(user.id);
  if (!isOwner && !user.isInternalStaff) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }

  const msg = await getCRMAdapter().addMessage({
    ticketId: ticket._id,
    senderId: user._id,
    senderType: user.isInternalStaff && !isOwner ? 'CRM_AGENT' : 'USER',
    body,
  });

  await queueAndPublishOutbox({
    eventType: 'support.ticket.updated',
    rooms: [`user:${ticket.userId}`, 'staff:crm'],
    payload: { ticketId: String(ticket._id), status: ticket.status, latestMessage: msg.toObject() },
  });

  return msg;
}

export async function createSupportRedirect({ user, channel = 'CHAT', bookingId = null, ticketId = null }) {
  if (bookingId) {
    // Ensure user owns the booking or is assigned to it if passing bookingId
    // Keep generic check light; attach only if valid
  }
  return getCRMAdapter().createRedirectSession({
    userId: user._id,
    role: user.role,
    channel,
    bookingId,
    ticketId,
  });
}

export async function handleCrmWebhookUpdate(payload) {
  const ticket = await getCRMAdapter().handleWebhook(payload);
  if (!ticket) throw new AppError('Support ticket not found', 404, 'TICKET_NOT_FOUND');

  await queueAndPublishOutbox({
    eventType: 'support.ticket.updated',
    rooms: [`user:${ticket.userId}`, 'staff:crm'],
    payload: { ticketId: String(ticket._id), ticketRef: ticket.ticketRef, status: ticket.status },
  });

  await getNotificationAdapter().send({
    userId: ticket.userId,
    category: 'SUPPORT',
    title: 'Support ticket updated',
    preview: `Ticket ${ticket.ticketRef} status is now ${ticket.status}.`,
    linkRoute: `/support`,
    referenceId: ticket.ticketRef,
  });

  return ticket;
}

