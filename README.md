# Blupant — Healthcare Assistance Marketplace (MERN Prototype)

Blupant is a mobile-first healthcare assistance and equipment coordination marketplace prototype built on the MERN stack (MongoDB, Express.js, React 18 + Vite, Node.js 22) with Socket.IO real-time updates, simulated payments, free simulated Hyderabad GPS tracking, and a dummy CRM portal.

> **Important Notice**: This is a functional demonstration prototype using fictional data, simulated OTPs, tokenized mock payments, and simulated GPS/CRM/notifications. It is not a production clinical or financial system.

## Architecture & Tech Stack
- **Frontend**: React 18, Vite, Tailwind CSS, React Router, Zustand, TanStack Query, React Hook Form, Zod, Axios, Framer Motion, Lucide React, Socket.IO Client, React Leaflet, i18next (`en`, `te`, `hi`).
- **Backend**: Node.js 22 LTS, Express.js (ESM), MongoDB + Mongoose (44 schemas), JWT (in-memory access + HttpOnly rotating refresh cookie), bcrypt, Zod, Socket.IO + durable MongoDB Outbox, Helmet, CORS, Rate Limiting, Pino logging, PDFKit, Swagger/OpenAPI.
- **Infrastructure**: 3 core Docker containers (`frontend` Nginx on port 3000, `backend` Express on private port 5000, `mongodb` 7.0.16 single-node replica set `rs0`) + `mongo-init` replica initialization container.

## Quick Start (Docker Compose)
1. Generate local environment secrets:
   ```bash
   node scripts/bootstrap.mjs
   ```
2. Build and start all containers:
   ```bash
   docker compose up --build -d
   ```
3. Useful Docker commands:
   ```bash
   docker compose ps
   docker compose logs -f
   docker compose down
   ```
4. Reset demo data explicitly (never wiped on normal restarts):
   ```bash
   docker compose exec backend npm run seed:reset
   ```

## Local Standalone Run (Without Docker)
If Docker Desktop / local `mongod` is not installed, start the local in-memory replica set backend + Vite frontend:
```bash
node scripts/bootstrap.mjs
node scripts/dev-local.mjs
npm --prefix frontend run dev
```

## Key URLs
- **Application**: http://localhost:3000 (or http://localhost:5173 in Vite dev mode)
- **Backend API Base**: http://localhost:3000/api/v1
- **Swagger / OpenAPI Docs**: http://localhost:3000/api/docs
- **Dummy CRM Portal (Staff only)**: http://localhost:3000/demo-crm
- **Demo Control Panel (Staff only)**: http://localhost:3000/demo-control
- **Staff Login**: http://localhost:3000/staff-login

## Demo Accounts & OTP Instructions
In `DEMO_MODE=true`, allowlisted seeded accounts use OTP **`123456`**:
- **Customer**: Priya Sharma — `9000000001`
- **Provider (Assistant)**: Arjun Kumar — `9000000002`
- **Provider (Nurse)**: Ananya Rao — `9000000003`
- **Provider (Physio)**: Kiran Reddy — `9000000004`
- **Vendor**: CarePoint Equipment — `9000000005`
- **Pending Provider (Restricted)**: `9000000006`
- **Pending Vendor (Restricted)**: `9000000007`

Internal Demo Staff Accounts (bcrypt password login at `/staff-login`):
- **CRM Operator / Refund Maker**: `9000000098` / `BlupantStaff#2026`
- **Approver / Refund Checker / Demo Operator**: `9000000099` / `BlupantApprover#2026`

## Automated & Load Tests
- **Backend (Vitest + Supertest + MongoMemoryReplSet)**: `npm --prefix backend test`
- **Frontend (Vitest + React Testing Library)**: `npm --prefix frontend test`
- **Playwright E2E**: `npm run test:e2e`
- **k6 Load Test**: `k6 run -e VUS=50 tests/load/k6-blupant.js` (or `node tests/load/node-benchmark.mjs`)

## Documentation
- [ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- [API.md](./docs/API.md)
- [DATABASE.md](./docs/DATABASE.md)
- [WORKFLOWS.md](./docs/WORKFLOWS.md)
- [SCREEN-MAPPING.md](./docs/SCREEN-MAPPING.md)
- [TEST-REPORT.md](./docs/TEST-REPORT.md)

# Blupant

"# Blupant" 
"# Blupant" 
"# Blupant-version" 
"# Blupant-version" 
