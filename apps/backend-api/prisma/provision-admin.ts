import { PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const DISALLOWED_WEAK_ADMIN_PASSWORDS = new Set([
  'superapp@123',
  'password',
  'password123',
  'admin@123',
  'admin123',
  'changeme123',
  'changeme1234',
]);

export interface ProvisionAdminOptions {
  email: string;
  password: string;
  name?: string;
  source: string;
  requirePasswordRotation?: boolean;
  strictPasswordPolicy?: boolean;
}

export function validateAdminBootstrapPassword(password: string, strict = true): void {
  const trimmed = password.trim();
  if (trimmed.length < 12) {
    throw new Error('Administrator bootstrap password must be at least 12 characters long');
  }
  if (strict && DISALLOWED_WEAK_ADMIN_PASSWORDS.has(trimmed.toLowerCase())) {
    throw new Error('Disallowed predictable default administrator password rejected');
  }
  if (strict && (!/[A-Z]/.test(trimmed) || !/[a-z]/.test(trimmed) || !/[0-9]/.test(trimmed))) {
    throw new Error(
      'Administrator bootstrap password must include uppercase, lowercase, and numeric characters',
    );
  }
}

export async function provisionSuperAdmin(
  prisma: PrismaClient,
  options: ProvisionAdminOptions,
) {
  const email = options.email.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    throw new Error(`Invalid administrator email '${options.email}'`);
  }

  validateAdminBootstrapPassword(
    options.password,
    options.strictPasswordPolicy ?? true,
  );

  const superAdminRole = await prisma.roleDefinition.findUnique({
    where: { code: UserRole.SUPER_ADMIN },
  });
  if (!superAdminRole) {
    throw new Error(
      'SUPER_ADMIN RoleDefinition not found; run migrations and base RBAC seed first',
    );
  }

  const passwordHash = await bcrypt.hash(options.password, 12);
  const requireRotation = options.requirePasswordRotation ?? true;

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      name: options.name?.trim() || 'Platform Super Administrator',
      passwordHash,
      role: UserRole.SUPER_ADMIN,
      isActive: true,
      emailVerified: true,
      passwordRotationRequired: requireRotation,
      tokenVersion: { increment: 1 },
    },
    create: {
      name: options.name?.trim() || 'Platform Super Administrator',
      email,
      passwordHash,
      role: UserRole.SUPER_ADMIN,
      isActive: true,
      emailVerified: true,
      passwordRotationRequired: requireRotation,
    },
  });

  await prisma.adminProfile.upsert({
    where: { userId: user.id },
    update: { superAccess: true },
    create: {
      userId: user.id,
      department: 'Core Governance',
      designation: 'Root Platform Administrator',
      superAccess: true,
    },
  });

  await prisma.userRoleAssignment.upsert({
    where: { userId_roleId: { userId: user.id, roleId: superAdminRole.id } },
    update: { isPrimary: true },
    create: {
      userId: user.id,
      roleId: superAdminRole.id,
      isPrimary: true,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: user.id,
      action: 'ADMIN_ACCOUNT_PROVISIONED',
      entityType: 'User',
      entityId: user.id,
      metadata: {
        email: user.email,
        provisioningSource: options.source,
        passwordRotationRequired: requireRotation,
      },
    },
  });

  return user;
}

async function runCli() {
  const email = process.env.BOOTSTRAP_SUPER_ADMIN_EMAIL ?? '';
  const password = process.env.BOOTSTRAP_SUPER_ADMIN_PASSWORD ?? '';
  const name = process.env.BOOTSTRAP_SUPER_ADMIN_NAME ?? 'Platform Super Administrator';

  if (!email || !password) {
    throw new Error(
      'BOOTSTRAP_SUPER_ADMIN_EMAIL and BOOTSTRAP_SUPER_ADMIN_PASSWORD environment variables are required.',
    );
  }

  const prisma = new PrismaClient();
  try {
    const user = await provisionSuperAdmin(prisma, {
      email,
      password,
      name,
      source: 'cli-provision-admin',
      requirePasswordRotation: true,
      strictPasswordPolicy: true,
    });
    console.log(
      `Provisioned SUPER_ADMIN '${user.email}' (id=${user.id}, passwordRotationRequired=${user.passwordRotationRequired}).`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  runCli().catch((err) => {
    console.error('Admin provisioning failed:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}

