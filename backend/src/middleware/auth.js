import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { APPROVAL_STATUS, ROLES } from '../constants/enums.js';
import { User, AuthSession } from '../models/index.js';
import { AppError, asyncHandler } from '../utils/errors.js';

const authCache = new Map();

export function invalidateAuthCacheForUser(userId) {
  const prefix = `${String(userId)}:`;
  for (const key of authCache.keys()) {
    if (key.startsWith(prefix)) authCache.delete(key);
  }
}

export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  const token = authHeader.slice(7).trim();
  let payload;
  try {
    payload = jwt.verify(token, env.jwtAccessSecret, {
      issuer: env.jwtIssuer,
      audience: env.jwtAudience,
    });
  } catch {
    throw new AppError('Invalid or expired access token', 401, 'TOKEN_INVALID');
  }

  const cacheKey = `${payload.sub}:${payload.sid || 'nosid'}`;
  const cached = authCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    req.user = cached.user;
    return next();
  }

  const [user, session] = await Promise.all([
    User.findById(payload.sub)
      .select('phone name role providerSubtype approvalStatus isInternalStaff staffPermissions preferredLanguage isActive')
      .lean(),
    payload.sid
      ? AuthSession.findOne({
          _id: payload.sid,
          userId: payload.sub,
          revoked: false,
          expiresAt: { $gt: new Date() },
        })
          .select('_id')
          .lean()
      : Promise.resolve({ _id: null }),
  ]);

  if (!user || !user.isActive) {
    throw new AppError('Account inactive or not found', 401, 'ACCOUNT_INACTIVE');
  }

  if (payload.sid && !session) {
    throw new AppError('Session has been revoked', 401, 'SESSION_REVOKED');
  }

  const reqUser = {
    id: String(user._id),
    _id: user._id,
    phone: user.phone,
    name: user.name,
    role: user.role,
    providerSubtype: user.providerSubtype,
    approvalStatus: user.approvalStatus,
    isInternalStaff: Boolean(user.isInternalStaff),
    staffPermissions: user.staffPermissions || [],
    preferredLanguage: user.preferredLanguage || 'en',
    sessionId: payload.sid || null,
  };

  if (env.nodeEnv !== 'test') {
    if (authCache.size > 5000) authCache.clear();
    authCache.set(cacheKey, { user: reqUser, expiresAt: Date.now() + 3000 });
  }

  req.user = reqUser;
  next();
});

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('Insufficient role permissions', 403, 'FORBIDDEN_ROLE'));
    }
    return next();
  };
}

export function requireApprovedPartner(req, _res, next) {
  if (!req.user) {
    return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
  }
  if (
    (req.user.role === ROLES.PROVIDER || req.user.role === ROLES.VENDOR) &&
    req.user.approvalStatus !== APPROVAL_STATUS.APPROVED
  ) {
    return next(
      new AppError(
        'Partner account is pending approval or not approved',
        403,
        'PARTNER_NOT_APPROVED',
        { approvalStatus: req.user.approvalStatus }
      )
    );
  }
  return next();
}

export function requireStaffPermission(...permissions) {
  return (req, _res, next) => {
    if (!req.user || !req.user.isInternalStaff) {
      return next(new AppError('Internal staff authorization required', 403, 'FORBIDDEN_STAFF'));
    }
    const userPerms = req.user.staffPermissions || [];
    const hasAny = permissions.some((p) => userPerms.includes(p));
    if (!hasAny) {
      return next(new AppError('Missing required staff permission', 403, 'FORBIDDEN_PERMISSION'));
    }
    return next();
  };
}

export function verifyCsrfForCookieEndpoint(req, _res, next) {
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
    return next();
  }
  const csrfHeader = req.headers['x-blupant-csrf'];
  const origin = req.headers.origin;
  const allowedOrigin = env.corsOrigin;
  if (
    origin &&
    origin !== allowedOrigin &&
    !origin.startsWith('http://localhost:') &&
    !origin.startsWith('http://127.0.0.1:')
  ) {
    return next(new AppError('Invalid request origin', 403, 'CSRF_ORIGIN_MISMATCH'));
  }
  // Allow test clients or browser clients sending explicit custom header
  if (csrfHeader === '1' || req.headers['x-requested-with'] === 'XMLHttpRequest' || env.nodeEnv === 'test') {
    return next();
  }
  if (!origin) {
    return next();
  }
  return next(new AppError('Missing CSRF protection header', 403, 'CSRF_HEADER_REQUIRED'));
}

