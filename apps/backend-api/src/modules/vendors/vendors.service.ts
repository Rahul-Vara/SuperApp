import {
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { UserRole, VendorStatus, type VendorSummary } from '@superapp/types';
import { decimalToNumber, nullableDecimalToNumber } from '../../common/utils/money.util';
import { PrismaService } from '../../prisma/prisma.module';
import { principalHasAnyRole, type AuthenticatedPrincipal } from '../auth/auth.guards';
import type { UpdateMyVendorProfileDto } from './dto/vendors.dto';

@Injectable()
export class VendorsService {
  constructor(private readonly prisma: PrismaService) {}

  async listVendors(
    filters?: {
      city?: string;
      categorySlug?: string;
    },
    principal?: AuthenticatedPrincipal | null,
  ): Promise<{ items: VendorSummary[]; source: 'database' | 'foundation-preview' }> {
    const isAdmin = Boolean(
      principal && principalHasAnyRole(principal, [UserRole.ADMIN, UserRole.SUPER_ADMIN]),
    );

    if (!this.prisma.isConnected) {
      return {
        source: 'foundation-preview',
        items: [
          {
            id: 'vnd-preview-1',
            businessName: 'Indiranagar Fresh Mart',
            ownerName: 'FreshBasket Merchant',
            email: isAdmin ? 'vendor@superapp.local' : '',
            city: 'Bengaluru',
            categorySlug: 'grocery',
            status: VendorStatus.APPROVED,
            rating: 4.8,
            totalOrders: 142,
            isDemoData: true,
          },
        ],
      };
    }

    const vendors = await this.prisma.vendor.findMany({
      where: {
        ...(!isAdmin ? { status: VendorStatus.APPROVED, isVerified: true } : {}),
        ...(filters?.city ? { city: { equals: filters.city, mode: 'insensitive' } } : {}),
        ...(filters?.categorySlug ? { category: { slug: filters.categorySlug } } : {}),
      },
      include: {
        category: true,
        _count: { select: { orders: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      source: 'database',
      items: vendors.map((v) => ({
        id: v.id,
        businessName: v.businessName,
        ownerName: v.ownerName,
        email: isAdmin ? v.email : '',
        city: v.city,
        categorySlug: v.category.slug,
        status: v.status as VendorStatus,
        rating: v.rating,
        totalOrders: v._count.orders,
        isDemoData: v.isDemoData,
      })),
    };
  }

  async getVendorByUserId(userId: string) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required for vendor profile');
    }
    const vendor = await this.prisma.vendor.findUnique({
      where: { userId },
      include: {
        category: true,
        user: { select: { emailVerified: true, phoneVerified: true, phone: true } },
        businessProfiles: { orderBy: { updatedAt: 'desc' }, take: 1 },
        _count: { select: { products: true, services: true, orders: true, bookings: true } },
      },
    });
    if (!vendor) {
      throw new NotFoundException('Vendor profile not found for this user');
    }
    return {
      ...vendor,
      commissionOverride: nullableDecimalToNumber(vendor.commissionOverride),
      category: {
        ...vendor.category,
        commissionRate: decimalToNumber(vendor.category.commissionRate),
      },
    };
  }

  async updateMyVendorProfile(userId: string, dto: UpdateMyVendorProfileDto) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to update vendor profile');
    }

    const vendor = await this.prisma.vendor.findUnique({ where: { userId } });
    if (!vendor) {
      throw new NotFoundException('Vendor profile not found for this user');
    }

    let nextCategoryId: string | undefined;
    if (dto.categorySlug) {
      const cat = await this.prisma.category.findUnique({ where: { slug: dto.categorySlug } });
      if (!cat) {
        throw new NotFoundException(`Category '${dto.categorySlug}' was not found`);
      }
      nextCategoryId = cat.id;
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.vendor.update({
        where: { id: vendor.id },
        data: {
          ...(dto.businessName ? { businessName: dto.businessName.trim() } : {}),
          ...(dto.ownerName ? { ownerName: dto.ownerName.trim() } : {}),
          ...(dto.city ? { city: dto.city.trim() } : {}),
          ...(nextCategoryId ? { categoryId: nextCategoryId } : {}),
        },
      });

      const existingBp = await tx.businessProfile.findFirst({
        where: { ownerUserId: userId, vendorId: vendor.id },
      });

      const maskedPan = dto.panNumber?.trim()
        ? `${dto.panNumber.trim().slice(0, 2)}******${dto.panNumber.trim().slice(-2)}`
        : undefined;

      if (existingBp) {
        await tx.businessProfile.update({
          where: { id: existingBp.id },
          data: {
            ...(dto.businessName ? { legalName: dto.businessName.trim(), tradeName: dto.businessName.trim() } : {}),
            ...(dto.city ? { city: dto.city.trim() } : {}),
            ...(dto.gstNumber !== undefined ? { gstin: dto.gstNumber.trim() || null } : {}),
            ...(maskedPan !== undefined ? { panMasked: maskedPan } : {}),
            ...(dto.supportEmail !== undefined ? { supportEmail: dto.supportEmail.trim() || null } : {}),
            ...(dto.supportPhone !== undefined ? { supportPhone: dto.supportPhone.trim() || null } : {}),
          },
        });
      } else {
        await tx.businessProfile.create({
          data: {
            ownerUserId: userId,
            vendorId: vendor.id,
            legalName: dto.businessName?.trim() || vendor.businessName,
            tradeName: dto.businessName?.trim() || vendor.businessName,
            city: dto.city?.trim() || vendor.city,
            gstin: dto.gstNumber?.trim() || null,
            panMasked: maskedPan ?? null,
            supportEmail: dto.supportEmail?.trim() || vendor.email,
            supportPhone: dto.supportPhone?.trim() || null,
          },
        });
      }
    });

    return this.getVendorByUserId(userId);
  }

  async updateStatus(id: string, status: VendorStatus, actorId: string) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to update vendor status');
    }
    const updated = await this.prisma.vendor.update({
      where: { id },
      data: {
        status,
        isVerified: status === VendorStatus.APPROVED,
      },
    });

    await this.prisma.auditLog.create({
      data: {
        actorId,
        action: `VENDOR_STATUS_${status}`,
        entityType: 'Vendor',
        entityId: id,
      },
    });

    return {
      ...updated,
      commissionOverride: nullableDecimalToNumber(updated.commissionOverride),
    };
  }
}
