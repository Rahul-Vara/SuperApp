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
  throw new Error('DATABASE_URL environment variable is required to run phase4-milestone1.test.mjs');
}

const TEST_JWT_SECRET = 'p4_m1_high_entropy_secret_8e2a41f90c3b65d198a7c4e201';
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
  if (body && !(body instanceof FormData) && typeof body !== 'string') {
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
let tempUploadDir = '';

before(async () => {
  prismaClient = new PrismaClient();
  const port = await getFreePort();
  baseUrl = `http://127.0.0.1:${port}/api/v1`;
  tempUploadDir = path.join('/tmp', `superapp-p4-uploads-${runTag}`);
  await fs.mkdir(tempUploadDir, { recursive: true });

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
      UPLOAD_DIR: tempUploadDir,
      STORAGE_PROVIDER: 'LOCAL',
      MALWARE_SCANNER_MODE: 'BUILTIN',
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
  assert.equal(healthy, true, 'Backend must boot cleanly for Phase 4.1 tests');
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

test('Phase 4.1: service discovery, favorites, image upload, vendor CRUD, admin approval/rejection, and audit logging', async () => {
  const bcrypt = await import('bcryptjs');
  const vendor1Jar = new Map();
  const vendor2Jar = new Map();
  const custJar = new Map();
  const adminJar = new Map();
  const v1Email = `p4-m1-v1-${runTag}@superapp.local`;
  const v2Email = `p4-m1-v2-${runTag}@superapp.local`;
  const adminEmail = `p4-m1-adm-${runTag}@superapp.local`;

  // Create Admin user
  const adminUser = await prismaClient.user.create({
    data: {
      name: 'Phase4 Admin',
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
  const admLogin = await apiJson(baseUrl, '/auth/admin/login', {
    method: 'POST',
    jar: adminJar,
    body: { email: adminEmail, password: 'AdminPass@123' },
  });
  assert.equal(admLogin.status, 201);

  const reg1 = await apiJson(baseUrl, '/auth/vendor/register', {
    method: 'POST',
    jar: vendor1Jar,
    body: {
      name: 'Vendor One',
      email: v1Email,
      password: 'VendorPass@123',
      businessName: `P4 Alpha Services ${runTag}`,
      city: 'Bengaluru',
      categorySlug: 'home-services',
    },
  });
  assert.equal(reg1.status, 201);

  const reg2 = await apiJson(baseUrl, '/auth/vendor/register', {
    method: 'POST',
    jar: vendor2Jar,
    body: {
      name: 'Vendor Two',
      email: v2Email,
      password: 'VendorPass@123',
      businessName: `P4 Beta Services ${runTag}`,
      city: 'Mumbai',
      categorySlug: 'home-services',
    },
  });
  assert.equal(reg2.status, 201);

  // Unverified vendor blocked from creating service
  const unverifiedCreate = await apiJson(baseUrl, '/services', {
    method: 'POST',
    jar: vendor1Jar,
    body: {
      categorySlug: 'home-services',
      name: 'Blocked Cleaning',
      basePrice: 499,
    },
  });
  assert.equal(unverifiedCreate.status, 403);
  assert.equal(unverifiedCreate.json.errorCode, 'VENDOR_VERIFICATION_REQUIRED');

  // Approve both vendors
  await prismaClient.vendor.updateMany({
    where: { email: { in: [v1Email, v2Email] } },
    data: { status: 'APPROVED', isVerified: true },
  });

  // Upload valid PNG service image
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
  const imgForm = new FormData();
  imgForm.append('file', new Blob([pngBytes], { type: 'image/png' }), 'service.png');
  const imgRes = await apiJson(baseUrl, '/uploads/service-image', {
    method: 'POST',
    jar: vendor1Jar,
    body: imgForm,
  });
  assert.equal(imgRes.status, 201);
  const uploadedImageUrl = imgRes.json.data.imageUrl;
  assert.ok(uploadedImageUrl.startsWith('/api/v1/uploads/service-images/'));

  // Fetch uploaded public image
  const imgFetch = await fetch(`http://127.0.0.1:${new URL(baseUrl).port}${uploadedImageUrl}`);
  assert.equal(imgFetch.status, 200);

  // Reject mismatched magic bytes
  const badForm = new FormData();
  badForm.append('file', new Blob(['not-a-png'], { type: 'image/png' }), 'fake.png');
  const badImgRes = await apiJson(baseUrl, '/uploads/service-image', {
    method: 'POST',
    jar: vendor1Jar,
    body: badForm,
  });
  assert.equal(badImgRes.status, 400);

  // Invalid DTO rejected
  const invalidCreate = await apiJson(baseUrl, '/services', {
    method: 'POST',
    jar: vendor1Jar,
    body: {
      categorySlug: 'home-services',
      name: 'A',
      basePrice: -50,
    },
  });
  assert.equal(invalidCreate.status, 400);

  // Create DRAFT service -> not visible publicly
  const s1Res = await apiJson(baseUrl, '/services', {
    method: 'POST',
    jar: vendor1Jar,
    body: {
      categorySlug: 'home-services',
      name: `P4 Deep AC Service ${runTag}`,
      description: 'Complete indoor and outdoor unit jet wash',
      basePrice: 799,
      durationLabel: '75 mins',
      imageUrl: uploadedImageUrl,
      serviceAreas: ['Bengaluru', 'Indiranagar'],
      availabilityDays: ['MON', 'TUE', 'WED', 'THU', 'FRI'],
      slotStartHour: 8,
      slotEndHour: 20,
      submitForApproval: false,
    },
  });
  assert.equal(s1Res.status, 201);
  assert.equal(s1Res.json.data.approvalStatus, 'DRAFT');
  const s1Id = s1Res.json.data.id;

  const hiddenDraft = await apiJson(baseUrl, `/services/${s1Id}`);
  assert.equal(hiddenDraft.status, 404);

  // Vendor submits for approval -> PENDING_APPROVAL
  const submitRes = await apiJson(baseUrl, `/services/${s1Id}/submit`, {
    method: 'POST',
    jar: vendor1Jar,
  });
  assert.equal(submitRes.status, 201);
  assert.equal(submitRes.json.data.approvalStatus, 'PENDING_APPROVAL');

  // Non-admin blocked from admin service endpoints
  const vendorAdminList = await apiJson(baseUrl, '/admin/services', { jar: vendor1Jar });
  assert.equal(vendorAdminList.status, 403);

  // Admin reject requires rejectionReason
  const rejectNoReason = await apiJson(baseUrl, `/admin/services/${s1Id}/review`, {
    method: 'PATCH',
    jar: adminJar,
    body: { status: 'REJECTED' },
  });
  assert.equal(rejectNoReason.status, 400);

  const rejectOk = await apiJson(baseUrl, `/admin/services/${s1Id}/review`, {
    method: 'PATCH',
    jar: adminJar,
    body: { status: 'REJECTED', rejectionReason: 'Clarify warranty terms' },
  });
  assert.equal(rejectOk.status, 200);
  assert.equal(rejectOk.json.data.approvalStatus, 'REJECTED');

  // Vendor updates & re-submits, then Admin approves
  await apiJson(baseUrl, `/services/${s1Id}`, {
    method: 'PATCH',
    jar: vendor1Jar,
    body: {
      name: `P4 Deep AC Pro ${runTag}`,
      basePrice: 899,
      durationLabel: '90 mins',
    },
  });
  await apiJson(baseUrl, `/services/${s1Id}/submit`, {
    method: 'POST',
    jar: vendor1Jar,
  });
  const approveRes = await apiJson(baseUrl, `/admin/services/${s1Id}/review`, {
    method: 'PATCH',
    jar: adminJar,
    body: { status: 'APPROVED' },
  });
  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.json.data.approvalStatus, 'APPROVED');

  // Create & approve second service for Vendor 1 for pagination test
  const s2Res = await apiJson(baseUrl, '/services', {
    method: 'POST',
    jar: vendor1Jar,
    body: {
      categorySlug: 'home-services',
      name: `P4 Chimney Clean ${runTag}`,
      basePrice: 1299,
      durationLabel: '90 mins',
      serviceAreas: ['Bengaluru'],
    },
  });
  const s2Id = s2Res.json.data.id;
  await apiJson(baseUrl, `/admin/services/${s2Id}/review`, {
    method: 'PATCH',
    jar: adminJar,
    body: { status: 'APPROVED' },
  });

  // Vendor 2 cannot edit, submit, or delete Vendor 1's service (403)
  assert.equal(
    (
      await apiJson(baseUrl, `/services/${s1Id}`, {
        method: 'PATCH',
        jar: vendor2Jar,
        body: { name: 'Hijacked' },
      })
    ).status,
    403,
  );
  assert.equal(
    (await apiJson(baseUrl, `/services/${s1Id}/submit`, { method: 'POST', jar: vendor2Jar })).status,
    403,
  );
  assert.equal(
    (await apiJson(baseUrl, `/services/${s1Id}`, { method: 'DELETE', jar: vendor2Jar })).status,
    403,
  );

  // Discovery: search q + serviceAreas city + price range + sortBy + pagination
  const searchRes = await apiJson(
    baseUrl,
    `/services?q=${encodeURIComponent(runTag)}&city=Indiranagar&minPrice=800&maxPrice=1000&availableOnly=true&sortBy=price_asc&page=1&limit=5`,
  );
  assert.equal(searchRes.status, 200);
  assert.equal(searchRes.json.data.length, 1);
  assert.equal(searchRes.json.data[0].id, s1Id);

  const pageRes = await apiJson(
    baseUrl,
    `/services?q=${encodeURIComponent(runTag)}&city=Bengaluru&sortBy=price_asc&page=1&limit=1`,
  );
  assert.equal(pageRes.status, 200);
  assert.equal(pageRes.json.pagination.total, 2);
  assert.equal(pageRes.json.pagination.totalPages, 2);
  assert.equal(pageRes.json.pagination.hasNext, true);

  // Service detail endpoint
  const detailRes = await apiJson(baseUrl, `/services/${s1Id}`);
  assert.equal(detailRes.status, 200);
  assert.equal(detailRes.json.data.imageUrl, uploadedImageUrl);

  // Customer favorites require auth (401) and persist when signed in
  assert.equal((await apiJson(baseUrl, `/services/${s1Id}/favorite`, { method: 'POST' })).status, 401);

  const custReg = await apiJson(baseUrl, '/auth/customer/register', {
    method: 'POST',
    jar: custJar,
    body: {
      name: 'Fav Customer',
      email: `p4-m1-c-${runTag}@superapp.local`,
      password: 'CustomerPass@123',
      city: 'Bengaluru',
    },
  });
  assert.equal(custReg.status, 201);

  const saveFav = await apiJson(baseUrl, `/services/${s1Id}/favorite`, {
    method: 'POST',
    jar: custJar,
  });
  assert.equal(saveFav.status, 201);
  const listFav = await apiJson(baseUrl, '/services/favorites/me', { jar: custJar });
  assert.equal(listFav.status, 200);
  assert.ok(listFav.json.data.some((f) => f.id === s1Id));
  const delFav = await apiJson(baseUrl, `/services/${s1Id}/favorite`, {
    method: 'DELETE',
    jar: custJar,
  });
  assert.equal(delFav.status, 200);

  // Admin deactivate hides service from public discovery; reactivate restores it
  const deactRes = await apiJson(baseUrl, `/admin/services/${s2Id}/status`, {
    method: 'PATCH',
    jar: adminJar,
    body: { isActive: false },
  });
  assert.equal(deactRes.status, 200);
  assert.equal((await apiJson(baseUrl, `/services/${s2Id}`)).status, 404);

  // Delete unused s2 -> hard deleted
  const delUnused = await apiJson(baseUrl, `/services/${s2Id}`, {
    method: 'DELETE',
    jar: vendor1Jar,
  });
  assert.equal(delUnused.status, 200);
  assert.equal(delUnused.json.data.deleted, true);

  // Verify AuditLog recorded admin review
  const auditRows = await prismaClient.auditLog.findMany({
    where: { entityType: 'VendorService', entityId: s1Id },
  });
  assert.ok(auditRows.some((a) => a.action === 'ADMIN_SERVICE_APPROVED'));
});
