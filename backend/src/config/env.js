import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, '../../../.env');
dotenv.config({ path: rootEnvPath });
dotenv.config();

const toInt = (val, fallback) => {
  const n = Number.parseInt(val, 10);
  return Number.isFinite(n) ? n : fallback;
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  demoMode: (process.env.DEMO_MODE ?? 'true').toLowerCase() === 'true',
  frontendPort: toInt(process.env.FRONTEND_PORT, 3000),
  backendPort: toInt(process.env.BACKEND_PORT, 5000),
  appUrl: process.env.APP_URL || 'http://localhost:3000',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',

  mongoUri:
    process.env.MONGO_URI ||
    'mongodb://127.0.0.1:27017/blupant?replicaSet=rs0',
  mongoDbName: process.env.MONGO_DB_NAME || 'blupant',

  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET || 'dev_access_secret_blupant_fallback_key_32',
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_blupant_fallback_key_32',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  jwtIssuer: process.env.JWT_ISSUER || 'blupant-api',
  jwtAudience: process.env.JWT_AUDIENCE || 'blupant-client',

  otpHmacSecret:
    process.env.OTP_HMAC_SECRET || 'dev_otp_hmac_secret_blupant_fallback_32',
  otpExpiresInSeconds: toInt(process.env.OTP_EXPIRES_IN_SECONDS, 300),
  otpResendCooldownSeconds: toInt(process.env.OTP_RESEND_COOLDOWN_SECONDS, 30),
  otpMaxAttempts: toInt(process.env.OTP_MAX_ATTEMPTS, 5),
  otpMode: process.env.OTP_MODE || 'mock',

  bcryptRounds: toInt(process.env.BCRYPT_ROUNDS, 10),

  paymentMode: process.env.PAYMENT_MODE || 'mock',
  mockPaymentWebhookSecret:
    process.env.MOCK_PAYMENT_WEBHOOK_SECRET || 'dev_mock_payment_webhook_secret',

  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',

  crmMode: process.env.CRM_MODE || 'mock',
  crmWebhookSecret:
    process.env.CRM_WEBHOOK_SECRET || 'dev_mock_crm_webhook_secret',
  crmRedirectSecret:
    process.env.CRM_REDIRECT_SECRET || 'dev_mock_crm_redirect_secret',

  mapMode: process.env.MAP_MODE || 'mock',
  notificationMode: process.env.NOTIFICATION_MODE || 'mock',

  uploadMaxSizeMb: toInt(process.env.UPLOAD_MAX_SIZE_MB, 10),
  uploadDir: process.env.UPLOAD_DIR || path.resolve(__dirname, '../../uploads'),
  logLevel: process.env.LOG_LEVEL || 'info',
};

if (env.razorpayKeyId && env.razorpayKeyId.startsWith('rzp_live_')) {
  throw new Error('Live Razorpay credentials are forbidden in this prototype configuration.');
}

