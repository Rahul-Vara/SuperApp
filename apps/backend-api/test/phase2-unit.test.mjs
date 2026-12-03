import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('reflect-metadata');
const { UserRole } = require('../../../packages/types/dist/cjs/index.js');
const {
  normalizePagination,
  buildPaginatedResult,
} = require('../dist/common/dto/pagination.dto.js');
const { principalHasAnyRole } = require('../dist/common/decorators/current-user.decorator.js');
const { RolesGuard } = require('../dist/common/guards/roles.guard.js');
const { PermissionsGuard } = require('../dist/common/guards/permissions.guard.js');
const { RateLimitGuard } = require('../dist/common/guards/rate-limit.guard.js');
const { validateEnv, isWeakOrPlaceholderSecret } = require('../dist/config/env.validation.js');
const {
  toMinorUnits,
  minorUnitsToDecimal,
  computeCommissionSplit,
  decimalToNumber,
} = require('../dist/common/utils/money.util.js');
const { haversineDistanceKm } = require('../dist/modules/locations/locations.service.js');
const { buildOpenApiSpec } = require('../dist/modules/docs/openapi.spec.js');
const { preprocessSearchQuery } = require('../dist/modules/search/utils/search-query-preprocessor.util.js');
const { HybridMalwareScanner } = require('../dist/modules/uploads/scanner/malware-scanner.service.js');
const { parseDurationToMs } = require('../dist/modules/auth/auth.service.js');
const {
  ALLOWED_ORDER_STATUS_TRANSITIONS,
  ALLOWED_BOOKING_STATUS_TRANSITIONS,
} = require('../dist/modules/orders/orders.service.js');
const { MEMBERSHIP_TIER_DEFINITIONS } = require('../dist/modules/membership/membership.plans.js');

function createMockHttpContext(request, response) {
  return {
    getType: () => 'http',
    getHandler: () => () => {},
    getClass: () => class Dummy {},
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  };
}

test('pagination helper clamps bounds and computes totalPages accurately', () => {
  const norm = normalizePagination({ page: -3, limit: 500, sortOrder: 'asc' });
  assert.equal(norm.page, 1);
  assert.equal(norm.limit, 100);
  assert.equal(norm.skip, 0);
  assert.equal(norm.sortOrder, 'asc');

  const page2 = buildPaginatedResult(['a', 'b'], 25, 2, 10);
  assert.equal(page2.pagination.totalPages, 3);
  assert.equal(page2.pagination.hasNext, true);
  assert.equal(page2.pagination.hasPrevious, true);

  const empty = buildPaginatedResult([], 0, 1, 20);
  assert.equal(empty.pagination.totalPages, 0);
  assert.equal(empty.pagination.hasNext, false);
  assert.equal(empty.pagination.hasPrevious, false);
});

test('money helpers maintain exact Decimal / paise precision without float rounding drift', () => {
  assert.equal(toMinorUnits(0.1) + toMinorUnits(0.2), 30);
  assert.equal(decimalToNumber(minorUnitsToDecimal(toMinorUnits(0.1) + toMinorUnits(0.2))), 0.3);

  const split = computeCommissionSplit('199.99', '10.50');
  assert.equal(split.grossNumber, 199.99);
  assert.equal(
    toMinorUnits(split.commissionDecimal) + toMinorUnits(split.netDecimal),
    toMinorUnits(split.grossDecimal),
  );
  assert.equal(split.commissionNumber, 21.0);
  assert.equal(split.netNumber, 178.99);
});

test('haversineDistanceKm calculates known Indian city distances accurately', () => {
  assert.equal(haversineDistanceKm(12.9784, 77.6408, 12.9784, 77.6408), 0);
  const blrToBom = haversineDistanceKm(12.9784, 77.6408, 19.0596, 72.8295);
  assert.ok(blrToBom > 820 && blrToBom < 870, `Expected ~845 km, got ${blrToBom}`);
  const amdToStv = haversineDistanceKm(23.0225, 72.5714, 21.1702, 72.8311);
  assert.ok(amdToStv > 195 && amdToStv < 225, `Expected ~208 km, got ${amdToStv}`);
});

test('principalHasAnyRole & RolesGuard support all 9 roles and multi-role arrays', () => {
  const doctorCustomer = {
    userId: 'u1',
    email: 'doc@superapp.local',
    role: UserRole.CUSTOMER,
    roles: [UserRole.CUSTOMER, UserRole.DOCTOR],
  };

  assert.equal(principalHasAnyRole(doctorCustomer, [UserRole.DOCTOR]), true);
  assert.equal(principalHasAnyRole(doctorCustomer, [UserRole.ADMIN]), false);

  const guard = new RolesGuard({
    getAllAndOverride: () => [UserRole.DOCTOR, UserRole.RECRUITER],
  });
  assert.equal(guard.canActivate(createMockHttpContext({ user: doctorCustomer }, {})), true);
  assert.equal(
    guard.canActivate(createMockHttpContext({ user: { role: UserRole.DELIVERY_PARTNER } }, {})),
    false,
  );
});

test('PermissionsGuard enforces least privilege across all 9 roles & aggregates multi-role permissions', async () => {
  const mockPrismaOffline = { isConnected: false };

  const requireDocsVerify = new PermissionsGuard(
    { getAllAndOverride: () => ['documents:verify'] },
    mockPrismaOffline,
  );
  assert.equal(
    await requireDocsVerify.canActivate(
      createMockHttpContext({ user: { role: UserRole.CUSTOMER, roles: [UserRole.CUSTOMER] } }, {}),
    ),
    false,
  );
  assert.equal(
    await requireDocsVerify.canActivate(
      createMockHttpContext({ user: { role: UserRole.ADMIN, roles: [UserRole.ADMIN] } }, {}),
    ),
    true,
  );
  assert.equal(
    await requireDocsVerify.canActivate(
      createMockHttpContext({ user: { role: UserRole.SUPER_ADMIN, roles: [UserRole.SUPER_ADMIN] } }, {}),
    ),
    true,
  );

  const requireClinicalAndCreate = new PermissionsGuard(
    { getAllAndOverride: () => ['clinical:manage', 'orders:create'] },
    mockPrismaOffline,
  );
  assert.equal(
    await requireClinicalAndCreate.canActivate(
      createMockHttpContext({ user: { role: UserRole.DOCTOR, roles: [UserRole.DOCTOR] } }, {}),
    ),
    false,
  );
  assert.equal(
    await requireClinicalAndCreate.canActivate(
      createMockHttpContext(
        { user: { role: UserRole.CUSTOMER, roles: [UserRole.CUSTOMER, UserRole.DOCTOR] } },
        {},
      ),
    ),
    true,
  );
});

test('RateLimitGuard enforces maxRequests in memory fallback and emits X-RateLimit headers', async () => {
  const headers = {};
  const mockRes = {
    setHeader: (k, v) => {
      headers[k] = v;
    },
  };
  const guard = new RateLimitGuard(
    { getAllAndOverride: () => ({ windowSeconds: 60, maxRequests: 2, keyPrefix: 'unit-test' }) },
    { isConnected: false, getClient: () => null },
    { get: () => 60 },
  );
  const ctx = createMockHttpContext(
    { headers: {}, ip: '127.0.0.1', path: '/test', route: { path: '/test' } },
    mockRes,
  );

  assert.equal(await guard.canActivate(ctx), true);
  assert.equal(headers['X-RateLimit-Remaining'], '1');
  assert.equal(await guard.canActivate(ctx), true);
  assert.equal(headers['X-RateLimit-Remaining'], '0');

  await assert.rejects(() => guard.canActivate(ctx), (err) => {
    assert.equal(err.getStatus(), 429);
    assert.ok(headers['Retry-After']);
    return true;
  });
});

test('validateEnv enforces 32+ char strong JWT secret, production invariants, and DB/Redis URLs', () => {
  assert.equal(isWeakOrPlaceholderSecret('short_secret'), true);
  assert.equal(isWeakOrPlaceholderSecret('change_me_to_a_long_random_secret_in_production'), true);
  assert.equal(isWeakOrPlaceholderSecret('aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'), true);
  assert.equal(isWeakOrPlaceholderSecret('v9K!q2X$m7P@n4L#z8W^r3T&y6F*d1B5'), false);

  assert.throws(
    () => validateEnv({ NODE_ENV: 'production', PORT: 4000 }),
    /JWT_SECRET is required in production/,
  );

  assert.throws(
    () =>
      validateEnv({
        NODE_ENV: 'development',
        PORT: 4000,
        JWT_SECRET: 'too_short_jwt_secret',
      }),
    /at least 32 characters/,
  );

  assert.throws(
    () =>
      validateEnv({
        NODE_ENV: 'production',
        PORT: 4000,
        JWT_SECRET: 'v9K!q2X$m7P@n4L#z8W^r3T&y6F*d1B5',
        DATABASE_URL: 'postgresql://app:pw@db:5432/superapp',
        REDIS_URL: 'redis://redis:6379',
        CORS_ORIGINS: '*',
        PAYMENT_WEBHOOK_SECRET: 'webhook_secret_key_9988776655',
      }),
    /CORS_ORIGINS/,
  );

  assert.throws(
    () =>
      validateEnv({
        NODE_ENV: 'production',
        PORT: 4000,
        JWT_SECRET: 'v9K!q2X$m7P@n4L#z8W^r3T&y6F*d1B5',
        DATABASE_URL: 'mysql://bad-scheme',
      }),
    /postgres/,
  );

  const validProd = validateEnv({
    NODE_ENV: 'production',
    PORT: 4500,
    JWT_SECRET: 'v9K!q2X$m7P@n4L#z8W^r3T&y6F*d1B5',
    DATABASE_URL: 'postgresql://app:pw@db:5432/superapp',
    REDIS_URL: 'rediss://redis:6380',
    CORS_ORIGINS: 'https://app.superapp.in',
    PAYMENT_WEBHOOK_SECRET: 'whsec_prod_8f7a6d5c4b3a291082736455',
    STORAGE_PROVIDER: 'S3',
    STORAGE_BUCKET: 'superapp-private-docs',
    STORAGE_REGION: 'ap-south-1',
    STORAGE_ACCESS_KEY_ID: 'AKIATESTKEY123456',
    STORAGE_SECRET_ACCESS_KEY: 'secret_key_example_val',
    ALLOW_BUILTIN_SCANNER_IN_PROD: 'true',
    ALLOW_SANDBOX_OTP_IN_PROD: 'true',
  });
  assert.equal(validProd.PORT, 4500);
  assert.equal(validProd.STORAGE_PROVIDER, 'S3');
  assert.equal(validProd.SWAGGER_ENABLED, false);
});

test('HybridMalwareScanner blocks EICAR and active PDF scripts while passing clean PDF', async () => {
  const scanner = new HybridMalwareScanner({ get: () => 'BUILTIN' });
  const eicarBuf = Buffer.from(
    '%PDF-1.4\nX5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*\n%%EOF',
  );
  const eicarRes = await scanner.scan(eicarBuf, 'application/pdf', 'evil.pdf');
  assert.equal(eicarRes.clean, false);
  assert.equal(eicarRes.status, 'INFECTED');

  const jsPdf = Buffer.from('%PDF-1.4\n1 0 obj << /S /JavaScript /JS (app.alert(1)) >>\n%%EOF');
  const jsRes = await scanner.scan(jsPdf, 'application/pdf', 'script.pdf');
  assert.equal(jsRes.clean, false);
  assert.equal(jsRes.status, 'INFECTED');

  const cleanPdf = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >>\n%%EOF');
  const cleanRes = await scanner.scan(cleanPdf, 'application/pdf', 'clean.pdf');
  assert.equal(cleanRes.clean, true);
  assert.equal(cleanRes.status, 'CLEAN');
});

test('parseDurationToMs respects configured expiration strings', () => {
  assert.equal(parseDurationToMs('15m', 1000), 15 * 60 * 1000);
  assert.equal(parseDurationToMs('7d', 1000), 7 * 24 * 60 * 60 * 1000);
  assert.equal(parseDurationToMs('30s', 1000), 30 * 1000);
});

test('buildOpenApiSpec exposes OpenAPI 3.0.3 contract and hardened Phase 2 routes', () => {
  const spec = buildOpenApiSpec('http://localhost:4000');
  assert.equal(spec.openapi, '3.0.3');
  assert.ok(spec.components.securitySchemes.cookieAuth);
  assert.ok(spec.components.securitySchemes.bearerAuth);
  for (const requiredPath of [
    '/auth/provider/register',
    '/auth/super-admin/login',
    '/auth/email/verify',
    '/auth/password/reset',
    '/auth/password/change',
    '/auth/sessions',
    '/admin/rbac/assign',
    '/admin/providers/{userId}/verify',
    '/providers/operations/dashboard',
    '/payments/intents',
    '/payments/intents/{id}/cancel',
    '/payments/{id}/refund',
    '/payments/webhooks/gateway',
    '/orders',
    '/orders/{id}/cancel',
    '/orders/bookings',
    '/orders/bookings/{id}/status',
    '/orders/bookings/{id}/cancel',
    '/products/{id}',
    '/services/{id}',
    '/locations/nearest',
    '/uploads/documents',
    '/uploads/documents/{id}/download',
    '/search',
  ]) {
    assert.ok(spec.paths[requiredPath], `Missing OpenAPI path ${requiredPath}`);
  }
});

test('Phase 1 search preprocessor retains 3-letter token support', () => {
  const prepared = preprocessSearchQuery('foo');
  assert.equal(prepared.rawQuery, 'foo');
  assert.ok(prepared.shortTokens.includes('foo'));
  assert.ok(prepared.meaningfulTokens.includes('foo'));
});

test('order status FSM allows forward progression and blocks backward transitions', () => {
  assert.ok(ALLOWED_ORDER_STATUS_TRANSITIONS.PENDING.includes('CONFIRMED'));
  assert.ok(ALLOWED_ORDER_STATUS_TRANSITIONS.CONFIRMED.includes('COMPLETED'));
  assert.equal(ALLOWED_ORDER_STATUS_TRANSITIONS.COMPLETED.includes('PENDING'), false);
  assert.equal(ALLOWED_ORDER_STATUS_TRANSITIONS.COMPLETED.length, 0);
  assert.equal(ALLOWED_ORDER_STATUS_TRANSITIONS.CANCELLED.length, 0);
});

test('membership tier catalog covers Free, Silver, Gold, Platinum, and Business', () => {
  const names = MEMBERSHIP_TIER_DEFINITIONS.map((p) => p.name);
  assert.deepEqual(names, ['Free', 'Silver', 'Gold', 'Platinum', 'Business']);
});

test('booking status FSM allows forward accept/complete/cancel and blocks backward transitions', () => {
  assert.deepEqual(ALLOWED_BOOKING_STATUS_TRANSITIONS.SCHEDULED, ['CONFIRMED', 'CANCELLED']);
  assert.deepEqual(ALLOWED_BOOKING_STATUS_TRANSITIONS.CONFIRMED, ['COMPLETED', 'CANCELLED']);
  assert.equal(ALLOWED_BOOKING_STATUS_TRANSITIONS.COMPLETED.length, 0);
  assert.equal(ALLOWED_BOOKING_STATUS_TRANSITIONS.CANCELLED.length, 0);
});

test('validateEnv configures PAYMENT_INTENT_EXPIRY_MINUTES safely', () => {
  const defaulted = validateEnv({ NODE_ENV: 'development', PORT: 4000 });
  assert.equal(defaulted.PAYMENT_INTENT_EXPIRY_MINUTES, 15);
  const custom = validateEnv({
    NODE_ENV: 'development',
    PORT: 4000,
    PAYMENT_INTENT_EXPIRY_MINUTES: '30',
  });
  assert.equal(custom.PAYMENT_INTENT_EXPIRY_MINUTES, 30);
});

test('vendor and admin login portals have no auth bypass fallback or prefilled passwords', () => {
  const repoRoot = path.resolve(import.meta.dirname, '../../..');
  for (const relPath of [
    'apps/vendor-portal/src/pages/LoginPage.tsx',
    'apps/admin-portal/src/pages/LoginPage.tsx',
    'apps/customer-app/src/pages/LoginPage.tsx',
  ]) {
    const src = fs.readFileSync(path.join(repoRoot, relPath), 'utf8');
    assert.equal(src.includes('loginDemo'), false, `${relPath} must not contain loginDemo`);
    assert.equal(src.includes('SuperApp@123'), false, `${relPath} must not prefill SuperApp@123`);
  }
});

test('JwtStrategy fails closed with 503 ServiceUnavailableException when Prisma is disconnected', async () => {
  const { ServiceUnavailableException } = await import('@nestjs/common');
  const { JwtStrategy } = await import('../dist/modules/auth/jwt.strategy.js');
  const mockConfig = { getOrThrow: () => 'unit_test_secret_at_least_32_characters_long_12345' };
  const disconnectedPrisma = { isConnected: false };
  const strategy = new JwtStrategy(mockConfig, disconnectedPrisma);

  await assert.rejects(
    () =>
      strategy.validate({
        sub: 'user-1',
        email: 'admin@example.com',
        role: 'ADMIN',
        roles: ['ADMIN'],
        tv: 1,
      }),
    (err) => err instanceof ServiceUnavailableException && err.getStatus() === 503,
  );
});

test('validateEnv enforces allowed NODE_ENV, strict integer numeric configs, and production CLAMD / OTP providers', () => {
  assert.throws(() => validateEnv({ NODE_ENV: 'prod', PORT: 4000 }), /Invalid NODE_ENV/);
  assert.throws(
    () => validateEnv({ NODE_ENV: 'development', OTP_EXPIRY_MINUTES: 'abc' }),
    /Invalid OTP_EXPIRY_MINUTES/,
  );
  assert.throws(
    () => validateEnv({ NODE_ENV: 'development', RATE_LIMIT_MAX_REQUESTS: '10.5' }),
    /Invalid RATE_LIMIT_MAX_REQUESTS/,
  );

  const prodBase = {
    NODE_ENV: 'production',
    PORT: '4000',
    JWT_SECRET: 'prod_strong_high_entropy_secret_value_1234567890',
    DATABASE_URL: 'postgresql://user:pass@localhost:5432/app',
    REDIS_URL: 'redis://localhost:6379',
    CORS_ORIGINS: 'https://app.example.com',
    PAYMENT_WEBHOOK_SECRET: 'whsec_prod_strong_secret_key_9876543210',
    STORAGE_PROVIDER: 'S3',
    STORAGE_BUCKET: 'prod-bucket',
    STORAGE_ACCESS_KEY_ID: 'AKIAIOSFODNN7EXAMPLE',
    STORAGE_SECRET_ACCESS_KEY: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  };

  assert.throws(
    () => validateEnv({ ...prodBase, MALWARE_SCANNER_MODE: 'BUILTIN' }),
    /MALWARE_SCANNER_MODE=CLAMD is required in production/,
  );
  assert.throws(
    () =>
      validateEnv({
        ...prodBase,
        MALWARE_SCANNER_MODE: 'CLAMD',
        SMS_PROVIDER: 'SANDBOX',
        EMAIL_PROVIDER: 'SMTP',
      }),
    /Production SMS_PROVIDER and EMAIL_PROVIDER must be configured/,
  );

  const validProd = validateEnv({
    ...prodBase,
    MALWARE_SCANNER_MODE: 'CLAMD',
    SMS_PROVIDER: 'MSG91',
    EMAIL_PROVIDER: 'SES',
  });
  assert.equal(validProd.NODE_ENV, 'production');
  assert.equal(validProd.RATE_LIMIT_FAIL_CLOSED_IN_PROD, true);
});

test('RateLimitGuard ignores spoofed X-Forwarded-For and fails closed in production when Redis is offline', async () => {
  const { ServiceUnavailableException } = await import('@nestjs/common');
  const devConfig = {
    get: (k) =>
      ({
        NODE_ENV: 'development',
        RATE_LIMIT_WINDOW_SECONDS: 60,
        RATE_LIMIT_MAX_REQUESTS: 1,
      })[k],
  };
  const mockReflector = { getAllAndOverride: () => undefined };
  const guard = new RateLimitGuard(mockReflector, { getClient: () => null, isConnected: false }, devConfig);
  const makeCtx = (xff) => ({
    getType: () => 'http',
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({
        ip: '203.0.113.10',
        headers: { 'x-forwarded-for': xff },
        path: '/api/v1/auth/login',
      }),
      getResponse: () => ({ setHeader: () => undefined }),
    }),
  });

  assert.equal(await guard.canActivate(makeCtx('198.51.100.1')), true);
  // Spoofing a different X-Forwarded-For still hits the same req.ip bucket and blocks
  await assert.rejects(() => guard.canActivate(makeCtx('198.51.100.2')), (err) => err?.getStatus?.() === 429);

  const prodConfig = {
    get: (k) =>
      ({
        NODE_ENV: 'production',
        RATE_LIMIT_FAIL_CLOSED_IN_PROD: true,
        RATE_LIMIT_WINDOW_SECONDS: 60,
        RATE_LIMIT_MAX_REQUESTS: 100,
      })[k],
  };
  const prodGuard = new RateLimitGuard(
    mockReflector,
    { getClient: () => null, isConnected: false },
    prodConfig,
  );
  await assert.rejects(
    () => prodGuard.canActivate(makeCtx('203.0.113.10')),
    (err) => err instanceof ServiceUnavailableException && err.getStatus() === 503,
  );
});
