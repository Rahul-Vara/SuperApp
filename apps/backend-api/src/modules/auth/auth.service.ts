import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import * as bcrypt from 'bcryptjs';
import type { Request } from 'express';
import { OtpPurpose, type Prisma } from '@prisma/client';
import { UserRole, VendorStatus, type AuthSession, type UserSummary } from '@superapp/types';
import { AuditService, extractRequestContext } from '../../common/audit/audit.module';
import { PrismaService } from '../../prisma/prisma.module';
import { RedisService } from '../../redis/redis.module';
import type {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  RegisterProviderDto,
  RegisterVendorDto,
  RequestOtpDto,
  ResetPasswordDto,
  VerifyEmailDto,
  VerifyOtpDto,
} from './dto/auth.dto';

export interface AuthSessionWithRefresh extends AuthSession {
  refreshToken: string;
  accessTtlMs: number;
  refreshTtlMs: number;
}

interface UserRecordShape {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  tokenVersion: number;
  passwordRotationRequired: boolean;
  emailVerified: boolean;
  phoneVerified: boolean;
  isActive: boolean;
  createdAt: Date;
}

export function parseDurationToMs(expr: string | undefined, fallbackMs: number): number {
  if (!expr) return fallbackMs;
  const trimmed = expr.trim();
  const numericOnly = Number(trimmed);
  if (Number.isFinite(numericOnly) && numericOnly > 0) {
    return Math.round(numericOnly * 1000);
  }
  const match = /^(\d+)\s*(ms|s|m|h|d)$/i.exec(trimmed);
  if (!match) return fallbackMs;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers: Record<string, number> = {
    ms: 1,
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return Math.max(1000, amount * (multipliers[unit] ?? 1000));
}

@Injectable()
export class AuthService {
  private readonly accountLimitBuckets = new Map<string, { count: number; resetAtMs: number }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
    @Optional() private readonly redis?: RedisService,
  ) {}

  private async checkAndIncrementAccountLimit(
    key: string,
    maxAttempts: number,
    windowSeconds: number,
    increment: boolean,
  ): Promise<{ count: number; ttlSeconds: number; exceeded: boolean }> {
    const client = this.redis?.getClient();
    if (client && this.redis?.isConnected) {
      try {
        let count: number;
        if (increment) {
          count = await client.incr(key);
          if (count === 1) {
            await client.expire(key, windowSeconds);
          }
        } else {
          const raw = await client.get(key);
          count = raw ? Number(raw) : 0;
        }
        const ttl = await client.ttl(key);
        const ttlSeconds = ttl > 0 ? ttl : windowSeconds;
        return { count, ttlSeconds, exceeded: count >= maxAttempts };
      } catch {
        // Fallback to local memory bucket on transient Redis error
      }
    }

    const now = Date.now();
    const existing = this.accountLimitBuckets.get(key);
    if (!existing || existing.resetAtMs <= now) {
      if (!increment) {
        return { count: 0, ttlSeconds: windowSeconds, exceeded: false };
      }
      const next = { count: 1, resetAtMs: now + windowSeconds * 1000 };
      this.accountLimitBuckets.set(key, next);
      return { count: 1, ttlSeconds: windowSeconds, exceeded: 1 >= maxAttempts };
    }

    if (increment) {
      existing.count += 1;
    }
    const ttlSeconds = Math.max(1, Math.ceil((existing.resetAtMs - now) / 1000));
    return { count: existing.count, ttlSeconds, exceeded: existing.count >= maxAttempts };
  }

  private async clearAccountLimit(key: string): Promise<void> {
    this.accountLimitBuckets.delete(key);
    const client = this.redis?.getClient();
    if (client && this.redis?.isConnected) {
      await client.del(key).catch(() => undefined);
    }
  }

  private assertValidPhoneIdentifier(rawIdentifier: string): string {
    const trimmed = rawIdentifier.trim();
    if (trimmed.includes('@') || !/^\+?[\d\s-]{7,20}$/.test(trimmed)) {
      throw new BadRequestException(
        'Phone verification requires a valid phone number identifier (emails are not permitted)',
      );
    }
    return trimmed;
  }

  private ensureDbConnected() {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException(
        'PostgreSQL is not connected yet. Configure DATABASE_URL and run migrations to enable auth persistence.',
      );
    }
  }

  private hashToken(raw: string): string {
    return createHash('sha256').update(raw).digest('hex');
  }

  getSessionTtlConfig(): { accessTtlMs: number; refreshTtlMs: number } {
    return {
      accessTtlMs: parseDurationToMs(
        this.configService.get<string>('JWT_EXPIRES_IN'),
        15 * 60 * 1000,
      ),
      refreshTtlMs: parseDurationToMs(
        this.configService.get<string>('JWT_REFRESH_EXPIRES_IN'),
        7 * 24 * 60 * 60 * 1000,
      ),
    };
  }

  private toUserSummary(
    user: UserRecordShape,
    roles?: UserRole[],
    permissions?: string[],
  ): UserSummary & { passwordRotationRequired: boolean } {
    const primaryRole = user.role as UserRole;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: primaryRole,
      roles: roles && roles.length > 0 ? roles : [primaryRole],
      ...(permissions ? { permissions } : {}),
      emailVerified: user.emailVerified,
      phoneVerified: user.phoneVerified,
      isActive: user.isActive,
      passwordRotationRequired: user.passwordRotationRequired,
      createdAt: user.createdAt.toISOString(),
    };
  }

  private async ensurePrimaryRoleAssignment(userId: string, roleCode: UserRole) {
    const roleDef = await this.prisma.roleDefinition.findUnique({ where: { code: roleCode } });
    if (!roleDef) return;
    await this.prisma.userRoleAssignment.upsert({
      where: { userId_roleId: { userId, roleId: roleDef.id } },
      update: { isPrimary: true },
      create: { userId, roleId: roleDef.id, isPrimary: true },
    });
  }

  private async resolveRolesAndPermissions(
    db: PrismaService | Prisma.TransactionClient,
    userId: string,
    primaryRole: UserRole,
  ): Promise<{ roles: UserRole[]; permissions: string[] }> {
    const assignments = await db.userRoleAssignment.findMany({
      where: { userId },
      include: {
        role: {
          include: {
            permissions: {
              include: { permission: true },
            },
          },
        },
      },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });

    const roleSet = new Set<UserRole>([primaryRole]);
    const permSet = new Set<string>();

    for (const assignment of assignments) {
      roleSet.add(assignment.role.code as UserRole);
      for (const rp of assignment.role.permissions) {
        permSet.add(rp.permission.key);
      }
    }

    if (assignments.length === 0) {
      const primaryDef = await db.roleDefinition.findUnique({
        where: { code: primaryRole },
        include: { permissions: { include: { permission: true } } },
      });
      if (primaryDef) {
        for (const rp of primaryDef.permissions) {
          permSet.add(rp.permission.key);
        }
      }
    }

    return {
      roles: Array.from(roleSet),
      permissions: Array.from(permSet).sort(),
    };
  }

  private async issueSession(
    user: UserRecordShape,
    req?: Request,
    options?: {
      familyId?: string;
      replacedTokenId?: string;
      tx?: Prisma.TransactionClient;
    },
  ): Promise<AuthSessionWithRefresh> {
    const db = options?.tx ?? this.prisma;
    const { roles, permissions } = await this.resolveRolesAndPermissions(
      db,
      user.id,
      user.role as UserRole,
    );

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
      roles,
      tv: user.tokenVersion,
    });

    const { accessTtlMs, refreshTtlMs } = this.getSessionTtlConfig();
    const rawRefresh = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + refreshTtlMs);
    const reqCtx = extractRequestContext(req);
    const familyId = options?.familyId ?? randomUUID();

    const createdRefresh = await db.refreshToken.create({
      data: {
        userId: user.id,
        familyId,
        tokenHash: this.hashToken(rawRefresh),
        ipAddress: reqCtx.ipAddress,
        userAgent: reqCtx.userAgent,
        expiresAt,
      },
    });

    if (options?.replacedTokenId) {
      await db.refreshToken.update({
        where: { id: options.replacedTokenId },
        data: { replacedById: createdRefresh.id },
      });
    }

    await db.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return {
      accessToken,
      refreshToken: rawRefresh,
      accessTtlMs,
      refreshTtlMs,
      user: this.toUserSummary(user, roles, permissions),
    };
  }

  async registerCustomer(dto: RegisterDto, req?: Request): Promise<AuthSessionWithRefresh> {
    this.ensureDbConnected();
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const created = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: normalizedEmail,
        phone: dto.phone,
        passwordHash,
        role: UserRole.CUSTOMER,
        customerProfile: {
          create: {
            defaultCity: dto.city ?? 'Bengaluru',
          },
        },
        cart: {
          create: {},
        },
      },
    });

    await this.ensurePrimaryRoleAssignment(created.id, UserRole.CUSTOMER);
    await this.auditService.logFromRequest(
      req,
      created.id,
      'AUTH_CUSTOMER_REGISTERED',
      'User',
      created.id,
      { email: created.email },
    );

    return this.issueSession(created, req);
  }

  async registerVendor(dto: RegisterVendorDto, req?: Request): Promise<AuthSessionWithRefresh> {
    this.ensureDbConnected();
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const category = await this.prisma.category.findUnique({
      where: { slug: dto.categorySlug },
    });
    if (!category) {
      throw new NotFoundException(`Category '${dto.categorySlug}' was not found`);
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const created = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: normalizedEmail,
        phone: dto.phone,
        passwordHash,
        role: UserRole.VENDOR,
        vendorProfile: {
          create: {
            businessName: dto.businessName,
            ownerName: dto.name,
            email: normalizedEmail,
            phone: dto.phone,
            city: dto.city ?? 'Bengaluru',
            gstin: dto.gstin,
            categoryId: category.id,
            status: VendorStatus.PENDING,
            isVerified: false,
          },
        },
      },
    });

    await this.ensurePrimaryRoleAssignment(created.id, UserRole.VENDOR);
    await this.auditService.logFromRequest(
      req,
      created.id,
      'AUTH_VENDOR_REGISTERED',
      'User',
      created.id,
      { businessName: dto.businessName, categorySlug: dto.categorySlug },
    );

    return this.issueSession(created, req);
  }

  async registerProvider(
    dto: RegisterProviderDto,
    req?: Request,
  ): Promise<AuthSessionWithRefresh> {
    this.ensureDbConnected();
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    let categoryId: string | null = null;
    if (dto.categorySlug) {
      const category = await this.prisma.category.findUnique({
        where: { slug: dto.categorySlug },
      });
      if (!category) {
        throw new NotFoundException(`Category '${dto.categorySlug}' was not found`);
      }
      categoryId = category.id;
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const created = await this.prisma.user.create({
      data: {
        name: dto.name,
        email: normalizedEmail,
        phone: dto.phone,
        passwordHash,
        role: dto.providerRole,
        serviceProviderProfile: {
          create: {
            providerRole: dto.providerRole,
            categoryId,
            displayName: dto.displayName ?? dto.name,
            headline: dto.headline,
            licenseNumber: dto.licenseNumber,
            city: dto.city ?? 'Bengaluru',
            serviceRadiusKm: dto.serviceRadiusKm ?? 15,
            verificationStatus: VendorStatus.PENDING,
            isVerified: false,
          },
        },
      },
    });

    await this.ensurePrimaryRoleAssignment(created.id, dto.providerRole);
    await this.auditService.logFromRequest(
      req,
      created.id,
      'AUTH_PROVIDER_REGISTERED',
      'ServiceProviderProfile',
      created.id,
      { providerRole: dto.providerRole, categorySlug: dto.categorySlug ?? null },
    );

    return this.issueSession(created, req);
  }

  async loginWithRoles(
    dto: LoginDto,
    allowedRoles?: UserRole[],
    req?: Request,
  ): Promise<AuthSessionWithRefresh> {
    this.ensureDbConnected();
    const normalizedEmail = dto.email.trim().toLowerCase();
    const acctLimitKey = `acct_login_fail:${normalizedEmail}`;
    const maxAuthAttempts = this.configService.get<number>('RATE_LIMIT_AUTH_MAX_REQUESTS') ?? 12;
    const windowSeconds = this.configService.get<number>('RATE_LIMIT_WINDOW_SECONDS') ?? 60;

    const preCheck = await this.checkAndIncrementAccountLimit(
      acctLimitKey,
      maxAuthAttempts,
      windowSeconds,
      false,
    );
    if (preCheck.exceeded) {
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          code: 'ACCOUNT_RATE_LIMIT_EXCEEDED',
          message: `Too many failed login attempts for this account. Retry in ${preCheck.ttlSeconds} seconds.`,
          retryAfterSeconds: preCheck.ttlSeconds,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const user = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      await this.checkAndIncrementAccountLimit(acctLimitKey, maxAuthAttempts, windowSeconds, true);
      await this.auditService.logFromRequest(req, null, 'AUTH_LOGIN_FAILED', 'User', normalizedEmail, {
        reason: 'UNKNOWN_EMAIL',
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    if (!user.isActive) {
      await this.auditService.logFromRequest(req, user.id, 'AUTH_LOGIN_BLOCKED', 'User', user.id, {
        reason: 'SUSPENDED',
      });
      throw new ForbiddenException('Account is suspended; contact platform support');
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatches) {
      await this.checkAndIncrementAccountLimit(acctLimitKey, maxAuthAttempts, windowSeconds, true);
      await this.auditService.logFromRequest(req, user.id, 'AUTH_LOGIN_FAILED', 'User', user.id, {
        reason: 'INVALID_PASSWORD',
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    const { roles } = await this.resolveRolesAndPermissions(
      this.prisma,
      user.id,
      user.role as UserRole,
    );
    if (allowedRoles && !roles.some((r) => allowedRoles.includes(r))) {
      await this.auditService.logFromRequest(
        req,
        user.id,
        'AUTH_PORTAL_ROLE_MISMATCH',
        'User',
        user.id,
        { roles, allowedRoles },
      );
      throw new ForbiddenException('Account role is not permitted for this portal');
    }

    await this.clearAccountLimit(acctLimitKey);
    await this.auditService.logFromRequest(req, user.id, 'AUTH_LOGIN_SUCCESS', 'User', user.id, {
      roles,
    });
    return this.issueSession(user, req);
  }

  async requestOtp(dto: RequestOtpDto) {
    this.ensureDbConnected();
    const purpose = dto.purpose ?? OtpPurpose.LOGIN;
    const rawIdentifier =
      purpose === OtpPurpose.VERIFY_PHONE
        ? this.assertValidPhoneIdentifier(dto.identifier)
        : dto.identifier.trim();
    const normalizedIdentifier = rawIdentifier.toLowerCase();

    const otpLimitKey = `acct_otp_req:${purpose}:${normalizedIdentifier}`;
    const otpLimit = await this.checkAndIncrementAccountLimit(otpLimitKey, 6, 300, true);
    if (otpLimit.exceeded) {
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          code: 'OTP_ACCOUNT_RATE_LIMIT_EXCEEDED',
          message: `Too many OTP requests for this identifier. Retry in ${otpLimit.ttlSeconds} seconds.`,
          retryAfterSeconds: otpLimit.ttlSeconds,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const otpCode = String(randomInt(100000, 999999));
    const otpHash = await bcrypt.hash(otpCode, 8);
    const expiryMinutes = this.configService.get<number>('OTP_EXPIRY_MINUTES') ?? 5;

    await this.prisma.otpVerification.create({
      data: {
        identifier: normalizedIdentifier,
        purpose,
        otpHash,
        expiresAt: new Date(Date.now() + expiryMinutes * 60 * 1000),
      },
    });

    const isDev = (this.configService.get<string>('NODE_ENV') ?? 'development') !== 'production';
    return {
      identifier: rawIdentifier,
      purpose,
      expiresInMinutes: expiryMinutes,
      deliveryMode: 'SMS_PROVIDER_NOT_CONFIGURED_SANDBOX',
      ...(isDev ? { sandboxPreviewOtp: otpCode } : {}),
    };
  }

  async verifyOtp(dto: VerifyOtpDto, req?: Request) {
    this.ensureDbConnected();
    const purpose = dto.purpose ?? OtpPurpose.LOGIN;
    const rawIdentifier =
      purpose === OtpPurpose.VERIFY_PHONE
        ? this.assertValidPhoneIdentifier(dto.identifier)
        : dto.identifier.trim();
    const normalized = rawIdentifier.toLowerCase();

    const record = await this.prisma.otpVerification.findFirst({
      where: {
        identifier: normalized,
        purpose,
        verifiedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      throw new BadRequestException('No pending OTP verification request found');
    }
    if (record.expiresAt < new Date()) {
      throw new BadRequestException('OTP has expired; please request a new code');
    }
    if (record.attempts >= 5) {
      throw new ForbiddenException('Maximum OTP verification attempts exceeded');
    }

    const valid = await bcrypt.compare(dto.otp, record.otpHash);
    if (!valid) {
      const incremented = await this.prisma.otpVerification.updateMany({
        where: { id: record.id, verifiedAt: null, attempts: { lt: 5 } },
        data: { attempts: { increment: 1 } },
      });
      if (incremented.count === 0) {
        throw new ForbiddenException('Maximum OTP verification attempts exceeded');
      }
      throw new UnauthorizedException('Invalid OTP code');
    }

    const claimed = await this.prisma.otpVerification.updateMany({
      where: { id: record.id, verifiedAt: null, attempts: { lt: 5 } },
      data: { verifiedAt: new Date() },
    });
    if (claimed.count === 0) {
      throw new ConflictException('OTP has already been used or exceeded attempt limit');
    }

    let session: AuthSessionWithRefresh | undefined;
    if (purpose === OtpPurpose.LOGIN) {
      const existingCustomer = await this.prisma.user.findFirst({
        where: {
          role: UserRole.CUSTOMER,
          isActive: true,
          OR: [{ email: normalized }, { phone: rawIdentifier }],
        },
      });
      if (existingCustomer) {
        session = await this.issueSession(existingCustomer, req);
      }
    } else if (purpose === OtpPurpose.VERIFY_EMAIL) {
      await this.prisma.user.updateMany({
        where: { email: normalized },
        data: { emailVerified: true },
      });
    } else if (purpose === OtpPurpose.VERIFY_PHONE) {
      await this.prisma.user.updateMany({
        where: { phone: rawIdentifier },
        data: { phoneVerified: true },
      });
    }

    return {
      verified: true,
      identifier: rawIdentifier,
      purpose,
      hasAccount: Boolean(session),
      session,
    };
  }

  async requestEmailVerification(email: string, req?: Request) {
    this.ensureDbConnected();
    const normalized = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email: normalized } });
    if (!user) {
      throw new NotFoundException('Account with this email was not found');
    }
    if (user.emailVerified) {
      return {
        email: normalized,
        alreadyVerified: true,
      };
    }

    const result = await this.requestOtp({
      identifier: normalized,
      purpose: OtpPurpose.VERIFY_EMAIL,
    });

    await this.auditService.logFromRequest(
      req,
      user.id,
      'AUTH_EMAIL_VERIFICATION_REQUESTED',
      'User',
      user.id,
    );

    return {
      email: normalized,
      alreadyVerified: false,
      expiresInMinutes: result.expiresInMinutes,
      deliveryMode: 'EMAIL_PROVIDER_NOT_CONFIGURED_SANDBOX',
      ...('sandboxPreviewOtp' in result ? { sandboxPreviewOtp: result.sandboxPreviewOtp } : {}),
    };
  }

  async verifyEmail(dto: VerifyEmailDto, req?: Request) {
    const normalized = dto.email.trim().toLowerCase();
    const result = await this.verifyOtp(
      {
        identifier: normalized,
        otp: dto.otp,
        purpose: OtpPurpose.VERIFY_EMAIL,
      },
      req,
    );

    const user = await this.prisma.user.findUnique({ where: { email: normalized } });
    await this.auditService.logFromRequest(
      req,
      user?.id ?? null,
      'AUTH_EMAIL_VERIFIED',
      'User',
      user?.id ?? normalized,
    );

    return {
      verified: result.verified,
      email: normalized,
      emailVerified: true,
    };
  }

  async forgotPassword(dto: ForgotPasswordDto, req?: Request) {
    this.ensureDbConnected();
    const normalized = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email: normalized } });
    const expiryMinutes = this.configService.get<number>('OTP_EXPIRY_MINUTES') ?? 5;
    const isDev = (this.configService.get<string>('NODE_ENV') ?? 'development') !== 'production';

    if (!user || !user.isActive) {
      return {
        email: normalized,
        accepted: true,
        expiresInMinutes: expiryMinutes,
        deliveryMode: 'EMAIL_PROVIDER_NOT_CONFIGURED_SANDBOX',
      };
    }

    const otpCode = String(randomInt(100000, 999999));
    const otpHash = await bcrypt.hash(otpCode, 8);
    await this.prisma.otpVerification.create({
      data: {
        identifier: normalized,
        purpose: OtpPurpose.PASSWORD_RESET,
        otpHash,
        expiresAt: new Date(Date.now() + expiryMinutes * 60 * 1000),
      },
    });

    await this.auditService.logFromRequest(
      req,
      user.id,
      'AUTH_PASSWORD_RESET_REQUESTED',
      'User',
      user.id,
    );

    return {
      email: normalized,
      accepted: true,
      expiresInMinutes: expiryMinutes,
      deliveryMode: 'EMAIL_PROVIDER_NOT_CONFIGURED_SANDBOX',
      ...(isDev ? { sandboxPreviewOtp: otpCode } : {}),
    };
  }

  async resetPassword(dto: ResetPasswordDto, req?: Request) {
    this.ensureDbConnected();
    const normalized = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email: normalized } });
    if (!user) {
      throw new BadRequestException('Invalid password reset request');
    }

    const record = await this.prisma.otpVerification.findFirst({
      where: {
        identifier: normalized,
        purpose: OtpPurpose.PASSWORD_RESET,
        verifiedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      throw new BadRequestException('No pending password reset token found');
    }
    if (record.expiresAt < new Date()) {
      throw new BadRequestException('Reset code has expired; request a new code');
    }
    if (record.attempts >= 5) {
      throw new ForbiddenException('Maximum password reset attempts exceeded');
    }

    const valid = await bcrypt.compare(dto.otp, record.otpHash);
    if (!valid) {
      const incremented = await this.prisma.otpVerification.updateMany({
        where: { id: record.id, verifiedAt: null, attempts: { lt: 5 } },
        data: { attempts: { increment: 1 } },
      });
      if (incremented.count === 0) {
        throw new ForbiddenException('Maximum password reset attempts exceeded');
      }
      throw new UnauthorizedException('Invalid password reset code');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.otpVerification.updateMany({
        where: { id: record.id, verifiedAt: null, attempts: { lt: 5 } },
        data: { verifiedAt: new Date() },
      });
      if (claimed.count === 0) {
        throw new ConflictException('Password reset token already used or exceeded attempt limit');
      }
      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          passwordRotationRequired: false,
          tokenVersion: { increment: 1 },
        },
      });
      await tx.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    await this.auditService.logFromRequest(
      req,
      user.id,
      'AUTH_PASSWORD_RESET_COMPLETED',
      'User',
      user.id,
    );

    return {
      reset: true,
      sessionsRevoked: true,
    };
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
    req?: Request,
  ): Promise<AuthSessionWithRefresh> {
    this.ensureDbConnected();
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Account no longer exists');
    }

    const currentMatches = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!currentMatches) {
      await this.auditService.logFromRequest(
        req,
        userId,
        'AUTH_PASSWORD_CHANGE_FAILED',
        'User',
        userId,
      );
      throw new UnauthorizedException('Current password is incorrect');
    }

    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException('New password must be different from your current password');
    }

    if (
      (user.role === UserRole.ADMIN || user.role === UserRole.SUPER_ADMIN) &&
      (dto.newPassword.length < 12 ||
        !/[A-Z]/.test(dto.newPassword) ||
        !/[a-z]/.test(dto.newPassword) ||
        !/[0-9]/.test(dto.newPassword))
    ) {
      throw new BadRequestException(
        'Administrator passwords must be at least 12 characters with uppercase, lowercase, and numeric characters',
      );
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 12);
    const updatedUser = await this.prisma.$transaction(async (tx) => {
      await tx.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          passwordRotationRequired: false,
          tokenVersion: { increment: 1 },
        },
      });
    });

    await this.auditService.logFromRequest(req, userId, 'AUTH_PASSWORD_CHANGED', 'User', userId, {
      clearedRotationRequirement: user.passwordRotationRequired,
    });

    return this.issueSession(updatedUser, req);
  }

  /**
   * Atomically rotates a refresh token using conditional SQL row locking (`revokedAt IS NULL`)
   * and revokes the entire token family + bumps tokenVersion on replay/reuse detection.
   */
  async refreshSession(
    dto: RefreshTokenDto,
    cookieRefreshToken?: string,
    req?: Request,
  ): Promise<AuthSessionWithRefresh> {
    this.ensureDbConnected();
    const rawRefreshToken = cookieRefreshToken ?? dto.refreshToken;
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token is missing');
    }
    const tokenHash = this.hashToken(rawRefreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored) {
      throw new UnauthorizedException('Refresh token is invalid');
    }

    if (stored.revokedAt) {
      await this.prisma.$transaction(async (tx) => {
        await tx.refreshToken.updateMany({
          where: { familyId: stored.familyId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        await tx.user.update({
          where: { id: stored.userId },
          data: { tokenVersion: { increment: 1 } },
        });
      });

      await this.auditService.logFromRequest(
        req,
        stored.userId,
        'AUTH_REFRESH_TOKEN_REUSE_DETECTED',
        'RefreshToken',
        stored.id,
        { familyId: stored.familyId },
      );

      throw new UnauthorizedException(
        'Refresh token reuse detected; entire session family revoked',
      );
    }

    if (stored.expiresAt < new Date()) {
      throw new UnauthorizedException('Refresh token is expired');
    }

    if (!stored.user.isActive) {
      throw new ForbiddenException('Account is suspended');
    }

    return this.prisma.$transaction(async (tx) => {
      const claim = await tx.refreshToken.updateMany({
        where: {
          id: stored.id,
          revokedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { revokedAt: new Date() },
      });

      if (claim.count !== 1) {
        await this.auditService.logFromRequest(
          req,
          stored.userId,
          'AUTH_CONCURRENT_REFRESH_REJECTED',
          'RefreshToken',
          stored.id,
          { familyId: stored.familyId },
        );
        throw new UnauthorizedException('Refresh token was already consumed concurrently');
      }

      const freshUser = await tx.user.findUniqueOrThrow({ where: { id: stored.userId } });
      return this.issueSession(freshUser, req, {
        familyId: stored.familyId,
        replacedTokenId: stored.id,
        tx,
      });
    });
  }

  async logout(
    dto: RefreshTokenDto,
    cookieRefreshToken?: string,
  ): Promise<{ revoked: boolean }> {
    const rawRefreshToken = cookieRefreshToken ?? dto.refreshToken;
    if (rawRefreshToken && this.prisma.isConnected) {
      const tokenHash = this.hashToken(rawRefreshToken);
      const tokenRow = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (tokenRow) {
        await this.prisma.user.update({
          where: { id: tokenRow.userId },
          data: { tokenVersion: { increment: 1 } },
        });
      }
    }
    return { revoked: true };
  }

  async listSessions(userId: string) {
    this.ensureDbConnected();
    return this.prisma.refreshToken.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: {
        id: true,
        familyId: true,
        ipAddress: true,
        userAgent: true,
        expiresAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeSessionById(userId: string, sessionId: string, req?: Request) {
    this.ensureDbConnected();
    const session = await this.prisma.refreshToken.findUnique({ where: { id: sessionId } });
    if (!session) {
      throw new NotFoundException('Session not found');
    }
    if (session.userId !== userId) {
      throw new ForbiddenException('You cannot revoke another user session');
    }

    if (!session.revokedAt) {
      await this.prisma.refreshToken.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
      await this.auditService.logFromRequest(
        req,
        userId,
        'AUTH_SESSION_REVOKED',
        'RefreshToken',
        session.id,
      );
    }

    return { revoked: true, sessionId: session.id };
  }

  async logoutAll(userId: string, req?: Request) {
    this.ensureDbConnected();
    const [result] = await this.prisma.$transaction([
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      this.prisma.user.update({
        where: { id: userId },
        data: { tokenVersion: { increment: 1 } },
      }),
    ]);

    await this.auditService.logFromRequest(req, userId, 'AUTH_LOGOUT_ALL', 'User', userId, {
      revokedCount: result.count,
    });

    return { revoked: true, revokedCount: result.count };
  }

  async getMe(userId: string) {
    this.ensureDbConnected();
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        customerProfile: true,
        vendorProfile: true,
        adminProfile: true,
        serviceProviderProfile: true,
        businessProfiles: true,
      },
    });
    if (!user) {
      throw new UnauthorizedException('User account no longer exists');
    }
    const { roles, permissions } = await this.resolveRolesAndPermissions(
      this.prisma,
      user.id,
      user.role as UserRole,
    );

    return {
      ...this.toUserSummary(user, roles, permissions),
      customerProfile: user.customerProfile,
      vendorProfile: user.vendorProfile,
      adminProfile: user.adminProfile,
      serviceProviderProfile: user.serviceProviderProfile,
      businessProfiles: user.businessProfiles,
    };
  }
}
