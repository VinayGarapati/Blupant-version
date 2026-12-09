import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { generateToken, verifyWebhookSignature } from '../../utils/crypto.js';
import { SupportTicket, SupportMessage } from '../../models/index.js';

export class MockCRMAdapter {
  async createTicket(ticketDoc) {
    const externalCrmId = `MOCK-CRM-${ticketDoc.ticketRef}`;
    ticketDoc.externalCrmId = externalCrmId;
    await ticketDoc.save();
    return { externalCrmId, synced: true };
  }

  async updateTicket({ ticketId, status, staffNotes, assignedStaffId }) {
    const ticket = await SupportTicket.findById(ticketId);
    if (!ticket) return null;
    if (status) ticket.status = status;
    if (staffNotes !== undefined) ticket.staffNotes = staffNotes;
    if (assignedStaffId) ticket.assignedStaffId = assignedStaffId;
    await ticket.save();
    return ticket;
  }

  async getTicket(ticketId) {
    return SupportTicket.findById(ticketId).lean();
  }

  async addMessage({ ticketId, senderId, senderType, body, attachments = [] }) {
    return SupportMessage.create({
      ticketId,
      senderId,
      senderType,
      body,
      attachments,
    });
  }

  async createRedirectSession({ userId, role, channel, bookingId = null, ticketId = null }) {
    const jti = generateToken(12);
    const token = jwt.sign(
      {
        sub: String(userId),
        role,
        channel,
        bookingId: bookingId ? String(bookingId) : null,
        ticketId: ticketId ? String(ticketId) : null,
        jti,
        scope: 'SUPPORT_REDIRECT',
      },
      env.crmRedirectSecret,
      { expiresIn: '5m', issuer: env.jwtIssuer }
    );
    // Allowlisted internal dummy support destination without PII or JWT in URL params
    return {
      redirectToken: token,
      destinationUrl: `/support/chat-session?rt=${encodeURIComponent(token)}`,
      expiresInSeconds: 300,
    };
  }

  verifyRedirectToken(token) {
    return jwt.verify(token, env.crmRedirectSecret, { issuer: env.jwtIssuer });
  }

  verifyWebhook(rawBody, signature) {
    return verifyWebhookSignature(rawBody, signature, env.crmWebhookSecret);
  }

  async handleWebhook(payload) {
    const { ticketRef, status, agentMessage, staffNotes } = payload;
    const ticket = await SupportTicket.findOne({ ticketRef });
    if (!ticket) return null;
    if (status) ticket.status = status;
    if (staffNotes !== undefined) ticket.staffNotes = staffNotes;
    await ticket.save();
    if (agentMessage) {
      await SupportMessage.create({
        ticketId: ticket._id,
        senderType: 'CRM_AGENT',
        body: agentMessage,
      });
    }
    return ticket;
  }
}

const crmAdapter = new MockCRMAdapter();

export function getCRMAdapter() {
  return crmAdapter;
}

