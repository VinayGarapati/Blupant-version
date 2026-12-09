import { IdempotencyRecord } from '../models/index.js';
import { sha256 } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';

export function idempotencyMiddleware({ required = false } = {}) {
  return async (req, res, next) => {
    const key = req.headers['idempotency-key'];
    if (!key) {
      if (required) {
        return next(new AppError('Idempotency-Key header is required', 400, 'IDEMPOTENCY_KEY_REQUIRED'));
      }
      return next();
    }

    const cleanKey = `${req.user?.id || 'anon'}:${req.method}:${req.baseUrl}${req.path}:${String(key)}`;
    const requestHash = sha256(JSON.stringify(req.body || {}));

    const existing = await IdempotencyRecord.findOne({ key: cleanKey }).lean();
    if (existing) {
      if (existing.requestHash !== requestHash) {
        return next(
          new AppError(
            'Idempotency-Key reused with different request payload',
            409,
            'IDEMPOTENCY_CONFLICT'
          )
        );
      }
      return res.status(existing.statusCode).json(existing.responseBody);
    }

    const originalJson = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode >= 200 && res.statusCode < 500) {
        IdempotencyRecord.create({
          key: cleanKey,
          userId: req.user?._id || null,
          method: req.method,
          path: `${req.baseUrl}${req.path}`,
          requestHash,
          statusCode: res.statusCode,
          responseBody: body,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        }).catch(() => {});
      }
      return originalJson(body);
    };

    return next();
  };
}

