import { Notification } from '../../models/index.js';
import { logger } from '../../config/logger.js';

export class MockNotificationAdapter {
  async send({ userId, category, title, preview, linkRoute = '/notifications', referenceId = '', channels = ['IN_APP'] }) {
    const created = [];
    for (const channel of channels) {
      const notif = await Notification.create({
        userId,
        channel,
        category,
        title,
        preview,
        linkRoute,
        referenceId,
      });
      created.push(notif);
      logger.debug({ userId: String(userId), channel, category }, 'Simulated notification persisted');
    }
    return created[0];
  }
}

const notificationAdapter = new MockNotificationAdapter();

export function getNotificationAdapter() {
  return notificationAdapter;
}

