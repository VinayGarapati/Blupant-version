import { spawn } from 'node:child_process';

const env = { ...process.env, DISABLE_RATE_LIMIT_FOR_BENCHMARK: 'true', LOG_LEVEL: 'warn' };
const srv = spawn('node', ['backend/src/dev-local.js'], { env, stdio: ['ignore', 'pipe', 'pipe'] });

srv.stderr.on('data', (d) => process.stderr.write(d));

let started = false;
const timer = setInterval(async () => {
  if (started) return;
  try {
    const r = await fetch('http://127.0.0.1:5000/ready');
    if (r.ok) {
      started = true;
      clearInterval(timer);
      console.log('Server ready, starting benchmark...');
      const bench = spawn('node', ['tests/load/node-benchmark.mjs'], { stdio: 'inherit' });
      bench.on('exit', (code) => {
        srv.kill();
        process.exit(code ?? 0);
      });
    }
  } catch {
    // waiting for /ready
  }
}, 1000);

setTimeout(() => {
  console.error('Benchmark runner timed out waiting for server');
  srv.kill();
  process.exit(1);
}, 120000).unref();

