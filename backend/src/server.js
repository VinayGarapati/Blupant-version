import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { startOutboxWorker, stopOutboxWorker } from './services/outbox.service.js';
import { initSocketServer } from './sockets/socket.js';

async function startServer() {
  await connectDatabase();

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);
  startOutboxWorker();

  httpServer.listen(env.backendPort, '0.0.0.0', () => {
    logger.info(
      { port: env.backendPort, demoMode: env.demoMode, paymentMode: env.paymentMode },
      'Blupant backend server listening'
    );
  });

  const shutdown = async (signal) => {
    logger.info({ signal }, 'Graceful shutdown initiated');
    stopOutboxWorker();
    httpServer.close(async () => {
      await disconnectDatabase();
      logger.info('Server closed cleanly');
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  logger.error({ err }, 'Failed to start backend server');
  process.exit(1);
});

