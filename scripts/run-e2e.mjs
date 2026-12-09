import { execSync, spawn } from 'node:child_process';
import net from 'node:net';

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const port = srv.address().port;
      srv.close(() => resolve(String(port)));
    });
    srv.on('error', reject);
  });
}

async function waitForUrl(url, label) {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Timed out waiting for ${label} at ${url}`);
}

async function main() {
  const BACKEND_PORT = await getFreePort();
  const FRONTEND_PORT = await getFreePort();

  const backend = spawn('node', ['backend/src/dev-local.js'], {
    env: { ...process.env, BACKEND_PORT, LOG_LEVEL: 'warn' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  backend.stderr.on('data', (d) => process.stderr.write(d));

  const vite = spawn(
    'npx.cmd',
    ['vite', 'preview', '--port', FRONTEND_PORT, '--host', '127.0.0.1', '--strictPort'],
    {
      cwd: 'frontend',
      env: {
        ...process.env,
        VITE_PORT: FRONTEND_PORT,
        VITE_API_TARGET: `http://127.0.0.1:${BACKEND_PORT}`,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: true,
    }
  );
  vite.stderr.on('data', (d) => process.stderr.write(d));

  const cleanup = () => {
    for (const proc of [backend, vite]) {
      if (proc?.pid) {
        try {
          if (process.platform === 'win32') {
            execSync(`taskkill /pid ${proc.pid} /T /F`, { stdio: 'ignore' });
          } else {
            proc.kill('SIGTERM');
          }
        } catch {}
      }
    }
  };

  try {
    await waitForUrl(`http://127.0.0.1:${BACKEND_PORT}/ready`, 'Backend');
    await waitForUrl(`http://127.0.0.1:${FRONTEND_PORT}/`, 'Frontend Vite');
    console.log(`Servers ready on ${BACKEND_PORT}/${FRONTEND_PORT}, launching Playwright E2E...`);

    const e2e = spawn('npx.cmd', ['playwright', 'test'], {
      env: { ...process.env, E2E_BASE_URL: `http://127.0.0.1:${FRONTEND_PORT}` },
      stdio: 'inherit',
      shell: true,
    });
    const code = await new Promise((resolve) => e2e.on('exit', resolve));
    cleanup();
    process.exit(code ?? 0);
  } catch (err) {
    console.error(err);
    cleanup();
    process.exit(1);
  }
}

main();
