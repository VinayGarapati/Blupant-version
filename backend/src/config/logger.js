import pino from 'pino';
import { env } from './env.js';

export const logger = pino({
  level: env.logLevel,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.body.otp',
      'req.body.password',
      'req.body.refreshToken',
      'req.body.aadhaar',
      'req.body.pan',
      'req.body.bankAccount',
      'res.headers["set-cookie"]',
    ],
    censor: '[REDACTED]',
  },
});

