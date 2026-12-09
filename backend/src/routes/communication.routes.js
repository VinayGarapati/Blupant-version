import express from 'express';
import { getCRMAdapter } from '../integrations/crm/crm.adapter.js';
import { authenticate } from '../middleware/auth.js';
import { validate, validateObjectIdParam } from '../middleware/validate.js';
import { Booking, SupportTicket } from '../models/index.js';
import {
  addSupportTicketMessage,
  createSupportRedirect,
  createSupportTicket,
  getConversationMessages,
  getTicketWithMessages,
  handleCrmWebhookUpdate,
  listNotifications,
  listUserConversations,
  markAllNotificationsRead,
  markNotificationRead,
  postConversationMessage,
} from '../services/communication.service.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/errors.js';
import { createTicketSchema } from '../validators/schemas.js';

const router = express.Router();

// Notifications
router.get(
  '/notifications',
  authenticate,
  asyncHandler(async (req, res) => {
    const items = await listNotifications({ userId: req.user.id });
    return sendSuccess(res, items);
  })
);

router.patch(
  '/notifications/:id/read',
  authenticate,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const item = await markNotificationRead({ userId: req.user.id, notificationId: req.params.id });
    return sendSuccess(res, item);
  })
);

router.patch(
  '/notifications/read-all',
  authenticate,
  asyncHandler(async (req, res) => {
    const resObj = await markAllNotificationsRead(req.user.id);
    return sendSuccess(res, resObj);
  })
);

// In-app Conversations (Customer <-> Assigned Provider)
router.get(
  '/conversations',
  authenticate,
  asyncHandler(async (req, res) => {
    const convs = await listUserConversations(req.user.id);
    return sendSuccess(res, convs);
  })
);

router.get(
  '/conversations/:id/messages',
  authenticate,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const data = await getConversationMessages({
      userId: req.user.id,
      conversationId: req.params.id,
    });
    return sendSuccess(res, data);
  })
);

router.post(
  '/conversations/:id/messages',
  authenticate,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const body = String(req.body?.body || '').trim();
    if (!body) throw new AppError('Message body is required', 400, 'VALIDATION_ERROR');
    const msg = await postConversationMessage({
      userId: req.user.id,
      userRole: req.user.role,
      conversationId: req.params.id,
      body,
    });
    return sendSuccess(res, msg, 'Message sent', 201);
  })
);

// Support & CRM
router.post(
  '/support/tickets',
  authenticate,
  validate(createTicketSchema),
  asyncHandler(async (req, res) => {
    if (req.body.bookingId) {
      const booking = await Booking.findById(req.body.bookingId).lean();
      if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
      const allowed =
        String(booking.customerId) === req.user.id ||
        (booking.assignedProviderId && String(booking.assignedProviderId) === req.user.id);
      if (!allowed) throw new AppError('Forbidden booking link', 403, 'FORBIDDEN');
    }
    const ticket = await createSupportTicket({ user: req.user, payload: req.body });
    return sendSuccess(res, ticket, 'Support ticket created', 201);
  })
);

router.get(
  '/support/tickets',
  authenticate,
  asyncHandler(async (req, res) => {
    const tickets = await SupportTicket.find({ userId: req.user.id })
      .populate('bookingId', 'bookingRef serviceCode status')
      .sort({ createdAt: -1 })
      .lean();
    return sendSuccess(res, tickets);
  })
);

router.get(
  '/support/tickets/:id',
  authenticate,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const data = await getTicketWithMessages({ user: req.user, ticketId: req.params.id });
    return sendSuccess(res, data);
  })
);

router.post(
  '/support/tickets/:id/messages',
  authenticate,
  validateObjectIdParam('id'),
  asyncHandler(async (req, res) => {
    const body = String(req.body?.body || '').trim();
    if (!body) throw new AppError('Message body is required', 400, 'VALIDATION_ERROR');
    const msg = await addSupportTicketMessage({
      user: req.user,
      ticketId: req.params.id,
      body,
    });
    return sendSuccess(res, msg, 'Reply added', 201);
  })
);

router.post(
  '/support/redirect',
  authenticate,
  asyncHandler(async (req, res) => {
    const { channel = 'CHAT', bookingId = null, ticketId = null } = req.body || {};
    if (bookingId) {
      const booking = await Booking.findById(bookingId).lean();
      if (!booking) throw new AppError('Booking not found', 404, 'BOOKING_NOT_FOUND');
      const allowed =
        String(booking.customerId) === req.user.id ||
        (booking.assignedProviderId && String(booking.assignedProviderId) === req.user.id);
      if (!allowed) throw new AppError('Forbidden', 403, 'FORBIDDEN');
    }
    if (ticketId) {
      const ticket = await SupportTicket.findById(ticketId).lean();
      if (!ticket || (String(ticket.userId) !== req.user.id && !req.user.isInternalStaff)) {
        throw new AppError('Forbidden', 403, 'FORBIDDEN');
      }
    }
    const session = await createSupportRedirect({
      user: req.user,
      channel,
      bookingId,
      ticketId,
    });
    return sendSuccess(res, session, 'Redirect session created');
  })
);

router.post(
  '/support/redirect/exchange',
  authenticate,
  asyncHandler(async (req, res) => {
    const token = String(req.body?.redirectToken || '');
    if (!token) throw new AppError('Redirect token required', 400, 'TOKEN_REQUIRED');
    let decoded;
    try {
      decoded = getCRMAdapter().verifyRedirectToken(token);
    } catch {
      throw new AppError('Invalid or expired support redirect token', 401, 'REDIRECT_TOKEN_INVALID');
    }
    if (decoded.sub !== req.user.id) {
      throw new AppError('Support redirect token does not belong to authenticated user', 403, 'FORBIDDEN');
    }
    return sendSuccess(res, {
      sessionActive: true,
      channel: decoded.channel,
      bookingId: decoded.bookingId,
      ticketId: decoded.ticketId,
      supportAgent: 'Blupant Dummy Support Desk',
    });
  })
);

router.post(
  '/support/webhooks/mock',
  asyncHandler(async (req, res) => {
    const signature = req.headers['x-blupant-crm-signature'];
    const rawBody = req.rawBody || JSON.stringify(req.body);
    if (!getCRMAdapter().verifyWebhook(rawBody, signature)) {
      throw new AppError('Invalid CRM webhook signature', 401, 'INVALID_CRM_SIGNATURE');
    }
    const ticket = await handleCrmWebhookUpdate(req.body);
    return sendSuccess(res, ticket, 'CRM webhook processed');
  })
);

export default router;

