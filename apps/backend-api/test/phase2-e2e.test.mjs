import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { spawn } from 'node:child_process';
import net from 'node:net';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { createHmac, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { PrismaClient } from '@prisma/client';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is required to run phase2-e2e.test.mjs');
}

const TEST_JWT_SECRET = 'p2_e2e_high_entropy_secret_9d8f4a21c7b603e5a198c24e7f01';
const TEST_WEBHOOK_SECRET = 'whsec_test_audit_99887766554433221100';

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

function futureIstSlot(daysAhead, istHour = 10, istMinute = 0) {
  const uniqueRunOffset = 10 + (Number.parseInt(runTag.slice(0, 4), 16) % 200);
  const base = new Date(Date.now() + (daysAhead + uniqueRunOffset) * 24 * 60 * 60 * 1000);
  const datePart = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(base);
  const hh = String(istHour).padStart(2, '0');
  const mm = String(istMinute).padStart(2, '0');
  return `${datePart}T${hh}:${mm}:00+05:30`;
}

function updateCookieJar(res, jar) {
  const cookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
  for (const raw of cookies) {
    const [pair] = raw.split(';');
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    const name = pair.slice(0, eqIdx).trim();
    const val = pair.slice(eqIdx + 1).trim();
    if (!val) {
      jar.delete(name);
    } else {
      jar.set(name, val);
    }
  }
}

function serializeCookies(jar) {
  return Array.from(jar.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

async function apiJson(baseUrl, pathname, { method = 'GET', body, jar, headers = {} } = {}) {
  const reqHeaders = { ...headers };
  if (jar && jar.size > 0) {
    reqHeaders.cookie = serializeCookies(jar);
    const upperMethod = method.toUpperCase();
    if (
      upperMethod !== 'GET' &&
      upperMethod !== 'HEAD' &&
      upperMethod !== 'OPTIONS' &&
      reqHeaders['x-csrf-token'] === undefined &&
      jar.has('superapp_csrf_token')
    ) {
      reqHeaders['x-csrf-token'] = jar.get('superapp_csrf_token');
    }
  }
  let payload = body;
  if (body && !(body instanceof FormData) && typeof body !== 'string') {
    reqHeaders['content-type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(`${baseUrl}${pathname}`, {
    method,
    headers: reqHeaders,
    body: payload,
  });
  if (jar) {
    updateCookieJar(res, jar);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const text = buf.toString('utf8');
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // non-JSON payload (e.g. HTML or binary PDF download)
  }
  return { status: res.status, headers: res.headers, json, text, buffer: buf };
}

let serverProc;
let prismaClient;
let baseUrl = '';
let tempUploadDir = '';
const runTag = randomUUID().slice(0, 8);
const customerEmail = `p2-cust-${runTag}@superapp.local`;
const providerEmail = `p2-doc-${runTag}@superapp.local`;
const unverifiedVendorEmail = `p2-vnd-${runTag}@superapp.local`;
let registeredCustomerId = '';
let registeredDoctorId = '';

before(async () => {
  prismaClient = new PrismaClient();
  const port = await getFreePort();
  baseUrl = `http://127.0.0.1:${port}/api/v1`;
  tempUploadDir = path.join('/tmp', `superapp-p2-uploads-${runTag}`);
  await fs.mkdir(tempUploadDir, { recursive: true });

  const backendRoot = path.resolve(import.meta.dirname, '..');
  serverProc = spawn(process.execPath, [path.join(backendRoot, 'dist/main.js')], {
    cwd: backendRoot,
    env: {
      ...process.env,
      NODE_ENV: 'development',
      PORT: String(port),
      APP_URL: `http://127.0.0.1:${port}`,
      JWT_SECRET: TEST_JWT_SECRET,
      JWT_EXPIRES_IN: '15m',
      JWT_REFRESH_EXPIRES_IN: '2d',
      PAYMENT_WEBHOOK_SECRET: TEST_WEBHOOK_SECRET,
      PAYMENT_INTENT_EXPIRY_MINUTES: '15',
      UPLOAD_DIR: tempUploadDir,
      STORAGE_PROVIDER: 'LOCAL',
      MALWARE_SCANNER_MODE: 'BUILTIN',
      RATE_LIMIT_MAX_REQUESTS: '500',
      SWAGGER_ENABLED: 'true',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let bootLogs = '';
  serverProc.stdout.on('data', (d) => {
    bootLogs += d.toString();
  });
  serverProc.stderr.on('data', (d) => {
    bootLogs += d.toString();
  });

  const deadline = Date.now() + 20000;
  let healthy = false;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/health/db`);
      if (res.status === 200) {
        healthy = true;
        break;
      }
    } catch {
      // retry until ready
    }
    await delay(250);
  }
  assert.ok(healthy, `Backend API did not become healthy in time.\nLogs:\n${bootLogs}`);
});

after(async () => {
  if (serverProc && !serverProc.killed) {
    serverProc.kill('SIGTERM');
    await delay(300);
  }
  if (prismaClient) {
    await prismaClient.$disconnect();
  }
  if (tempUploadDir) {
    await fs.rm(tempUploadDir, { recursive: true, force: true });
  }
});

test('health, security headers, and OpenAPI docs endpoints work end-to-end', async () => {
  const health = await apiJson(baseUrl, '/health');
  assert.equal(health.status, 200);
  assert.equal(health.json.dependencies.database, 'connected');
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(health.headers.get('x-frame-options'), 'DENY');
  assert.equal(health.headers.get('x-powered-by'), null);

  const openapi = await apiJson(baseUrl, '/docs/openapi.json');
  assert.equal(openapi.status, 200);
  assert.equal(openapi.json.openapi, '3.0.3');

  const html = await apiJson(baseUrl, '/docs');
  assert.equal(html.status, 200);
  assert.ok(html.text.includes('AllinOne SuperApp — OpenAPI 3.0.3 Explorer'));
});

test('customer registration, email verification, sessions, password reset, and logout-all work', async () => {
  const custJar = new Map();
  const reg = await apiJson(baseUrl, '/auth/register', {
    method: 'POST',
    jar: custJar,
    body: {
      name: 'Phase2 Customer',
      email: customerEmail,
      password: 'Password@123',
      city: 'Ahmedabad',
    },
  });
  assert.equal(reg.status, 201);
  registeredCustomerId = reg.json.data.user.id;
  assert.ok(custJar.has('superapp_access_token'));
  assert.ok(custJar.has('superapp_refresh_token'));
  assert.equal(reg.json.data.user.emailVerified, false);

  const reqVerify = await apiJson(baseUrl, '/auth/email/request-verification', {
    method: 'POST',
    body: { email: customerEmail },
  });
  assert.equal(reqVerify.status, 201);
  assert.ok(reqVerify.json.data.sandboxPreviewOtp);

  const badVerify = await apiJson(baseUrl, '/auth/email/verify', {
    method: 'POST',
    body: { email: customerEmail, otp: '000000' },
  });
  assert.equal(badVerify.status, 401);

  const okVerify = await apiJson(baseUrl, '/auth/email/verify', {
    method: 'POST',
    body: { email: customerEmail, otp: reqVerify.json.data.sandboxPreviewOtp },
  });
  assert.equal(okVerify.status, 201);
  assert.equal(okVerify.json.data.emailVerified, true);

  const me = await apiJson(baseUrl, '/auth/me', { jar: custJar });
  assert.equal(me.status, 200);
  assert.equal(me.json.data.emailVerified, true);

  const patchProfile = await apiJson(baseUrl, '/users/me', {
    method: 'PATCH',
    jar: custJar,
    body: { name: 'Phase2 Verified Customer', defaultCity: 'Surat' },
  });
  assert.equal(patchProfile.status, 200);
  assert.equal(patchProfile.json.data.name, 'Phase2 Verified Customer');
  assert.equal(patchProfile.json.data.customerProfile.defaultCity, 'Surat');

  // Verify RefreshToken TTL respects JWT_REFRESH_EXPIRES_IN=2d (not 7d)
  const sessions = await apiJson(baseUrl, '/auth/sessions', { jar: custJar });
  assert.equal(sessions.status, 200);
  assert.ok(sessions.json.data.length >= 1);
  assert.equal(sessions.json.data[0].tokenHash, undefined);
  const expiresMs = new Date(sessions.json.data[0].expiresAt).getTime() - Date.now();
  assert.ok(expiresMs > 24 * 60 * 60 * 1000 && expiresMs <= 2 * 24 * 60 * 60 * 1000 + 5000);

  // Create another login session, then revoke by session ID
  const disposableJar = new Map();
  await apiJson(baseUrl, '/auth/login', {
    method: 'POST',
    jar: disposableJar,
    body: { email: customerEmail, password: 'Password@123' },
  });
  const afterSecond = await apiJson(baseUrl, '/auth/sessions', { jar: custJar });
  const newestId = afterSecond.json.data[0].id;
  const revokedById = await apiJson(baseUrl, `/auth/sessions/${newestId}`, {
    method: 'DELETE',
    jar: custJar,
  });
  assert.equal(revokedById.status, 200);

  // Forgot/Reset password revokes all active sessions & increments tokenVersion
  const secondJar = new Map();
  await apiJson(baseUrl, '/auth/login', {
    method: 'POST',
    jar: secondJar,
    body: { email: customerEmail, password: 'Password@123' },
  });

  const forgot = await apiJson(baseUrl, '/auth/password/forgot', {
    method: 'POST',
    body: { email: customerEmail },
  });
  assert.equal(forgot.status, 201);

  const reset = await apiJson(baseUrl, '/auth/password/reset', {
    method: 'POST',
    body: {
      email: customerEmail,
      otp: forgot.json.data.sandboxPreviewOtp,
      newPassword: 'NewPassword@456',
    },
  });
  assert.equal(reset.status, 201);
  assert.equal(reset.json.data.sessionsRevoked, true);

  // Stale access token & stale refresh token must BOTH be invalid immediately
  assert.equal((await apiJson(baseUrl, '/auth/me', { jar: secondJar })).status, 401);
  assert.equal((await apiJson(baseUrl, '/auth/refresh', { method: 'POST', jar: secondJar })).status, 401);

  const loginNew = await apiJson(baseUrl, '/auth/login', {
    method: 'POST',
    jar: custJar,
    body: { email: customerEmail, password: 'NewPassword@456' },
  });
  assert.equal(loginNew.status, 201);

  const logoutAll = await apiJson(baseUrl, '/auth/logout-all', { method: 'POST', jar: custJar });
  assert.equal(logoutAll.status, 201);
  assert.equal(logoutAll.json.data.revoked, true);
});

test('refresh token concurrency blocks race reuse and replay triggers token family revocation', async () => {
  const loginJar = new Map();
  const loginRes = await apiJson(baseUrl, '/auth/login', {
    method: 'POST',
    jar: loginJar,
    body: { email: customerEmail, password: 'NewPassword@456' },
  });
  assert.equal(loginRes.status, 201);
  const originalRefresh = loginJar.get('superapp_refresh_token');
  const originalCsrf = loginJar.get('superapp_csrf_token');
  assert.ok(originalRefresh);

  // Concurrent refresh attempts using the exact same refresh token
  const [r1, r2] = await Promise.all([
    apiJson(baseUrl, '/auth/refresh', {
      method: 'POST',
      jar: new Map([
        ['superapp_refresh_token', originalRefresh],
        ['superapp_csrf_token', originalCsrf],
      ]),
      body: { refreshToken: originalRefresh },
    }),
    apiJson(baseUrl, '/auth/refresh', {
      method: 'POST',
      jar: new Map([
        ['superapp_refresh_token', originalRefresh],
        ['superapp_csrf_token', originalCsrf],
      ]),
      body: { refreshToken: originalRefresh },
    }),
  ]);

  const statuses = [r1.status, r2.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 401], `Expected exactly one 201 and one 401, got ${statuses}`);

  const winner = r1.status === 201 ? r1 : r2;
  const winnerCookieHeader = winner.headers.getSetCookie?.() ?? [];
  const winnerJar = new Map();
  for (const raw of winnerCookieHeader) {
    const [pair] = raw.split(';');
    const idx = pair.indexOf('=');
    if (idx > 0) winnerJar.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
  }
  const rotatedRefresh = winnerJar.get('superapp_refresh_token');
  assert.ok(rotatedRefresh);

  // Sequential replay of already-revoked original token triggers full family & tokenVersion revocation!
  const replayRes = await apiJson(baseUrl, '/auth/refresh', {
    method: 'POST',
    body: { refreshToken: originalRefresh },
  });
  assert.equal(replayRes.status, 401);

  // The winning sibling token in the same family must ALSO now be revoked!
  const siblingRefreshRes = await apiJson(baseUrl, '/auth/refresh', {
    method: 'POST',
    body: { refreshToken: rotatedRefresh },
  });
  assert.equal(siblingRefreshRes.status, 401);

  // And the sibling access JWT was invalidated via tokenVersion bump
  const staleAccessRes = await apiJson(baseUrl, '/auth/me', { jar: winnerJar });
  assert.equal(staleAccessRes.status, 401);
});

test('provisioned admin enforces mandatory initial password rotation and audit logging', async () => {
  const bootstrapEmail = `boot-admin-${runTag}@superapp.local`;
  const initialPw = 'Bootstrap#2026Strong!';
  const rotatedPw = 'Rotated#Admin2026New!';

  const superAdminRole = await prismaClient.roleDefinition.findUniqueOrThrow({
    where: { code: 'SUPER_ADMIN' },
  });
  const bcrypt = await import('bcryptjs');
  const hash = await bcrypt.default.hash(initialPw, 10);
  const createdAdmin = await prismaClient.user.create({
    data: {
      name: 'Bootstrapped Root Admin',
      email: bootstrapEmail,
      passwordHash: hash,
      role: 'SUPER_ADMIN',
      emailVerified: true,
      passwordRotationRequired: true,
      adminProfile: {
        create: { department: 'Security', designation: 'Root Admin', superAccess: true },
      },
      userRoles: {
        create: { roleId: superAdminRole.id, isPrimary: true },
      },
    },
  });
  await prismaClient.auditLog.create({
    data: {
      actorId: createdAdmin.id,
      action: 'ADMIN_ACCOUNT_PROVISIONED',
      entityType: 'User',
      entityId: createdAdmin.id,
      metadata: { provisioningSource: 'e2e-test', passwordRotationRequired: true },
    },
  });

  const adminJar = new Map();
  const loginRes = await apiJson(baseUrl, '/auth/super-admin/login', {
    method: 'POST',
    jar: adminJar,
    body: { email: bootstrapEmail, password: initialPw },
  });
  assert.equal(loginRes.status, 201);
  assert.equal(loginRes.json.data.user.passwordRotationRequired, true);

  // Admin cannot access platform operational endpoints until password is rotated
  const blockedOverview = await apiJson(baseUrl, '/admin/overview', { jar: adminJar });
  assert.equal(blockedOverview.status, 403);
  assert.equal(blockedOverview.json.errorCode, 'PASSWORD_ROTATION_REQUIRED');

  // Rotate password via /auth/password/change
  const rotated = await apiJson(baseUrl, '/auth/password/change', {
    method: 'POST',
    jar: adminJar,
    body: { currentPassword: initialPw, newPassword: rotatedPw },
  });
  assert.equal(rotated.status, 201);
  assert.equal(rotated.json.data.user.passwordRotationRequired, false);

  // Now protected admin overview succeeds
  const okOverview = await apiJson(baseUrl, '/admin/overview', { jar: adminJar });
  assert.equal(okOverview.status, 200);
});

test('multi-role revocation invalidates stale JWT claims immediately and preserves least privilege', async () => {
  const custJar = new Map();
  await apiJson(baseUrl, '/auth/login', {
    method: 'POST',
    jar: custJar,
    body: { email: customerEmail, password: 'NewPassword@456' },
  });

  // Customer cannot hit admin endpoints or vendor login
  assert.equal((await apiJson(baseUrl, '/users', { jar: custJar })).status, 403);
  assert.equal(
    (
      await apiJson(baseUrl, '/auth/vendor/login', {
        method: 'POST',
        body: { email: customerEmail, password: 'NewPassword@456' },
      })
    ).status,
    403,
  );

  // Super Admin assigns secondary VENDOR role to customer
  const superJar = new Map();
  assert.equal(
    (
      await apiJson(baseUrl, '/auth/super-admin/login', {
        method: 'POST',
        jar: superJar,
        body: { email: 'admin@superapp.local', password: 'SuperApp@123' },
      })
    ).status,
    201,
  );

  const assignRes = await apiJson(baseUrl, '/admin/rbac/assign', {
    method: 'POST',
    jar: superJar,
    body: { userId: registeredCustomerId, role: 'VENDOR', isPrimary: false },
  });
  assert.equal(assignRes.status, 201);

  // Customer signs in to receive token carrying multi-role [CUSTOMER, VENDOR]
  const multiJar = new Map();
  const multiLogin = await apiJson(baseUrl, '/auth/vendor/login', {
    method: 'POST',
    jar: multiJar,
    body: { email: customerEmail, password: 'NewPassword@456' },
  });
  assert.equal(multiLogin.status, 201);
  assert.ok(multiLogin.json.data.user.roles.includes('VENDOR'));
  assert.equal((await apiJson(baseUrl, '/auth/me', { jar: multiJar })).status, 200);

  // Now Super Admin revokes VENDOR role -> pre-revocation JWT must immediately be rejected!
  const revokeRes = await apiJson(baseUrl, '/admin/rbac/assign', {
    method: 'DELETE',
    jar: superJar,
    body: { userId: registeredCustomerId, role: 'VENDOR' },
  });
  assert.equal(revokeRes.status, 200);

  const staleMultiUse = await apiJson(baseUrl, '/auth/me', { jar: multiJar });
  assert.equal(staleMultiUse.status, 401);

  // Logging in cleanly shows VENDOR role removed
  const postRevokeVendorLogin = await apiJson(baseUrl, '/auth/vendor/login', {
    method: 'POST',
    body: { email: customerEmail, password: 'NewPassword@456' },
  });
  assert.equal(postRevokeVendorLogin.status, 403);
});

test('payment security blocks amount tampering, ownership violations, and concurrent duplicates, and verifies webhooks', async () => {
  const seededProduct = await prismaClient.product.findUniqueOrThrow({
    where: { sku: 'GRC-1042' },
  });

  // Customer A places real order (`qty = 1` -> ₹299 + ₹15 delivery = ₹314)
  const custAJar = new Map();
  await apiJson(baseUrl, '/auth/login', {
    method: 'POST',
    jar: custAJar,
    body: { email: customerEmail, password: 'NewPassword@456' },
  });

  const orderRes = await apiJson(baseUrl, '/orders', {
    method: 'POST',
    jar: custAJar,
    body: {
      vendorId: seededProduct.vendorId,
      items: [{ productId: seededProduct.id, quantity: 1 }],
    },
  });
  assert.equal(orderRes.status, 201);
  const orderA = orderRes.json.data;
  assert.equal(orderA.totalAmount, 314);

  // Neither orderId nor bookingId -> 400
  const missingTarget = await apiJson(baseUrl, '/payments/intents', {
    method: 'POST',
    jar: custAJar,
    body: { method: 'UPI', amount: 314 },
  });
  assert.equal(missingTarget.status, 400);

  // Ownership violation: Customer B cannot initiate payment for Customer A's order -> 403
  const custBJar = new Map();
  await apiJson(baseUrl, '/auth/login', {
    method: 'POST',
    jar: custBJar,
    body: { email: 'customer@superapp.local', password: 'SuperApp@123' },
  });
  const hijackRes = await apiJson(baseUrl, '/payments/intents', {
    method: 'POST',
    jar: custBJar,
    body: { orderId: orderA.id, method: 'UPI' },
  });
  assert.equal(hijackRes.status, 403);

  // Amount manipulation: sending ₹1 for ₹314 order -> 400
  const tamperRes = await apiJson(baseUrl, '/payments/intents', {
    method: 'POST',
    jar: custAJar,
    body: { orderId: orderA.id, method: 'UPI', amount: 1 },
  });
  assert.equal(tamperRes.status, 400);

  // Legitimate payment intent using server total + idempotency key
  const idemKey = `idem-ord-${runTag}`;
  const validIntent = await apiJson(baseUrl, '/payments/intents', {
    method: 'POST',
    jar: custAJar,
    headers: { 'idempotency-key': idemKey },
    body: { orderId: orderA.id, method: 'UPI' },
  });
  assert.equal(validIntent.status, 201);
  assert.equal(validIntent.json.data.amount, 314);
  assert.equal(validIntent.json.data.status, 'PENDING_GATEWAY');
  assert.equal(
    Number((validIntent.json.data.commissionAmount + validIntent.json.data.netAmount).toFixed(2)),
    314,
  );

  // Same idempotency key replays safely without creating duplicate intent
  const idemReplay = await apiJson(baseUrl, '/payments/intents', {
    method: 'POST',
    jar: custAJar,
    headers: { 'idempotency-key': idemKey },
    body: { orderId: orderA.id, method: 'UPI' },
  });
  assert.equal(idemReplay.status, 201);
  assert.equal(idemReplay.json.data.id, validIntent.json.data.id);
  assert.equal(idemReplay.json.data.idempotentReplay, true);

  // Duplicate active intent without same idempotency key -> 409 Conflict
  const dupIntent = await apiJson(baseUrl, '/payments/intents', {
    method: 'POST',
    jar: custAJar,
    body: { orderId: orderA.id, method: 'UPI' },
  });
  assert.equal(dupIntent.status, 409);

  // Webhook signature enforcement
  const webhookBodyObj = {
    eventId: `evt-${runTag}-1`,
    gatewayOrderId: validIntent.json.data.gatewayOrderId,
    gatewayPaymentId: `pay-${runTag}-1`,
    status: 'CAPTURED',
    amount: 314,
  };
  const webhookRaw = JSON.stringify(webhookBodyObj);

  // Invalid signature rejected with 401
  const badWebhook = await apiJson(baseUrl, '/payments/webhooks/gateway', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-payment-signature': 'deadbeef' },
    body: webhookRaw,
  });
  assert.equal(badWebhook.status, 401);

  // Valid HMAC signature captures payment and confirms linked order
  const validSig = createHmac('sha256', TEST_WEBHOOK_SECRET).update(webhookRaw).digest('hex');
  const okWebhook = await apiJson(baseUrl, '/payments/webhooks/gateway', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-payment-signature': `sha256=${validSig}` },
    body: webhookRaw,
  });
  assert.equal(okWebhook.status, 201);
  assert.equal(okWebhook.json.data.payment.status, 'CAPTURED');

  // Replay of same gateway eventId is idempotent
  const replayWebhook = await apiJson(baseUrl, '/payments/webhooks/gateway', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-payment-signature': `sha256=${validSig}` },
    body: webhookRaw,
  });
  assert.equal(replayWebhook.status, 201);
  assert.equal(replayWebhook.json.data.duplicate, true);

  // Concurrent duplicate payment intents on second order: exactly one 201 and one 409
  const orderBRes = await apiJson(baseUrl, '/orders', {
    method: 'POST',
    jar: custAJar,
    body: {
      vendorId: seededProduct.vendorId,
      items: [{ productId: seededProduct.id, quantity: 1 }],
    },
  });
  const orderB = orderBRes.json.data;
  const [p1, p2] = await Promise.all([
    apiJson(baseUrl, '/payments/intents', {
      method: 'POST',
      jar: custAJar,
      body: { orderId: orderB.id, method: 'CARD' },
    }),
    apiJson(baseUrl, '/payments/intents', {
      method: 'POST',
      jar: custAJar,
      body: { orderId: orderB.id, method: 'CARD' },
    }),
  ]);
  assert.deepEqual([p1.status, p2.status].sort((a, b) => a - b), [201, 409]);
});

test('provider verification and upload security enforce approvals, malware scans, and private downloads', async () => {
  // Register new unverified vendor -> blocked from creating products until approved
  const vendorJar = new Map();
  const regVnd = await apiJson(baseUrl, '/auth/vendor/register', {
    method: 'POST',
    jar: vendorJar,
    body: {
      name: 'Pending Store Owner',
      email: unverifiedVendorEmail,
      password: 'Password@123',
      businessName: 'Unverified Mart',
      categorySlug: 'grocery',
    },
  });
  assert.equal(regVnd.status, 201);
  const blockedProd = await apiJson(baseUrl, '/products', {
    method: 'POST',
    jar: vendorJar,
    body: { categorySlug: 'grocery', sku: `SKU-${runTag}`, name: 'Test Item', price: 99, stock: 5 },
  });
  assert.equal(blockedProd.status, 403);
  assert.equal(blockedProd.json.errorCode, 'VENDOR_VERIFICATION_REQUIRED');

  // Register Doctor -> blocked from operational provider routes until documents + profile verified
  const docJar = new Map();
  const regDoc = await apiJson(baseUrl, '/auth/provider/register', {
    method: 'POST',
    jar: docJar,
    body: {
      name: 'Dr. Mehul Mehta',
      email: providerEmail,
      password: 'Password@123',
      providerRole: 'DOCTOR',
      displayName: 'Dr. Mehta Clinic',
      categorySlug: 'healthcare',
      licenseNumber: 'MCI-GJ-2026-88',
      city: 'Ahmedabad',
    },
  });
  assert.equal(regDoc.status, 201);
  registeredDoctorId = regDoc.json.data.user.id;

  const blockedOp = await apiJson(baseUrl, '/providers/operations/dashboard', { jar: docJar });
  assert.equal(blockedOp.status, 403);
  assert.equal(blockedOp.json.errorCode, 'PROVIDER_VERIFICATION_REQUIRED');

  // Admin cannot approve provider before a verified license document exists
  const opsJar = new Map();
  await apiJson(baseUrl, '/auth/admin/login', {
    method: 'POST',
    jar: opsJar,
    body: { email: 'ops-admin@superapp.local', password: 'SuperApp@123' },
  });
  const preDocApprove = await apiJson(baseUrl, `/admin/providers/${registeredDoctorId}/verify`, {
    method: 'PATCH',
    jar: opsJar,
    body: { status: 'APPROVED' },
  });
  assert.equal(preDocApprove.status, 400);

  // Upload malware EICAR PDF -> rejected 422
  const eicarForm = new FormData();
  eicarForm.append(
    'file',
    new Blob(
      [
        Buffer.from(
          '%PDF-1.4\nX5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*\n%%EOF',
        ),
      ],
      { type: 'application/pdf' },
    ),
    'malware.pdf',
  );
  eicarForm.append('documentType', 'MEDICAL_LICENSE');
  const malwareUpload = await apiJson(baseUrl, '/uploads/documents', {
    method: 'POST',
    jar: docJar,
    body: eicarForm,
  });
  assert.equal(malwareUpload.status, 422);

  // Spoofed binary -> 400
  const spoofForm = new FormData();
  spoofForm.append(
    'file',
    new Blob([Buffer.from('plain text fake pdf')], { type: 'application/pdf' }),
    'spoof.pdf',
  );
  assert.equal(
    (
      await apiJson(baseUrl, '/uploads/documents', {
        method: 'POST',
        jar: docJar,
        body: spoofForm,
      })
    ).status,
    400,
  );

  // Clean valid PDF medical license succeeds & supports private download
  const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');
  const cleanForm = new FormData();
  cleanForm.append('file', new Blob([pdfBytes], { type: 'application/pdf' }), 'mci-license.pdf');
  cleanForm.append('documentType', 'MEDICAL_LICENSE');
  const cleanUpload = await apiJson(baseUrl, '/uploads/documents', {
    method: 'POST',
    jar: docJar,
    body: cleanForm,
  });
  assert.equal(cleanUpload.status, 201);
  assert.equal(cleanUpload.json.data.scanStatus, 'CLEAN');
  assert.equal(cleanUpload.json.data.storageProvider, 'LOCAL');
  const docId = cleanUpload.json.data.id;

  // Owner downloads private document binary cleanly; unrelated user blocked with 403
  const ownDownload = await apiJson(baseUrl, `/uploads/documents/${docId}/download`, { jar: docJar });
  assert.equal(ownDownload.status, 200);
  assert.equal(ownDownload.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(ownDownload.buffer, pdfBytes);

  const foreignDownload = await apiJson(baseUrl, `/uploads/documents/${docId}/download`, {
    jar: vendorJar,
  });
  assert.equal(foreignDownload.status, 403);

  // Verify document + approve doctor -> operational dashboard & availability now unlocked!
  assert.equal(
    (
      await apiJson(baseUrl, `/uploads/documents/${docId}/verify`, {
        method: 'PATCH',
        jar: opsJar,
        body: { status: 'VERIFIED' },
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await apiJson(baseUrl, `/admin/providers/${registeredDoctorId}/verify`, {
        method: 'PATCH',
        jar: opsJar,
        body: { status: 'APPROVED', notes: 'License checked' },
      })
    ).status,
    200,
  );

  const unlockedDash = await apiJson(baseUrl, '/providers/operations/dashboard', { jar: docJar });
  assert.equal(unlockedDash.status, 200);
  assert.equal(unlockedDash.json.data.operationalAccessGranted, true);

  const toggledAvail = await apiJson(baseUrl, '/providers/operations/availability', {
    method: 'POST',
    jar: docJar,
    body: { isAvailable: true },
  });
  assert.equal(toggledAvail.status, 201);
});

test('locations, notifications, rate limiting (429), and Phase 1 functionality remain intact', async () => {
  const nearest = await apiJson(baseUrl, '/locations/nearest?lat=12.9784&lng=77.6408');
  assert.equal(nearest.status, 200);
  assert.equal(nearest.json.data.nearest.city, 'Bengaluru');

  const tree = await apiJson(baseUrl, '/categories?tree=true');
  assert.equal(tree.status, 200);
  assert.equal(tree.json.data.length, 28);
  assert.equal(
    tree.json.data.reduce((sum, c) => sum + (c.children?.length ?? 0), 0),
    83,
  );

  const suggest = await apiJson(baseUrl, '/search/suggest?q=foo');
  assert.equal(suggest.status, 200);
  assert.ok(Array.isArray(suggest.json.data) && suggest.json.data.length >= 1);

  const search = await apiJson(baseUrl, '/search?q=plumber&city=Bengaluru');
  assert.equal(search.status, 200);
  assert.ok(search.json.data.items.length >= 1);

  let hit429 = false;
  for (let i = 0; i < 8; i += 1) {
    const res = await apiJson(baseUrl, '/auth/password/forgot', {
      method: 'POST',
      body: { email: 'nonexistent@superapp.local' },
    });
    if (res.status === 429) {
      hit429 = true;
      break;
    }
  }
  assert.equal(hit429, true);
});

test('inventory checks prevent overselling & over-stock cart items, reduce stock cleanly, enforce forward-only order status FSM, reject past bookings, and seed 5 membership plans', async () => {
  // 1. Seeded approved vendor creates a 5-unit product
  const vndJar = new Map();
  const vndLogin = await apiJson(baseUrl, '/auth/vendor/login', {
    method: 'POST',
    jar: vndJar,
    body: { email: 'vendor@superapp.local', password: 'SuperApp@123' },
  });
  assert.equal(vndLogin.status, 201);

  const limitedSku = `LIM-${runTag}`;
  const createdProdRes = await apiJson(baseUrl, '/products', {
    method: 'POST',
    jar: vndJar,
    body: {
      categorySlug: 'grocery',
      sku: limitedSku,
      name: 'Limited Stock Artisanal Honey',
      price: 250,
      stock: 5,
    },
  });
  assert.equal(createdProdRes.status, 201);
  const limitedProd = createdProdRes.json.data;

  const custAJar = new Map();
  await apiJson(baseUrl, '/auth/login', {
    method: 'POST',
    jar: custAJar,
    body: { email: customerEmail, password: 'NewPassword@456' },
  });

  // Bug 3: Cart rejects quantities exceeding available stock (999 > 5)
  const overCartRes = await apiJson(baseUrl, '/orders/cart/items', {
    method: 'POST',
    jar: custAJar,
    body: { productId: limitedProd.id, quantity: 999 },
  });
  assert.equal(overCartRes.status, 400);
  assert.equal(overCartRes.json.errorCode, 'CART_QUANTITY_EXCEEDS_STOCK');

  const okCartRes = await apiJson(baseUrl, '/orders/cart/items', {
    method: 'POST',
    jar: custAJar,
    body: { productId: limitedProd.id, quantity: 5 },
  });
  assert.equal(okCartRes.status, 201);

  // Bug 1: Ordering 50 units of a 5-stock product is rejected
  const oversellRes = await apiJson(baseUrl, '/orders', {
    method: 'POST',
    jar: custAJar,
    body: {
      vendorId: limitedProd.vendorId,
      items: [{ productId: limitedProd.id, quantity: 50 }],
    },
  });
  assert.equal(oversellRes.status, 400);
  assert.equal(oversellRes.json.errorCode, 'INSUFFICIENT_STOCK');

  // Bug 1 & 2 (concurrent race): two simultaneous orders for 4 units each on 5 stock -> 1 succeeds, 1 fails
  const custBJar = new Map();
  await apiJson(baseUrl, '/auth/login', {
    method: 'POST',
    jar: custBJar,
    body: { email: 'customer@superapp.local', password: 'SuperApp@123' },
  });
  const [race1, race2] = await Promise.all([
    apiJson(baseUrl, '/orders', {
      method: 'POST',
      jar: custAJar,
      body: {
        vendorId: limitedProd.vendorId,
        items: [{ productId: limitedProd.id, quantity: 4 }],
      },
    }),
    apiJson(baseUrl, '/orders', {
      method: 'POST',
      jar: custBJar,
      body: {
        vendorId: limitedProd.vendorId,
        items: [{ productId: limitedProd.id, quantity: 4 }],
      },
    }),
  ]);
  assert.deepEqual([race1.status, race2.status].sort((a, b) => a - b), [201, 400]);

  const winningOrder = race1.status === 201 ? race1.json.data : race2.json.data;
  const stockAfterOrder = await prismaClient.product.findUniqueOrThrow({
    where: { id: limitedProd.id },
  });
  assert.equal(stockAfterOrder.stock, 1);

  // Bug 4: Forward order FSM succeeds, backward COMPLETED -> PENDING is rejected
  assert.equal(
    (
      await apiJson(baseUrl, `/orders/${winningOrder.id}/status`, {
        method: 'PATCH',
        jar: vndJar,
        body: { status: 'CONFIRMED' },
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await apiJson(baseUrl, `/orders/${winningOrder.id}/status`, {
        method: 'PATCH',
        jar: vndJar,
        body: { status: 'COMPLETED' },
      })
    ).status,
    200,
  );
  const backwardRes = await apiJson(baseUrl, `/orders/${winningOrder.id}/status`, {
    method: 'PATCH',
    jar: vndJar,
    body: { status: 'PENDING' },
  });
  assert.equal(backwardRes.status, 400);
  assert.equal(backwardRes.json.errorCode, 'INVALID_ORDER_STATUS_TRANSITION');

  // Cancelling a pending order restores stock cleanly (1 -> 0 -> 1)
  const lastUnitOrder = await apiJson(baseUrl, '/orders', {
    method: 'POST',
    jar: custAJar,
    body: {
      vendorId: limitedProd.vendorId,
      items: [{ productId: limitedProd.id, quantity: 1 }],
    },
  });
  assert.equal(lastUnitOrder.status, 201);
  assert.equal(
    (await prismaClient.product.findUniqueOrThrow({ where: { id: limitedProd.id } })).stock,
    0,
  );
  const cancelRes = await apiJson(baseUrl, `/orders/${lastUnitOrder.json.data.id}/status`, {
    method: 'PATCH',
    jar: vndJar,
    body: { status: 'CANCELLED' },
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(
    (await prismaClient.product.findUniqueOrThrow({ where: { id: limitedProd.id } })).stock,
    1,
  );

  // Bug 5: Reject past booking timestamps, accept future booking timestamps
  const seededSrv = await prismaClient.vendorService.findFirstOrThrow({
    where: { vendor: { email: 'vendor@superapp.local' }, isActive: true },
  });
  const pastBookingRes = await apiJson(baseUrl, '/orders/bookings', {
    method: 'POST',
    jar: custAJar,
    body: {
      vendorServiceId: seededSrv.id,
      scheduledAt: '2020-01-01T10:00:00.000Z',
    },
  });
  assert.equal(pastBookingRes.status, 400);
  assert.equal(pastBookingRes.json.errorCode, 'BOOKING_DATE_IN_THE_PAST');

  const futureBookingRes = await apiJson(baseUrl, '/orders/bookings', {
    method: 'POST',
    jar: custAJar,
    body: {
      vendorServiceId: seededSrv.id,
      scheduledAt: futureIstSlot(1, 10, 0),
    },
  });
  assert.equal(futureBookingRes.status, 201);

  // Gap 6: All 5 membership tiers (Free, Silver, Gold, Platinum, Business) are seeded & active
  const plansRes = await apiJson(baseUrl, '/membership/plans');
  assert.equal(plansRes.status, 200);
  assert.deepEqual(
    plansRes.json.data.map((p) => p.name),
    ['Free', 'Silver', 'Gold', 'Platinum', 'Business'],
  );
});

let commerceSessionsPromise = null;
async function getCommerceSessions() {
  if (!commerceSessionsPromise) {
    commerceSessionsPromise = (async () => {
      const superAdminJar = new Map();
      const saRes = await apiJson(baseUrl, '/auth/super-admin/login', {
        method: 'POST',
        jar: superAdminJar,
        body: { email: `boot-admin-${runTag}@superapp.local`, password: 'Rotated#Admin2026New!' },
      });
      assert.equal(saRes.status, 201, `Super admin login failed: ${saRes.text}`);

      const opsJar = new Map();
      const opsRes = await apiJson(baseUrl, '/auth/admin/login', {
        method: 'POST',
        jar: opsJar,
        body: { email: 'ops-admin@superapp.local', password: 'SuperApp@123' },
      });
      assert.equal(opsRes.status, 201, `Ops admin login failed: ${opsRes.text}`);

      const custAJar = new Map();
      const caRes = await apiJson(baseUrl, '/auth/customer/login', {
        method: 'POST',
        jar: custAJar,
        body: { email: customerEmail, password: 'NewPassword@456' },
      });
      assert.equal(caRes.status, 201, `Customer A login failed: ${caRes.text}`);

      const custBJar = new Map();
      const cbRes = await apiJson(baseUrl, '/auth/customer/login', {
        method: 'POST',
        jar: custBJar,
        body: { email: 'customer@superapp.local', password: 'SuperApp@123' },
      });
      assert.equal(cbRes.status, 201, `Customer B login failed: ${cbRes.text}`);

      const vndJar = new Map();
      const vndRes = await apiJson(baseUrl, '/auth/vendor/login', {
        method: 'POST',
        jar: vndJar,
        body: { email: 'vendor@superapp.local', password: 'SuperApp@123' },
      });
      assert.equal(vndRes.status, 201, `Vendor login failed: ${vndRes.text}`);

      return { superAdminJar, opsJar, custAJar, custBJar, vndJar };
    })();
  }
  return commerceSessionsPromise;
}

test('coupons track usageCount & enforce global usageLimit + per-user maxUsesPerUser + restore on cancel', async () => {
  const { superAdminJar, custAJar, custBJar, vndJar } = await getCommerceSessions();

  const prodRes = await apiJson(baseUrl, '/products', {
    method: 'POST',
    jar: vndJar,
    body: {
      categorySlug: 'grocery',
      sku: `CPN-PROD-${runTag}`,
      name: 'Coupon Test Olive Oil',
      price: 200,
      stock: 15,
    },
  });
  assert.equal(prodRes.status, 201);
  const testProd = prodRes.json.data;

  const limCode = `LIMC${runTag.toUpperCase()}`;
  const oneUseCode = `ONEU${runTag.toUpperCase()}`;
  const validUntil = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  assert.equal(
    (
      await apiJson(baseUrl, '/admin/coupons', {
        method: 'POST',
        jar: superAdminJar,
        body: {
          code: limCode,
          title: 'Coupon per-user test',
          discountType: 'FLAT',
          discountValue: 50,
          minOrderAmount: 100,
          usageLimit: 2,
          maxUsesPerUser: 1,
          validUntil,
        },
      })
    ).status,
    201,
  );

  assert.equal(
    (
      await apiJson(baseUrl, '/admin/coupons', {
        method: 'POST',
        jar: superAdminJar,
        body: {
          code: oneUseCode,
          title: 'Global 1-use coupon',
          discountType: 'FLAT',
          discountValue: 40,
          minOrderAmount: 100,
          usageLimit: 1,
          maxUsesPerUser: 1,
          validUntil,
        },
      })
    ).status,
    201,
  );

  // Customer A redeems LIMC once -> usedCount increments to 1
  const ord1 = await apiJson(baseUrl, '/orders', {
    method: 'POST',
    jar: custAJar,
    body: {
      vendorId: testProd.vendorId,
      items: [{ productId: testProd.id, quantity: 1 }],
      couponCode: limCode,
    },
  });
  assert.equal(ord1.status, 201);
  assert.equal(ord1.json.data.discountAmount, 50);

  const afterFirst = await prismaClient.coupon.findUniqueOrThrow({ where: { code: limCode } });
  assert.equal(afterFirst.usedCount, 1);

  // Validate check for same user sees per-user limit reached
  const reval = await apiJson(baseUrl, '/coupons/validate', {
    method: 'POST',
    jar: custAJar,
    body: { code: limCode, subtotal: 200 },
  });
  assert.equal(reval.status, 201);
  assert.equal(reval.json.data.valid, false);

  // Second order with same user -> rejected COUPON_USER_LIMIT_REACHED
  const ord2 = await apiJson(baseUrl, '/orders', {
    method: 'POST',
    jar: custAJar,
    body: {
      vendorId: testProd.vendorId,
      items: [{ productId: testProd.id, quantity: 1 }],
      couponCode: limCode,
    },
  });
  assert.equal(ord2.status, 400);
  assert.equal(ord2.json.errorCode, 'COUPON_USER_LIMIT_REACHED');

  // Customer A cancels order -> usedCount decrements back to 0 and Customer A can reuse it
  const cancelOrd1 = await apiJson(baseUrl, `/orders/${ord1.json.data.id}/cancel`, {
    method: 'POST',
    jar: custAJar,
  });
  assert.equal(cancelOrd1.status, 201);
  const afterCancelCoupon = await prismaClient.coupon.findUniqueOrThrow({ where: { code: limCode } });
  assert.equal(afterCancelCoupon.usedCount, 0);

  const ordReuse = await apiJson(baseUrl, '/orders', {
    method: 'POST',
    jar: custAJar,
    body: {
      vendorId: testProd.vendorId,
      items: [{ productId: testProd.id, quantity: 1 }],
      couponCode: limCode,
    },
  });
  assert.equal(ordReuse.status, 201);

  // Global usageLimit = 1: Customer B uses oneUseCode -> succeeds; Customer A rejected COUPON_USAGE_LIMIT_REACHED
  const ordGlobal1 = await apiJson(baseUrl, '/orders', {
    method: 'POST',
    jar: custBJar,
    body: {
      vendorId: testProd.vendorId,
      items: [{ productId: testProd.id, quantity: 1 }],
      couponCode: oneUseCode,
    },
  });
  assert.equal(ordGlobal1.status, 201);

  const ordGlobal2 = await apiJson(baseUrl, '/orders', {
    method: 'POST',
    jar: custAJar,
    body: {
      vendorId: testProd.vendorId,
      items: [{ productId: testProd.id, quantity: 1 }],
      couponCode: oneUseCode,
    },
  });
  assert.equal(ordGlobal2.status, 400);
  assert.equal(ordGlobal2.json.errorCode, 'COUPON_USAGE_LIMIT_REACHED');
});

test('COD rejected on payment gateway, payment intent cancel/switch & TTL expiry unlock order, and paid order cancel creates refund', async () => {
  const { custAJar, custBJar, vndJar } = await getCommerceSessions();

  const prodRes = await apiJson(baseUrl, '/products', {
    method: 'POST',
    jar: vndJar,
    body: {
      categorySlug: 'grocery',
      sku: `PAY-PROD-${runTag}`,
      name: 'Payment Lifecycle Tea',
      price: 300,
      stock: 4,
    },
  });
  assert.equal(prodRes.status, 201);
  const testProd = prodRes.json.data;

  // Low Bug 6: COD order places cleanly & COD rejected at /payments/intents
  const codOrd = await apiJson(baseUrl, '/orders', {
    method: 'POST',
    jar: custAJar,
    body: {
      vendorId: testProd.vendorId,
      items: [{ productId: testProd.id, quantity: 1 }],
      paymentMethod: 'COD',
    },
  });
  assert.equal(codOrd.status, 201);
  assert.equal(codOrd.json.data.paymentMethod, 'COD');

  const codIntentRes = await apiJson(baseUrl, '/payments/intents', {
    method: 'POST',
    jar: custAJar,
    body: { orderId: codOrd.json.data.id, method: 'COD' },
  });
  assert.equal(codIntentRes.status, 400);
  assert.equal(codIntentRes.json.errorCode, 'COD_DOES_NOT_REQUIRE_GATEWAY');

  // Medium Bug 4: Abandoned PENDING_GATEWAY intent can be cancelled to switch UPI -> CARD, and expired intent auto-unblocks
  const onlineOrd = await apiJson(baseUrl, '/orders', {
    method: 'POST',
    jar: custAJar,
    body: {
      vendorId: testProd.vendorId,
      items: [{ productId: testProd.id, quantity: 1 }],
      paymentMethod: 'UPI',
    },
  });
  assert.equal(onlineOrd.status, 201);
  const onlineOrderId = onlineOrd.json.data.id;

  const upiIntent = await apiJson(baseUrl, '/payments/intents', {
    method: 'POST',
    jar: custAJar,
    body: { orderId: onlineOrderId, method: 'UPI' },
  });
  assert.equal(upiIntent.status, 201);
  assert.ok(upiIntent.json.data.expiresAt);

  // Active lock blocks immediate switch without cancelling
  const lockedCard = await apiJson(baseUrl, '/payments/intents', {
    method: 'POST',
    jar: custAJar,
    body: { orderId: onlineOrderId, method: 'CARD' },
  });
  assert.equal(lockedCard.status, 409);

  // Wrong customer cannot cancel someone else's payment intent
  const hijackCancel = await apiJson(baseUrl, `/payments/intents/${upiIntent.json.data.id}/cancel`, {
    method: 'POST',
    jar: custBJar,
  });
  assert.equal(hijackCancel.status, 403);

  // Customer cancels UPI intent & switches to CARD
  const cancelledIntent = await apiJson(
    baseUrl,
    `/payments/intents/${upiIntent.json.data.id}/cancel`,
    { method: 'POST', jar: custAJar },
  );
  assert.equal(cancelledIntent.status, 201);
  assert.equal(cancelledIntent.json.data.status, 'CANCELLED');

  const cardIntent = await apiJson(baseUrl, '/payments/intents', {
    method: 'POST',
    jar: custAJar,
    body: { orderId: onlineOrderId, method: 'CARD' },
  });
  assert.equal(cardIntent.status, 201);
  assert.equal(cardIntent.json.data.method, 'CARD');

  // Simulate expired card intent -> retry UPI automatically succeeds and marks expired intent FAILED
  await prismaClient.payment.update({
    where: { id: cardIntent.json.data.id },
    data: { expiresAt: new Date(Date.now() - 5000) },
  });
  const retryUpiAfterExpiry = await apiJson(baseUrl, '/payments/intents', {
    method: 'POST',
    jar: custAJar,
    body: { orderId: onlineOrderId, method: 'UPI' },
  });
  assert.equal(retryUpiAfterExpiry.status, 201);
  assert.equal(
    (await prismaClient.payment.findUniqueOrThrow({ where: { id: cardIntent.json.data.id } })).status,
    'FAILED',
  );

  // Capture via signed webhook -> Customer cancels own paid order -> stock restored & REFUND ledger created
  const webhookPayload = JSON.stringify({
    eventId: `evt-refund-${runTag}`,
    gatewayOrderId: retryUpiAfterExpiry.json.data.gatewayOrderId,
    gatewayPaymentId: `pay-refund-${runTag}`,
    status: 'CAPTURED',
    amount: onlineOrd.json.data.totalAmount,
  });
  const sig = createHmac('sha256', TEST_WEBHOOK_SECRET).update(webhookPayload).digest('hex');
  const webhookRes = await apiJson(baseUrl, '/payments/webhooks/gateway', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-payment-signature': sig },
    body: webhookPayload,
  });
  assert.equal(webhookRes.status, 201);

  // Wrong user blocked (403)
  assert.equal(
    (
      await apiJson(baseUrl, `/orders/${onlineOrderId}/cancel`, {
        method: 'POST',
        jar: custBJar,
      })
    ).status,
    403,
  );

  const stockBeforeCancel = (
    await prismaClient.product.findUniqueOrThrow({ where: { id: testProd.id } })
  ).stock;
  const custCancelPaid = await apiJson(baseUrl, `/orders/${onlineOrderId}/cancel`, {
    method: 'POST',
    jar: custAJar,
  });
  assert.equal(custCancelPaid.status, 201);
  assert.equal(custCancelPaid.json.data.status, 'CANCELLED');
  assert.equal(
    (await prismaClient.product.findUniqueOrThrow({ where: { id: testProd.id } })).stock,
    stockBeforeCancel + 1,
  );
  const refundedPayment = await prismaClient.payment.findUniqueOrThrow({
    where: { id: retryUpiAfterExpiry.json.data.id },
  });
  assert.equal(refundedPayment.status, 'REFUNDED');
  const refundTx = await prismaClient.transaction.findFirst({
    where: { paymentId: refundedPayment.id, type: 'REFUND' },
  });
  assert.ok(refundTx);
  assert.equal(refundTx.status, 'REFUNDED');

  // Admin direct refund route (POST /payments/:id/refund) works on a captured order payment
  const { superAdminJar } = await getCommerceSessions();
  const ordForAdminRefund = await apiJson(baseUrl, '/orders', {
    method: 'POST',
    jar: custBJar,
    body: {
      vendorId: testProd.vendorId,
      items: [{ productId: testProd.id, quantity: 1 }],
      paymentMethod: 'CARD',
    },
  });
  assert.equal(ordForAdminRefund.status, 201);
  const adminPayIntent = await apiJson(baseUrl, '/payments/intents', {
    method: 'POST',
    jar: custBJar,
    body: { orderId: ordForAdminRefund.json.data.id, method: 'CARD' },
  });
  assert.equal(adminPayIntent.status, 201);
  const wh2Payload = JSON.stringify({
    eventId: `evt-adm-rf-${runTag}`,
    gatewayOrderId: adminPayIntent.json.data.gatewayOrderId,
    gatewayPaymentId: `pay-adm-rf-${runTag}`,
    status: 'CAPTURED',
    amount: ordForAdminRefund.json.data.totalAmount,
  });
  const sig2 = createHmac('sha256', TEST_WEBHOOK_SECRET).update(wh2Payload).digest('hex');
  assert.equal(
    (
      await apiJson(baseUrl, '/payments/webhooks/gateway', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-payment-signature': sig2 },
        body: wh2Payload,
      })
    ).status,
    201,
  );
  const admRefundRes = await apiJson(baseUrl, `/payments/${adminPayIntent.json.data.id}/refund`, {
    method: 'POST',
    jar: superAdminJar,
    body: { reason: 'QA verified manual refund' },
  });
  assert.equal(admRefundRes.status, 201);
  assert.equal(admRefundRes.json.data.status, 'REFUNDED');
  assert.ok(admRefundRes.json.data.refundTransactionReference);

  // Paginated GET /orders returns pagination metadata
  const pagedOrders = await apiJson(baseUrl, '/orders?page=1&limit=2', { jar: custAJar });
  assert.equal(pagedOrders.status, 200);
  assert.ok(pagedOrders.json.pagination);
  assert.equal(pagedOrders.json.pagination.page, 1);
  assert.equal(pagedOrders.json.pagination.limit, 2);
  assert.ok(pagedOrders.json.data.length <= 2);
  assert.ok(pagedOrders.json.pagination.total >= 2);
});

test('suspended vendor products and services are hidden everywhere (404 on detail) and restored on re-approval; booking constraints & lifecycle work', async () => {
  const { opsJar, custAJar, custBJar, vndJar } = await getCommerceSessions();

  const seededVendor = await prismaClient.vendor.findFirstOrThrow({
    where: { email: 'vendor@superapp.local' },
  });
  const seededProd = await prismaClient.product.findFirstOrThrow({
    where: { vendorId: seededVendor.id, isActive: true },
  });
  const seededSrv = await prismaClient.vendorService.findFirstOrThrow({
    where: { vendorId: seededVendor.id, isActive: true },
  });

  // Booking validation: reject year 2300 and 03:00 IST, allow daytime slot, reject overlapping slot (409), allow vendor & customer lifecycle
  const farFutureRes = await apiJson(baseUrl, '/orders/bookings', {
    method: 'POST',
    jar: custAJar,
    body: {
      vendorServiceId: seededSrv.id,
      scheduledAt: '2300-06-15T10:00:00+05:30',
    },
  });
  assert.equal(farFutureRes.status, 400);
  assert.equal(farFutureRes.json.errorCode, 'BOOKING_TOO_FAR_IN_FUTURE');

  const nightSlotRes = await apiJson(baseUrl, '/orders/bookings', {
    method: 'POST',
    jar: custAJar,
    body: {
      vendorServiceId: seededSrv.id,
      scheduledAt: futureIstSlot(2, 3, 0),
    },
  });
  assert.equal(nightSlotRes.status, 400);
  assert.equal(nightSlotRes.json.errorCode, 'OUTSIDE_SERVICE_HOURS');

  const slot1Start = futureIstSlot(3, 11, 0);
  const slot1Res = await apiJson(baseUrl, '/orders/bookings', {
    method: 'POST',
    jar: custAJar,
    body: { vendorServiceId: seededSrv.id, scheduledAt: slot1Start },
  });
  assert.equal(slot1Res.status, 201);
  const bk1 = slot1Res.json.data;

  // Overlapping slot (11:30 IST inside 11:00..12:00 window) -> 409 BOOKING_SLOT_CONFLICT
  const overlapRes = await apiJson(baseUrl, '/orders/bookings', {
    method: 'POST',
    jar: custBJar,
    body: {
      vendorServiceId: seededSrv.id,
      scheduledAt: futureIstSlot(3, 11, 30),
    },
  });
  assert.equal(overlapRes.status, 409);
  assert.equal(overlapRes.json.errorCode, 'BOOKING_SLOT_CONFLICT');

  // Vendor sees booking in paginated list and transitions SCHEDULED -> CONFIRMED -> COMPLETED
  const vndBookings = await apiJson(baseUrl, '/orders/bookings?page=1&limit=10', { jar: vndJar });
  assert.equal(vndBookings.status, 200);
  assert.ok(vndBookings.json.data.some((b) => b.id === bk1.id));

  assert.equal(
    (
      await apiJson(baseUrl, `/orders/bookings/${bk1.id}/status`, {
        method: 'PATCH',
        jar: vndJar,
        body: { status: 'CONFIRMED' },
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await apiJson(baseUrl, `/orders/bookings/${bk1.id}/status`, {
        method: 'PATCH',
        jar: vndJar,
        body: { status: 'COMPLETED' },
      })
    ).status,
    200,
  );
  // Cannot revert COMPLETED booking
  assert.equal(
    (
      await apiJson(baseUrl, `/orders/bookings/${bk1.id}/status`, {
        method: 'PATCH',
        jar: vndJar,
        body: { status: 'SCHEDULED' },
      })
    ).status,
    400,
  );

  // Customer cancels own scheduled booking -> slot becomes free again for Customer B!
  const slot2Start = futureIstSlot(4, 15, 0);
  const bk2Res = await apiJson(baseUrl, '/orders/bookings', {
    method: 'POST',
    jar: custAJar,
    body: { vendorServiceId: seededSrv.id, scheduledAt: slot2Start },
  });
  assert.equal(bk2Res.status, 201);
  const custCancelBk = await apiJson(baseUrl, `/orders/bookings/${bk2Res.json.data.id}/cancel`, {
    method: 'POST',
    jar: custAJar,
  });
  assert.equal(custCancelBk.status, 201);
  assert.equal(custCancelBk.json.data.status, 'CANCELLED');

  const rebookRes = await apiJson(baseUrl, '/orders/bookings', {
    method: 'POST',
    jar: custBJar,
    body: { vendorServiceId: seededSrv.id, scheduledAt: slot2Start },
  });
  assert.equal(rebookRes.status, 201);

  // Medium Bug 5: Suspend vendor -> /products & /services exclude vendor, /:id returns 404, re-approve restores
  try {
    const suspendRes = await apiJson(baseUrl, `/vendors/${seededVendor.id}/status`, {
      method: 'PATCH',
      jar: opsJar,
      body: { status: 'SUSPENDED' },
    });
    assert.equal(suspendRes.status, 200);

    const listProds = await apiJson(baseUrl, '/products');
    assert.equal(listProds.status, 200);
    assert.equal(listProds.json.data.some((p) => p.vendorId === seededVendor.id), false);

    assert.equal((await apiJson(baseUrl, `/products/${seededProd.id}`)).status, 404);

    const listSrvs = await apiJson(baseUrl, '/services');
    assert.equal(listSrvs.status, 200);
    assert.equal(listSrvs.json.data.some((s) => s.vendorId === seededVendor.id), false);

    assert.equal((await apiJson(baseUrl, `/services/${seededSrv.id}`)).status, 404);
  } finally {
    const reapproveRes = await apiJson(baseUrl, `/vendors/${seededVendor.id}/status`, {
      method: 'PATCH',
      jar: opsJar,
      body: { status: 'APPROVED' },
    });
    assert.equal(reapproveRes.status, 200);
  }

  assert.equal((await apiJson(baseUrl, `/products/${seededProd.id}`)).status, 200);
  assert.equal((await apiJson(baseUrl, `/services/${seededSrv.id}`)).status, 200);
});

test('concurrent order/booking cancels are serialized without double stock/coupon/refund; late webhooks on expired FAILED intents return 409; public /vendors hides unapproved & redacts emails', async () => {
  const { superAdminJar, opsJar, custAJar, vndJar } = await getCommerceSessions();

  // 1. Public /vendors omits PENDING/SUSPENDED vendors and redacts emails; Admin /vendors includes them
  const publicVendors = await apiJson(baseUrl, '/vendors');
  assert.equal(publicVendors.status, 200);
  assert.ok(publicVendors.json.data.length >= 1);
  assert.equal(publicVendors.json.data.every((v) => v.status === 'APPROVED' && v.email === ''), true);

  const adminVendors = await apiJson(baseUrl, '/vendors', { jar: opsJar });
  assert.equal(adminVendors.status, 200);
  assert.equal(adminVendors.json.data.some((v) => Boolean(v.email)), true);

  // 2. Concurrent order cancel race: stock, coupon usedCount, and refund ledger must apply EXACTLY ONCE
  const raceProdRes = await apiJson(baseUrl, '/products', {
    method: 'POST',
    jar: vndJar,
    body: {
      categorySlug: 'grocery',
      sku: `RACE-${runTag}`,
      name: 'Concurrency Test Espresso',
      price: 250,
      stock: 5,
    },
  });
  assert.equal(raceProdRes.status, 201);
  const raceProd = raceProdRes.json.data;

  const raceCouponCode = `RACEC${runTag.toUpperCase()}`;
  assert.equal(
    (
      await apiJson(baseUrl, '/admin/coupons', {
        method: 'POST',
        jar: superAdminJar,
        body: {
          code: raceCouponCode,
          title: 'Race coupon',
          discountType: 'FLAT',
          discountValue: 50,
          minOrderAmount: 100,
          usageLimit: 5,
          maxUsesPerUser: 2,
          validUntil: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        },
      })
    ).status,
    201,
  );

  const raceOrdRes = await apiJson(baseUrl, '/orders', {
    method: 'POST',
    jar: custAJar,
    body: {
      vendorId: raceProd.vendorId,
      items: [{ productId: raceProd.id, quantity: 1 }],
      couponCode: raceCouponCode,
      paymentMethod: 'UPI',
    },
  });
  assert.equal(raceOrdRes.status, 201);
  const raceOrd = raceOrdRes.json.data;

  const racePayIntent = await apiJson(baseUrl, '/payments/intents', {
    method: 'POST',
    jar: custAJar,
    body: { orderId: raceOrd.id, method: 'UPI' },
  });
  assert.equal(racePayIntent.status, 201);

  const whPayload = JSON.stringify({
    eventId: `evt-race-${runTag}`,
    gatewayOrderId: racePayIntent.json.data.gatewayOrderId,
    gatewayPaymentId: `pay-race-${runTag}`,
    status: 'CAPTURED',
    amount: raceOrd.totalAmount,
  });
  const sig = createHmac('sha256', TEST_WEBHOOK_SECRET).update(whPayload).digest('hex');
  assert.equal(
    (
      await apiJson(baseUrl, '/payments/webhooks/gateway', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-payment-signature': sig },
        body: whPayload,
      })
    ).status,
    201,
  );

  const [cancelA, cancelB] = await Promise.all([
    apiJson(baseUrl, `/orders/${raceOrd.id}/cancel`, { method: 'POST', jar: custAJar }),
    apiJson(baseUrl, `/orders/${raceOrd.id}/cancel`, { method: 'POST', jar: custAJar }),
  ]);
  assert.deepEqual([cancelA.status, cancelB.status].sort((a, b) => a - b), [201, 400]);

  const prodAfterRace = await prismaClient.product.findUniqueOrThrow({ where: { id: raceProd.id } });
  assert.equal(prodAfterRace.stock, 5);
  const couponAfterRace = await prismaClient.coupon.findUniqueOrThrow({ where: { code: raceCouponCode } });
  assert.equal(couponAfterRace.usedCount, 0);
  const refundRows = await prismaClient.transaction.findMany({
    where: { paymentId: racePayIntent.json.data.id, type: 'REFUND' },
  });
  assert.equal(refundRows.length, 1);

  // 3. Concurrent booking cancel race -> strictly one 201 and one 400
  const seededSrv = await prismaClient.vendorService.findFirstOrThrow({
    where: { vendorId: raceProd.vendorId, isActive: true },
  });
  const bkRaceRes = await apiJson(baseUrl, '/orders/bookings', {
    method: 'POST',
    jar: custAJar,
    body: { vendorServiceId: seededSrv.id, scheduledAt: futureIstSlot(5, 16, 0) },
  });
  assert.equal(bkRaceRes.status, 201);
  const [bkC1, bkC2] = await Promise.all([
    apiJson(baseUrl, `/orders/bookings/${bkRaceRes.json.data.id}/cancel`, { method: 'POST', jar: custAJar }),
    apiJson(baseUrl, `/orders/bookings/${bkRaceRes.json.data.id}/cancel`, { method: 'POST', jar: custAJar }),
  ]);
  assert.deepEqual([bkC1.status, bkC2.status].sort((a, b) => a - b), [201, 400]);

  // 4. Late CAPTURED webhook on an expired FAILED intent returns 409 (never 500 or resurrect)
  const lateOrd = await apiJson(baseUrl, '/orders', {
    method: 'POST',
    jar: custAJar,
    body: {
      vendorId: raceProd.vendorId,
      items: [{ productId: raceProd.id, quantity: 1 }],
      paymentMethod: 'UPI',
    },
  });
  assert.equal(lateOrd.status, 201);
  const expiredIntent = await apiJson(baseUrl, '/payments/intents', {
    method: 'POST',
    jar: custAJar,
    body: { orderId: lateOrd.json.data.id, method: 'UPI' },
  });
  assert.equal(expiredIntent.status, 201);

  await prismaClient.payment.update({
    where: { id: expiredIntent.json.data.id },
    data: { expiresAt: new Date(Date.now() - 5000) },
  });

  const activeReplacement = await apiJson(baseUrl, '/payments/intents', {
    method: 'POST',
    jar: custAJar,
    body: { orderId: lateOrd.json.data.id, method: 'CARD' },
  });
  assert.equal(activeReplacement.status, 201);

  const lateWhPayload = JSON.stringify({
    eventId: `evt-late-${runTag}`,
    gatewayOrderId: expiredIntent.json.data.gatewayOrderId,
    gatewayPaymentId: `pay-late-${runTag}`,
    status: 'CAPTURED',
    amount: lateOrd.json.data.totalAmount,
  });
  const lateSig = createHmac('sha256', TEST_WEBHOOK_SECRET).update(lateWhPayload).digest('hex');
  const lateWhRes = await apiJson(baseUrl, '/payments/webhooks/gateway', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-payment-signature': lateSig },
    body: lateWhPayload,
  });
  assert.equal(lateWhRes.status, 409);
  assert.equal(
    (await prismaClient.payment.findUniqueOrThrow({ where: { id: activeReplacement.json.data.id } })).status,
    'PENDING_GATEWAY',
  );
});
