import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { DocumentVerificationStatus, type Prisma, VendorStatus } from '@prisma/client';
import type { Request } from 'express';
import { UserRole } from '@superapp/types';
import { AuditService } from '../../common/audit/audit.module';
import { buildPaginatedResult, normalizePagination } from '../../common/dto/pagination.dto';
import { REQUIRED_DOCUMENT_TYPES_BY_ROLE } from '../../common/guards/verified-provider.guard';
import { decimalToNumber, nullableDecimalToNumber, toDecimal } from '../../common/utils/money.util';
import { PrismaService } from '../../prisma/prisma.module';
import type {
  AssignRoleDto,
  AuditLogsQueryDto,
  CreateCouponDto,
  VerifyProviderAccountDto,
} from './dto/admin.dto';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private serializeCoupon<
    T extends {
      discountValue: Prisma.Decimal | number;
      maxDiscount?: Prisma.Decimal | number | null;
      minOrderAmount: Prisma.Decimal | number;
    },
  >(c: T) {
    return {
      ...c,
      discountValue: decimalToNumber(c.discountValue),
      maxDiscount: nullableDecimalToNumber(c.maxDiscount),
      minOrderAmount: decimalToNumber(c.minOrderAmount),
    };
  }

  async getOverview() {
    if (!this.prisma.isConnected) {
      return {
        source: 'foundation-preview',
        usersCount: 0,
        vendorsCount: 0,
        ordersCount: 0,
        bookingsCount: 0,
        categoriesCount: 28,
        locationZonesCount: 12,
        documentsCount: 0,
        databaseConnected: false,
      };
    }

    const [
      usersCount,
      vendorsCount,
      ordersCount,
      bookingsCount,
      categoriesCount,
      locationZonesCount,
      documentsCount,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.vendor.count(),
      this.prisma.order.count(),
      this.prisma.booking.count(),
      this.prisma.category.count(),
      this.prisma.locationZone.count(),
      this.prisma.documentRecord.count(),
    ]);

    return {
      source: 'database',
      usersCount,
      vendorsCount,
      ordersCount,
      bookingsCount,
      categoriesCount,
      locationZonesCount,
      documentsCount,
      databaseConnected: true,
    };
  }

  async listRolesAndPermissions() {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to inspect RBAC tables');
    }
    return this.prisma.roleDefinition.findMany({
      include: { permissions: { include: { permission: true } } },
      orderBy: { code: 'asc' },
    });
  }

  async assignRoleToUser(dto: AssignRoleDto, actorId: string, req?: Request) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required for RBAC assignment');
    }

    const [user, roleDef] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: dto.userId } }),
      this.prisma.roleDefinition.findUnique({ where: { code: dto.role } }),
    ]);

    if (!user) {
      throw new NotFoundException('Target user was not found');
    }
    if (!roleDef) {
      throw new NotFoundException(`Role definition '${dto.role}' was not found`);
    }

    await this.prisma.$transaction(async (tx) => {
      if (dto.isPrimary) {
        await tx.userRoleAssignment.updateMany({
          where: { userId: dto.userId },
          data: { isPrimary: false },
        });
      }

      await tx.userRoleAssignment.upsert({
        where: { userId_roleId: { userId: dto.userId, roleId: roleDef.id } },
        update: {
          ...(dto.isPrimary !== undefined ? { isPrimary: dto.isPrimary } : {}),
          assignedBy: actorId,
        },
        create: {
          userId: dto.userId,
          roleId: roleDef.id,
          isPrimary: Boolean(dto.isPrimary),
          assignedBy: actorId,
        },
      });

      await tx.user.update({
        where: { id: dto.userId },
        data: {
          ...(dto.isPrimary ? { role: dto.role } : {}),
          tokenVersion: { increment: 1 },
        },
      });
    });

    await this.auditService.logFromRequest(
      req,
      actorId,
      'RBAC_ROLE_ASSIGNED',
      'User',
      dto.userId,
      { role: dto.role, isPrimary: Boolean(dto.isPrimary) },
    );

    const assignments = await this.prisma.userRoleAssignment.findMany({
      where: { userId: dto.userId },
      include: { role: true },
    });
    return {
      userId: dto.userId,
      roles: assignments.map((a) => ({
        role: a.role.code as UserRole,
        isPrimary: a.isPrimary,
      })),
    };
  }

  async revokeRoleFromUser(dto: AssignRoleDto, actorId: string, req?: Request) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required for RBAC revocation');
    }
    const [user, roleDef] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: dto.userId },
        include: { userRoles: { include: { role: true } } },
      }),
      this.prisma.roleDefinition.findUnique({ where: { code: dto.role } }),
    ]);

    if (!user || !roleDef) {
      throw new NotFoundException('User or role definition not found');
    }

    if (user.role === dto.role) {
      throw new BadRequestException(
        'Cannot revoke the active primary role; assign a different primary role first',
      );
    }

    await this.prisma.$transaction([
      this.prisma.userRoleAssignment.deleteMany({
        where: { userId: dto.userId, roleId: roleDef.id },
      }),
      this.prisma.user.update({
        where: { id: dto.userId },
        data: { tokenVersion: { increment: 1 } },
      }),
    ]);

    await this.auditService.logFromRequest(
      req,
      actorId,
      'RBAC_ROLE_REVOKED',
      'User',
      dto.userId,
      { role: dto.role },
    );

    const remaining = await this.prisma.userRoleAssignment.findMany({
      where: { userId: dto.userId },
      include: { role: true },
    });

    return {
      userId: dto.userId,
      roles: remaining.map((a) => ({
        role: a.role.code as UserRole,
        isPrimary: a.isPrimary,
      })),
    };
  }

  async verifyProviderAccount(
    userId: string,
    dto: VerifyProviderAccountDto,
    actorId: string,
    req?: Request,
  ) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to verify providers');
    }

    const profile = await this.prisma.serviceProviderProfile.findUnique({
      where: { userId },
    });
    if (!profile) {
      throw new NotFoundException('Service provider profile not found for this user');
    }

    if (dto.status === 'APPROVED') {
      const requiredTypes =
        REQUIRED_DOCUMENT_TYPES_BY_ROLE[profile.providerRole] ?? ['IDENTITY_KYC'];
      const verifiedDoc = await this.prisma.documentRecord.findFirst({
        where: {
          ownerId: userId,
          verificationStatus: DocumentVerificationStatus.VERIFIED,
          scanStatus: 'CLEAN',
          documentType: { in: requiredTypes },
        },
      });
      if (!verifiedDoc) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'MISSING_VERIFIED_PROVIDER_DOCUMENTS',
          message: `Cannot approve provider '${profile.providerRole}': at least one verified clean document of types [${requiredTypes.join(', ')}] is required`,
        });
      }
    }

    const nextStatus =
      dto.status === 'APPROVED' ? VendorStatus.APPROVED : VendorStatus.SUSPENDED;
    const isVerified = dto.status === 'APPROVED';

    const updated = await this.prisma.serviceProviderProfile.update({
      where: { userId },
      data: {
        verificationStatus: nextStatus,
        isVerified,
        metadata: {
          ...(typeof profile.metadata === 'object' && profile.metadata !== null
            ? (profile.metadata as Record<string, unknown>)
            : {}),
          verifiedByAdminId: actorId,
          verifiedAt: new Date().toISOString(),
          ...(dto.notes ? { reviewNotes: dto.notes } : {}),
        },
      },
    });

    await this.auditService.logFromRequest(
      req,
      actorId,
      `PROVIDER_VERIFICATION_${dto.status}`,
      'ServiceProviderProfile',
      updated.id,
      {
        providerUserId: userId,
        providerRole: updated.providerRole,
        notes: dto.notes ?? null,
      },
    );

    return updated;
  }

  async listCoupons() {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to list coupons');
    }
    const items = await this.prisma.coupon.findMany({ orderBy: { createdAt: 'desc' } });
    return items.map((c) => this.serializeCoupon(c));
  }

  async createCoupon(dto: CreateCouponDto, actorId: string, req?: Request) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to create coupons');
    }
    const created = await this.prisma.coupon.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        title: dto.title,
        discountType: dto.discountType,
        discountValue: toDecimal(dto.discountValue),
        minOrderAmount: toDecimal(dto.minOrderAmount ?? 0),
        ...(dto.maxDiscount !== undefined ? { maxDiscount: toDecimal(dto.maxDiscount) } : {}),
        validUntil: new Date(dto.validUntil),
        ...(dto.usageLimit !== undefined ? { usageLimit: dto.usageLimit } : {}),
        maxUsesPerUser: dto.maxUsesPerUser ?? 1,
      },
    });

    await this.auditService.logFromRequest(
      req,
      actorId,
      'COUPON_CREATED',
      'Coupon',
      created.id,
      { code: created.code },
    );

    return this.serializeCoupon(created);
  }

  async listAuditLogs(query?: AuditLogsQueryDto) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to read audit logs');
    }
    const { page, limit, skip, sortOrder } = normalizePagination(query);
    const where: Prisma.AuditLogWhereInput = {
      ...(query?.action ? { action: query.action.trim() } : {}),
      ...(query?.entityType ? { entityType: query.entityType.trim() } : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        include: { actor: { select: { id: true, name: true, email: true, role: true } } },
        orderBy: { createdAt: sortOrder },
        skip,
        take: limit,
      }),
    ]);

    return buildPaginatedResult(items, total, page, limit);
  }
}
