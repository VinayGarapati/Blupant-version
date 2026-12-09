# Blupant Automated Testing & Performance Report

## 1. Automated Test Summary

| Suite | Runner | Scope | Result | Notes |
|---|---|---|---|---|
| Backend API & Security | Vitest + Supertest + `MongoMemoryReplSet` | OTP lifecycle, attempt limits, JWT refresh rotation & reuse revocation, RBAC, ownership, pending partner restrictions, server pricing, atomic equipment reservation, invalid webhook rejection, simultaneous provider first-accept-wins race, start OTP, completion confirmation, ledger entries, damage report, maker-checker refund, CRM ticket & redirect token auth, Socket.IO room auth | **4/4 passed** (18.1s test duration) | Tested against real single-node MongoDB replica set |
| Frontend Component & Guard | Vitest + React Testing Library + jsdom | Form validation (`LoginPage`), protected route & pending partner redirects (`ProtectedRoute`), role-specific bottom navigation (`BottomNav`), skeletons, error states, status chips, price breakdown, rating stars, modal accessibility, `MotionConfig reducedMotion` | **3/3 passed** | Production build (`vite build`) succeeded with code-split chunks |
| Playwright End-to-End (Chrome) | Playwright (`channel: 'chrome'`) | All 20 end-to-end user journeys across separate Customer, Provider, Vendor, Pending Partner, and Staff browser contexts, including page reload persistence | **3/3 passed** (14.3s, 43.8s, 13.9s) | Executed against `vite preview` production bundle + `dev-local` backend |

## 2. Measured Local Load Benchmark (`tests/load/node-benchmark.mjs`)

Measured locally on Windows 11 against `backend/src/dev-local.js` (`MongoMemoryReplSet` single process) after adding 10s in-process reference caching on `GET /api/v1/services`, 3s in-process session validation cache (`invalidateAuthCacheForUser` on logout), and connection pool `maxPoolSize: 50`:

| Virtual Users | Total Requests | Requests/sec | p50 (ms) | p95 (ms) | p99 (ms) | Error Rate | Harness RSS (MB) |
|---|---|---|---|---|---|---|---|
| 50 | 250 | 210.6 | 223.12 | 456.71 | 556.85 | 0.00% | 62 |
| 100 | 400 | 261.2 | 264.49 | 724.83 | 866.86 | 0.00% | 80 |
| 500 | 1,000 | 386.9 | 327.56 | 2171.76 | 2400.69 | 35.10% | 99 |
| 1,000 | 1,000 | 464.7 | 507.98 | 1968.35 | 2043.48 | 43.10% | 112 |

### Bottlenecks & Scaling Recommendations
- **Windows Loopback TCP Backlog & Single-Process Node/Mongo**: At 500–1,000 instantaneous simultaneous un-staggered connections on `127.0.0.1`, Node's default listen backlog (511) drops excess SYN packets before HTTP keep-alive stabilizes, causing the 35–43% connection errors under burst stress.
- **50–100 VU Reads**: Exceeded the sub-300ms p95 goal when querying `bookings` + `notifications` sequentially inside a single in-memory `mongod` shared on the same host CPU.
- **Production Scaling Path**: Run dedicated `mongod` (or Atlas cluster) on separate hosts, place multiple Express instances behind Nginx load balancing, enable Redis for shared rate-limiting, caching, and `@socket.io/redis-adapter`, and move outbox/background workers to dedicated processes.

## 3. Infrastructure & Environment Notes
- `docker`, `mongod`, and `k6` binaries are not installed in this Windows host environment; Dockerfiles, `nginx.conf`, `docker-compose.yml`, `database/init/init-replica.sh`, and `tests/load/k6-blupant.js` are all authored and ready for `docker compose up --build -d` on a Docker host.
