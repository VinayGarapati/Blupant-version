import http from 'node:http';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { logger } from './config/logger.js';
import { seedDatabase } from './seeds/seed.js';
import { startOutboxWorker, stopOutboxWorker } from './services/outbox.service.js';
import { initSocketServer } from './sockets/socket.js';

process.env.DEMO_MODE = 'true';
process.env.BACKEND_PORT = process.env.BACKEND_PORT || '5000';

async function main() {
  const replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  const uri = replSet.getUri();
  await connectDatabase(uri);
  await seedDatabase({ reset: true });

  const app = createApp();
  const server = http.createServer(app);
  initSocketServer(server);
  startOutboxWorker();

  const port = Number(process.env.BACKEND_PORT);
  server.listen(port, '127.0.0.1', () => {
    logger.info({ port, mode: 'local-in-memory-replset' }, 'Blupant local E2E/benchmark backend ready');
  });

  const shutdown = async () => {
    stopOutboxWorker();
    server.close(async () => {
      await disconnectDatabase();
      await replSet.stop();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

