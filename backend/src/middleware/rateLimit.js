import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const isTestOrLoad = env.nodeEnv === 'test' || process.env.DISABLE_RATE_LIMIT_FOR_BENCHMARK === 'true';

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: isTestOrLoad ? 100000 : 1200,
  skip: () => isTestOrLoad,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  validate: false,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests, please try again shortly.',
    },
  },
});

export const authOtpRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: isTestOrLoad ? 1000 : 25,
  skip: () => isTestOrLoad,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  validate: false,
  keyGenerator: (req) => `${req.ip}:${String(req.body?.phone || 'unknown')}`,
  message: {
    success: false,
    error: {
      code: 'OTP_RATE_LIMIT_EXCEEDED',
      message: 'Too many OTP requests for this device or phone number. Please wait.',
    },
  },
});

