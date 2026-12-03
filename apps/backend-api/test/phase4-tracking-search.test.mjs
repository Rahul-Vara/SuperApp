import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { spawn } from 'node:child_process';
import net from 'node:net';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { PrismaClient } from '@prisma/client';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is required to run phase4-tracking-search.test.mjs');
}

const TEST_JWT_SECRET = 'p4_trk_high_entropy_secret_7b4e19c30a8f52d6198b4e2f01';
const runTag = randomUUID().slice(0, 8);

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

function updateCookieJar(res, jar) {
  const cookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  for (const raw of cookies) {
    const [pair] = raw.split(';');
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    const name = pair.slice(0, eqIdx).trim();
    const val = pair.slice(eqIdx + 1).trim();
    if (!val) jar.delete(name);
    else jar.set(name, val);
  }
}

async function apiJson(baseUrl, pathname, { method = 'GET', body, jar, headers = {} } = {}) {
  const reqHeaders = { ...headers };
  if (jar && jar.size > 0) {
    reqHeaders.cookie = Array.from(jar.entries())
      .map(([k, v]) => `${k}=${v}`)
      .join('; ');
    const upper = method.toUpperCase();
    if (
      upper !== 'GET' &&
      upper !== 'HEAD' &&
      upper !== 'OPTIONS' &&
      reqHeaders['x-csrf-token'] === undefined &&
      jar.has('superapp_csrf_token')
    ) {
      reqHeaders['x-csrf-token'] = jar.get('superapp_csrf_token');
    }
  }
  let payload = body;
  if (body && typeof body !== 'string') {
    reqHeaders['content-type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers: reqHeaders,
    body: payload,
  });
  if (jar) updateCookieJar(res, jar);
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // non-JSON
  }
  return { status: res.status, json, text };
}

let serverProc;
let prismaClient;
let baseUrl = '';

before(async () => {
  prismaClient = new PrismaClient();
  const port = await getFreePort();
  baseUrl = `http://127.0.0.1:${port}/api/v1`;
  const backendRoot = new URL('..', import.meta.url).pathname.replace(/\/$/, '');

  serverProc = spawn(process.execPath, [`${backendRoot}/dist/main.js`], {
    cwd: backendRoot,
    env: {
      ...process.env,
      NODE_ENV: 'development',
      PORT: String(port),
      APP_URL: `http://127.0.0.1:${port}`,
      JWT_SECRET: TEST_JWT_SECRET,
      JWT_EXPIRES_IN: '15m',
      JWT_REFRESH_EXPIRES_IN: '2d',
      RATE_LIMIT_MAX_REQUESTS: '500',
      SWAGGER_ENABLED: 'false',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const deadline = Date.now() + 20000;
  let healthy = false;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/health`);
      if (res.ok) {
        healthy = true;
        break;
      }
    } catch {
      // booting
    }
    await delay(250);
  }
  assert.equal(healthy, true, 'Backend must boot cleanly for tracking/search tests');
});

after(async () => {
  if (serverProc && !serverProc.killed) {
    serverProc.kill('SIGTERM');
    await delay(300);
    if (!serverProc.killed) serverProc.kill('SIGKILL');
  }
  await prismaClient?.$disconnect();
});

test('P2-004: seed script enforces non-predictable admin password and passwordRotationRequired=true', async () => {
  const seedPath = path.resolve(import.meta.dirname, '../prisma/seed.ts');
  const seedSource = await fs.readFile(seedPath, 'utf8');
  assert.equal(
    seedSource.includes("process.env.SEED_DEMO_PASSWORD?.trim() || 'SuperApp@123'"),
    false,
    'seed.ts must not fall back to predictable SuperApp@123',
  );
  assert.ok(
    seedSource.includes('passwordRotationRequired: true'),
    'seed.ts must mark seeded admin accounts with passwordRotationRequired: true',
  );
});

test('Phase 4.1/4.2 Tracking: requires authentication, enforces booking/order ownership, and returns 404 for unknown codes', async () => {
  const vendor1Jar = new Map();
  const vendor2Jar = new Map();
  const cust1Jar = new Map();
  const cust2Jar = new Map();

  const v1Email = `p4-trk-v1-${runTag}@superapp.local`;
  const v2Email = `p4-trk-v2-${runTag}@superapp.local`;

  await apiJson(baseUrl, '/auth/vendor/register', {
    method: 'POST',
    jar: vendor1Jar,
    body: {
      name: 'Track Vendor 1',
      email: v1Email,
      password: 'VendorPass@123',
      businessName: `Track Biz 1 ${runTag}`,
      city: 'Bengaluru',
      categorySlug: 'home-services',
    },
  });
  await apiJson(baseUrl, '/auth/vendor/register', {
    method: 'POST',
    jar: vendor2Jar,
    body: {
      name: 'Track Vendor 2',
      email: v2Email,
      password: 'VendorPass@123',
      businessName: `Track Biz 2 ${runTag}`,
      city: 'Bengaluru',
      categorySlug: 'home-services',
    },
  });
  await prismaClient.vendor.updateMany({
    where: { email: { in: [v1Email, v2Email] } },
    data: { status: 'APPROVED', isVerified: true },
  });

  const srvRes = await apiJson(baseUrl, '/services', {
    method: 'POST',
    jar: vendor1Jar,
    body: {
      categorySlug: 'home-services',
      name: `Track Service ${runTag}`,
      basePrice: 500,
    },
  });
  const srvId = srvRes.json.data.id;
  await prismaClient.vendorService.update({
    where: { id: srvId },
    data: { approvalStatus: 'APPROVED' },
  });

  await apiJson(baseUrl, '/auth/customer/register', {
    method: 'POST',
    jar: cust1Jar,
    body: {
      name: 'Track Cust 1',
      email: `p4-trk-c1-${runTag}@superapp.local`,
      password: 'CustomerPass@123',
    },
  });
  await apiJson(baseUrl, '/auth/customer/register', {
    method: 'POST',
    jar: cust2Jar,
    body: {
      name: 'Track Cust 2',
      email: `p4-trk-c2-${runTag}@superapp.local`,
      password: 'CustomerPass@123',
    },
  });

  const tomorrow = new Date(Date.now() + 72 * 60 * 60 * 1000);
  const datePart = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(tomorrow);

  const bkRes = await apiJson(baseUrl, '/orders/bookings', {
    method: 'POST',
    jar: cust1Jar,
    body: { vendorServiceId: srvId, scheduledAt: `${datePart}T14:00:00+05:30` },
  });
  assert.equal(bkRes.status, 201);
  const bookingCode = bkRes.json.data.bookingCode;

  // Unauthenticated lookup blocked (401)
  assert.equal((await apiJson(baseUrl, `/tracking/${bookingCode}`)).status, 401);

  // Unknown reference returns 404 (not fake preview template)
  assert.equal((await apiJson(baseUrl, '/tracking/BK-99999999', { jar: cust1Jar })).status, 404);

  // Owning customer can view tracking (200)
  const ownerGet = await apiJson(baseUrl, `/tracking/${bookingCode}`, { jar: cust1Jar });
  assert.equal(ownerGet.status, 200);
  assert.equal(ownerGet.json.data.source, 'database');

  // Another customer is forbidden (403)
  assert.equal((await apiJson(baseUrl, `/tracking/${bookingCode}`, { jar: cust2Jar })).status, 403);

  // Non-owning vendor is forbidden from viewing or appending tracking events (403)
  assert.equal((await apiJson(baseUrl, `/tracking/${bookingCode}`, { jar: vendor2Jar })).status, 403);
  assert.equal(
    (
      await apiJson(baseUrl, `/tracking/${bookingCode}/events`, {
        method: 'POST',
        jar: vendor2Jar,
        body: { stepKey: 'EN_ROUTE', title: 'Hijacked', description: 'Should fail' },
      })
    ).status,
    403,
  );

  // Owning vendor can append tracking event (201)
  const appendRes = await apiJson(baseUrl, `/tracking/${bookingCode}/events`, {
    method: 'POST',
    jar: vendor1Jar,
    body: {
      stepKey: 'TECHNICIAN_ASSIGNED',
      title: 'Technician assigned',
      description: 'Specialist is on the way.',
      locationLabel: 'Indiranagar Hub',
    },
  });
  assert.equal(appendRes.status, 201);
});

