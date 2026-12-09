import crypto from 'node:crypto';
import { env } from '../../config/env.js';
import { generateToken, signWebhookPayload, verifyWebhookSignature } from '../../utils/crypto.js';

export class MockPaymentAdapter {
  constructor() {
    this.mode = 'MOCK';
  }

  async createOrder({ orderRef, amountPaise, currency = 'INR', paymentMethod = 'UPI' }) {
    const providerOrderId = `mock_ord_${generateToken(8)}`;
    const paymentTokenRef = `tok_demo_${paymentMethod.toLowerCase()}_${generateToken(10)}`;
    return {
      providerGateway: 'MOCK',
      providerOrderId,
      paymentTokenRef,
      amountPaise,
      currency,
      checkoutUrl: `/payment/mock-checkout/${orderRef}`,
    };
  }

  async verifyCallback({ providerOrderId, providerTxnId }) {
    return {
      verified: Boolean(providerOrderId && providerTxnId),
      providerTxnId: providerTxnId || `mock_pay_${generateToken(8)}`,
      status: 'PAID',
    };
  }

  buildSignedWebhookEvent({ eventType, orderRef, providerOrderId, providerTxnId, amountPaise, currency = 'INR', status }) {
    const payload = {
      eventId: `evt_${generateToken(8)}`,
      eventType,
      orderRef,
      providerOrderId,
      providerTxnId: providerTxnId || `mock_pay_${generateToken(8)}`,
      amountPaise,
      currency,
      status,
      timestamp: new Date().toISOString(),
    };
    const rawBody = JSON.stringify(payload);
    const signature = signWebhookPayload(rawBody, env.mockPaymentWebhookSecret);
    return { payload, rawBody, signature };
  }

  verifyWebhookSignature(rawBody, signature) {
    return verifyWebhookSignature(rawBody, signature, env.mockPaymentWebhookSecret);
  }

  async createRefund({ providerTxnId, amountPaise }) {
    return {
      providerRefundId: `mock_rfnd_${generateToken(8)}`,
      status: 'REFUNDED',
      amountPaise,
      sourceTxnId: providerTxnId,
    };
  }
}

export class RazorpayTestAdapter {
  constructor() {
    if (!env.razorpayKeyId || !env.razorpayKeySecret) {
      throw new Error('Razorpay Test credentials missing');
    }
    if (env.razorpayKeyId.startsWith('rzp_live_')) {
      throw new Error('Live Razorpay credentials are rejected in prototype mode');
    }
    this.mode = 'RAZORPAY_TEST';
  }

  async createOrder({ orderRef, amountPaise, currency = 'INR' }) {
    const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
    const resp = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency,
        receipt: orderRef,
      }),
    });
    if (!resp.ok) {
      throw new Error(`Razorpay test order creation failed: ${resp.status}`);
    }
    const data = await resp.json();
    return {
      providerGateway: 'RAZORPAY_TEST',
      providerOrderId: data.id,
      paymentTokenRef: `rzp_test_${data.id}`,
      amountPaise: data.amount,
      currency: data.currency,
      keyId: env.razorpayKeyId,
    };
  }

  verifyCallback({ razorpayOrderId, razorpayPaymentId, razorpaySignature }) {
    const expected = crypto
      .createHmac('sha256', env.razorpayKeySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');
    const verified = expected === razorpaySignature;
    return {
      verified,
      providerTxnId: razorpayPaymentId,
      status: verified ? 'PAID' : 'FAILED',
    };
  }

  verifyWebhookSignature(rawBody, signature) {
    return verifyWebhookSignature(rawBody, signature, env.razorpayWebhookSecret);
  }

  async createRefund({ providerTxnId, amountPaise }) {
    const auth = Buffer.from(`${env.razorpayKeyId}:${env.razorpayKeySecret}`).toString('base64');
    const resp = await fetch(`https://api.razorpay.com/v1/payments/${providerTxnId}/refund`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ amount: amountPaise }),
    });
    if (!resp.ok) {
      throw new Error(`Razorpay test refund failed: ${resp.status}`);
    }
    const data = await resp.json();
    return {
      providerRefundId: data.id,
      status: 'REFUNDED',
      amountPaise: data.amount,
    };
  }
}

export function getPaymentAdapter() {
  if (
    env.paymentMode === 'razorpay' &&
    env.razorpayKeyId &&
    env.razorpayKeySecret &&
    !env.razorpayKeyId.startsWith('rzp_live_')
  ) {
    return new RazorpayTestAdapter();
  }
  return new MockPaymentAdapter();
}

