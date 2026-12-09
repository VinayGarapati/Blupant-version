import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';

// In-memory store strictly for local DEMO_MODE sandbox retrieval by authorized demo toolbar
const demoOtpDisplayStore = new Map();

export class MockOtpAdapter {
  async sendOtp({ phone, otp, purpose }) {
    if (env.demoMode) {
      demoOtpDisplayStore.set(`${phone}:${purpose}`, {
        otp,
        issuedAt: new Date().toISOString(),
      });
    }
    logger.info({ phoneSuffix: phone.slice(-4), purpose, mode: 'mock' }, 'Simulated OTP dispatched');
    return { delivered: true, channel: 'MOCK_SMS' };
  }

  getDemoOtp(phone, purpose = 'LOGIN') {
    if (!env.demoMode) return null;
    return demoOtpDisplayStore.get(`${phone}:${purpose}`) || null;
  }
}

let adapter = new MockOtpAdapter();

export function getOtpAdapter() {
  return adapter;
}

export function setOtpAdapter(customAdapter) {
  adapter = customAdapter;
}

