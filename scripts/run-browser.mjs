import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const shouldOpenBrowser = !args.includes('--no-open');

const SERVICES = [
  { name: 'backend-api', filter: '@superapp/backend-api', port: 4000, path: '/api/v1/health', open: false },
  { name: 'customer-app', filter: '@superapp/customer-app', port: 5173, path: '/', open: true },
  { name: 'vendor-portal', filter: '@superapp/vendor-portal', port: 5174, path: '/', open: false },
  { name: 'admin-portal', filter: '@superapp/admin-portal', port: 5175, path: '/', open: false },
];

function resolvePnpmCommand() {
  const nvmNodeBin = path.join(
    process.env.HOME || '',
    '.nvm/versions/node/v22.23.4/bin',
  );
  const env = { ...process.env };
  if (existsSync(nvmNodeBin) && !(env.PATH || '').includes(nvmNodeBin)) {
    env.PATH = `${nvmNodeBin}:${env.PATH || ''}`;
  }
  return { cmd: process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm', env };
}

async function waitForUrl(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

function openInBrowser(url) {
  const platform = process.platform;
  const opener =
    platform === 'darwin'
      ? ['open', [url]]
      : platform === 'win32'
        ? ['cmd', ['/c', 'start', '', url]]
        : ['xdg-open', [url]];

  try {
    const proc = spawn(opener[0], opener[1], { stdio: 'ignore', detached: true });
    proc.unref();
  } catch {
    console.log(`Open manually in browser: ${url}`);
  }
}

async function main() {
  const { cmd, env } = resolvePnpmCommand();
  const children = [];

  const shutdown = () => {
    for (const child of children) {
      if (!child.killed) child.kill('SIGTERM');
    }
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  console.log('Starting SuperApp services for browser preview...');

  for (const svc of SERVICES) {
    const child = spawn(cmd, ['--filter', svc.filter, 'dev'], {
      env,
      stdio: 'inherit',
    });
    children.push(child);
  }

  const ready = await waitForUrl('http://localhost:5173/');
  console.log('\n--------------------------------------------------');
  console.log('SuperApp URLs:');
  console.log('  Customer App  : http://localhost:5173');
  console.log('  Vendor Portal : http://localhost:5174');
  console.log('  Admin Portal  : http://localhost:5175');
  console.log('  Backend Health: http://localhost:4000/api/v1/health');
  console.log('--------------------------------------------------\n');

  if (ready && shouldOpenBrowser) {
    openInBrowser('http://localhost:5173');
  }
}

main();

