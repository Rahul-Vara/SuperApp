import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  BookingStatus,
  DiscountType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  ServiceApprovalStatus,
  TransactionType,
  VendorStatus,
} from '@prisma/client';
import { UserRole } from '@superapp/types';
import { buildPaginatedResult, normalizePagination } from '../../common/dto/pagination.dto';
import {
  decimalToNumber,
  minorUnitsToDecimal,
  nullableDecimalToNumber,
  toMinorUnits,
} from '../../common/utils/money.util';
import { PrismaService } from '../../prisma/prisma.module';
import { principalHasAnyRole, type AuthenticatedPrincipal } from '../auth/auth.guards';
import type {
  CartItemDto,
  CreateBookingDto,
  CreateOrderDto,
  ListBookingsQueryDto,
  ListOrdersQueryDto,
} from './dto/orders.dto';

export const ALLOWED_ORDER_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PENDING]: [OrderStatus.CONFIRMED, OrderStatus.IN_PROGRESS, OrderStatus.CANCELLED],
  [OrderStatus.CONFIRMED]: [OrderStatus.IN_PROGRESS, OrderStatus.COMPLETED, OrderStatus.CANCELLED],
  [OrderStatus.IN_PROGRESS]: [OrderStatus.COMPLETED, OrderStatus.CANCELLED],
  [OrderStatus.COMPLETED]: [],
  [OrderStatus.CANCELLED]: [],
};

export const ALLOWED_BOOKING_STATUS_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  [BookingStatus.SCHEDULED]: [BookingStatus.CONFIRMED, BookingStatus.CANCELLED],
  [BookingStatus.CONFIRMED]: [BookingStatus.COMPLETED, BookingStatus.CANCELLED],
  [BookingStatus.COMPLETED]: [],
  [BookingStatus.CANCELLED]: [],
};

const MAX_BOOKING_HORIZON_DAYS = 365;
const BOOKING_WINDOW_START_HOUR_IST = 6;
const BOOKING_WINDOW_END_HOUR_IST = 22;

function parseServiceDurationMinutes(durationLabel?: string | null): number {
  const match = durationLabel?.match(/(\d+)/);
  if (!match) return 60;
  const raw = Number(match[1]);
  if (!Number.isFinite(raw)) return 60;
  return Math.min(240, Math.max(15, raw));
}

function getIstHour(date: Date): number {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    hour12: false,
  }).format(date);
  const parsed = Number(hourStr);
  return parsed === 24 ? 0 : parsed;
}

@Injectable()
export class OrdersService {
  constructor(private readonly prisma: PrismaService) {}

  private ensureDb() {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required for order operations');
    }
  }

  private serializeProductSummary<
    T extends { price: Prisma.Decimal | number; mrp?: Prisma.Decimal | number | null },
  >(product: T) {
    return {
      ...product,
      price: decimalToNumber(product.price),
      mrp: nullableDecimalToNumber(product.mrp),
    };
  }

  private serializeOrder<
    T extends {
      subtotal: Prisma.Decimal | number;
      discountAmount: Prisma.Decimal | number;
      deliveryFee: Prisma.Decimal | number;
      totalAmount: Prisma.Decimal | number;
      items?: Array<{
        unitPrice: Prisma.Decimal | number;
        product?: { price: Prisma.Decimal | number; mrp?: Prisma.Decimal | number | null } | null;
      }>;
      payments?: Array<{ amount: Prisma.Decimal | number }>;
    },
  >(order: T) {
    return {
      ...order,
      subtotal: decimalToNumber(order.subtotal),
      discountAmount: decimalToNumber(order.discountAmount),
      deliveryFee: decimalToNumber(order.deliveryFee),
      totalAmount: decimalToNumber(order.totalAmount),
      ...(order.items
        ? {
            items: order.items.map((item) => ({
              ...item,
              unitPrice: decimalToNumber(item.unitPrice),
              ...(item.product ? { product: this.serializeProductSummary(item.product) } : {}),
            })),
          }
        : {}),
      ...(order.payments
        ? {
            payments: order.payments.map((payment) => ({
              ...payment,
              amount: decimalToNumber(payment.amount),
            })),
          }
        : {}),
    };
  }

  private serializeBooking<
    T extends {
      amount: Prisma.Decimal | number;
      vendorService?: { basePrice: Prisma.Decimal | number } | null;
      payments?: Array<{ amount: Prisma.Decimal | number }>;
    },
  >(booking: T) {
    return {
      ...booking,
      amount: decimalToNumber(booking.amount),
      ...(booking.vendorService
        ? {
            vendorService: {
              ...booking.vendorService,
              basePrice: decimalToNumber(booking.vendorService.basePrice),
            },
          }
        : {}),
      ...(booking.payments
        ? {
            payments: booking.payments.map((payment) => ({
              ...payment,
              amount: decimalToNumber(payment.amount),
            })),
          }
        : {}),
    };
  }

  private async cancelOrRefundPaymentsTx(
    tx: Prisma.TransactionClient,
    payments: Array<{
      id: string;
      status: PaymentStatus;
      amount: Prisma.Decimal;
      userId: string;
    }>,
    vendorId: string,
  ): Promise<{ refundedCount: number; cancelledIntentsCount: number }> {
    const now = new Date();
    let refundedCount = 0;
    let cancelledIntentsCount = 0;

    for (const payment of payments) {
      if (payment.status === PaymentStatus.PENDING_GATEWAY) {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: PaymentStatus.CANCELLED, cancelledAt: now },
        });
        await tx.transaction.updateMany({
          where: { paymentId: payment.id },
          data: { status: PaymentStatus.CANCELLED },
        });
        cancelledIntentsCount += 1;
      } else if (
        payment.status === PaymentStatus.CAPTURED ||
        payment.status === PaymentStatus.AUTHORIZED
      ) {
        await tx.payment.update({
          where: { id: payment.id },
          data: { status: PaymentStatus.REFUNDED },
        });
        const tmpRef = `TXN-RF-${randomUUID()}`;
        const refundTx = await tx.transaction.create({
          data: {
            referenceCode: tmpRef,
            paymentId: payment.id,
            userId: payment.userId,
            vendorId,
            type: TransactionType.REFUND,
            amount: payment.amount,
            commissionAmount: 0,
            netAmount: payment.amount,
            status: PaymentStatus.REFUNDED,
          },
        });
        const referenceCode = `TXN-${100000 + refundTx.sequenceNo}`;
        await tx.transaction.update({
          where: { id: refundTx.id },
          data: { referenceCode },
        });
        refundedCount += 1;
      }
    }

    return { refundedCount, cancelledIntentsCount };
  }

  async getMyCart(userId: string) {
    this.ensureDb();
    const cart = await this.prisma.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
      include: {
        items: {
          include: {
            product: {
              include: {
                vendor: { select: { id: true, businessName: true, status: true, isVerified: true } },
              },
            },
          },
        },
      },
    });
    return {
      ...cart,
      items: cart.items.map((item) => ({
        ...item,
        product: this.serializeProductSummary(item.product),
      })),
    };
  }

  async upsertCartItem(userId: string, dto: CartItemDto) {
    this.ensureDb();
    const cart = await this.getMyCart(userId);
    if (dto.quantity <= 0) {
      await this.prisma.cartItem.deleteMany({
        where: { cartId: cart.id, productId: dto.productId },
      });
      return { removed: true, productId: dto.productId };
    }

    const product = await this.prisma.product.findUnique({
      where: { id: dto.productId },
      include: { vendor: true },
    });
    if (
      !product ||
      !product.isActive ||
      !product.vendor.isVerified ||
      product.vendor.status !== VendorStatus.APPROVED
    ) {
      throw new NotFoundException('Product not found or currently unavailable');
    }

    if (product.stock <= 0 || dto.quantity > product.stock) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'CART_QUANTITY_EXCEEDS_STOCK',
        message: `Requested quantity (${dto.quantity}) exceeds available stock (${product.stock}) for '${product.name}'`,
      });
    }

    const updated = await this.prisma.cartItem.upsert({
      where: { cartId_productId: { cartId: cart.id, productId: dto.productId } },
      update: { quantity: dto.quantity },
      create: { cartId: cart.id, productId: dto.productId, quantity: dto.quantity },
      include: {
        product: {
          include: {
            vendor: { select: { id: true, businessName: true, status: true, isVerified: true } },
          },
        },
      },
    });
    return {
      ...updated,
      product: this.serializeProductSummary(updated.product),
    };
  }

  async clearMyCart(userId: string) {
    this.ensureDb();
    const cart = await this.getMyCart(userId);
    await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    return { cleared: true };
  }

  async listOrders(principal: AuthenticatedPrincipal, query?: ListOrdersQueryDto) {
    this.ensureDb();
    const { page, limit, skip, sortOrder } = normalizePagination(query);

    let where: Prisma.OrderWhereInput;
    if (principalHasAnyRole(principal, [UserRole.ADMIN, UserRole.SUPER_ADMIN])) {
      where = {
        ...(query?.status ? { status: query.status } : {}),
      };
    } else if (principalHasAnyRole(principal, [UserRole.VENDOR])) {
      const vendor = await this.prisma.vendor.findUnique({ where: { userId: principal.userId } });
      if (!vendor) {
        return buildPaginatedResult([], 0, page, limit);
      }
      where = {
        vendorId: vendor.id,
        ...(query?.status ? { status: query.status } : {}),
      };
    } else {
      where = {
        customerId: principal.userId,
        ...(query?.status ? { status: query.status } : {}),
      };
    }

    const [total, orders] = await Promise.all([
      this.prisma.order.count({ where }),
      this.prisma.order.findMany({
        where,
        include: {
          items: { include: { product: true } },
          vendor: true,
          customer: { select: { id: true, name: true, email: true } },
          payments: { orderBy: { createdAt: 'desc' }, take: 3 },
        },
        orderBy: { createdAt: sortOrder },
        skip,
        take: limit,
      }),
    ]);

    return buildPaginatedResult(
      orders.map((o) => this.serializeOrder(o)),
      total,
      page,
      limit,
    );
  }

  async createOrder(customerId: string, dto: CreateOrderDto) {
    this.ensureDb();
    if (!dto.items.length) throw new BadRequestException('Order requires at least one item');

    const vendor = await this.prisma.vendor.findUnique({ where: { id: dto.vendorId } });
    if (!vendor || !vendor.isVerified || vendor.status !== 'APPROVED') {
      throw new BadRequestException('Selected vendor is not approved to accept orders');
    }

    const mergedQuantities = new Map<string, number>();
    for (const item of dto.items) {
      if (item.quantity <= 0) {
        throw new BadRequestException('Order item quantity must be at least 1');
      }
      mergedQuantities.set(
        item.productId,
        (mergedQuantities.get(item.productId) ?? 0) + item.quantity,
      );
    }

    const sortedEntries = Array.from(mergedQuantities.entries()).sort(([a], [b]) =>
      a.localeCompare(b),
    );
    const productIds = sortedEntries.map(([id]) => id);
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds }, vendorId: dto.vendorId, isActive: true },
    });
    if (products.length !== productIds.length) {
      throw new BadRequestException('One or more items do not belong to the selected vendor');
    }

    const productMap = new Map(products.map((p) => [p.id, p]));
    const pricePaiseMap = new Map(products.map((p) => [p.id, toMinorUnits(p.price)]));
    let subtotalPaise = 0;
    for (const [productId, quantity] of sortedEntries) {
      const prod = productMap.get(productId);
      if (!prod || prod.stock < quantity) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'INSUFFICIENT_STOCK',
          message: `Insufficient stock for '${prod?.name ?? productId}': available ${prod?.stock ?? 0}, requested ${quantity}`,
        });
      }
      subtotalPaise += (pricePaiseMap.get(productId) ?? 0) * quantity;
    }

    let discountPaise = 0;
    const cleanCoupon = dto.couponCode?.trim().toUpperCase() || null;
    const deliveryPaise = 1500; // ₹15.00 exact minor units
    const paymentMethod = dto.paymentMethod ?? PaymentMethod.UPI;

    const createdOrder = await this.prisma.$transaction(async (tx) => {
      let lockedCouponId: string | null = null;
      if (cleanCoupon) {
        await tx.$queryRaw`SELECT id FROM "Coupon" WHERE code = ${cleanCoupon} FOR UPDATE`;
        const coupon = await tx.coupon.findUnique({ where: { code: cleanCoupon } });
        if (!coupon || !coupon.isActive || coupon.validUntil < new Date()) {
          throw new BadRequestException(`Coupon '${cleanCoupon}' is invalid or expired`);
        }

        if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
          throw new BadRequestException({
            statusCode: 400,
            code: 'COUPON_USAGE_LIMIT_REACHED',
            message: `Coupon '${cleanCoupon}' has reached its maximum usage limit`,
          });
        }

        const userRedemptions = await tx.couponRedemption.count({
          where: { couponId: coupon.id, userId: customerId },
        });
        if (userRedemptions >= coupon.maxUsesPerUser) {
          throw new BadRequestException({
            statusCode: 400,
            code: 'COUPON_USER_LIMIT_REACHED',
            message: `Coupon '${cleanCoupon}' can only be used ${coupon.maxUsesPerUser} time(s) per account`,
          });
        }

        const minOrderPaise = toMinorUnits(coupon.minOrderAmount);
        if (subtotalPaise < minOrderPaise) {
          throw new BadRequestException(
            `Minimum order subtotal of ₹${decimalToNumber(coupon.minOrderAmount)} required for '${cleanCoupon}'`,
          );
        }

        if (coupon.discountType === DiscountType.PERCENT) {
          const bps = Math.round(decimalToNumber(coupon.discountValue, 2) * 100);
          discountPaise = Math.round((subtotalPaise * bps) / 10000);
        } else {
          discountPaise = toMinorUnits(coupon.discountValue);
        }
        if (coupon.maxDiscount !== null) {
          discountPaise = Math.min(discountPaise, toMinorUnits(coupon.maxDiscount));
        }
        discountPaise = Math.min(discountPaise, subtotalPaise);

        await tx.coupon.update({
          where: { id: coupon.id },
          data: { usedCount: { increment: 1 } },
        });
        lockedCouponId = coupon.id;
      }

      const totalPaise = Math.max(0, subtotalPaise - discountPaise + deliveryPaise);

      for (const [productId, quantity] of sortedEntries) {
        const decremented = await tx.product.updateMany({
          where: {
            id: productId,
            vendorId: dto.vendorId,
            isActive: true,
            stock: { gte: quantity },
          },
          data: {
            stock: { decrement: quantity },
          },
        });

        if (decremented.count !== 1) {
          const latest = await tx.product.findUnique({ where: { id: productId } });
          throw new BadRequestException({
            statusCode: 400,
            code: 'INSUFFICIENT_STOCK',
            message: `Insufficient stock for '${latest?.name ?? productId}': available ${latest?.stock ?? 0}, requested ${quantity}`,
          });
        }
      }

      const placeholderNumber = `ORD-TMP-${randomUUID()}`;
      const created = await tx.order.create({
        data: {
          orderNumber: placeholderNumber,
          customerId,
          vendorId: dto.vendorId,
          couponCode: cleanCoupon,
          paymentMethod,
          subtotal: minorUnitsToDecimal(subtotalPaise),
          discountAmount: minorUnitsToDecimal(discountPaise),
          deliveryFee: minorUnitsToDecimal(deliveryPaise),
          totalAmount: minorUnitsToDecimal(totalPaise),
          items: {
            create: sortedEntries.map(([productId, quantity]) => ({
              productId,
              quantity,
              unitPrice: minorUnitsToDecimal(pricePaiseMap.get(productId) ?? 0),
            })),
          },
        },
        include: { items: true },
      });

      const orderNumber = `ORD-${100000 + created.sequenceNo}`;
      const updated = await tx.order.update({
        where: { id: created.id },
        data: { orderNumber },
        include: { items: { include: { product: true } }, vendor: true },
      });

      if (lockedCouponId) {
        await tx.couponRedemption.create({
          data: {
            couponId: lockedCouponId,
            userId: customerId,
            orderId: updated.id,
          },
        });
      }

      await tx.cartItem.deleteMany({
        where: {
          cart: { userId: customerId },
          productId: { in: productIds },
        },
      });

      await tx.trackingEvent.create({
        data: {
          orderId: updated.id,
          referenceCode: orderNumber,
          stepKey: OrderStatus.PENDING,
          title: 'Order placed',
          description:
            paymentMethod === PaymentMethod.COD
              ? `Cash on delivery order ${orderNumber} placed — collect payment upon delivery.`
              : `Order ${orderNumber} received and awaiting confirmation.`,
          locationLabel: 'Customer Checkout',
        },
      });

      return updated;
    });

    return this.serializeOrder(createdOrder);
  }

  private async applyOrderCancellationEffectsTx(
    tx: Prisma.TransactionClient,
    existing: {
      id: string;
      orderNumber: string;
      customerId: string;
      vendorId: string;
      couponCode: string | null;
      items: Array<{ productId: string; quantity: number }>;
      payments: Array<{
        id: string;
        status: PaymentStatus;
        amount: Prisma.Decimal;
        userId: string;
      }>;
    },
    actorId: string,
    cancelledByCustomer: boolean,
  ) {
    for (const item of existing.items) {
      await tx.product.updateMany({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }

    if (existing.couponCode) {
      const deleted = await tx.couponRedemption.deleteMany({
        where: { orderId: existing.id },
      });
      if (deleted.count > 0) {
        await tx.coupon.updateMany({
          where: { code: existing.couponCode, usedCount: { gt: 0 } },
          data: { usedCount: { decrement: deleted.count } },
        });
      }
    }

    const { refundedCount } = await this.cancelOrRefundPaymentsTx(
      tx,
      existing.payments,
      existing.vendorId,
    );

    const who = cancelledByCustomer ? 'customer' : 'partner/admin';
    await tx.trackingEvent.create({
      data: {
        orderId: existing.id,
        referenceCode: existing.orderNumber,
        stepKey: OrderStatus.CANCELLED,
        title: `Order cancelled by ${who}`,
        description:
          refundedCount > 0
            ? `Order cancelled by ${who}; refund initiated cleanly to original payment rail.`
            : `Order cancelled by ${who}.`,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId,
        action: cancelledByCustomer ? 'ORDER_CANCELLED_BY_CUSTOMER' : 'ORDER_STATUS_CANCELLED',
        entityType: 'Order',
        entityId: existing.id,
        metadata: { refundedCount },
      },
    });
  }

  async cancelMyOrder(id: string, customerId: string) {
    this.ensureDb();

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${id} FOR UPDATE`;
      const existing = await tx.order.findUnique({
        where: { id },
        include: { items: true, payments: true },
      });
      if (!existing) {
        throw new NotFoundException('Order not found');
      }
      if (existing.customerId !== customerId) {
        throw new ForbiddenException('You do not own this order');
      }
      if (existing.status !== OrderStatus.PENDING && existing.status !== OrderStatus.CONFIRMED) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'ORDER_CANNOT_BE_CANCELLED',
          message: `Orders in '${existing.status}' status can no longer be cancelled by customer`,
        });
      }

      await tx.order.update({
        where: { id },
        data: { status: OrderStatus.CANCELLED },
      });
      await this.applyOrderCancellationEffectsTx(tx, existing, customerId, true);
      return tx.order.findUniqueOrThrow({
        where: { id },
        include: { items: { include: { product: true } }, vendor: true, payments: true },
      });
    });

    return this.serializeOrder(updated);
  }

  async updateOrderStatus(
    id: string,
    status: OrderStatus,
    principal: AuthenticatedPrincipal,
  ) {
    this.ensureDb();
    const isAdmin = principalHasAnyRole(principal, [UserRole.ADMIN, UserRole.SUPER_ADMIN]);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${id} FOR UPDATE`;
      const existing = await tx.order.findUnique({
        where: { id },
        include: { vendor: true, items: true, payments: true },
      });
      if (!existing) {
        throw new NotFoundException('Order not found');
      }
      if (!isAdmin && existing.vendor.userId !== principal.userId) {
        throw new ForbiddenException('You do not own this order');
      }

      const allowedNext = ALLOWED_ORDER_STATUS_TRANSITIONS[existing.status] ?? [];
      if (!allowedNext.includes(status)) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'INVALID_ORDER_STATUS_TRANSITION',
          message: `Cannot transition order '${existing.orderNumber}' from '${existing.status}' to '${status}'`,
        });
      }

      const saved = await tx.order.update({
        where: { id },
        data: { status },
      });

      if (status === OrderStatus.CANCELLED) {
        await this.applyOrderCancellationEffectsTx(tx, existing, principal.userId, false);
      } else {
        await tx.trackingEvent.create({
          data: {
            orderId: saved.id,
            referenceCode: saved.orderNumber,
            stepKey: status,
            title: `Order ${status.toLowerCase().replace(/_/g, ' ')}`,
            description: `Status updated to ${status}.`,
          },
        });
      }

      return tx.order.findUniqueOrThrow({
        where: { id },
        include: { items: { include: { product: true } }, vendor: true, payments: true },
      });
    });

    return this.serializeOrder(updated);
  }

  async listBookings(principal: AuthenticatedPrincipal, query?: ListBookingsQueryDto) {
    this.ensureDb();
    const { page, limit, skip, sortOrder } = normalizePagination(query);

    let where: Prisma.BookingWhereInput;
    if (principalHasAnyRole(principal, [UserRole.ADMIN, UserRole.SUPER_ADMIN])) {
      where = {
        ...(query?.status ? { status: query.status } : {}),
      };
    } else if (principalHasAnyRole(principal, [UserRole.VENDOR])) {
      const vendor = await this.prisma.vendor.findUnique({ where: { userId: principal.userId } });
      if (!vendor) {
        return buildPaginatedResult([], 0, page, limit);
      }
      where = {
        vendorId: vendor.id,
        ...(query?.status ? { status: query.status } : {}),
      };
    } else {
      where = {
        customerId: principal.userId,
        ...(query?.status ? { status: query.status } : {}),
      };
    }

    const [total, bookings] = await Promise.all([
      this.prisma.booking.count({ where }),
      this.prisma.booking.findMany({
        where,
        include: {
          vendorService: true,
          vendor: true,
          customer: { select: { id: true, name: true, email: true } },
          payments: { orderBy: { createdAt: 'desc' }, take: 3 },
        },
        orderBy: { createdAt: sortOrder },
        skip,
        take: limit,
      }),
    ]);

    return buildPaginatedResult(
      bookings.map((b) => this.serializeBooking(b)),
      total,
      page,
      limit,
    );
  }

  async createBooking(customerId: string, dto: CreateBookingDto) {
    this.ensureDb();

    const scheduledDate = new Date(dto.scheduledAt);
    if (Number.isNaN(scheduledDate.getTime())) {
      throw new BadRequestException('Invalid scheduledAt timestamp');
    }
    const nowMs = Date.now();
    if (scheduledDate.getTime() <= nowMs) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'BOOKING_DATE_IN_THE_PAST',
        message: 'Booking scheduledAt date/time must be in the future',
      });
    }

    const maxHorizonMs = nowMs + MAX_BOOKING_HORIZON_DAYS * 24 * 60 * 60 * 1000;
    if (scheduledDate.getTime() > maxHorizonMs) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'BOOKING_TOO_FAR_IN_FUTURE',
        message: `Bookings can only be scheduled within the next ${MAX_BOOKING_HORIZON_DAYS} days`,
      });
    }

    const istHour = getIstHour(scheduledDate);
    if (istHour < BOOKING_WINDOW_START_HOUR_IST || istHour >= BOOKING_WINDOW_END_HOUR_IST) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'OUTSIDE_SERVICE_HOURS',
        message: `Service bookings are only available between ${BOOKING_WINDOW_START_HOUR_IST}:00 and ${BOOKING_WINDOW_END_HOUR_IST}:00 IST`,
      });
    }

    const service = await this.prisma.vendorService.findUnique({
      where: { id: dto.vendorServiceId },
      include: { vendor: true },
    });
    if (
      !service ||
      !service.isActive ||
      service.approvalStatus !== ServiceApprovalStatus.APPROVED ||
      !service.vendor.isVerified ||
      service.vendor.status !== VendorStatus.APPROVED
    ) {
      throw new NotFoundException('Service offering not found or vendor is not approved');
    }

    const svcStartHour = service.slotStartHour ?? BOOKING_WINDOW_START_HOUR_IST;
    const svcEndHour = service.slotEndHour ?? BOOKING_WINDOW_END_HOUR_IST;
    if (istHour < svcStartHour || istHour >= svcEndHour) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'OUTSIDE_SERVICE_AVAILABILITY_HOURS',
        message: `This service accepts bookings between ${svcStartHour}:00 and ${svcEndHour}:00 IST`,
      });
    }

    const istDay = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
    })
      .format(scheduledDate)
      .toUpperCase()
      .slice(0, 3);
    if (
      Array.isArray(service.availabilityDays) &&
      service.availabilityDays.length > 0 &&
      !service.availabilityDays.includes(istDay)
    ) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'SERVICE_UNAVAILABLE_ON_DAY',
        message: `This service is not available on ${istDay}`,
      });
    }

    const durationMinutes = parseServiceDurationMinutes(service.durationLabel);
    const slotStartMs = scheduledDate.getTime();
    const slotEndMs = slotStartMs + durationMinutes * 60_000;
    const searchFrom = new Date(slotStartMs - 4 * 60 * 60_000);
    const searchUntil = new Date(slotEndMs + 4 * 60 * 60_000);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "VendorService" WHERE id = ${service.id} FOR UPDATE`;

      const nearbyBookings = await tx.booking.findMany({
        where: {
          vendorServiceId: service.id,
          status: { in: [BookingStatus.SCHEDULED, BookingStatus.CONFIRMED] },
          scheduledAt: { gte: searchFrom, lte: searchUntil },
        },
        select: { id: true, bookingCode: true, scheduledAt: true, durationMinutes: true },
      });

      const conflict = nearbyBookings.find((b) => {
        const bStart = b.scheduledAt.getTime();
        const bEnd = bStart + (b.durationMinutes || 60) * 60_000;
        return bStart < slotEndMs && bEnd > slotStartMs;
      });
      if (conflict) {
        throw new ConflictException({
          statusCode: 409,
          code: 'BOOKING_SLOT_CONFLICT',
          message: `Requested slot overlaps with an existing booking (${conflict.bookingCode})`,
        });
      }

      const placeholderCode = `BK-TMP-${randomUUID()}`;
      const created = await tx.booking.create({
        data: {
          bookingCode: placeholderCode,
          customerId,
          vendorId: service.vendorId,
          vendorServiceId: service.id,
          scheduledAt: scheduledDate,
          durationMinutes,
          amount: service.basePrice,
          notes: dto.notes,
        },
      });

      const bookingCode = `BK-${100000 + created.sequenceNo}`;
      const saved = await tx.booking.update({
        where: { id: created.id },
        data: { bookingCode },
        include: { vendorService: true, vendor: true },
      });

      await tx.trackingEvent.create({
        data: {
          bookingId: saved.id,
          referenceCode: bookingCode,
          stepKey: 'SCHEDULED',
          title: `Booking scheduled for ${service.name}`,
          description: `Scheduled at ${scheduledDate.toLocaleString()}`,
        },
      });

      await tx.notification.createMany({
        data: [
          {
            userId: service.vendor.userId,
            title: `New Booking ${bookingCode}`,
            body: `Customer booked ${service.name} for ${scheduledDate.toISOString()}.`,
          },
          {
            userId: customerId,
            title: `Booking ${bookingCode} Scheduled`,
            body: `Your booking for ${service.name} with ${service.vendor.businessName} is scheduled.`,
          },
        ],
      });

      return saved;
    });

    return this.serializeBooking(updated);
  }

  async updateBookingStatus(
    id: string,
    status: BookingStatus,
    principal: AuthenticatedPrincipal,
  ) {
    this.ensureDb();
    const isAdmin = principalHasAnyRole(principal, [UserRole.ADMIN, UserRole.SUPER_ADMIN]);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Booking" WHERE id = ${id} FOR UPDATE`;
      const existing = await tx.booking.findUnique({
        where: { id },
        include: { vendor: true, vendorService: true, payments: true },
      });
      if (!existing) {
        throw new NotFoundException('Booking not found');
      }
      if (!isAdmin && existing.vendor.userId !== principal.userId) {
        throw new ForbiddenException('You do not own this booking');
      }

      const allowedNext = ALLOWED_BOOKING_STATUS_TRANSITIONS[existing.status] ?? [];
      if (!allowedNext.includes(status)) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'INVALID_BOOKING_STATUS_TRANSITION',
          message: `Cannot transition booking '${existing.bookingCode}' from '${existing.status}' to '${status}'`,
        });
      }

      await tx.booking.update({ where: { id }, data: { status } });

      let refundNotice = '';
      if (status === BookingStatus.CANCELLED) {
        const { refundedCount } = await this.cancelOrRefundPaymentsTx(
          tx,
          existing.payments,
          existing.vendorId,
        );
        if (refundedCount > 0) refundNotice = ' Payment refund initiated.';
      }

      await tx.trackingEvent.create({
        data: {
          bookingId: existing.id,
          referenceCode: existing.bookingCode,
          stepKey: status,
          title: `Booking ${status.toLowerCase()}`,
          description: `Booking status updated to ${status}.${refundNotice}`,
        },
      });

      await tx.notification.create({
        data: {
          userId: existing.customerId,
          title: `Booking ${existing.bookingCode} ${status}`,
          body: `Your booking for ${existing.vendorService.name} is now ${status}.${refundNotice}`,
        },
      });

      return tx.booking.findUniqueOrThrow({
        where: { id },
        include: { vendorService: true, vendor: true, payments: true },
      });
    });

    return this.serializeBooking(updated);
  }

  async cancelMyBooking(id: string, customerId: string) {
    this.ensureDb();

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Booking" WHERE id = ${id} FOR UPDATE`;
      const existing = await tx.booking.findUnique({
        where: { id },
        include: { vendorService: true, vendor: true, payments: true },
      });
      if (!existing) {
        throw new NotFoundException('Booking not found');
      }
      if (existing.customerId !== customerId) {
        throw new ForbiddenException('You do not own this booking');
      }
      if (
        existing.status !== BookingStatus.SCHEDULED &&
        existing.status !== BookingStatus.CONFIRMED
      ) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'BOOKING_CANNOT_BE_CANCELLED',
          message: `Bookings in '${existing.status}' status can no longer be cancelled`,
        });
      }

      await tx.booking.update({ where: { id }, data: { status: BookingStatus.CANCELLED } });

      const { refundedCount } = await this.cancelOrRefundPaymentsTx(
        tx,
        existing.payments,
        existing.vendorId,
      );

      await tx.trackingEvent.create({
        data: {
          bookingId: existing.id,
          referenceCode: existing.bookingCode,
          stepKey: BookingStatus.CANCELLED,
          title: 'Booking cancelled by customer',
          description:
            refundedCount > 0
              ? 'Customer cancelled booking; refund initiated.'
              : 'Customer cancelled booking.',
        },
      });

      await tx.notification.create({
        data: {
          userId: existing.vendor.userId,
          title: `Booking ${existing.bookingCode} Cancelled`,
          body: `Customer cancelled booking for ${existing.vendorService.name}.`,
        },
      });

      return tx.booking.findUniqueOrThrow({
        where: { id },
        include: { vendorService: true, vendor: true, payments: true },
      });
    });

    return this.serializeBooking(updated);
  }

  async listAdminBookings(query?: {
    status?: BookingStatus;
    vendorId?: string;
    q?: string;
    page?: number;
    limit?: number;
  }) {
    this.ensureDb();
    const { page, limit, skip } = normalizePagination(query);
    const q = query?.q?.trim();
    const where: Prisma.BookingWhereInput = {
      ...(query?.status ? { status: query.status } : {}),
      ...(query?.vendorId ? { vendorId: query.vendorId } : {}),
      ...(q
        ? {
            OR: [
              { bookingCode: { contains: q, mode: 'insensitive' } },
              { customer: { name: { contains: q, mode: 'insensitive' } } },
              { vendor: { businessName: { contains: q, mode: 'insensitive' } } },
              { vendorService: { name: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      this.prisma.booking.count({ where }),
      this.prisma.booking.findMany({
        where,
        include: {
          vendorService: true,
          vendor: { select: { id: true, businessName: true, city: true } },
          customer: { select: { id: true, name: true, email: true } },
          payments: true,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    return buildPaginatedResult(items.map((b) => this.serializeBooking(b)), total, page, limit);
  }
}
