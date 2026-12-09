import crypto from 'node:crypto';
import { OutboxEvent } from '../models/index.js';
import { emitRealtimeEvent } from '../sockets/socket.js';

export async function queueAndPublishOutbox({ eventType, rooms = [], payload = {}, session = null }) {
  const eventId = crypto.randomUUID();
  const doc = {
    eventId,
    eventType,
    rooms,
    payload,
    status: 'PENDING',
  };
  await OutboxEvent.create([doc], session ? { session } : {});
  if (!session) {
    await flushOutboxEvents();
  }
  return eventId;
}

export async function flushOutboxEvents() {
  const now = new Date();
  const leaseUntil = new Date(Date.now() + 15000);
  // Claim up to 25 pending events atomically so concurrent workers don't duplicate
  for (let i = 0; i < 25; i++) {
    const claimed = await OutboxEvent.findOneAndUpdate(
      {
        status: 'PENDING',
        $or: [{ lockedUntil: null }, { lockedUntil: { $lt: now } }],
      },
      {
        $set: { status: 'PROCESSING', lockedUntil: leaseUntil },
        $inc: { attempts: 1 },
      },
      { sort: { createdAt: 1 }, new: true }
    );
    if (!claimed) break;
    try {
      emitRealtimeEvent({
        eventId: claimed.eventId,
        eventType: claimed.eventType,
        rooms: claimed.rooms,
        payload: claimed.payload,
      });
      await OutboxEvent.updateOne(
        { _id: claimed._id },
        { $set: { status: 'PUBLISHED', publishedAt: new Date(), lockedUntil: null } }
      );
    } catch (err) {
      await OutboxEvent.updateOne(
        { _id: claimed._id },
        {
          $set: {
            status: claimed.attempts >= 5 ? 'FAILED' : 'PENDING',
            lockedUntil: null,
            lastError: String(err?.message || err),
          },
        }
      );
    }
  }
}

let outboxTimer = null;

export function startOutboxWorker(intervalMs = 2000) {
  if (outboxTimer) return;
  outboxTimer = setInterval(() => {
    flushOutboxEvents().catch(() => {});
  }, intervalMs);
}

export function stopOutboxWorker() {
  if (outboxTimer) {
    clearInterval(outboxTimer);
    outboxTimer = null;
  }
}

