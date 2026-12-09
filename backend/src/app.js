import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { isDatabaseReady } from './config/database.js';
import { env } from './config/env.js';
import { swaggerSpec } from './config/swagger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiRateLimiter } from './middleware/rateLimit.js';
import { httpLogger, requestIdMiddleware } from './middleware/requestContext.js';
import authRoutes from './routes/auth.routes.js';
import communicationRoutes from './routes/communication.routes.js';
import customerRoutes from './routes/customer.routes.js';
import paymentRoutes from './routes/payment.routes.js';
import providerRoutes from './routes/provider.routes.js';
import staffDemoRoutes from './routes/staff_demo.routes.js';
import uploadRoutes from './routes/uploads.routes.js';
import vendorRoutes from './routes/vendor.routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(requestIdMiddleware);
  app.use(httpLogger);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = env.corsOrigin.split(',').map((s) => s.trim());
  app.use(
    cors({
      origin(origin, callback) {
        if (
          !origin ||
          allowedOrigins.includes(origin) ||
          origin.startsWith('http://localhost:') ||
          origin.startsWith('http://127.0.0.1:')
        ) {
          return callback(null, true);
        }
        return callback(new Error('CORS origin denied'));
      },
      credentials: true,
    })
  );

  app.use(
    express.json({
      limit: '2mb',
      verify: (req, _res, buf) => {
        req.rawBody = buf.toString('utf8');
      },
    })
  );
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(cookieParser());

  // Health & readiness probes
  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'blupant-backend', uptime: process.uptime() });
  });

  app.get('/ready', (_req, res) => {
    if (!isDatabaseReady()) {
      return res.status(503).json({ ok: false, db: 'disconnected' });
    }
    return res.json({ ok: true, db: 'connected' });
  });

  // OpenAPI documentation
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
  app.get('/api/docs.json', (_req, res) => res.json(swaggerSpec));

  // Rate-limited versioned REST APIs
  app.use('/api/v1', apiRateLimiter);
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1', customerRoutes);
  app.use('/api/v1', providerRoutes);
  app.use('/api/v1', vendorRoutes);
  app.use('/api/v1', paymentRoutes);
  app.use('/api/v1', communicationRoutes);
  app.use('/api/v1', uploadRoutes);
  app.use('/api/v1', staffDemoRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

