import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { spawn } from 'node:child_process';
import net from 'node:net';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { PrismaClient } from '@prisma/client';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is required to run phase4-milestone2.test.mjs');
}

const TEST_JWT_SECRET = 'p4_m2_high_entropy_secret_3f9c82a1e7d504b6198a3c2e01';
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

function futureIstDateString(daysAhead) {
  const dt = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  const datePart = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(dt);
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
  })
    .format(dt)
    .toUpperCase()
    .slice(0, 3);
  return { datePart, weekday };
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
  assert.equal(healthy, true, 'Backend must boot cleanly for Phase 4.2 tests');
});

after(async () => {
  if (serverProc && !serverProc.killed) {
    serverProc.kill('SIGTERM');
    await delay(300);
    if (!serverProc.killed) serverProc.kill('SIGKILL');
  }
  await prismaClient?.$disconnect();
});

test('Phase 4.2: booking initiation, service availability rules, concurrent overlap lock, lifecycle notifications, and admin monitoring', async () => {
  const bcrypt = await import('bcryptjs');
  const vendorJar = new Map();
  const cust1Jar = new Map();
  const cust2Jar = new Map();
  const adminJar = new Map();

  const vendorEmail = `p4-m2-v-${runTag}@superapp.local`;
  const adminEmail = `p4-m2-a-${runTag}@superapp.local`;

  const adminUser = await prismaClient.user.create({
    data: {
      name: 'P4 M2 Admin',
      email: adminEmail,
      passwordHash: await bcrypt.default.hash('AdminPass@123', 10),
      role: 'ADMIN',
      isActive: true,
      emailVerified: true,
    },
  });
  const adminRoleDef = await prismaClient.roleDefinition.findUnique({ where: { code: 'ADMIN' } });
  if (adminRoleDef) {
    await prismaClient.userRoleAssignment.create({
      data: { userId: adminUser.id, roleId: adminRoleDef.id, isPrimary: true },
    });
  }
  assert.equal(
    (
      await apiJson(baseUrl, '/auth/admin/login', {
        method: 'POST',
        jar: adminJar,
        body: { email: adminEmail, password: 'AdminPass@123' },
      })
    ).status,
    201,
  );

  assert.equal(
    (
      await apiJson(baseUrl, '/auth/vendor/register', {
        method: 'POST',
        jar: vendorJar,
        body: {
          name: 'P4 M2 Vendor',
          email: vendorEmail,
          password: 'VendorPass@123',
          businessName: `P4 M2 Clinic ${runTag}`,
          city: 'Bengaluru',
          categorySlug: 'home-services',
        },
      })
    ).status,
    201,
  );
  await prismaClient.vendor.updateMany({
    where: { email: vendorEmail },
    data: { status: 'APPROVED', isVerified: true },
  });

  // Choose a future day & configure service to ONLY allow that weekday between 09:00 and 17:00
  const { datePart, weekday } = futureIstDateString(5);
  const { datePart: otherDatePart } = futureIstDateString(6);

  const srvRes = await apiJson(baseUrl, '/services', {
    method: 'POST',
    jar: vendorJar,
    body: {
      categorySlug: 'home-services',
      name: `P4 M2 Consultation ${runTag}`,
      basePrice: 650,
      durationLabel: '60 mins',
      availabilityDays: [weekday],
      slotStartHour: 9,
      slotEndHour: 17,
    },
  });
  assert.equal(srvRes.status, 201);
  const srvId = srvRes.json.data.id;

  assert.equal(
    (
      await apiJson(baseUrl, '/auth/customer/register', {
        method: 'POST',
        jar: cust1Jar,
        body: {
          name: 'Cust One',
          email: `p4-m2-c1-${runTag}@superapp.local`,
          password: 'CustomerPass@123',
          city: 'Bengaluru',
        },
      })
    ).status,
    201,
  );
  assert.equal(
    (
      await apiJson(baseUrl, '/auth/customer/register', {
        method: 'POST',
        jar: cust2Jar,
        body: {
          name: 'Cust Two',
          email: `p4-m2-c2-${runTag}@superapp.local`,
          password: 'CustomerPass@123',
          city: 'Bengaluru',
        },
      })
    ).status,
    201,
  );

  // Unapproved service cannot be booked (404)
  const unapprovedBook = await apiJson(baseUrl, '/orders/bookings', {
    method: 'POST',
    jar: cust1Jar,
    body: { vendorServiceId: srvId, scheduledAt: `${datePart}T10:00:00+05:30` },
  });
  assert.equal(unapprovedBook.status, 404);

  // Admin approves service
  assert.equal(
    (
      await apiJson(baseUrl, `/admin/services/${srvId}/review`, {
        method: 'PATCH',
        jar: adminJar,
        body: { status: 'APPROVED' },
      })
    ).status,
    200,
  );

  // Outside service availability hours (07:00 < 09:00) rejected
  const badHour = await apiJson(baseUrl, '/orders/bookings', {
    method: 'POST',
    jar: cust1Jar,
    body: { vendorServiceId: srvId, scheduledAt: `${datePart}T07:00:00+05:30` },
  });
  assert.equal(badHour.status, 400);
  assert.match(JSON.stringify(badHour.json), /OUTSIDE_SERVICE_AVAILABILITY_HOURS|between 9:00 and 17:00/);

  // Unavailable weekday rejected
  const badDay = await apiJson(baseUrl, '/orders/bookings', {
    method: 'POST',
    jar: cust1Jar,
    body: { vendorServiceId: srvId, scheduledAt: `${otherDatePart}T10:00:00+05:30` },
  });
  assert.equal(badDay.status, 400);
  assert.match(JSON.stringify(badDay.json), /SERVICE_UNAVAILABLE_ON_DAY|not available on/);

  // Concurrent double-booking on exact same slot: only ONE succeeds (201), other gets 409
  const slotIso = `${datePart}T10:00:00+05:30`;
  const [b1, b2] = await Promise.all([
    apiJson(baseUrl, '/orders/bookings', {
      method: 'POST',
      jar: cust1Jar,
      body: { vendorServiceId: srvId, scheduledAt: slotIso },
    }),
    apiJson(baseUrl, '/orders/bookings', {
      method: 'POST',
      jar: cust2Jar,
      body: { vendorServiceId: srvId, scheduledAt: slotIso },
    }),
  ]);
  const sorted = [b1, b2].sort((a, z) => a.status - z.status);
  assert.equal(sorted[0].status, 201);
  assert.equal(sorted[1].status, 409);
  const winningBooking = sorted[0].json.data;
  const winnerJar = b1.status === 201 ? cust1Jar : cust2Jar;
  const loserJar = b1.status === 201 ? cust2Jar : cust1Jar;

  // Vendor received New Booking notification
  const vendorNotifs = await apiJson(baseUrl, '/notifications/me', { jar: vendorJar });
  assert.equal(vendorNotifs.status, 200);
  assert.ok(
    vendorNotifs.json.data.some((n) => n.title.includes(`New Booking ${winningBooking.bookingCode}`)),
  );

  // Other customer cannot cancel winning booking (403)
  assert.equal(
    (
      await apiJson(baseUrl, `/orders/bookings/${winningBooking.id}/cancel`, {
        method: 'POST',
        jar: loserJar,
      })
    ).status,
    403,
  );

  // Vendor confirms and completes booking -> customer receives notifications
  assert.equal(
    (
      await apiJson(baseUrl, `/orders/bookings/${winningBooking.id}/status`, {
        method: 'PATCH',
        jar: vendorJar,
        body: { status: 'CONFIRMED' },
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await apiJson(baseUrl, `/orders/bookings/${winningBooking.id}/status`, {
        method: 'PATCH',
        jar: vendorJar,
        body: { status: 'COMPLETED' },
      })
    ).status,
    200,
  );

  // Backward transition rejected (400)
  assert.equal(
    (
      await apiJson(baseUrl, `/orders/bookings/${winningBooking.id}/status`, {
        method: 'PATCH',
        jar: vendorJar,
        body: { status: 'SCHEDULED' },
      })
    ).status,
    400,
  );

  const custNotifs = await apiJson(baseUrl, '/notifications/me', { jar: winnerJar });
  assert.equal(custNotifs.status, 200);
  assert.ok(
    custNotifs.json.data.some((n) => n.title.includes(`${winningBooking.bookingCode} COMPLETED`)),
  );

  // Create second booking at 12:00 and test admin monitoring + admin cancel
  const b3 = await apiJson(baseUrl, '/orders/bookings', {
    method: 'POST',
    jar: cust1Jar,
    body: { vendorServiceId: srvId, scheduledAt: `${datePart}T12:00:00+05:30` },
  });
  assert.equal(b3.status, 201);
  const b3Id = b3.json.data.id;
  const b3Code = b3.json.data.bookingCode;

  // Non-admin blocked from /admin/bookings
  assert.equal((await apiJson(baseUrl, '/admin/bookings', { jar: cust1Jar })).status, 403);
  assert.equal((await apiJson(baseUrl, '/admin/bookings', { jar: vendorJar })).status, 403);

  const adminList = await apiJson(
    baseUrl,
    `/admin/bookings?status=SCHEDULED&q=${encodeURIComponent(b3Code)}`,
    { jar: adminJar },
  );
  assert.equal(adminList.status, 200);
  assert.ok(adminList.json.data.some((b) => b.id === b3Id));

  const adminCancel = await apiJson(baseUrl, `/admin/bookings/${b3Id}/status`, {
    method: 'PATCH',
    jar: adminJar,
    body: { status: 'CANCELLED' },
  });
  assert.equal(adminCancel.status, 200);
  assert.equal(adminCancel.json.data.status, 'CANCELLED');

  const auditRow = await prismaClient.auditLog.findFirst({
    where: { entityType: 'Booking', entityId: b3Id, action: 'ADMIN_BOOKING_STATUS_UPDATED' },
  });
  assert.ok(auditRow, 'Admin booking intervention must be audited');
});

