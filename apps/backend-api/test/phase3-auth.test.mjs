import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import { spawn } from 'node:child_process';
import net from 'node:net';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { createHash, createHmac, randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { PrismaClient } from '@prisma/client';
import apiClientPkg from '../../../packages/api-client/dist/cjs/index.js';

const { SuperAppHttpClient } = apiClientPkg;

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is required to run phase3-auth.test.mjs');
}

const TEST_JWT_SECRET = 'p3_auth_high_entropy_secret_4c91f2a78e6d0b341298f5c7a109';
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
    // non-JSON
  }
  return { status: res.status, headers: res.headers, json, text };
}

function createSignedJwt(payload, secret) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

function hashSecret(val) {
  return createHash('sha256').update(val).digest('hex');
}

// ---------------------------------------------------------------------------
// 1. Unit tests for @superapp/api-client single-flight 401 -> refresh -> retry
// ---------------------------------------------------------------------------
test('SuperAppHttpClient performs single-flight /auth/refresh and retries concurrent 401 requests', async () => {
  const originalFetch = globalThis.fetch;
  let refreshCalls = 0;
  let refreshed = false;
  let unauthorizedTriggered = 0;

  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.endsWith('/auth/refresh')) {
      refreshCalls += 1;
      await delay(20);
      refreshed = true;
      return new Response(JSON.stringify({ success: true, data: { refreshed: true } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (!refreshed) {
      return new Response(JSON.stringify({ message: 'Unauthorized' }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ success: true, data: { ok: url } }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };

  try {
    const client = new SuperAppHttpClient({
      baseUrl: 'http://mock.local/api/v1',
      onUnauthorized: () => {
        unauthorizedTriggered += 1;
      },
    });
    const [a, b] = await Promise.all([client.request('/users/me'), client.request('/orders')]);
    assert.equal(refreshCalls, 1, 'concurrent 401 responses should trigger exactly one refresh call');
    assert.equal(unauthorizedTriggered, 0);
    assert.equal(a.success, true);
    assert.equal(b.success, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('SuperAppHttpClient invokes onUnauthorized when /auth/refresh fails', async () => {
  const originalFetch = globalThis.fetch;
  let unauthorizedTriggered = 0;

  globalThis.fetch = async (input) => {
    const url = String(input);
    if (url.endsWith('/auth/refresh')) {
      return new Response(JSON.stringify({ message: 'Refresh expired' }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ message: 'Access token expired' }), {
      status: 401,
      headers: { 'content-type': 'application/json' },
    });
  };

  try {
    const client = new SuperAppHttpClient({
      baseUrl: 'http://mock.local/api/v1',
      onUnauthorized: () => {
        unauthorizedTriggered += 1;
      },
    });
    await assert.rejects(() => client.request('/users/me'), /Access token expired|HTTP 401/);
    assert.equal(unauthorizedTriggered, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

// ---------------------------------------------------------------------------
// 2. Phase 3 Live NestJS + PostgreSQL Auth & Integration E2E Suite
// ---------------------------------------------------------------------------
let serverProc;
let prismaClient;
let baseUrl = '';
let tempUploadDir = '';

before(async () => {
  prismaClient = new PrismaClient();
  const port = await getFreePort();
  baseUrl = `http://127.0.0.1:${port}/api/v1`;
  tempUploadDir = path.join('/tmp', `superapp-p3-uploads-${runTag}`);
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
      UPLOAD_DIR: tempUploadDir,
      STORAGE_PROVIDER: 'LOCAL',
      MALWARE_SCANNER_MODE: 'BUILTIN',
      RATE_LIMIT_MAX_REQUESTS: '500',
      SWAGGER_ENABLED: 'false',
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
  if (!healthy) {
    throw new Error(`Phase 3 test backend failed to boot:\n${bootLogs}`);
  }
});

after(async () => {
  if (serverProc && !serverProc.killed) {
    serverProc.kill('SIGTERM');
    await delay(300);
    if (!serverProc.killed) serverProc.kill('SIGKILL');
  }
  await prismaClient?.$disconnect();
  if (tempUploadDir) {
    await fs.rm(tempUploadDir, { recursive: true, force: true }).catch(() => undefined);
  }
});

test('Customer registration, invalid login rejection, email verification, OTP verification, password reset & address management', async () => {
  const jar = new Map();
  const email = `p3-cust-${runTag}@superapp.local`;
  const phone = `+9198${String(Math.floor(10000000 + Math.random() * 89999999))}`;
  const initialPassword = 'CustomerPass@123';
  const resetPassword = 'CustomerPass@456';

  const regRes = await apiJson(baseUrl, '/auth/customer/register', {
    method: 'POST',
    jar,
    body: {
      name: 'Phase3 Customer',
      email,
      phone,
      password: initialPassword,
      city: 'Bengaluru',
    },
  });
  assert.equal(regRes.status, 201);
  assert.equal(regRes.json.data.user.role, 'CUSTOMER');
  const userId = regRes.json.data.user.id;

  // Invalid credentials rejected
  const badLogin = await apiJson(baseUrl, '/auth/customer/login', {
    method: 'POST',
    body: { email, password: 'WrongPassword@999' },
  });
  assert.equal(badLogin.status, 401);

  // Profile read & update
  const meUpdate = await apiJson(baseUrl, '/users/me', {
    method: 'PATCH',
    jar,
    body: { name: 'Phase3 Customer Updated' },
  });
  assert.equal(meUpdate.status, 200);
  assert.equal(meUpdate.json.data.name, 'Phase3 Customer Updated');

  // Address creation & fetch
  const addrCreate = await apiJson(baseUrl, '/users/me/addresses', {
    method: 'POST',
    jar,
    body: {
      label: 'Home',
      line1: '42 MG Road',
      area: 'Central',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560001',
      isDefault: true,
    },
  });
  assert.equal(addrCreate.status, 201);

  const addrList = await apiJson(baseUrl, '/users/me/addresses', { jar });
  assert.equal(addrList.status, 200);
  assert.ok(addrList.json.data.some((a) => a.pincode === '560001'));

  // Email verification
  const reqEmailRes = await apiJson(baseUrl, '/auth/email/request-verification', {
    method: 'POST',
    jar,
    body: { email },
  });
  assert.equal(reqEmailRes.status, 201);
  assert.ok(reqEmailRes.json.data.sandboxPreviewOtp);

  const verifyEmailRes = await apiJson(baseUrl, '/auth/email/verify', {
    method: 'POST',
    jar,
    body: { email, otp: reqEmailRes.json.data.sandboxPreviewOtp },
  });
  assert.equal(verifyEmailRes.status, 201);
  assert.equal(verifyEmailRes.json.data.emailVerified, true);

  // OTP verification
  const otpReq = await apiJson(baseUrl, '/auth/otp/request', {
    method: 'POST',
    body: { identifier: email, purpose: 'LOGIN' },
  });
  assert.equal(otpReq.status, 201);
  assert.ok(otpReq.json.data.sandboxPreviewOtp);
  const otpJar = new Map();
  const otpVerify = await apiJson(baseUrl, '/auth/otp/verify', {
    method: 'POST',
    jar: otpJar,
    body: { identifier: email, otp: otpReq.json.data.sandboxPreviewOtp, purpose: 'LOGIN' },
  });
  assert.equal(otpVerify.status, 201);
  assert.equal(otpVerify.json.data.verified, true);
  assert.equal(otpVerify.json.data.session?.user?.email, email);

  // Password reset flow
  const forgotRes = await apiJson(baseUrl, '/auth/password/forgot', {
    method: 'POST',
    body: { email },
  });
  assert.equal(forgotRes.status, 201);
  assert.ok(forgotRes.json.data.sandboxPreviewOtp);
  const resetRes = await apiJson(baseUrl, '/auth/password/reset', {
    method: 'POST',
    body: { email, otp: forgotRes.json.data.sandboxPreviewOtp, newPassword: resetPassword },
  });
  assert.equal(resetRes.status, 201);

  const oldPassLogin = await apiJson(baseUrl, '/auth/customer/login', {
    method: 'POST',
    body: { email, password: initialPassword },
  });
  assert.equal(oldPassLogin.status, 401);

  const newPassLogin = await apiJson(baseUrl, '/auth/customer/login', {
    method: 'POST',
    jar: new Map(),
    body: { email, password: resetPassword },
  });
  assert.equal(newPassLogin.status, 201);
});

test('Vendor onboarding, unverified gating, business profile update, document upload & cross-role isolation', async () => {
  const vendorJar = new Map();
  const vendorEmail = `p3-vnd-${runTag}@superapp.local`;
  const vendorReg = await apiJson(baseUrl, '/auth/vendor/register', {
    method: 'POST',
    jar: vendorJar,
    body: {
      name: 'Phase3 Vendor Owner',
      email: vendorEmail,
      password: 'VendorPass@123',
      businessName: 'Phase3 Kitchens',
      city: 'Bengaluru',
      categorySlug: 'grocery',
    },
  });
  assert.equal(vendorReg.status, 201);
  assert.equal(vendorReg.json.data.user.role, 'VENDOR');

  const vendorMe = await apiJson(baseUrl, '/vendors/me', { jar: vendorJar });
  assert.equal(vendorMe.status, 200);
  assert.equal(vendorMe.json.data.status, 'PENDING');
  assert.equal(vendorMe.json.data.isVerified, false);

  // Unverified vendor cannot create catalog products
  const blockedProduct = await apiJson(baseUrl, '/products', {
    method: 'POST',
    jar: vendorJar,
    body: {
      categorySlug: 'grocery',
      name: 'Blocked Dish',
      sku: `BLK-${runTag}`,
      price: 199,
      stock: 5,
    },
  });
  assert.equal(blockedProduct.status, 403);
  assert.equal(blockedProduct.json.errorCode, 'VENDOR_VERIFICATION_REQUIRED');

  // Business profile update preserves PENDING status
  const profilePatch = await apiJson(baseUrl, '/vendors/me', {
    method: 'PATCH',
    jar: vendorJar,
    body: {
      businessName: 'Phase3 Cloud Kitchens',
      gstNumber: '29ABCDE1234F1Z5',
      supportEmail: vendorEmail,
    },
  });
  assert.equal(profilePatch.status, 200);
  assert.equal(profilePatch.json.data.businessName, 'Phase3 Cloud Kitchens');
  assert.equal(profilePatch.json.data.status, 'PENDING');
  assert.equal(profilePatch.json.data.isVerified, false);

  // Document upload via FormData
  const form = new FormData();
  form.append('documentType', 'GST_CERTIFICATE');
  form.append('file', new Blob(['%PDF-1.4\n%mock'], { type: 'application/pdf' }), 'gst.pdf');
  const uploadRes = await apiJson(baseUrl, '/uploads/documents', {
    method: 'POST',
    jar: vendorJar,
    body: form,
  });
  assert.equal(uploadRes.status, 201);

  // Vendor blocked from admin endpoints
  const vendorToAdmin = await apiJson(baseUrl, '/admin/overview', { jar: vendorJar });
  assert.equal(vendorToAdmin.status, 403);

  const vendorAdminLogin = await apiJson(baseUrl, '/auth/admin/login', {
    method: 'POST',
    body: { email: vendorEmail, password: 'VendorPass@123' },
  });
  assert.equal(vendorAdminLogin.status, 403);
});

test('Admin & Super Admin login, mandatory password rotation, RBAC assign/revoke, expired JWT 401, refresh rotation & logout-all', async () => {
  const bcrypt = await import('bcryptjs');
  const adminEmail = `p3-adm-${runTag}@superapp.local`;
  const superAdminEmail = `p3-sadm-${runTag}@superapp.local`;
  const customerTargetEmail = `p3-target-${runTag}@superapp.local`;
  const adminPass = 'AdminTemp@123';
  const rotatedAdminPass = 'AdminRotated@456';

  const adminUser = await prismaClient.user.create({
    data: {
      name: 'Phase3 Admin',
      email: adminEmail,
      passwordHash: await bcrypt.default.hash(adminPass, 10),
      role: 'ADMIN',
      passwordRotationRequired: true,
      isActive: true,
      emailVerified: true,
    },
  });

  const superAdminUser = await prismaClient.user.create({
    data: {
      name: 'Phase3 Super Admin',
      email: superAdminEmail,
      passwordHash: await bcrypt.default.hash(adminPass, 10),
      role: 'SUPER_ADMIN',
      passwordRotationRequired: false,
      isActive: true,
      emailVerified: true,
    },
  });

  const targetUser = await prismaClient.user.create({
    data: {
      name: 'Phase3 Target',
      email: customerTargetEmail,
      passwordHash: await bcrypt.default.hash(adminPass, 10),
      role: 'CUSTOMER',
      isActive: true,
    },
  });

  // Ensure UserRoleAssignments exist for seeded roles
  const adminRoleRow = await prismaClient.roleDefinition.findUnique({ where: { code: 'ADMIN' } });
  const superRoleRow = await prismaClient.roleDefinition.findUnique({
    where: { code: 'SUPER_ADMIN' },
  });
  const custRoleRow = await prismaClient.roleDefinition.findUnique({ where: { code: 'CUSTOMER' } });
  if (adminRoleRow) {
    await prismaClient.userRoleAssignment.create({
      data: { userId: adminUser.id, roleId: adminRoleRow.id, isPrimary: true },
    });
  }
  if (superRoleRow) {
    await prismaClient.userRoleAssignment.create({
      data: { userId: superAdminUser.id, roleId: superRoleRow.id, isPrimary: true },
    });
  }
  if (custRoleRow) {
    await prismaClient.userRoleAssignment.create({
      data: { userId: targetUser.id, roleId: custRoleRow.id, isPrimary: true },
    });
  }

  // Unauthorized request rejected
  const unauthMe = await apiJson(baseUrl, '/auth/me');
  assert.equal(unauthMe.status, 401);

  // Expired JWT rejected with 401
  const expiredJwt = createSignedJwt(
    {
      sub: adminUser.id,
      email: adminEmail,
      role: 'ADMIN',
      iat: Math.floor(Date.now() / 1000) - 3600,
      exp: Math.floor(Date.now() / 1000) - 60,
    },
    TEST_JWT_SECRET,
  );
  const expiredRes = await apiJson(baseUrl, '/auth/me', {
    headers: { cookie: `superapp_access_token=${expiredJwt}` },
  });
  assert.equal(expiredRes.status, 401);

  // Admin login shows passwordRotationRequired: true, then password/change clears it
  const adminJar = new Map();
  const adminLoginRes = await apiJson(baseUrl, '/auth/admin/login', {
    method: 'POST',
    jar: adminJar,
    body: { email: adminEmail, password: adminPass },
  });
  assert.equal(adminLoginRes.status, 201);
  assert.equal(adminLoginRes.json.data.user.passwordRotationRequired, true);

  const rotateRes = await apiJson(baseUrl, '/auth/password/change', {
    method: 'POST',
    jar: adminJar,
    body: { currentPassword: adminPass, newPassword: rotatedAdminPass },
  });
  assert.equal(rotateRes.status, 201);
  assert.equal(rotateRes.json.data.user.passwordRotationRequired, false);

  // Regular ADMIN cannot assign RBAC roles (SUPER_ADMIN only)
  const regularAssign = await apiJson(baseUrl, '/admin/rbac/assign', {
    method: 'POST',
    jar: adminJar,
    body: { userId: targetUser.id, role: 'VENDOR' },
  });
  assert.equal(regularAssign.status, 403);

  // Super Admin login & RBAC assign/revoke
  const superJar = new Map();
  const superLoginRes = await apiJson(baseUrl, '/auth/super-admin/login', {
    method: 'POST',
    jar: superJar,
    body: { email: superAdminEmail, password: adminPass },
  });
  assert.equal(superLoginRes.status, 201);

  const assignRes = await apiJson(baseUrl, '/admin/rbac/assign', {
    method: 'POST',
    jar: superJar,
    body: { userId: targetUser.id, role: 'VENDOR', isPrimary: false },
  });
  assert.equal(assignRes.status, 201);

  const revokeRes = await apiJson(baseUrl, '/admin/rbac/assign', {
    method: 'DELETE',
    jar: superJar,
    body: { userId: targetUser.id, role: 'VENDOR' },
  });
  assert.equal(revokeRes.status, 200);

  // Refresh token rotation & replay protection
  const oldRefreshToken = superJar.get('superapp_refresh_token');
  assert.ok(oldRefreshToken);
  const refreshRes = await apiJson(baseUrl, '/auth/refresh', {
    method: 'POST',
    jar: superJar,
  });
  assert.equal(refreshRes.status, 201);
  const rotatedRefreshToken = superJar.get('superapp_refresh_token');
  assert.notEqual(rotatedRefreshToken, oldRefreshToken);

  // Logout-all invalidates all sessions for that user
  const logoutAllRes = await apiJson(baseUrl, '/auth/logout-all', {
    method: 'POST',
    jar: superJar,
  });
  assert.equal(logoutAllRes.status, 201);

  // Trying to refresh using the rotated token after logout-all fails with 401
  const postLogoutRefresh = await apiJson(baseUrl, '/auth/refresh', {
    method: 'POST',
    jar: new Map([
      ['superapp_refresh_token', rotatedRefreshToken],
      ['superapp_csrf_token', 'test_csrf_token_1234567890'],
    ]),
  });
  assert.equal(postLogoutRefresh.status, 401);
});

test('VERIFY_PHONE rejects email identifiers, OTP verification is atomic under concurrency, CSRF blocks missing token/origin, and account login rate limits trigger 429', async () => {
  const jar = new Map();
  const email = `p3-sec-${runTag}@superapp.local`;
  const phone = `+9197${String(Math.floor(10000000 + Math.random() * 89999999))}`;
  const password = 'SecPassword@123';

  const reg = await apiJson(baseUrl, '/auth/customer/register', {
    method: 'POST',
    jar,
    body: {
      name: 'Phase3 Security Tester',
      email,
      phone,
      password,
      city: 'Bengaluru',
    },
  });
  assert.equal(reg.status, 201);
  assert.ok(jar.get('superapp_csrf_token'), 'login/register must set CSRF cookie');

  // 1. CSRF blocks cookie-authenticated mutation without X-CSRF-Token
  const missingCsrf = await apiJson(baseUrl, '/users/me', {
    method: 'PATCH',
    jar,
    headers: { 'x-csrf-token': '' },
    body: { name: 'Should Fail CSRF' },
  });
  assert.equal(missingCsrf.status, 403);
  assert.equal(missingCsrf.json.code, 'CSRF_TOKEN_INVALID');

  // 2. CSRF blocks cross-origin Origin header
  const badOrigin = await apiJson(baseUrl, '/users/me', {
    method: 'PATCH',
    jar,
    headers: { origin: 'https://evil.attacker.example' },
    body: { name: 'Should Fail Origin' },
  });
  assert.equal(badOrigin.status, 403);
  assert.equal(badOrigin.json.code, 'CSRF_ORIGIN_MISMATCH');

  // 3. VERIFY_PHONE rejects email identifier
  const emailPhoneReq = await apiJson(baseUrl, '/auth/otp/request', {
    method: 'POST',
    body: { identifier: email, purpose: 'VERIFY_PHONE' },
  });
  assert.equal(emailPhoneReq.status, 400);

  const emailPhoneVerify = await apiJson(baseUrl, '/auth/otp/verify', {
    method: 'POST',
    body: { identifier: email, otp: '123456', purpose: 'VERIFY_PHONE' },
  });
  assert.equal(emailPhoneVerify.status, 400);

  // Valid phone OTP verification succeeds and marks phoneVerified: true
  const phoneReq = await apiJson(baseUrl, '/auth/otp/request', {
    method: 'POST',
    body: { identifier: phone, purpose: 'VERIFY_PHONE' },
  });
  assert.equal(phoneReq.status, 201);
  const phoneOtp = phoneReq.json.data.sandboxPreviewOtp;
  assert.ok(phoneOtp);

  // 4. Concurrent OTP verify: only ONE succeeds, second is rejected atomically
  const [v1, v2] = await Promise.all([
    apiJson(baseUrl, '/auth/otp/verify', {
      method: 'POST',
      body: { identifier: phone, otp: phoneOtp, purpose: 'VERIFY_PHONE' },
    }),
    apiJson(baseUrl, '/auth/otp/verify', {
      method: 'POST',
      body: { identifier: phone, otp: phoneOtp, purpose: 'VERIFY_PHONE' },
    }),
  ]);
  const statuses = [v1.status, v2.status].sort();
  assert.equal(statuses[0], 201);
  assert.ok(statuses[1] === 400 || statuses[1] === 409, `expected 400/409, got ${statuses[1]}`);

  const updatedMe = await apiJson(baseUrl, '/users/me', { jar });
  assert.equal(updatedMe.status, 200);
  assert.equal(updatedMe.json.data.phoneVerified, true);

  // 5. Account-level failed login rate limiting triggers 429
  let hit429 = false;
  for (let i = 0; i < 15; i += 1) {
    const attempt = await apiJson(baseUrl, '/auth/customer/login', {
      method: 'POST',
      body: { email, password: 'WrongPassword@999' },
    });
    if (attempt.status === 429) {
      hit429 = true;
      break;
    }
  }
  assert.equal(hit429, true, 'repeated failed logins should trigger account-level 429');
});

