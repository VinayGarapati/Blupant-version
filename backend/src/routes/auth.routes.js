import express from 'express';
import { env } from '../config/env.js';
import {
  authenticate,
  verifyCsrfForCookieEndpoint,
} from '../middleware/auth.js';
import { authOtpRateLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import {
  PartnerApplication,
  User,
} from '../models/index.js';
import {
  logoutAllSessions,
  logoutSession,
  refreshAccessToken,
  registerCustomer,
  requestOtp,
  sanitizeUser,
  staffPasswordLogin,
  verifyOtp,
} from '../services/auth.service.js';
import { asyncHandler, sendSuccess } from '../utils/errors.js';
import {
  registerSchema,
  requestOtpSchema,
  staffLoginSchema,
  verifyOtpSchema,
} from '../validators/schemas.js';

const router = express.Router();

const REFRESH_COOKIE_NAME = 'blupant_rt';

function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production' && env.appUrl.startsWith('https://'),
    path: '/api/v1/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/api/v1/auth',
  });
}

/**
 * @openapi
 * /auth/request-otp:
 *   post:
 *     summary: Request a 6-digit login/registration OTP for an Indian mobile number
 *     tags: [Auth]
 */
router.post(
  '/request-otp',
  authOtpRateLimiter,
  validate(requestOtpSchema),
  asyncHandler(async (req, res) => {
    const result = await requestOtp({
      rawPhone: req.body.phone,
      purpose: req.body.purpose,
    });
    return sendSuccess(res, result, 'OTP dispatched (simulated)');
  })
);

router.post(
  '/verify-otp',
  authOtpRateLimiter,
  validate(verifyOtpSchema),
  asyncHandler(async (req, res) => {
    const result = await verifyOtp({
      rawPhone: req.body.phone,
      otp: req.body.otp,
      purpose: req.body.purpose,
      userAgent: req.headers['user-agent'] || '',
      ipAddress: req.ip,
    });
    if (result.refreshToken) {
      setRefreshCookie(res, result.refreshToken);
    }
    const safeResult = { ...result };
    delete safeResult.refreshToken;
    return sendSuccess(res, safeResult, result.isNewUser ? 'OTP verified, complete registration' : 'Login successful');
  })
);

router.post(
  '/register',
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const result = await registerCustomer({
      rawPhone: req.body.phone,
      registrationToken: req.body.registrationToken,
      name: req.body.name,
      gender: req.body.gender,
      preferredLanguage: req.body.preferredLanguage,
      acceptedTerms: req.body.acceptedTerms,
      userAgent: req.headers['user-agent'] || '',
      ipAddress: req.ip,
    });
    setRefreshCookie(res, result.refreshToken);
    return sendSuccess(
      res,
      { accessToken: result.accessToken, user: result.user },
      'Account created',
      201
    );
  })
);

router.post(
  '/staff-login',
  authOtpRateLimiter,
  validate(staffLoginSchema),
  asyncHandler(async (req, res) => {
    const result = await staffPasswordLogin({
      rawPhone: req.body.phone,
      password: req.body.password,
      userAgent: req.headers['user-agent'] || '',
      ipAddress: req.ip,
    });
    setRefreshCookie(res, result.refreshToken);
    return sendSuccess(res, { accessToken: result.accessToken, user: result.user }, 'Staff authenticated');
  })
);

router.post(
  '/refresh',
  verifyCsrfForCookieEndpoint,
  asyncHandler(async (req, res) => {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    const result = await refreshAccessToken({
      rawRefreshToken,
      userAgent: req.headers['user-agent'] || '',
      ipAddress: req.ip,
    });
    setRefreshCookie(res, result.refreshToken);
    return sendSuccess(res, { accessToken: result.accessToken, user: result.user }, 'Session refreshed');
  })
);

router.post(
  '/logout',
  verifyCsrfForCookieEndpoint,
  asyncHandler(async (req, res) => {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
    await logoutSession(rawRefreshToken);
    clearRefreshCookie(res);
    return sendSuccess(res, null, 'Logged out');
  })
);

router.post(
  '/logout-all',
  authenticate,
  asyncHandler(async (req, res) => {
    await logoutAllSessions(req.user.id);
    clearRefreshCookie(res);
    return sendSuccess(res, null, 'All sessions revoked');
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user.id).lean();
    const application = await PartnerApplication.findOne({ userId: req.user.id }).lean();
    return sendSuccess(res, {
      user: sanitizeUser(user),
      partnerApplication: application || null,
    });
  })
);

export default router;

