import { execSync, spawn } from 'node:child_process';

const backend = spawn('node', ['backend/src/dev-local.js'], {
  env: { ...process.env, BACKEND_PORT: '5000', LOG_LEVEL: 'info' },
  stdio: 'inherit',
});

const vite = spawn(
  'npx.cmd',
  ['vite', 'preview', '--port', '3000', '--host', '0.0.0.0', '--strictPort'],
  {
    cwd: 'frontend',
    env: {
      ...process.env,
      VITE_PORT: '3000',
      VITE_API_TARGET: 'http://127.0.0.1:5000',
    },
    stdio: 'inherit',
    shell: true,
  }
);

function shutdown() {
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
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
