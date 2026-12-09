// Progressive local concurrency benchmark harness (50, 100, 500, 1000 virtual users)
// Runs against the local Express + MongoMemoryReplSet instance without external network dependencies.
import { performance } from 'node:perf_hooks';

const BASE = process.env.BENCH_BASE_URL || 'http://127.0.0.1:5000/api/v1';

async function getToken() {
  await fetch(`${BASE}/auth/request-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: '9000000001', purpose: 'LOGIN' }),
  });
  const r = await fetch(`${BASE}/auth/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone: '9000000001', otp: '123456', purpose: 'LOGIN' }),
  });
  const j = await r.json();
  return j.data.accessToken;
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return Number(sorted[idx].toFixed(2));
}

async function runStage(vus, requestsPerVu, token) {
  const latencies = [];
  let errors = 0;
  const startAll = performance.now();

  const workers = Array.from({ length: vus }, async (_, idx) => {
    for (let i = 0; i < requestsPerVu; i++) {
      const url =
        (idx + i) % 3 === 0
          ? `${BASE}/services`
          : (idx + i) % 3 === 1
            ? `${BASE}/bookings?tab=upcoming&limit=10`
            : `${BASE}/notifications`;
      const t0 = performance.now();
      try {
        const resp = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
        });
        await resp.arrayBuffer();
        if (!resp.ok) errors++;
      } catch {
        errors++;
      }
      latencies.push(performance.now() - t0);
    }
  });

  await Promise.all(workers);
  const elapsedSec = (performance.now() - startAll) / 1000;
  latencies.sort((a, b) => a - b);
  const totalReq = vus * requestsPerVu;
  const memMb = Math.round(process.memoryUsage().rss / (1024 * 1024));

  return {
    vus,
    totalReq,
    rps: Number((totalReq / elapsedSec).toFixed(1)),
    p50Ms: percentile(latencies, 50),
    p95Ms: percentile(latencies, 95),
    p99Ms: percentile(latencies, 99),
    errorRatePct: Number(((errors / totalReq) * 100).toFixed(2)),
    harnessMemoryMb: memMb,
  };
}

async function main() {
  const token = await getToken();
  const stages = [
    { vus: 50, reqs: 5 },
    { vus: 100, reqs: 4 },
    { vus: 500, reqs: 2 },
    { vus: 1000, reqs: 1 },
  ];
  const results = [];
  for (const s of stages) {
    const r = await runStage(s.vus, s.reqs, token);
    results.push(r);
    console.log(JSON.stringify(r));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

