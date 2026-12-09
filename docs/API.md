# Blupant REST & Real-time API Reference

Base URL (via Nginx proxy): `http://localhost:3000/api/v1`  
Interactive OpenAPI / Swagger UI: `http://localhost:3000/api/docs`  
OpenAPI JSON: `http://localhost:3000/api/docs.json`

## Authentication (`/api/v1/auth`)
- `POST /auth/request-otp` — Request 6-digit OTP (Indian mobile validation, 30s cooldown, IP+account rate limiting).
- `POST /auth/verify-otp` — Verify OTP (max 5 attempts, single-use HMAC hash check). Sets HttpOnly `blupant_rt` refresh cookie and returns in-memory JWT access token (or `registrationToken` for new users).
- `POST /auth/register` — Complete Customer onboarding (locked `CUSTOMER` role).
- `POST /auth/staff-login` — Password login (bcrypt) for internal Demo CRM / Approver / Demo Operator accounts.
- `POST /auth/refresh` — Rotate refresh token cookie; reuse of a revoked refresh token revokes the entire session family.
- `POST /auth/logout` / `POST /auth/logout-all` — Revoke current or all sessions.
- `GET /auth/me` — Authenticated user profile & partner application status.

## Customer (`/api/v1`)
- `GET /services`, `GET /equipment/available`
- `GET /customers/me`, `PATCH /customers/me`
- `GET|POST /customers/me/addresses`, `PATCH|DELETE /customers/me/addresses/:id`
- `POST|GET /bookings`, `GET|PATCH /bookings/:id`
- `POST /bookings/:id/equipment`, `POST /bookings/:id/quote`
- `POST /bookings/:id/cancel-quote`, `POST /bookings/:id/cancel`, `POST /bookings/:id/reschedule`
- `POST /bookings/:id/confirm-completion`, `POST /bookings/:id/review`
- `GET /bookings/:id/invoice`, `GET /bookings/:id/invoice/pdf`

## Provider (`/api/v1`)
- `POST /providers/onboarding`, `GET /providers/me`
- `PATCH /providers/me/availability`, `PATCH /providers/me/location`
- `GET /providers/me/requests`, `POST /provider-requests/:id/accept`, `POST /provider-requests/:id/reject`
- `GET /providers/me/jobs`, `POST /jobs/:id/arrive`, `POST /jobs/:id/verify-otp`, `PATCH /jobs/:id/tasks`, `POST /jobs/:id/complete`, `POST /jobs/:id/cancel`
- `GET /providers/me/schedule`, `GET /providers/me/earnings`, `GET /providers/me/payouts`, `POST /providers/me/payouts/request`

## Vendor (`/api/v1`)
- `POST /vendors/onboarding`, `GET /vendors/me`
- `GET|POST /vendors/me/equipment`, `PATCH /equipment/:id`
- `GET /vendors/me/orders`, `POST /equipment-orders/:id/accept|reject|dispatch|arrive|verify-handover|collect|condition|damage-report`
- `GET /vendors/me/earnings`, `GET /vendors/me/payouts`, `POST /vendors/me/payouts/request`

## Payments, Refunds & Support (`/api/v1`)
- `POST /payments/create-order`, `POST /payments/verify`, `GET /payments/:id/status`
- `POST /payments/webhooks/mock`, `POST /payments/webhooks/razorpay`, `GET /refunds/:id`
- `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`
- `GET /conversations`, `GET|POST /conversations/:id/messages`
- `POST|GET /support/tickets`, `GET /support/tickets/:id`, `POST /support/tickets/:id/messages`
- `POST /support/redirect`, `POST /support/redirect/exchange`, `POST /support/webhooks/mock`
- `POST /uploads`, `GET /uploads/:id/download`
- `GET|PATCH /crm/*`, `POST /demo/actions` (staff & `DEMO_MODE=true` gated)

