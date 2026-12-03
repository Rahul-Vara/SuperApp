import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { type Prisma, ServiceApprovalStatus, VendorStatus } from '@prisma/client';
import type { Request } from 'express';
import { AuditService } from '../../common/audit/audit.module';
import {
  buildPaginatedResult,
  normalizePagination,
  type PaginationQueryDto,
} from '../../common/dto/pagination.dto';
import { decimalToNumber, toDecimal } from '../../common/utils/money.util';
import { PrismaService } from '../../prisma/prisma.module';
import type {
  AdminListServicesQueryDto,
  AdminReviewServiceDto,
  CreateVendorServiceDto,
  ListServicesQueryDto,
  UpdateVendorServiceDto,
} from './dto/services.dto';

@Injectable()
export class ServicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private serializeService<
    T extends {
      basePrice: Prisma.Decimal | number;
      reviews?: Array<{ rating: number }>;
    },
  >(srv: T) {
    const ratings = srv.reviews ?? [];
    const reviewCount = ratings.length;
    const averageRating =
      reviewCount > 0
        ? Number((ratings.reduce((sum, r) => sum + r.rating, 0) / reviewCount).toFixed(1))
        : 0;

    const { reviews: _reviews, ...rest } = srv;
    return {
      ...rest,
      basePrice: decimalToNumber(srv.basePrice),
      averageRating,
      reviewCount,
    };
  }

  private validateSlotHours(startHour?: number, endHour?: number) {
    if (startHour !== undefined && endHour !== undefined && startHour >= endHour) {
      throw new BadRequestException('slotStartHour must be earlier than slotEndHour');
    }
  }

  async listPublic(query?: ListServicesQueryDto) {
    const { page, limit, skip } = normalizePagination(query);

    if (!this.prisma.isConnected) {
      return {
        source: 'foundation-preview',
        ...buildPaginatedResult([], 0, page, limit),
      };
    }

    const q = query?.q?.trim();
    const city = query?.city?.trim();
    const categorySlug = query?.category?.trim();

    const priceFilter: Prisma.DecimalFilter<'VendorService'> = {};
    if (query?.minPrice !== undefined) priceFilter.gte = toDecimal(query.minPrice);
    if (query?.maxPrice !== undefined) priceFilter.lte = toDecimal(query.maxPrice);

    const andClauses: Prisma.VendorServiceWhereInput[] = [];
    if (city) {
      andClauses.push({
        OR: [
          { vendor: { city: { contains: city, mode: 'insensitive' } } },
          { serviceAreas: { has: city } },
        ],
      });
    }
    if (q) {
      andClauses.push({
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
          { vendor: { businessName: { contains: q, mode: 'insensitive' } } },
        ],
      });
    }
    if (query?.availableOnly) {
      andClauses.push({ NOT: { availabilityDays: { equals: [] } } });
    }

    const where: Prisma.VendorServiceWhereInput = {
      isActive: true,
      approvalStatus: ServiceApprovalStatus.APPROVED,
      vendor: {
        status: VendorStatus.APPROVED,
        isVerified: true,
      },
      ...(categorySlug ? { category: { slug: categorySlug } } : {}),
      ...(query?.minPrice !== undefined || query?.maxPrice !== undefined
        ? { basePrice: priceFilter }
        : {}),
      ...(andClauses.length > 0 ? { AND: andClauses } : {}),
    };

    const orderBy: Prisma.VendorServiceOrderByWithRelationInput =
      query?.sortBy === 'price_asc'
        ? { basePrice: 'asc' }
        : query?.sortBy === 'price_desc'
          ? { basePrice: 'desc' }
          : query?.sortBy === 'name'
            ? { name: 'asc' }
            : query?.sortBy === 'rating'
              ? { vendor: { rating: 'desc' } }
              : { createdAt: 'desc' };

    const [items, total] = await Promise.all([
      this.prisma.vendorService.findMany({
        where,
        include: {
          category: true,
          vendor: { select: { id: true, businessName: true, city: true, rating: true } },
          reviews: { select: { rating: true } },
        },
        orderBy,
        skip,
        take: limit,
      }),
      this.prisma.vendorService.count({ where }),
    ]);

    const mapped = items.map((s) => ({
      ...this.serializeService(s),
      vendor: {
        ...s.vendor,
        rating: decimalToNumber(s.vendor.rating),
      },
      category: {
        ...s.category,
        commissionRate: decimalToNumber(s.category.commissionRate),
      },
    }));

    return {
      source: 'database',
      ...buildPaginatedResult(mapped, total, page, limit),
    };
  }

  async getServiceById(id: string) {
    if (!this.prisma.isConnected) {
      throw new NotFoundException('Service not found');
    }

    const service = await this.prisma.vendorService.findFirst({
      where: {
        id,
        isActive: true,
        approvalStatus: ServiceApprovalStatus.APPROVED,
        vendor: { status: VendorStatus.APPROVED, isVerified: true },
      },
      include: {
        category: true,
        vendor: { select: { id: true, businessName: true, city: true, status: true, rating: true } },
        reviews: {
          orderBy: { createdAt: 'desc' },
          take: 10,
          select: {
            id: true,
            rating: true,
            comment: true,
            createdAt: true,
            author: { select: { name: true } },
          },
        },
      },
    });
    if (!service) {
      throw new NotFoundException('Service offering not found or currently unavailable');
    }

    const reviewList = service.reviews ?? [];
    const serialized = this.serializeService(service);
    return {
      ...serialized,
      vendor: {
        ...service.vendor,
        rating: decimalToNumber(service.vendor.rating),
      },
      category: {
        ...service.category,
        commissionRate: decimalToNumber(service.category.commissionRate),
      },
      recentReviews: reviewList,
    };
  }

  async listMine(userId: string, query?: PaginationQueryDto) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to list vendor services');
    }
    const vendor = await this.prisma.vendor.findUnique({ where: { userId } });
    if (!vendor) throw new NotFoundException('Vendor profile not found');

    const { page, limit, skip } = normalizePagination({
      page: query?.page ?? 1,
      limit: query?.limit ?? 50,
    });
    const [items, total] = await Promise.all([
      this.prisma.vendorService.findMany({
        where: { vendorId: vendor.id },
        include: { category: true, reviews: { select: { rating: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.vendorService.count({ where: { vendorId: vendor.id } }),
    ]);
    const mapped = items.map((s) => ({
      ...this.serializeService(s),
      category: {
        ...s.category,
        commissionRate: decimalToNumber(s.category.commissionRate),
      },
    }));
    return buildPaginatedResult(mapped, total, page, limit);
  }

  async createForVendor(userId: string, dto: CreateVendorServiceDto) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to create vendor services');
    }

    this.validateSlotHours(dto.slotStartHour, dto.slotEndHour);

    const vendor = await this.prisma.vendor.findUnique({ where: { userId } });
    if (!vendor) throw new NotFoundException('Vendor profile not found');

    const category = await this.prisma.category.findUnique({ where: { slug: dto.categorySlug } });
    if (!category) throw new NotFoundException(`Category '${dto.categorySlug}' not found`);

    const submit = dto.submitForApproval !== false;
    const created = await this.prisma.vendorService.create({
      data: {
        vendorId: vendor.id,
        categoryId: category.id,
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        basePrice: toDecimal(dto.basePrice),
        durationLabel: dto.durationLabel?.trim() || '60 mins',
        imageUrl: dto.imageUrl?.trim() || null,
        serviceAreas: (dto.serviceAreas ?? []).map((a) => a.trim()).filter(Boolean),
        availabilityDays: dto.availabilityDays ?? ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
        slotStartHour: dto.slotStartHour ?? 6,
        slotEndHour: dto.slotEndHour ?? 22,
        approvalStatus: submit
          ? ServiceApprovalStatus.PENDING_APPROVAL
          : ServiceApprovalStatus.DRAFT,
        submittedAt: submit ? new Date() : null,
      },
      include: { category: true },
    });
    return {
      ...this.serializeService(created),
      category: {
        ...created.category,
        commissionRate: decimalToNumber(created.category.commissionRate),
      },
    };
  }

  async updateService(id: string, userId: string, dto: UpdateVendorServiceDto) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to update services');
    }
    const vendor = await this.prisma.vendor.findUnique({ where: { userId } });
    if (!vendor) throw new NotFoundException('Vendor profile not found');

    const existing = await this.prisma.vendorService.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Service not found');
    if (existing.vendorId !== vendor.id) {
      throw new ForbiddenException('You do not have permission to modify another vendor service');
    }

    const nextStart = dto.slotStartHour ?? existing.slotStartHour;
    const nextEnd = dto.slotEndHour ?? existing.slotEndHour;
    this.validateSlotHours(nextStart, nextEnd);

    let categoryId: string | undefined;
    if (dto.categorySlug) {
      const category = await this.prisma.category.findUnique({ where: { slug: dto.categorySlug } });
      if (!category) throw new NotFoundException(`Category '${dto.categorySlug}' not found`);
      categoryId = category.id;
    }

    const updated = await this.prisma.vendorService.update({
      where: { id },
      data: {
        ...(categoryId ? { categoryId } : {}),
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() || null } : {}),
        ...(dto.durationLabel !== undefined
          ? { durationLabel: dto.durationLabel.trim() || '60 mins' }
          : {}),
        ...(dto.basePrice !== undefined ? { basePrice: toDecimal(dto.basePrice) } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl.trim() || null } : {}),
        ...(dto.serviceAreas !== undefined
          ? { serviceAreas: dto.serviceAreas.map((a) => a.trim()).filter(Boolean) }
          : {}),
        ...(dto.availabilityDays !== undefined ? { availabilityDays: dto.availabilityDays } : {}),
        ...(dto.slotStartHour !== undefined ? { slotStartHour: dto.slotStartHour } : {}),
        ...(dto.slotEndHour !== undefined ? { slotEndHour: dto.slotEndHour } : {}),
      },
      include: { category: true },
    });
    return {
      ...this.serializeService(updated),
      category: {
        ...updated.category,
        commissionRate: decimalToNumber(updated.category.commissionRate),
      },
    };
  }

  async submitForApproval(id: string, userId: string) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to submit service');
    }
    const vendor = await this.prisma.vendor.findUnique({ where: { userId } });
    if (!vendor) throw new NotFoundException('Vendor profile not found');

    const existing = await this.prisma.vendorService.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Service not found');
    if (existing.vendorId !== vendor.id) {
      throw new ForbiddenException('You do not have permission to submit another vendor service');
    }

    const updated = await this.prisma.vendorService.update({
      where: { id },
      data: {
        approvalStatus: ServiceApprovalStatus.PENDING_APPROVAL,
        rejectionReason: null,
        submittedAt: new Date(),
      },
      include: { category: true },
    });
    return {
      ...this.serializeService(updated),
      category: {
        ...updated.category,
        commissionRate: decimalToNumber(updated.category.commissionRate),
      },
    };
  }

  async deleteService(id: string, userId: string) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to delete services');
    }
    const vendor = await this.prisma.vendor.findUnique({ where: { userId } });
    if (!vendor) throw new NotFoundException('Vendor profile not found');

    const existing = await this.prisma.vendorService.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Service not found');
    if (existing.vendorId !== vendor.id) {
      throw new ForbiddenException('You do not have permission to delete another vendor service');
    }

    const bookingsCount = await this.prisma.booking.count({ where: { vendorServiceId: id } });
    if (bookingsCount > 0) {
      await this.prisma.vendorService.update({
        where: { id },
        data: { isActive: false },
      });
      return { id, deleted: false, deactivated: true };
    }

    await this.prisma.vendorService.delete({ where: { id } });
    return { id, deleted: true, deactivated: false };
  }

  async listFavorites(userId: string) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to list saved services');
    }
    const rows = await this.prisma.savedService.findMany({
      where: {
        userId,
        vendorService: {
          isActive: true,
          approvalStatus: ServiceApprovalStatus.APPROVED,
          vendor: { status: VendorStatus.APPROVED, isVerified: true },
        },
      },
      include: {
        vendorService: {
          include: {
            category: true,
            vendor: { select: { id: true, businessName: true, city: true, rating: true } },
            reviews: { select: { rating: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((row) => ({
      ...this.serializeService(row.vendorService),
      savedAt: row.createdAt,
      vendor: {
        ...row.vendorService.vendor,
        rating: decimalToNumber(row.vendorService.vendor.rating),
      },
      category: {
        ...row.vendorService.category,
        commissionRate: decimalToNumber(row.vendorService.category.commissionRate),
      },
    }));
  }

  async saveFavorite(userId: string, serviceId: string) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to save favorite');
    }
    const service = await this.prisma.vendorService.findFirst({
      where: {
        id: serviceId,
        isActive: true,
        approvalStatus: ServiceApprovalStatus.APPROVED,
        vendor: { status: VendorStatus.APPROVED, isVerified: true },
      },
    });
    if (!service) {
      throw new NotFoundException('Service not found or unavailable');
    }

    await this.prisma.savedService.upsert({
      where: { userId_vendorServiceId: { userId, vendorServiceId: serviceId } },
      update: {},
      create: { userId, vendorServiceId: serviceId },
    });
    return { saved: true, vendorServiceId: serviceId };
  }

  async removeFavorite(userId: string, serviceId: string) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to remove favorite');
    }
    await this.prisma.savedService.deleteMany({
      where: { userId, vendorServiceId: serviceId },
    });
    return { saved: false, vendorServiceId: serviceId };
  }

  async adminListServices(query?: AdminListServicesQueryDto) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to list admin services');
    }
    const { page, limit, skip } = normalizePagination(query);
    const q = query?.q?.trim();
    const where: Prisma.VendorServiceWhereInput = {
      ...(query?.approvalStatus ? { approvalStatus: query.approvalStatus } : {}),
      ...(query?.vendorId ? { vendorId: query.vendorId } : {}),
      ...(query?.category ? { category: { slug: query.category } } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { vendor: { businessName: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.vendorService.findMany({
        where,
        include: {
          category: true,
          vendor: { select: { id: true, businessName: true, city: true, status: true, isVerified: true } },
        },
        orderBy: [{ approvalStatus: 'asc' }, { updatedAt: 'desc' }],
        skip,
        take: limit,
      }),
      this.prisma.vendorService.count({ where }),
    ]);

    const mapped = items.map((s) => ({
      ...this.serializeService(s),
      category: {
        ...s.category,
        commissionRate: decimalToNumber(s.category.commissionRate),
      },
    }));

    return buildPaginatedResult(mapped, total, page, limit);
  }

  async adminReviewService(
    id: string,
    dto: AdminReviewServiceDto,
    adminUserId: string,
    req?: Request,
  ) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to review services');
    }
    if (dto.status === ServiceApprovalStatus.REJECTED && !dto.rejectionReason?.trim()) {
      throw new BadRequestException('rejectionReason is required when rejecting a service');
    }

    const existing = await this.prisma.vendorService.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Vendor service not found');

    const updated = await this.prisma.vendorService.update({
      where: { id },
      data: {
        approvalStatus: dto.status,
        rejectionReason:
          dto.status === ServiceApprovalStatus.REJECTED ? dto.rejectionReason!.trim() : null,
        reviewedAt: new Date(),
        reviewedById: adminUserId,
      },
      include: {
        category: true,
        vendor: { select: { id: true, businessName: true, city: true, status: true } },
      },
    });

    await this.auditService.logFromRequest(
      req,
      adminUserId,
      dto.status === ServiceApprovalStatus.APPROVED
        ? 'ADMIN_SERVICE_APPROVED'
        : 'ADMIN_SERVICE_REJECTED',
      'VendorService',
      id,
      {
        previousStatus: existing.approvalStatus,
        nextStatus: dto.status,
        rejectionReason: updated.rejectionReason,
      },
    );

    return {
      ...this.serializeService(updated),
      category: {
        ...updated.category,
        commissionRate: decimalToNumber(updated.category.commissionRate),
      },
    };
  }

  async adminSetServiceActive(
    id: string,
    isActive: boolean,
    adminUserId: string,
    req?: Request,
  ) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to update service status');
    }
    const existing = await this.prisma.vendorService.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Vendor service not found');

    const updated = await this.prisma.vendorService.update({
      where: { id },
      data: { isActive },
      include: { category: true },
    });

    await this.auditService.logFromRequest(
      req,
      adminUserId,
      isActive ? 'ADMIN_SERVICE_ACTIVATED' : 'ADMIN_SERVICE_DEACTIVATED',
      'VendorService',
      id,
      { previousActive: existing.isActive, isActive },
    );

    return {
      ...this.serializeService(updated),
      category: {
        ...updated.category,
        commissionRate: decimalToNumber(updated.category.commissionRate),
      },
    };
  }
}
