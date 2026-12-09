# Blupant Architecture

## Overview
Blupant is a mobile-first healthcare assistance marketplace built as a three-container modular monolith:
1. **Frontend (`blupant-frontend`)**: React 18 + Vite + Tailwind CSS + Zustand + TanStack Query + Framer Motion + React Leaflet + Socket.IO client, built into static assets and served by Nginx on `http://localhost:3000`. Nginx serves SPA routes, compresses static assets, caches hashed assets immutably, and reverse-proxies `/api/*` and `/socket.io/*` to the private backend.
2. **Backend (`blupant-backend`)**: Node.js 22 + Express + Mongoose + Socket.IO + Zod + Pino + Swagger/OpenAPI running on private port `5000` under a non-root container user (`blupant`).
3. **Database (`blupant-mongodb`)**: Pinned `mongo:7.0.16` Community Edition configured as a single-node replica set (`rs0`) with authentication and persistent Docker volumes (`blupant_mongo_data`, `blupant_uploads`).

## Modular Backend Layers
- `src/config/`: Environment parsing (`env.js`), Pino redacted logger (`logger.js`), MongoDB connection pooling & transaction helper (`database.js`), OpenAPI spec (`swagger.js`).
- `src/models/`: 44 Mongoose schemas across 6 domain modules (`identity`, `booking`, `vendor`, `finance`, `communication`, `operational`).
- `src/integrations/`: Replaceable adapters for `otp`, `payment` (Mock default + Razorpay Test Mode), `crm` (MockCRMAdapter), `maps` (bundled Hyderabad routes + optional OSM tiles), and `notifications`.
- `src/services/`: Business logic isolated from controllers (auth, booking state machine, pricing, matching, payments, ledger, payouts, provider/vendor ops, outbox publishing, demo control).
- `src/middleware/`: JWT verification, RBAC role guards, partner approval enforcement, staff permission checks, CSRF origin/header verification for cookie refresh/logout, idempotency keys, Multer secure uploads, Helmet, CORS, rate limiters.
- `src/sockets/`: JWT-authenticated Socket.IO rooms (`user:{id}`, `booking:{id}`, `provider:{id}`, `vendor:{id}`, `order:{id}`, `conversation:{id}`, `staff:crm`) fed by a durable MongoDB `OutboxEvent` collection with atomic lease claiming.

## Scaling Notes
- Express REST endpoints are stateless for normal requests (access tokens verified via JWT + active `AuthSession`).
- The default prototype uses in-memory rate limiting and the default single-instance Socket.IO adapter; horizontal scaling across multiple backend instances requires adding Redis (`@socket.io/redis-adapter`, shared rate-limit store, and shared cache) behind a load balancer.

