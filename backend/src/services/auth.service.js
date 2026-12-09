import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import {
  ALLOWED_DEMO_OTPS,
  APPROVAL_STATUS,
  ROLES,
} from '../constants/enums.js';
import {
  AuthSession,
  ConsentRecord,
  CustomerProfile,
  OtpChallenge,
  User,
} from '../models/index.js';
import { getOtpAdapter } from '../integrations/otp/otp.adapter.js';
import {
  generateNumericOtp,
  generateToken,
  hmacOtp,
  maskPhone,
  normalizeIndianPhone,
  sha256,
  timingSafeHexEqual,
  verifyPassword,
} from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';
import { invalidateAuthCacheForUser } from '../middleware/auth.js';

function signAccessToken(user, sessionId) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      providerSubtype: user.providerSubtype || null,
      approvalStatus: user.approvalStatus,
      isInternalStaff: Boolean(user.isInternalStaff),
      staffPermissions: user.staffPermissions || [],
      sid: String(sessionId),
    },
    env.jwtAccessSecret,
    {
      expiresIn: env.jwtAccessExpiresIn,
      issuer: env.jwtIssuer,
      audience: env.jwtAudience,
    }
  );
}

function signRegistrationToken(phone) {
  return jwt.sign(
    { phone, purpose: 'REGISTER_VERIFIED' },
    env.jwtAccessSecret,
    { expiresIn: '15m', issuer: env.jwtIssuer, audience: env.jwtAudience }
  );
}

async function createSessionTokens(user, { userAgent = '', ipAddress = '', familyId = null } = {}) {
  const rawRefreshToken = generateToken(40);
  const refreshTokenHash = sha256(rawRefreshToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const session = await AuthSession.create({
    userId: user._id,
    familyId: familyId || generateToken(12),
    refreshTokenHash,
    userAgent,
    ipAddress,
    expiresAt,
  });
  const accessToken = signAccessToken(user, session._id);
  return { accessToken, refreshToken: rawRefreshToken, session };
}

export async function requestOtp({ rawPhone, purpose = 'LOGIN' }) {
  const phone = normalizeIndianPhone(rawPhone);
  const latest = await OtpChallenge.findOne({ phone, purpose, used: false })
    .sort({ createdAt: -1 })
    .lean();

  if (latest && latest.resendAvailableAt > new Date()) {
    const retryAfterSeconds = Math.ceil((latest.resendAvailableAt.getTime() - Date.now()) / 1000);
    throw new AppError(
      `Please wait ${retryAfterSeconds}s before requesting another OTP.`,
      429,
      'OTP_COOLDOWN',
      { retryAfterSeconds }
    );
  }

  // Deterministic demo OTP 123456 strictly for allowlisted seeded accounts when DEMO_MODE=true
  const isAllowlistedDemo = env.demoMode && ALLOWED_DEMO_OTPS.has(phone);
  const otp = isAllowlistedDemo ? '123456' : generateNumericOtp(6);
  const otpHash = hmacOtp(phone, purpose, otp);
  const now = Date.now();

  await OtpChallenge.create({
    phone,
    purpose,
    otpHash,
    maxAttempts: env.otpMaxAttempts,
    resendAvailableAt: new Date(now + env.otpResendCooldownSeconds * 1000),
    expiresAt: new Date(now + env.otpExpiresInSeconds * 1000),
  });

  await getOtpAdapter().sendOtp({ phone, otp, purpose });

  return {
    phoneMasked: maskPhone(phone),
    expiresInSeconds: env.otpExpiresInSeconds,
    resendCooldownSeconds: env.otpResendCooldownSeconds,
    demoAllowlisted: isAllowlistedDemo,
  };
}

export async function verifyOtp({ rawPhone, otp, purpose = 'LOGIN', userAgent = '', ipAddress = '' }) {
  const phone = normalizeIndianPhone(rawPhone);
  const challenge = await OtpChallenge.findOne({
    phone,
    purpose,
    used: false,
  }).sort({ createdAt: -1 });

  if (!challenge) {
    throw new AppError('OTP not found or already used. Request a new code.', 400, 'OTP_NOT_FOUND');
  }
  if (challenge.expiresAt <= new Date()) {
    throw new AppError('OTP has expired. Please request a new code.', 400, 'OTP_EXPIRED');
  }
  if (challenge.attempts >= challenge.maxAttempts) {
    throw new AppError('Maximum OTP attempts exceeded. Request a new code.', 429, 'OTP_MAX_ATTEMPTS');
  }

  const candidateHash = hmacOtp(phone, purpose, otp);
  const matched = timingSafeHexEqual(candidateHash, challenge.otpHash);

  if (!matched) {
    challenge.attempts += 1;
    await challenge.save();
    throw new AppError('Invalid OTP code.', 400, 'OTP_INVALID', {
      remainingAttempts: Math.max(0, challenge.maxAttempts - challenge.attempts),
    });
  }

  challenge.used = true;
  await challenge.save();

  const existingUser = await User.findOne({ phone });
  if (!existingUser) {
    return {
      isNewUser: true,
      registrationToken: signRegistrationToken(phone),
      phoneMasked: maskPhone(phone),
    };
  }

  if (!existingUser.isActive) {
    throw new AppError('This account is deactivated.', 403, 'ACCOUNT_INACTIVE');
  }

  existingUser.lastLoginAt = new Date();
  await existingUser.save();

  const { accessToken, refreshToken } = await createSessionTokens(existingUser, {
    userAgent,
    ipAddress,
  });

  return {
    isNewUser: false,
    accessToken,
    refreshToken,
    user: sanitizeUser(existingUser),
  };
}

export async function registerCustomer({
  rawPhone,
  registrationToken,
  name,
  gender,
  preferredLanguage,
  acceptedTerms,
  userAgent = '',
  ipAddress = '',
}) {
  const phone = normalizeIndianPhone(rawPhone);
  let decoded;
  try {
    decoded = jwt.verify(registrationToken, env.jwtAccessSecret, {
      issuer: env.jwtIssuer,
      audience: env.jwtAudience,
    });
  } catch {
    throw new AppError('Registration token invalid or expired.', 401, 'REGISTRATION_TOKEN_INVALID');
  }

  if (decoded.phone !== phone || decoded.purpose !== 'REGISTER_VERIFIED') {
    throw new AppError('Registration phone mismatch.', 403, 'REGISTRATION_MISMATCH');
  }

  const existing = await User.findOne({ phone });
  if (existing) {
    throw new AppError('Phone number already registered.', 409, 'PHONE_EXISTS');
  }

  // Normal public registration ALWAYS creates a locked CUSTOMER account
  const user = await User.create({
    phone,
    name,
    gender,
    preferredLanguage,
    role: ROLES.CUSTOMER,
    approvalStatus: APPROVAL_STATUS.APPROVED,
    lastLoginAt: new Date(),
  });

  await CustomerProfile.create({ userId: user._id });
  await ConsentRecord.create({
    userId: user._id,
    consentType: 'TERMS_PRIVACY',
    granted: Boolean(acceptedTerms),
  });

  const { accessToken, refreshToken } = await createSessionTokens(user, {
    userAgent,
    ipAddress,
  });

  return {
    accessToken,
    refreshToken,
    user: sanitizeUser(user),
  };
}

export async function staffPasswordLogin({ rawPhone, password, userAgent = '', ipAddress = '' }) {
  const phone = normalizeIndianPhone(rawPhone);
  const user = await User.findOne({ phone, isInternalStaff: true }).select('+passwordHash');
  if (!user || !user.passwordHash) {
    throw new AppError('Invalid credentials.', 401, 'INVALID_CREDENTIALS');
  }
  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    throw new AppError('Invalid credentials.', 401, 'INVALID_CREDENTIALS');
  }
  user.lastLoginAt = new Date();
  await user.save();

  const { accessToken, refreshToken } = await createSessionTokens(user, {
    userAgent,
    ipAddress,
  });
  return {
    accessToken,
    refreshToken,
    user: sanitizeUser(user),
  };
}

export async function refreshAccessToken({ rawRefreshToken, userAgent = '', ipAddress = '' }) {
  if (!rawRefreshToken) {
    throw new AppError('Refresh token missing.', 401, 'REFRESH_MISSING');
  }
  const tokenHash = sha256(rawRefreshToken);
  const session = await AuthSession.findOne({ refreshTokenHash: tokenHash });

  if (!session) {
    throw new AppError('Invalid refresh session.', 401, 'REFRESH_INVALID');
  }

  if (session.revoked) {
    // Reuse of a revoked refresh token detected: revoke entire token family!
    await AuthSession.updateMany(
      { familyId: session.familyId },
      { $set: { revoked: true, revokedReason: 'TOKEN_REUSE_DETECTED' } }
    );
    throw new AppError('Session compromised. Please log in again.', 401, 'REFRESH_REUSE_DETECTED');
  }

  if (session.expiresAt <= new Date()) {
    throw new AppError('Refresh session expired.', 401, 'REFRESH_EXPIRED');
  }

  const user = await User.findById(session.userId);
  if (!user || !user.isActive) {
    throw new AppError('Account inactive.', 401, 'ACCOUNT_INACTIVE');
  }

  // Rotate refresh token
  const nextTokens = await createSessionTokens(user, {
    userAgent,
    ipAddress,
    familyId: session.familyId,
  });

  session.revoked = true;
  session.revokedReason = 'ROTATED';
  session.replacedByHash = nextTokens.session.refreshTokenHash;
  await session.save();

  return {
    accessToken: nextTokens.accessToken,
    refreshToken: nextTokens.refreshToken,
    user: sanitizeUser(user),
  };
}

export async function logoutSession(rawRefreshToken) {
  if (!rawRefreshToken) return;
  const tokenHash = sha256(rawRefreshToken);
  const sess = await AuthSession.findOneAndUpdate(
    { refreshTokenHash: tokenHash },
    { $set: { revoked: true, revokedReason: 'USER_LOGOUT' } }
  ).lean();
  if (sess) invalidateAuthCacheForUser(sess.userId);
}

export async function logoutAllSessions(userId) {
  await AuthSession.updateMany(
    { userId, revoked: false },
    { $set: { revoked: true, revokedReason: 'LOGOUT_ALL' } }
  );
  invalidateAuthCacheForUser(userId);
}

export function sanitizeUser(user) {
  return {
    id: String(user._id),
    phoneMasked: maskPhone(user.phone),
    name: user.name,
    gender: user.gender,
    preferredLanguage: user.preferredLanguage,
    role: user.role,
    providerSubtype: user.providerSubtype || null,
    approvalStatus: user.approvalStatus,
    isInternalStaff: Boolean(user.isInternalStaff),
    staffPermissions: user.staffPermissions || [],
    timezone: user.timezone || 'Asia/Kolkata',
  };
}

