import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { DiscountType, Prisma } from '@prisma/client';
import {
  decimalToNumber,
  minorUnitsToNumber,
  nullableDecimalToNumber,
  toDecimal,
  toMinorUnits,
} from '../../common/utils/money.util';
import { PrismaService } from '../../prisma/prisma.module';
import type { CreatePublicCouponDto, ValidateCouponDto } from './dto/coupons.dto';

const FOUNDATION_COUPONS = [
  {
    id: 'cpn-welcome15',
    code: 'WELCOME15',
    title: '15% off on your SuperApp basket',
    description: 'Applicable across food, grocery, and marketplace checkout above ₹199.',
    discountType: DiscountType.PERCENT,
    discountValue: 15,
    maxDiscount: 120,
    minOrderAmount: 199,
    categorySlug: null,
    validUntil: '2027-12-31T23:59:59.000Z',
    usageLimit: null as number | null,
    usedCount: 0,
    maxUsesPerUser: 1,
    isActive: true,
  },
  {
    id: 'cpn-fresh50',
    code: 'FRESH50',
    title: 'Flat ₹50 off on quick essentials',
    description: 'Instant ₹50 savings on grocery orders ₹299 and above.',
    discountType: DiscountType.FLAT,
    discountValue: 50,
    maxDiscount: 50,
    minOrderAmount: 299,
    categorySlug: 'grocery',
    validUntil: '2027-12-31T23:59:59.000Z',
    usageLimit: null as number | null,
    usedCount: 0,
    maxUsesPerUser: 1,
    isActive: true,
  },
  {
    id: 'cpn-care100',
    code: 'CARE100',
    title: '₹100 off on home care & diagnostics',
    description: 'Valid on bookings ₹699+.',
    discountType: DiscountType.FLAT,
    discountValue: 100,
    maxDiscount: 100,
    minOrderAmount: 699,
    categorySlug: null,
    validUntil: '2027-12-31T23:59:59.000Z',
    usageLimit: null as number | null,
    usedCount: 0,
    maxUsesPerUser: 1,
    isActive: true,
  },
];

@Injectable()
export class CouponsService {
  constructor(private readonly prisma: PrismaService) {}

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

  async listActiveCoupons() {
    if (!this.prisma.isConnected) {
      return {
        source: 'foundation-config' as const,
        items: FOUNDATION_COUPONS,
      };
    }

    const dbCoupons = await this.prisma.coupon.findMany({
      where: {
        isActive: true,
        validUntil: { gte: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      source: 'database' as const,
      items: dbCoupons.map((c) => this.serializeCoupon(c)),
    };
  }

  async validateCoupon(dto: ValidateCouponDto, userId?: string) {
    const code = dto.code.trim().toUpperCase();
    const { items } = await this.listActiveCoupons();
    const coupon = items.find((c) => c.code === code);
    const subtotalPaise = toMinorUnits(dto.subtotal);

    if (!coupon) {
      return {
        valid: false,
        code,
        discountAmount: 0,
        finalTotal: minorUnitsToNumber(subtotalPaise),
        reason: `Promo code '${code}' is not active or recognized.`,
      };
    }

    if (coupon.usageLimit != null && (coupon.usedCount ?? 0) >= coupon.usageLimit) {
      return {
        valid: false,
        code,
        discountAmount: 0,
        finalTotal: minorUnitsToNumber(subtotalPaise),
        reason: `Promo code '${code}' has reached its maximum usage limit.`,
      };
    }

    if (userId && this.prisma.isConnected) {
      const userRedemptions = await this.prisma.couponRedemption.count({
        where: { couponId: coupon.id, userId },
      });
      const perUserLimit = coupon.maxUsesPerUser ?? 1;
      if (userRedemptions >= perUserLimit) {
        return {
          valid: false,
          code,
          discountAmount: 0,
          finalTotal: minorUnitsToNumber(subtotalPaise),
          reason: `You have already reached the per-user redemption limit (${perUserLimit}) for '${code}'.`,
        };
      }
    }

    const minOrderPaise = toMinorUnits(coupon.minOrderAmount);
    if (subtotalPaise < minOrderPaise) {
      return {
        valid: false,
        code,
        discountAmount: 0,
        finalTotal: minorUnitsToNumber(subtotalPaise),
        reason: `Minimum order of ₹${decimalToNumber(coupon.minOrderAmount)} required for ${code}.`,
      };
    }

    let discountPaise = 0;
    if (coupon.discountType === DiscountType.PERCENT) {
      const bps = Math.round(decimalToNumber(coupon.discountValue, 2) * 100);
      discountPaise = Math.round((subtotalPaise * bps) / 10000);
    } else {
      discountPaise = toMinorUnits(coupon.discountValue);
    }

    if (coupon.maxDiscount != null) {
      discountPaise = Math.min(discountPaise, toMinorUnits(coupon.maxDiscount));
    }
    discountPaise = Math.min(discountPaise, subtotalPaise);

    return {
      valid: true,
      code: coupon.code,
      title: coupon.title,
      discountAmount: minorUnitsToNumber(discountPaise),
      finalTotal: minorUnitsToNumber(Math.max(0, subtotalPaise - discountPaise)),
    };
  }

  async createCoupon(dto: CreatePublicCouponDto) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to create coupons');
    }
    const created = await this.prisma.coupon.create({
      data: {
        code: dto.code.trim().toUpperCase(),
        title: dto.title,
        description: dto.description,
        discountType: dto.discountType,
        discountValue: toDecimal(dto.discountValue),
        minOrderAmount: toDecimal(dto.minOrderAmount ?? 0),
        maxDiscount: dto.maxDiscount !== undefined ? toDecimal(dto.maxDiscount) : undefined,
        validUntil: new Date(dto.validUntil),
        usageLimit: dto.usageLimit,
        maxUsesPerUser: dto.maxUsesPerUser ?? 1,
      },
    });
    return this.serializeCoupon(created);
  }
}
