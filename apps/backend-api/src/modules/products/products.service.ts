import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { type Prisma, VendorStatus } from '@prisma/client';
import {
  decimalToNumber,
  nullableDecimalToNumber,
  toDecimal,
} from '../../common/utils/money.util';
import { PrismaService } from '../../prisma/prisma.module';
import type { CreateProductDto, UpdateProductDto } from './dto/products.dto';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  private serializeProduct<
    T extends { price: Prisma.Decimal | number; mrp?: Prisma.Decimal | number | null },
  >(product: T) {
    return {
      ...product,
      price: decimalToNumber(product.price),
      mrp: nullableDecimalToNumber(product.mrp),
    };
  }

  async listProducts(categorySlug?: string) {
    if (!this.prisma.isConnected) {
      return {
        source: 'foundation-preview',
        items: [
          {
            id: 'prd-preview-1',
            sku: 'GRC-1042',
            name: 'Farm Harvest Organic Veg Basket',
            price: 299,
            mrp: 399,
            unit: '5 kg pack',
            stock: 42,
            categorySlug: 'grocery',
          },
        ],
      };
    }

    const items = await this.prisma.product.findMany({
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
      items: items.map((p) => ({
        ...this.serializeProduct(p),
        category: {
          ...p.category,
          commissionRate: decimalToNumber(p.category.commissionRate),
        },
      })),
    };
  }

  async getProductById(id: string) {
    if (!this.prisma.isConnected) {
      throw new NotFoundException('Product not found');
    }

    const product = await this.prisma.product.findFirst({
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
    if (!product) {
      throw new NotFoundException('Product not found or currently unavailable');
    }

    return {
      ...this.serializeProduct(product),
      category: {
        ...product.category,
        commissionRate: decimalToNumber(product.category.commissionRate),
      },
    };
  }

  async listMine(userId: string) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to view vendor catalog');
    }
    const vendor = await this.prisma.vendor.findUnique({ where: { userId } });
    if (!vendor) throw new NotFoundException('Vendor profile not found');

    const items = await this.prisma.product.findMany({
      where: { vendorId: vendor.id },
      include: { category: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return items.map((p) => ({
      ...this.serializeProduct(p),
      category: {
        ...p.category,
        commissionRate: decimalToNumber(p.category.commissionRate),
      },
    }));
  }

  async createForVendor(userId: string, dto: CreateProductDto) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to create products');
    }

    const vendor = await this.prisma.vendor.findUnique({ where: { userId } });
    if (!vendor) throw new NotFoundException('Vendor profile not found');

    const category = await this.prisma.category.findUnique({ where: { slug: dto.categorySlug } });
    if (!category) throw new NotFoundException(`Category '${dto.categorySlug}' not found`);

    const created = await this.prisma.product.create({
      data: {
        vendorId: vendor.id,
        categoryId: category.id,
        sku: dto.sku,
        name: dto.name,
        description: dto.description,
        price: toDecimal(dto.price),
        mrp: dto.mrp !== undefined ? toDecimal(dto.mrp) : undefined,
        unit: dto.unit ?? '1 Unit',
        stock: dto.stock,
      },
    });
    return this.serializeProduct(created);
  }

  async updateProduct(id: string, userId: string, dto: UpdateProductDto) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to update products');
    }
    const vendor = await this.prisma.vendor.findUnique({ where: { userId } });
    if (!vendor) throw new NotFoundException('Vendor profile not found');

    const existing = await this.prisma.product.findFirst({ where: { id, vendorId: vendor.id } });
    if (!existing) throw new NotFoundException('Product not found for this vendor');

    const updated = await this.prisma.product.update({
      where: { id },
      data: {
        ...(dto.price !== undefined ? { price: toDecimal(dto.price) } : {}),
        ...(dto.stock !== undefined ? { stock: dto.stock } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
    return this.serializeProduct(updated);
  }
}
