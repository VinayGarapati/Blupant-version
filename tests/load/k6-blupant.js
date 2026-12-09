import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000/api/v1';
const SCENARIO = __ENV.VUS || '50';

export const options = {
  stages: [
    { duration: '15s', target: Number(SCENARIO) },
    { duration: '30s', target: Number(SCENARIO) },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<500'],
  },
};

export function setup() {
  http.post(`${BASE_URL}/auth/request-otp`, JSON.stringify({ phone: '9000000001', purpose: 'LOGIN' }), {
    headers: { 'Content-Type': 'application/json' },
  });
  const res = http.post(
    `${BASE_URL}/auth/verify-otp`,
    JSON.stringify({ phone: '9000000001', otp: '123456', purpose: 'LOGIN' }),
    { headers: { 'Content-Type': 'application/json' } }
  );
  const body = JSON.parse(res.body);
  return { token: body.data.accessToken };
}

export default function (data) {
  const headers = {
    Authorization: `Bearer ${data.token}`,
    'Content-Type': 'application/json',
  };

  const servicesRes = http.get(`${BASE_URL}/services`);
  check(servicesRes, { 'services 200': (r) => r.status === 200 });

  const bookingsRes = http.get(`${BASE_URL}/bookings?tab=upcoming&limit=10`, { headers });
  check(bookingsRes, { 'bookings 200': (r) => r.status === 200 });

  const notifRes = http.get(`${BASE_URL}/notifications`, { headers });
  check(notifRes, { 'notifications 200': (r) => r.status === 200 });

  sleep(0.5);
}

