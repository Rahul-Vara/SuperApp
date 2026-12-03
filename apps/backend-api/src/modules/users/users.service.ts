import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { UserRole, type UserSummary } from '@superapp/types';
import { AuditService } from '../../common/audit/audit.module';
import { buildPaginatedResult, normalizePagination, type PaginationMeta } from '../../common/dto/pagination.dto';
import { PrismaService } from '../../prisma/prisma.module';
import type { CreateAddressDto, ListUsersQueryDto, UpdateProfileDto } from './dto/users.dto';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async listUsers(query?: ListUsersQueryDto): Promise<{
    items: UserSummary[];
    pagination: PaginationMeta;
    source: 'database' | 'foundation-preview';
  }> {
    const { page, limit, skip, sortOrder } = normalizePagination(query);

    if (!this.prisma.isConnected) {
      const previewItems: UserSummary[] = [
        {
          id: 'preview-admin-1',
          name: 'SuperApp Platform Admin',
          email: 'admin@superapp.local',
          phone: '+91-9000000001',
          role: UserRole.SUPER_ADMIN,
          roles: [UserRole.SUPER_ADMIN],
          emailVerified: true,
          phoneVerified: true,
          isActive: true,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'preview-vendor-1',
          name: 'FreshBasket Merchant',
          email: 'vendor@superapp.local',
          phone: '+91-9000000002',
          role: UserRole.VENDOR,
          roles: [UserRole.VENDOR],
          emailVerified: true,
          phoneVerified: true,
          isActive: true,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'preview-customer-1',
          name: 'Aarav Sharma',
          email: 'customer@superapp.local',
          phone: '+91-9000000003',
          role: UserRole.CUSTOMER,
          roles: [UserRole.CUSTOMER],
          emailVerified: true,
          phoneVerified: true,
          isActive: true,
          createdAt: new Date().toISOString(),
        },
      ];
      return {
        source: 'foundation-preview',
        ...buildPaginatedResult(previewItems, previewItems.length, page, limit),
      };
    }

    const where: Prisma.UserWhereInput = {
      ...(query?.role
        ? {
            OR: [
              { role: query.role },
              { userRoles: { some: { role: { code: query.role } } } },
            ],
          }
        : {}),
      ...(typeof query?.isActive === 'boolean' ? { isActive: query.isActive } : {}),
      ...(query?.search?.trim()
        ? {
            OR: [
              { name: { contains: query.search.trim(), mode: 'insensitive' } },
              { email: { contains: query.search.trim(), mode: 'insensitive' } },
              { phone: { contains: query.search.trim(), mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, users] = await Promise.all([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        include: { userRoles: { include: { role: true } } },
        orderBy: { createdAt: sortOrder },
        skip,
        take: limit,
      }),
    ]);

    const mapped: UserSummary[] = users.map((u) => {
      const assigned = u.userRoles.map((ur) => ur.role.code as UserRole);
      const roles = Array.from(new Set([u.role as UserRole, ...assigned]));
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role as UserRole,
        roles,
        emailVerified: u.emailVerified,
        phoneVerified: u.phoneVerified,
        isActive: u.isActive,
        createdAt: u.createdAt.toISOString(),
      };
    });

    return {
      source: 'database',
      ...buildPaginatedResult(mapped, total, page, limit),
    };
  }

  async getProfile(userId: string) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required for user profile');
    }
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        customerProfile: true,
        vendorProfile: true,
        adminProfile: true,
        serviceProviderProfile: true,
        userRoles: { include: { role: true } },
      },
    });
    if (!user) {
      throw new NotFoundException('User account not found');
    }
    const roles = Array.from(
      new Set([user.role as UserRole, ...user.userRoles.map((ur) => ur.role.code as UserRole)]),
    );
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role as UserRole,
      roles,
      emailVerified: user.emailVerified,
      phoneVerified: user.phoneVerified,
      isActive: user.isActive,
      createdAt: user.createdAt.toISOString(),
      customerProfile: user.customerProfile,
      vendorProfile: user.vendorProfile,
      adminProfile: user.adminProfile,
      serviceProviderProfile: user.serviceProviderProfile,
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto, req?: Request) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to update profile');
    }
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { customerProfile: true },
    });
    if (!user) {
      throw new NotFoundException('User account not found');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone || null } : {}),
      },
    });

    if (
      dto.defaultCity !== undefined ||
      dto.defaultArea !== undefined ||
      dto.emergencyContact !== undefined
    ) {
      if (user.customerProfile) {
        await this.prisma.customerProfile.update({
          where: { userId },
          data: {
            ...(dto.defaultCity ? { defaultCity: dto.defaultCity } : {}),
            ...(dto.defaultArea ? { defaultArea: dto.defaultArea } : {}),
            ...(dto.emergencyContact !== undefined
              ? { emergencyContact: dto.emergencyContact || null }
              : {}),
          },
        });
      }
    }

    await this.auditService.logFromRequest(req, userId, 'USER_PROFILE_UPDATED', 'User', userId);
    return this.getProfile(userId);
  }

  async listAddresses(userId: string) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required for saved addresses');
    }
    return this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async addAddress(userId: string, dto: CreateAddressDto) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to save addresses');
    }
    if (dto.isDefault) {
      await this.prisma.address.updateMany({
        where: { userId },
        data: { isDefault: false },
      });
    }
    return this.prisma.address.create({
      data: {
        userId,
        label: dto.label ?? 'Home',
        line1: dto.line1,
        landmark: dto.landmark,
        area: dto.area,
        city: dto.city,
        state: dto.state,
        pincode: dto.pincode,
        latitude: dto.latitude,
        longitude: dto.longitude,
        isDefault: dto.isDefault ?? false,
      },
    });
  }

  async setUserStatus(userId: string, isActive: boolean, actorId?: string, req?: Request) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to update user status');
    }
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing) {
      throw new NotFoundException('User not found');
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      if (!isActive) {
        await tx.refreshToken.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      return tx.user.update({
        where: { id: userId },
        data: {
          isActive,
          tokenVersion: { increment: 1 },
        },
        select: { id: true, name: true, email: true, role: true, isActive: true },
      });
    });

    await this.auditService.logFromRequest(
      req,
      actorId ?? null,
      'USER_STATUS_UPDATED',
      'User',
      userId,
      { isActive },
    );

    return updated;
  }
}
