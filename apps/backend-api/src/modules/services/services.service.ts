import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { type Prisma, VendorStatus } from '@prisma/client';
import { decimalToNumber, toDecimal } from '../../common/utils/money.util';
import { PrismaService } from '../../prisma/prisma.module';
import type { CreateVendorServiceDto, UpdateVendorServiceDto } from './dto/services.dto';

@Injectable()
export class ServicesService {
  constructor(private readonly prisma: PrismaService) {}

  private serializeService<T extends { basePrice: Prisma.Decimal | number }>(srv: T) {
    return {
      ...srv,
      basePrice: decimalToNumber(srv.basePrice),
    };
  }

  async listPublic(categorySlug?: string) {
    if (!this.prisma.isConnected) {
      return {
        source: 'foundation-preview',
        items: [
          {
            id: 'vs-preview-1',
            name: 'Split AC Deep Foam Service',
            categorySlug: 'home-services',
            basePrice: 599,
            durationLabel: '60 mins',
            isActive: true,
          },
        ],
      };
    }

    const items = await this.prisma.vendorService.findMany({
      where: {
        isActive: true,
        vendor: { status: VendorStatus.APPROVED, isVerified: true },
        ...(categorySlug ? { category: { slug: categorySlug } } : {}),
      },
      include: { category: true, vendor: { select: { id: true, businessName: true, city: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return {
      source: 'database',
      items: items.map((s) => ({
        ...this.serializeService(s),
        category: {
          ...s.category,
          commissionRate: decimalToNumber(s.category.commissionRate),
        },
      })),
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
        vendor: { status: VendorStatus.APPROVED, isVerified: true },
      },
      include: {
        category: true,
        vendor: { select: { id: true, businessName: true, city: true, status: true } },
      },
    });
    if (!service) {
      throw new NotFoundException('Service offering not found or currently unavailable');
    }

    return {
      ...this.serializeService(service),
      category: {
        ...service.category,
        commissionRate: decimalToNumber(service.category.commissionRate),
      },
    };
  }

  async listMine(userId: string) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to list vendor services');
    }
    const vendor = await this.prisma.vendor.findUnique({ where: { userId } });
    if (!vendor) throw new NotFoundException('Vendor profile not found');

    const items = await this.prisma.vendorService.findMany({
      where: { vendorId: vendor.id },
      include: { category: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return items.map((s) => ({
      ...this.serializeService(s),
      category: {
        ...s.category,
        commissionRate: decimalToNumber(s.category.commissionRate),
      },
    }));
  }

  async createForVendor(userId: string, dto: CreateVendorServiceDto) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to create vendor services');
    }

    const vendor = await this.prisma.vendor.findUnique({ where: { userId } });
    if (!vendor) throw new NotFoundException('Vendor profile not found');

    const category = await this.prisma.category.findUnique({ where: { slug: dto.categorySlug } });
    if (!category) throw new NotFoundException(`Category '${dto.categorySlug}' not found`);

    const created = await this.prisma.vendorService.create({
      data: {
        vendorId: vendor.id,
        categoryId: category.id,
        name: dto.name,
        description: dto.description,
        basePrice: toDecimal(dto.basePrice),
        durationLabel: dto.durationLabel ?? '60 mins',
      },
    });
    return this.serializeService(created);
  }

  async updateService(id: string, userId: string, dto: UpdateVendorServiceDto) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to update services');
    }
    const vendor = await this.prisma.vendor.findUnique({ where: { userId } });
    if (!vendor) throw new NotFoundException('Vendor profile not found');

    const existing = await this.prisma.vendorService.findFirst({
      where: { id, vendorId: vendor.id },
    });
    if (!existing) throw new NotFoundException('Service not found for this vendor');

    const updated = await this.prisma.vendorService.update({
      where: { id },
      data: {
        ...(dto.basePrice !== undefined ? { basePrice: toDecimal(dto.basePrice) } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
    return this.serializeService(updated);
  }
}
