import { expect, test } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { randomUUID } from 'node:crypto';

const API_BASE = 'http://localhost:4000/api/v1';
const CUSTOMER_URL = 'http://localhost:5173';
const VENDOR_URL = 'http://localhost:5174';
const ADMIN_URL = 'http://localhost:5175';

const runTag = randomUUID().slice(0, 8);
const prisma = new PrismaClient();

let cust1Email = '';
let cust2Email = '';
let vendor1Email = '';
let vendor2Email = '';
let adminEmail = '';
let bookingCode1 = '';
let bookingCode2 = '';
const commonPassword = 'PlaywrightPass@123';

test.beforeAll(async () => {
  cust1Email = `pw-c1-${runTag}@superapp.local`;
  cust2Email = `pw-c2-${runTag}@superapp.local`;
  vendor1Email = `pw-v1-${runTag}@superapp.local`;
  vendor2Email = `pw-v2-${runTag}@superapp.local`;
  adminEmail = `pw-adm-${runTag}@superapp.local`;

  const hash = await bcrypt.hash(commonPassword, 10);

  const c1 = await prisma.user.create({
    data: {
      name: 'Playwright Customer 1',
      email: cust1Email,
      passwordHash: hash,
      role: 'CUSTOMER',
      isActive: true,
      emailVerified: true,
    },
  });
  const c2 = await prisma.user.create({
    data: {
      name: 'Playwright Customer 2',
      email: cust2Email,
      passwordHash: hash,
      role: 'CUSTOMER',
      isActive: true,
      emailVerified: true,
    },
  });

  const v1User = await prisma.user.create({
    data: {
      name: 'Playwright Vendor 1',
      email: vendor1Email,
      passwordHash: hash,
      role: 'VENDOR',
      isActive: true,
      emailVerified: true,
    },
  });
  const v2User = await prisma.user.create({
    data: {
      name: 'Playwright Vendor 2',
      email: vendor2Email,
      passwordHash: hash,
      role: 'VENDOR',
      isActive: true,
      emailVerified: true,
    },
  });

  const admUser = await prisma.user.create({
    data: {
      name: 'Playwright Admin',
      email: adminEmail,
      passwordHash: hash,
      role: 'ADMIN',
      isActive: true,
      emailVerified: true,
      passwordRotationRequired: false,
    },
  });

  const adminRole = await prisma.roleDefinition.findUnique({ where: { code: 'ADMIN' } });
  const vendorRole = await prisma.roleDefinition.findUnique({ where: { code: 'VENDOR' } });
  const custRole = await prisma.roleDefinition.findUnique({ where: { code: 'CUSTOMER' } });
  if (adminRole) {
    await prisma.userRoleAssignment.create({
      data: { userId: admUser.id, roleId: adminRole.id, isPrimary: true },
    });
  }
  if (vendorRole) {
    await prisma.userRoleAssignment.createMany({
      data: [
        { userId: v1User.id, roleId: vendorRole.id, isPrimary: true },
        { userId: v2User.id, roleId: vendorRole.id, isPrimary: true },
      ],
    });
  }
  if (custRole) {
    await prisma.userRoleAssignment.createMany({
      data: [
        { userId: c1.id, roleId: custRole.id, isPrimary: true },
        { userId: c2.id, roleId: custRole.id, isPrimary: true },
      ],
    });
  }

  const category = await prisma.category.findUnique({ where: { slug: 'home-services' } });
  expect(category).toBeTruthy();

  const v1 = await prisma.vendor.create({
    data: {
      userId: v1User.id,
      businessName: `PW Home Care ${runTag}`,
      ownerName: 'Playwright Vendor 1',
      email: vendor1Email,
      city: 'Bengaluru',
      categoryId: category!.id,
      status: 'APPROVED',
      isVerified: true,
    },
  });
  const v2 = await prisma.vendor.create({
    data: {
      userId: v2User.id,
      businessName: `PW Other Care ${runTag}`,
      ownerName: 'Playwright Vendor 2',
      email: vendor2Email,
      city: 'Mumbai',
      categoryId: category!.id,
      status: 'APPROVED',
      isVerified: true,
    },
  });

  const s1 = await prisma.vendorService.create({
    data: {
      vendorId: v1.id,
      categoryId: category!.id,
      name: `PW Deep Cleaning ${runTag}`,
      basePrice: 799,
      durationLabel: '60 mins',
      isActive: true,
      approvalStatus: 'APPROVED',
    },
  });
  const s2 = await prisma.vendorService.create({
    data: {
      vendorId: v2.id,
      categoryId: category!.id,
      name: `PW Sofa Wash ${runTag}`,
      basePrice: 599,
      durationLabel: '60 mins',
      isActive: true,
      approvalStatus: 'APPROVED',
    },
  });

  const future1 = new Date(Date.now() + 72 * 60 * 60 * 1000);
  const future2 = new Date(Date.now() + 96 * 60 * 60 * 1000);

  const b1 = await prisma.booking.create({
    data: {
      bookingCode: `BK-PW1-${runTag.toUpperCase()}`,
      customerId: c1.id,
      vendorId: v1.id,
      vendorServiceId: s1.id,
      scheduledAt: future1,
      amount: 799,
      status: 'SCHEDULED',
    },
  });
  const b2 = await prisma.booking.create({
    data: {
      bookingCode: `BK-PW2-${runTag.toUpperCase()}`,
      customerId: c2.id,
      vendorId: v2.id,
      vendorServiceId: s2.id,
      scheduledAt: future2,
      amount: 599,
      status: 'SCHEDULED',
    },
  });
  bookingCode1 = b1.bookingCode;
  bookingCode2 = b2.bookingCode;

  await prisma.trackingEvent.createMany({
    data: [
      {
        bookingId: b1.id,
        referenceCode: b1.bookingCode,
        stepKey: 'SCHEDULED',
        title: 'Booking scheduled',
        description: 'Playwright test booking created.',
      },
      {
        bookingId: b2.id,
        referenceCode: b2.bookingCode,
        stepKey: 'SCHEDULED',
        title: 'Booking 2 scheduled',
        description: 'Other customer booking created.',
      },
    ],
  });

  await prisma.notification.createMany({
    data: [
      {
        userId: c1.id,
        title: `Booking ${b1.bookingCode} Scheduled`,
        body: 'Your Playwright test booking is scheduled.',
      },
      {
        userId: v1User.id,
        title: `New Booking ${b1.bookingCode}`,
        body: 'A customer booked your service.',
      },
    ],
  });
});

test.afterAll(async () => {
  await prisma.$disconnect();
});

test('Customer Portal: responsive, discovery, tracking auth/ownership, notifications, login & logout', async ({
  page,
}) => {
  // 1. Unauthenticated access to protected /tracking redirects to /login
  await page.goto(`${CUSTOMER_URL}/tracking`);
  await expect(page).toHaveURL(/\/login/);

  // 2. Dashboard loads cleanly across 375px, 768px, 1280px
  for (const vp of [
    { width: 375, height: 812 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(vp);
    await page.goto(CUSTOMER_URL);
    await expect(page.locator('body')).toBeVisible();
  }

  // 3. Invalid login shows error banner
  await page.goto(`${CUSTOMER_URL}/login`);
  await page.getByPlaceholder('you@example.com').fill(cust1Email);
  await page.getByPlaceholder('Enter your password').fill('WrongPassword@999');
  await page.getByRole('button', { name: 'Sign In via Cookie Auth' }).click();
  await expect(page.getByText('Authentication Error')).toBeVisible();

  // 4. Valid login
  await page.getByPlaceholder('Enter your password').fill(commonPassword);
  await page.getByRole('button', { name: 'Sign In via Cookie Auth' }).click();
  await expect(page).not.toHaveURL(/\/login/);

  // 5. Service category navigation & service search
  await page.goto(`${CUSTOMER_URL}/categories`);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goto(`${CUSTOMER_URL}/services`);
  await page.getByPlaceholder('Search service or vendor...').fill(runTag);
  await expect(page.getByText(`PW Deep Cleaning ${runTag}`)).toBeVisible();

  // 6. Notifications display
  await page.goto(`${CUSTOMER_URL}/notifications`);
  await expect(page.getByText(`Booking ${bookingCode1} Scheduled`)).toBeVisible();

  // 7. Tracking page authentication: owned booking works, other customer's booking & unknown code rejected
  await page.goto(`${CUSTOMER_URL}/tracking/${bookingCode1}`);
  await expect(page.getByText(bookingCode1).first()).toBeVisible();

  await page.goto(`${CUSTOMER_URL}/tracking/${bookingCode2}`);
  await expect(page.getByText(/permission|forbidden|unable to load/i)).toBeVisible();

  const unknownStatus = await page.evaluate(async (apiBase) => {
    const res = await fetch(`${apiBase}/tracking/BK-DOES-NOT-EXIST`, { credentials: 'include' });
    return res.status;
  }, API_BASE);
  expect(unknownStatus).toBe(404);

  // 8. Logout
  await page.goto(`${CUSTOMER_URL}/profile`);
  await page.getByRole('button', { name: /Sign Out|Logout/i }).first().click();
  await page.goto(`${CUSTOMER_URL}/tracking`);
  await expect(page).toHaveURL(/\/login/);
});

test('Vendor Portal: login, dashboard, notification badge, tracking ownership & event authorization', async ({
  page,
}) => {
  await page.goto(VENDOR_URL);
  await expect(page).toHaveURL(/\/login/);

  // Login as Vendor 1
  await page.getByPlaceholder('vendor@example.com').fill(vendor1Email);
  await page.getByPlaceholder('Enter your password').fill(commonPassword);
  await page.getByRole('button', { name: /Enter Vendor Dashboard/i }).click();
  await expect(page.getByRole('link', { name: /Notifications/i }).first()).toBeVisible();

  // Notification unread badge & page
  await page.getByRole('link', { name: /Notifications/i }).first().click();
  await expect(page.getByText(`New Booking ${bookingCode1}`)).toBeVisible();

  // Tracking ownership & event creation via authenticated browser session
  const ownedRes = await page.evaluate(
    async ({ apiBase, b1 }) => {
      const r = await fetch(`${apiBase}/tracking/${b1}`, { credentials: 'include' });
      return r.status;
    },
    { apiBase: API_BASE, b1: bookingCode1 },
  );
  expect(ownedRes).toBe(200);

  const otherVendorRes = await page.evaluate(
    async ({ apiBase, b2 }) => {
      const r = await fetch(`${apiBase}/tracking/${b2}`, { credentials: 'include' });
      return r.status;
    },
    { apiBase: API_BASE, b2: bookingCode2 },
  );
  expect(otherVendorRes).toBe(403);

  const appendOtherRes = await page.evaluate(
    async ({ apiBase, b2 }) => {
      const match = document.cookie.match(/(?:^|;\s*)superapp_csrf_token=([^;]+)/);
      const csrf = match ? decodeURIComponent(match[1]) : '';
      const r = await fetch(`${apiBase}/tracking/${b2}/events`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json', 'x-csrf-token': csrf },
        body: JSON.stringify({ stepKey: 'EN_ROUTE', title: 'Test', description: 'Unauthorized' }),
      });
      return r.status;
    },
    { apiBase: API_BASE, b2: bookingCode2 },
  );
  expect(appendOtherRes).toBe(403);

  // Logout
  await page.getByRole('button', { name: /Sign Out/i }).first().click();
  await expect(page).toHaveURL(/\/login/);
});

test('Admin Portal: login, dashboard, tracking access, admin navigation & logout', async ({
  page,
}) => {
  await page.goto(ADMIN_URL);
  await expect(page).toHaveURL(/\/login/);

  await page.getByPlaceholder('admin@example.com').fill(adminEmail);
  await page.getByPlaceholder('Enter your password').fill(commonPassword);
  await page.getByRole('button', { name: /Open Admin Console/i }).click();
  await expect(page.getByRole('link', { name: /Booking Monitoring/i }).first()).toBeVisible();

  // Admin can access tracking for any reference
  const adminTrackStatus = await page.evaluate(
    async ({ apiBase, b2 }) => {
      const r = await fetch(`${apiBase}/tracking/${b2}`, { credentials: 'include' });
      return r.status;
    },
    { apiBase: API_BASE, b2: bookingCode2 },
  );
  expect(adminTrackStatus).toBe(200);

  // Navigate to Booking Monitoring & Service Approval
  await page.getByRole('link', { name: /Booking Monitoring/i }).first().click();
  await expect(page.getByText(bookingCode1).first()).toBeVisible();

  await page.getByRole('link', { name: /Service Management/i }).first().click();
  await expect(page.getByText(/Service Approval/i).first()).toBeVisible();

  // Logout
  await page.getByRole('button', { name: /Sign Out/i }).first().click();
  await expect(page).toHaveURL(/\/login/);
});

