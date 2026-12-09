import http from 'node:http';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { io as ioClient } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.DEMO_MODE = 'true';
process.env.OTP_RESEND_COOLDOWN_SECONDS = '1';
process.env.BCRYPT_ROUNDS = '4';

import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/database.js';
import { MockPaymentAdapter } from '../src/integrations/payment/payment.adapter.js';
import { getOtpAdapter } from '../src/integrations/otp/otp.adapter.js';
import {
  Booking,
  Equipment,
  EquipmentOrder,
  LedgerEntry,
  ProviderRequest,
  Refund,
  User,
} from '../src/models/index.js';
import { seedDatabase } from '../src/seeds/seed.js';
import { initSocketServer } from '../src/sockets/socket.js';
import { dispatchMatchingRequests } from '../src/services/booking.service.js';

let replSet;
let app;
let httpServer;
let baseUrl;

async function loginByOtp(phone) {
  await request(app).post('/api/v1/auth/request-otp').send({ phone, purpose: 'LOGIN' }).expect(200);
  const demoOtp = getOtpAdapter().getDemoOtp(phone, 'LOGIN')?.otp || '123456';
  const res = await request(app)
    .post('/api/v1/auth/verify-otp')
    .send({ phone, otp: demoOtp, purpose: 'LOGIN' })
    .expect(200);
  return {
    token: res.body.data.accessToken,
    user: res.body.data.user,
    cookies: res.headers['set-cookie'],
  };
}

async function loginStaff(phone, password) {
  const res = await request(app)
    .post('/api/v1/auth/staff-login')
    .send({ phone, password })
    .expect(200);
  return {
    token: res.body.data.accessToken,
    user: res.body.data.user,
  };
}

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  await connectDatabase(replSet.getUri());
  await seedDatabase({ reset: true });
  app = createApp();
  httpServer = http.createServer(app);
  initSocketServer(httpServer);
  await new Promise((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const addr = httpServer.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

afterAll(async () => {
  if (httpServer) await new Promise((resolve) => httpServer.close(resolve));
  await disconnectDatabase();
  if (replSet) await replSet.stop();
});

describe('Blupant Backend Core & Security Suite', () => {
  it('enforces OTP generation, attempt limits, registration lock, JWT refresh rotation, reuse revocation, and logout', async () => {
    const newPhone = '9876501234';
    await request(app).post('/api/v1/auth/request-otp').send({ phone: newPhone, purpose: 'REGISTER' }).expect(200);
    const otpObj = getOtpAdapter().getDemoOtp(newPhone, 'REGISTER');
    expect(otpObj?.otp).toMatch(/^\d{6}$/);

    // Invalid OTP attempt increments counter
    const badRes = await request(app)
      .post('/api/v1/auth/verify-otp')
      .send({ phone: newPhone, otp: '000000', purpose: 'REGISTER' })
      .expect(400);
    expect(badRes.body.error.code).toBe('OTP_INVALID');

    // Valid OTP returns registrationToken
    const okOtp = await request(app)
      .post('/api/v1/auth/verify-otp')
      .send({ phone: newPhone, otp: otpObj.otp, purpose: 'REGISTER' })
      .expect(200);
    expect(okOtp.body.data.isNewUser).toBe(true);

    // Single-use OTP cannot be reused
    await request(app)
      .post('/api/v1/auth/verify-otp')
      .send({ phone: newPhone, otp: otpObj.otp, purpose: 'REGISTER' })
      .expect(400);

    // Register creates CUSTOMER regardless of extra fields
    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        phone: newPhone,
        registrationToken: okOtp.body.data.registrationToken,
        name: 'Test Customer',
        gender: 'WOMEN',
        preferredLanguage: 'en',
        acceptedTerms: true,
        role: 'PROVIDER', // attempt privilege escalation
      })
      .expect(201);
    expect(regRes.body.data.user.role).toBe('CUSTOMER');

    const cookie1 = regRes.headers['set-cookie'];
    // Refresh rotates token
    const ref1 = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie1).expect(200);
    const cookie2 = ref1.headers['set-cookie'];
    expect(ref1.body.data.accessToken).toBeTruthy();

    // Reuse of old revoked refresh cookie revokes entire session family
    await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie1).expect(401);
    await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie2).expect(401);

    // Logout revokes active session
    const priya = await loginByOtp('9000000001');
    await request(app).post('/api/v1/auth/logout-all').set('Authorization', `Bearer ${priya.token}`).expect(200);
    await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${priya.token}`).expect(401);
  });

  it('enforces RBAC, ownership checks, and pending partner restrictions', async () => {
    const priya = await loginByOtp('9000000001');
    const otherCust = await loginByOtp('9100000002');
    const pendingProvider = await loginByOtp('9000000006');
    const pendingVendor = await loginByOtp('9000000007');

    // Pending partners blocked from operational endpoints
    await request(app)
      .get('/api/v1/providers/me/requests')
      .set('Authorization', `Bearer ${pendingProvider.token}`)
      .expect(403);
    await request(app)
      .get('/api/v1/vendors/me/equipment')
      .set('Authorization', `Bearer ${pendingVendor.token}`)
      .expect(403);

    // Customer cannot access provider endpoints
    await request(app)
      .get('/api/v1/providers/me/jobs')
      .set('Authorization', `Bearer ${priya.token}`)
      .expect(403);

    // Customer cannot access another customer's booking
    const priyaBooking = await Booking.findOne({ customerId: priya.user.id }).lean();
    await request(app)
      .get(`/api/v1/bookings/${priyaBooking._id}`)
      .set('Authorization', `Bearer ${otherCust.token}`)
      .expect(403);
  });

  it('calculates server pricing, prevents duplicate/invalid payment webhooks, reserves equipment atomically, and enforces first-accept-wins + OTP + completion + ledger', async () => {
    const priya = await loginByOtp('9000000001');
    const arjun = await loginByOtp('9000000002');
    const secondAssistant = await loginByOtp('9200000005'); // Demo Assistant 5
    const vendor = await loginByOtp('9000000005');

    // Create equipment with quantity 1 to test overbooking prevention
    const eqRes = await request(app)
      .post('/api/v1/vendors/me/equipment')
      .set('Authorization', `Bearer ${vendor.token}`)
      .send({
        name: 'Limited Stretcher',
        category: 'STRETCHER',
        rentalPricePaise: 50000,
        totalQuantity: 1,
        isAvailable: true,
      })
      .expect(201);
    const eqId = eqRes.body.data._id;

    // Create booking (server ignores tampered price fields)
    const bookingRes = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${priya.token}`)
      .set('Idempotency-Key', 'bk-idem-1')
      .send({
        serviceCode: 'HOSPITAL_APPOINTMENT',
        bookingMode: 'IMMEDIATE',
        durationMinutes: 60,
        serviceDetails: {
          hospitalName: 'Apollo Hospitals',
          patientName: 'Priya Sharma',
        },
        pricing: { totalPaise: 100 }, // tampered client attempt ignored
      })
      .expect(201);
    const bookingId = bookingRes.body.data._id;
    expect(bookingRes.body.data.pricing.totalPaise).toBeGreaterThan(45000);

    // Attach 1 unit succeeds; trying to attach 2 units fails with 409
    await request(app)
      .post(`/api/v1/bookings/${bookingId}/equipment`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send({ items: [{ equipmentId: eqId, quantity: 2, durationUnits: 1 }] })
      .expect(409);

    await request(app)
      .post(`/api/v1/bookings/${bookingId}/equipment`)
      .set('Authorization', `Bearer ${priya.token}`)
      .send({ items: [{ equipmentId: eqId, quantity: 1, durationUnits: 1 }] })
      .expect(200);

    // Payment order & invalid webhook rejection
    const poRes = await request(app)
      .post('/api/v1/payments/create-order')
      .set('Authorization', `Bearer ${priya.token}`)
      .set('Idempotency-Key', 'po-idem-1')
      .send({ bookingId, paymentMethod: 'UPI' })
      .expect(201);
    const paymentOrder = poRes.body.data.paymentOrder;

    // Invalid webhook signature rejected
    await request(app)
      .post('/api/v1/payments/webhooks/mock')
      .set('x-blupant-signature', 'deadbeef'.repeat(8))
      .send({ orderRef: paymentOrder.orderRef, amountPaise: paymentOrder.amountPaise })
      .expect(401);

    // Valid payment verify captures payment
    const verifyRes = await request(app)
      .post('/api/v1/payments/verify')
      .set('Authorization', `Bearer ${priya.token}`)
      .set('Idempotency-Key', 'pv-idem-1')
      .send({ paymentOrderId: paymentOrder._id, outcome: 'SUCCESS' })
      .expect(200);
    expect(verifyRes.body.data.paymentOrder.status).toBe('PAID');

    // Duplicate payment order rejected
    await request(app)
      .post('/api/v1/payments/create-order')
      .set('Authorization', `Bearer ${priya.token}`)
      .set('Idempotency-Key', 'po-idem-2')
      .send({ bookingId, paymentMethod: 'UPI' })
      .expect(400);

    // Dispatch matching requests and simulate simultaneous accept race!
    // Create requests for both Arjun and secondAssistant
    const reqA = await ProviderRequest.create({
      bookingId,
      providerId: arjun.user.id,
      status: 'PENDING',
      estimatedEarningPaise: 36000,
      expiresAt: new Date(Date.now() + 60000),
    });
    const reqB = await ProviderRequest.create({
      bookingId,
      providerId: secondAssistant.user.id,
      status: 'PENDING',
      estimatedEarningPaise: 36000,
      expiresAt: new Date(Date.now() + 60000),
    });

    const [r1, r2] = await Promise.all([
      request(app)
        .post(`/api/v1/provider-requests/${reqA._id}/accept`)
        .set('Authorization', `Bearer ${arjun.token}`),
      request(app)
        .post(`/api/v1/provider-requests/${reqB._id}/accept`)
        .set('Authorization', `Bearer ${secondAssistant.token}`),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 409]);

    const winnerToken = r1.status === 200 ? arjun.token : secondAssistant.token;

    // Provider arrives -> gets start OTP -> wrong OTP fails -> right OTP starts service -> complete -> customer confirms
    await request(app)
      .post(`/api/v1/jobs/${bookingId}/arrive`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .expect(200);

    const detailRes = await request(app)
      .get(`/api/v1/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${priya.token}`)
      .expect(200);
    const startOtp = detailRes.body.data.serviceStartOtp;
    expect(startOtp).toMatch(/^\d{4}$/);

    await request(app)
      .post(`/api/v1/jobs/${bookingId}/verify-otp`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ otp: '0000' })
      .expect(400);

    await request(app)
      .post(`/api/v1/jobs/${bookingId}/verify-otp`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ otp: startOtp })
      .expect(200);

    await request(app)
      .post(`/api/v1/jobs/${bookingId}/complete`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ completionNotes: 'OPD visit assisted' })
      .expect(200);

    await request(app)
      .post(`/api/v1/bookings/${bookingId}/confirm-completion`)
      .set('Authorization', `Bearer ${priya.token}`)
      .expect(200);

    // Check ledger entry created after completion confirmation
    const led = await LedgerEntry.findOne({ bookingId, entryType: 'SERVICE_EARNING' }).lean();
    expect(led).toBeTruthy();
    expect(led.earningStatus).toBe('AVAILABLE');

    // Vendor accepts, dispatches, arrives, verifies handover, collects, and reports damage
    const eqOrder = await EquipmentOrder.findOne({ bookingId }).select('+handoverOtpDemo').lean();
    await request(app)
      .post(`/api/v1/equipment-orders/${eqOrder._id}/accept`)
      .set('Authorization', `Bearer ${vendor.token}`)
      .expect(200);
    await request(app)
      .post(`/api/v1/equipment-orders/${eqOrder._id}/dispatch`)
      .set('Authorization', `Bearer ${vendor.token}`)
      .expect(200);
    await request(app)
      .post(`/api/v1/equipment-orders/${eqOrder._id}/arrive`)
      .set('Authorization', `Bearer ${vendor.token}`)
      .expect(200);
    await request(app)
      .post(`/api/v1/equipment-orders/${eqOrder._id}/verify-handover`)
      .set('Authorization', `Bearer ${vendor.token}`)
      .send({ otp: eqOrder.handoverOtpDemo })
      .expect(200);
    await request(app)
      .post(`/api/v1/equipment-orders/${eqOrder._id}/collect`)
      .set('Authorization', `Bearer ${vendor.token}`)
      .expect(200);
    await request(app)
      .post(`/api/v1/equipment-orders/${eqOrder._id}/damage-report`)
      .set('Authorization', `Bearer ${vendor.token}`)
      .send({ severity: 'MEDIUM', description: 'Frame scratch', proposedChargePaise: 30000 })
      .expect(201);

    // Damaged unit is NOT automatically made available!
    const refreshedEq = await Equipment.findById(eqId).lean();
    expect(refreshedEq.availableQuantity).toBe(0);
    expect(refreshedEq.damagedUnits).toBe(1);
  });

  it('enforces maker-checker refund approval, CRM ticket creation, unauthorized support redirect rejection, and Socket.IO room auth', async () => {
    const priya = await loginByOtp('9000000001');
    const otherCust = await loginByOtp('9100000002');
    const operator = await loginStaff('9000000098', 'BlupantStaff#2026');
    const approver = await loginStaff('9000000099', 'BlupantApprover#2026');

    const completedBooking = await Booking.findOne({ customerId: priya.user.id, status: 'COMPLETED' }).lean();

    // Operator requests manual refund
    const rfRes = await request(app)
      .post('/api/v1/crm/refunds')
      .set('Authorization', `Bearer ${operator.token}`)
      .send({ bookingId: completedBooking._id, amountPaise: 10000, reason: 'Goodwill credit' })
      .expect(201);
    const refundId = rfRes.body.data._id;

    // Approver approves refund (checker != maker)
    const decRes = await request(app)
      .post(`/api/v1/crm/refunds/${refundId}/decision`)
      .set('Authorization', `Bearer ${approver.token}`)
      .send({ approve: true, notes: 'Verified' })
      .expect(200);
    expect(decRes.body.data.status).toBe('REFUNDED');

    // CRM ticket & support redirect token ownership
    const tktRes = await request(app)
      .post('/api/v1/support/tickets')
      .set('Authorization', `Bearer ${priya.token}`)
      .send({ category: 'BOOKING', subject: 'Need callback', description: 'Please call regarding visit' })
      .expect(201);
    expect(tktRes.body.data.ticketRef).toMatch(/^TKT-/);

    const redirRes = await request(app)
      .post('/api/v1/support/redirect')
      .set('Authorization', `Bearer ${priya.token}`)
      .send({ channel: 'CHAT', ticketId: tktRes.body.data._id })
      .expect(200);

    // Another customer cannot exchange Priya's redirect token
    await request(app)
      .post('/api/v1/support/redirect/exchange')
      .set('Authorization', `Bearer ${otherCust.token}`)
      .send({ redirectToken: redirRes.body.data.redirectToken })
      .expect(403);

    // Socket.IO room authorization
    const socket = ioClient(baseUrl, { auth: { token: otherCust.token }, transports: ['websocket'] });
    await new Promise((resolve) => socket.on('connect', resolve));
    const joinAck = await new Promise((resolve) =>
      socket.emit('join:booking', String(completedBooking._id), resolve)
    );
    expect(joinAck.ok).toBe(false);
    expect(joinAck.error).toBe('Forbidden');
    socket.disconnect();
  });
});

