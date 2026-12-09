import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { User, Booking, EquipmentOrder, Conversation } from '../models/index.js';
import { ROLES } from '../constants/enums.js';

let ioInstance = null;

export function initSocketServer(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.corsOrigin,
      credentials: true,
    },
    path: '/socket.io',
  });

  ioInstance.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');
      if (!token) {
        return next(new Error('Authentication required'));
      }
      const payload = jwt.verify(token, env.jwtAccessSecret, {
        issuer: env.jwtIssuer,
        audience: env.jwtAudience,
      });
      const user = await User.findById(payload.sub).lean();
      if (!user || !user.isActive) {
        return next(new Error('User inactive'));
      }
      socket.user = {
        id: String(user._id),
        role: user.role,
        approvalStatus: user.approvalStatus,
        isInternalStaff: Boolean(user.isInternalStaff),
      };
      return next();
    } catch {
      return next(new Error('Invalid access token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const { id, role, isInternalStaff } = socket.user;
    socket.join(`user:${id}`);
    if (role === ROLES.PROVIDER) socket.join(`provider:${id}`);
    if (role === ROLES.VENDOR) socket.join(`vendor:${id}`);
    if (isInternalStaff) socket.join('staff:crm');

    socket.on('join:booking', async (bookingId, ack) => {
      try {
        if (!/^[a-fA-F0-9]{24}$/.test(String(bookingId || ''))) {
          return ack?.({ ok: false, error: 'Invalid booking id' });
        }
        const booking = await Booking.findById(bookingId).lean();
        if (!booking) return ack?.({ ok: false, error: 'Not found' });
        const allowed =
          isInternalStaff ||
          String(booking.customerId) === id ||
          (booking.assignedProviderId && String(booking.assignedProviderId) === id);
        if (!allowed) {
          return ack?.({ ok: false, error: 'Forbidden' });
        }
        socket.join(`booking:${bookingId}`);
        return ack?.({ ok: true });
      } catch {
        return ack?.({ ok: false, error: 'Failed to join room' });
      }
    });

    socket.on('join:order', async (orderId, ack) => {
      try {
        if (!/^[a-fA-F0-9]{24}$/.test(String(orderId || ''))) {
          return ack?.({ ok: false, error: 'Invalid order id' });
        }
        const order = await EquipmentOrder.findById(orderId).lean();
        if (!order) return ack?.({ ok: false, error: 'Not found' });
        const allowed =
          isInternalStaff ||
          String(order.customerId) === id ||
          String(order.vendorId) === id;
        if (!allowed) {
          return ack?.({ ok: false, error: 'Forbidden' });
        }
        socket.join(`order:${orderId}`);
        return ack?.({ ok: true });
      } catch {
        return ack?.({ ok: false, error: 'Failed to join order room' });
      }
    });

    socket.on('join:conversation', async (conversationId, ack) => {
      try {
        if (!/^[a-fA-F0-9]{24}$/.test(String(conversationId || ''))) {
          return ack?.({ ok: false, error: 'Invalid conversation id' });
        }
        const conv = await Conversation.findById(conversationId).lean();
        if (!conv) return ack?.({ ok: false, error: 'Not found' });
        const allowed =
          isInternalStaff ||
          conv.participants.some((p) => String(p) === id);
        if (!allowed) {
          return ack?.({ ok: false, error: 'Forbidden' });
        }
        socket.join(`conversation:${conversationId}`);
        return ack?.({ ok: true });
      } catch {
        return ack?.({ ok: false, error: 'Failed to join conversation room' });
      }
    });

    socket.on('disconnect', () => {
      logger.debug({ userId: id }, 'Socket disconnected');
    });
  });

  return ioInstance;
}

export function getSocketServer() {
  return ioInstance;
}

export function emitRealtimeEvent({ eventId, eventType, rooms = [], payload = {} }) {
  if (!ioInstance || !rooms.length) return;
  const envelope = {
    eventId,
    eventType,
    timestamp: new Date().toISOString(),
    data: payload,
  };
  for (const room of rooms) {
    ioInstance.to(room).emit(eventType, envelope);
  }
}

