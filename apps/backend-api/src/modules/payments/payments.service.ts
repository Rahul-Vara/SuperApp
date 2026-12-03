import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import {
  BookingStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  TransactionType,
} from '@prisma/client';
import { UserRole } from '@superapp/types';
import { AuditService } from '../../common/audit/audit.module';
import {
  computeCommissionSplit,
  decimalToNumber,
  minorUnitsToDecimal,
  toMinorUnits,
} from '../../common/utils/money.util';
import { PrismaService } from '../../prisma/prisma.module';
import type { AuthenticatedPrincipal } from '../auth/auth.guards';
import type { CreatePaymentIntentDto, GatewayWebhookDto } from './dto/payments.dto';

function isPrismaUniqueOrSerializationConflict(error: unknown): boolean {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = String((error as { code: unknown }).code);
    return code === 'P2002' || code === 'P2034';
  }
  return false;
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  private ensureDb() {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException(
        'Database connection required for payment gateway ledger',
      );
    }
  }

  private serializePayment<
    T extends {
      amount: Prisma.Decimal | number | string;
      transactions?: Array<{
        amount: Prisma.Decimal | number | string;
        commissionAmount: Prisma.Decimal | number | string;
        netAmount: Prisma.Decimal | number | string;
      }>;
    },
  >(payment: T) {
    return {
      ...payment,
      amount: decimalToNumber(payment.amount),
      ...(payment.transactions
        ? {
            transactions: payment.transactions.map((t) => ({
              ...t,
              amount: decimalToNumber(t.amount),
              commissionAmount: decimalToNumber(t.commissionAmount),
              netAmount: decimalToNumber(t.netAmount),
            })),
          }
        : {}),
    };
  }

  /**
   * Creates a PENDING_GATEWAY payment intent strictly from persisted order/booking totals.
   * Never trusts client-supplied amounts and enforces ownership, status, idempotency,
   * and single-active-intent uniqueness.
   */
  async createGatewayIntent(
    userId: string,
    dto: CreatePaymentIntentDto,
    headerIdempotencyKey?: string,
    req?: Request,
  ) {
    this.ensureDb();

    const hasOrder = Boolean(dto.orderId?.trim());
    const hasBooking = Boolean(dto.bookingId?.trim());
    if (hasOrder === hasBooking) {
      throw new BadRequestException(
        'Provide exactly one valid target: either orderId or bookingId',
      );
    }

    if (dto.method === PaymentMethod.COD) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'COD_DOES_NOT_REQUIRE_GATEWAY',
        message: 'Cash on delivery (COD) orders do not create a payment gateway intent',
      });
    }

    const idempotencyKey =
      (headerIdempotencyKey?.trim() || dto.idempotencyKey?.trim() || '').slice(0, 128) ||
      null;

    if (idempotencyKey) {
      const existingByKey = await this.prisma.payment.findUnique({
        where: { userId_idempotencyKey: { userId, idempotencyKey } },
        include: { transactions: true },
      });
      if (existingByKey) {
        const sameTarget =
          existingByKey.orderId === (dto.orderId?.trim() || null) &&
          existingByKey.bookingId === (dto.bookingId?.trim() || null) &&
          existingByKey.method === dto.method;
        if (!sameTarget) {
          throw new ConflictException(
            'Idempotency key was already used for a different payment request',
          );
        }
        return {
          ...this.serializePayment(existingByKey),
          transactionReference: existingByKey.transactions[0]?.referenceCode ?? null,
          idempotentReplay: true,
          notice: `Returning existing payment record in status ${existingByKey.status} matched by idempotency key.`,
        };
      }
    }

    let authoritativePaise = 0;
    let vendorId: string | null = null;
    let commissionPercent: Prisma.Decimal | number = 10;
    const targetOrderId = dto.orderId?.trim() || null;
    const targetBookingId = dto.bookingId?.trim() || null;

    if (targetOrderId) {
      const order = await this.prisma.order.findUnique({
        where: { id: targetOrderId },
        include: { vendor: { include: { category: true } } },
      });
      if (!order) {
        throw new NotFoundException('Referenced order was not found');
      }
      if (order.customerId !== userId) {
        await this.auditService.logFromRequest(
          req,
          userId,
          'PAYMENT_OWNERSHIP_VIOLATION',
          'Order',
          order.id,
          { actualOwnerId: order.customerId },
        );
        throw new ForbiddenException('You are not authorized to pay for this order');
      }
      if (order.status !== OrderStatus.PENDING && order.status !== OrderStatus.CONFIRMED) {
        throw new BadRequestException(
          `Order '${order.orderNumber}' in status '${order.status}' cannot accept a payment intent`,
        );
      }
      authoritativePaise = toMinorUnits(order.totalAmount);
      vendorId = order.vendorId;
      commissionPercent =
        order.vendor.commissionOverride ?? order.vendor.category.commissionRate;
    } else if (targetBookingId) {
      const booking = await this.prisma.booking.findUnique({
        where: { id: targetBookingId },
        include: { vendor: { include: { category: true } } },
      });
      if (!booking) {
        throw new NotFoundException('Referenced booking was not found');
      }
      if (booking.customerId !== userId) {
        await this.auditService.logFromRequest(
          req,
          userId,
          'PAYMENT_OWNERSHIP_VIOLATION',
          'Booking',
          booking.id,
          { actualOwnerId: booking.customerId },
        );
        throw new ForbiddenException('You are not authorized to pay for this booking');
      }
      if (
        booking.status !== BookingStatus.SCHEDULED &&
        booking.status !== BookingStatus.CONFIRMED
      ) {
        throw new BadRequestException(
          `Booking '${booking.bookingCode}' in status '${booking.status}' cannot accept a payment intent`,
        );
      }
      authoritativePaise = toMinorUnits(booking.amount);
      vendorId = booking.vendorId;
      commissionPercent =
        booking.vendor.commissionOverride ?? booking.vendor.category.commissionRate;
    }

    if (authoritativePaise < 100) {
      throw new BadRequestException('Authoritative payable total must be at least ₹1.00');
    }

    if (dto.amount !== undefined && toMinorUnits(dto.amount) !== authoritativePaise) {
      await this.auditService.logFromRequest(
        req,
        userId,
        'PAYMENT_AMOUNT_TAMPER_ATTEMPT',
        targetOrderId ? 'Order' : 'Booking',
        targetOrderId ?? targetBookingId ?? 'unknown',
        {
          suppliedAmount: dto.amount,
          authoritativeAmount: decimalToNumber(minorUnitsToDecimal(authoritativePaise)),
        },
      );
      throw new BadRequestException(
        'Supplied payment amount does not match authoritative server total',
      );
    }

    const split = computeCommissionSplit(
      minorUnitsToDecimal(authoritativePaise),
      commissionPercent,
    );

    const ttlMinutes = Math.max(
      1,
      Number(this.configService.get<number>('PAYMENT_INTENT_EXPIRY_MINUTES') ?? 15) || 15,
    );
    const expiresAt = new Date(Date.now() + ttlMinutes * 60_000);

    try {
      const result = await this.prisma.$transaction(
        async (tx) => {
          const now = new Date();
          const expiredIntents = await tx.payment.findMany({
            where: {
              ...(targetOrderId ? { orderId: targetOrderId } : { bookingId: targetBookingId }),
              status: PaymentStatus.PENDING_GATEWAY,
              expiresAt: { lte: now },
            },
            select: { id: true },
          });
          if (expiredIntents.length > 0) {
            const expiredIds = expiredIntents.map((item) => item.id);
            await tx.payment.updateMany({
              where: { id: { in: expiredIds } },
              data: { status: PaymentStatus.FAILED, cancelledAt: now },
            });
            await tx.transaction.updateMany({
              where: { paymentId: { in: expiredIds } },
              data: { status: PaymentStatus.FAILED },
            });
          }

          const existingActive = await tx.payment.findFirst({
            where: {
              ...(targetOrderId ? { orderId: targetOrderId } : { bookingId: targetBookingId }),
              status: {
                in: [
                  PaymentStatus.PENDING_GATEWAY,
                  PaymentStatus.AUTHORIZED,
                  PaymentStatus.CAPTURED,
                ],
              },
            },
          });

          if (existingActive) {
            throw new ConflictException(
              'An active or completed payment intent already exists for this order or booking',
            );
          }

          if (targetOrderId) {
            await tx.order.update({
              where: { id: targetOrderId },
              data: { paymentMethod: dto.method },
            });
          }

          const payment = await tx.payment.create({
            data: {
              userId,
              orderId: targetOrderId,
              bookingId: targetBookingId,
              provider: 'GATEWAY_ADAPTER_REQUIRED',
              method: dto.method,
              amount: split.grossDecimal,
              status: PaymentStatus.PENDING_GATEWAY,
              idempotencyKey,
              gatewayOrderId: `intent_${randomUUID().replace(/-/g, '').slice(0, 16)}`,
              expiresAt,
            },
          });

          const tmpRef = `TXN-TMP-${randomUUID()}`;
          const txRow = await tx.transaction.create({
            data: {
              referenceCode: tmpRef,
              paymentId: payment.id,
              userId,
              vendorId,
              type: targetBookingId
                ? TransactionType.BOOKING_PAYMENT
                : TransactionType.ORDER_PAYMENT,
              amount: split.grossDecimal,
              commissionAmount: split.commissionDecimal,
              netAmount: split.netDecimal,
              status: PaymentStatus.PENDING_GATEWAY,
            },
          });

          const referenceCode = `TXN-${100000 + txRow.sequenceNo}`;
          await tx.transaction.update({
            where: { id: txRow.id },
            data: { referenceCode },
          });

          return {
            ...this.serializePayment(payment),
            commissionAmount: split.commissionNumber,
            netAmount: split.netNumber,
            transactionReference: referenceCode,
            notice:
              'Gateway intent created in PENDING_GATEWAY state using authoritative server total. Settlement occurs only upon verified gateway webhook signature confirmation.',
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );

      await this.auditService.logFromRequest(
        req,
        userId,
        'PAYMENT_INTENT_CREATED',
        'Payment',
        result.id,
        {
          orderId: targetOrderId,
          bookingId: targetBookingId,
          amount: result.amount,
          commissionAmount: split.commissionNumber,
          netAmount: split.netNumber,
          method: dto.method,
        },
      );

      return result;
    } catch (error) {
      if (isPrismaUniqueOrSerializationConflict(error)) {
        if (idempotencyKey) {
          const existing = await this.prisma.payment.findUnique({
            where: { userId_idempotencyKey: { userId, idempotencyKey } },
            include: { transactions: true },
          });
          if (existing) {
            return {
              ...this.serializePayment(existing),
              transactionReference: existing.transactions[0]?.referenceCode ?? null,
              idempotentReplay: true,
              notice: 'Returning existing payment intent matched by idempotency key.',
            };
          }
        }
        throw new ConflictException(
          'Concurrent or duplicate payment intent blocked by transaction safeguard',
        );
      }
      throw error;
    }
  }

  /**
   * Verifies HMAC-SHA256 webhook signature from authorized payment gateway before confirming or capturing payment.
   */
  async handleGatewayWebhook(
    rawBody: Buffer | undefined,
    signatureHeader: string | undefined,
    dto: GatewayWebhookDto,
    req?: Request,
  ) {
    this.ensureDb();

    const secret = this.configService.get<string>('PAYMENT_WEBHOOK_SECRET');
    if (!secret) {
      throw new ServiceUnavailableException(
        'PAYMENT_WEBHOOK_SECRET is not configured on server; webhook settlement disabled',
      );
    }

    if (!signatureHeader || !rawBody || rawBody.length === 0) {
      await this.auditService.logFromRequest(
        req,
        null,
        'PAYMENT_WEBHOOK_MISSING_SIGNATURE',
        'Payment',
        dto.gatewayOrderId ?? 'unknown',
      );
      throw new UnauthorizedException('Missing gateway webhook signature or raw payload');
    }

    const providedHex = signatureHeader.replace(/^sha256=/i, '').trim().toLowerCase();
    const expectedHex = createHmac('sha256', secret).update(rawBody).digest('hex');
    const providedBuf = Buffer.from(providedHex, 'hex');
    const expectedBuf = Buffer.from(expectedHex, 'hex');

    if (
      providedBuf.length === 0 ||
      providedBuf.length !== expectedBuf.length ||
      !timingSafeEqual(providedBuf, expectedBuf)
    ) {
      await this.auditService.logFromRequest(
        req,
        null,
        'PAYMENT_WEBHOOK_INVALID_SIGNATURE',
        'Payment',
        dto.gatewayOrderId,
        { eventId: dto.eventId },
      );
      throw new UnauthorizedException('Invalid gateway webhook signature');
    }

    const duplicateEvent = await this.prisma.payment.findUnique({
      where: { gatewayEventId: dto.eventId },
    });
    if (duplicateEvent) {
      return {
        received: true,
        duplicate: true,
        paymentId: duplicateEvent.id,
        status: duplicateEvent.status,
      };
    }

    const payment = await this.prisma.payment.findUnique({
      where: { gatewayOrderId: dto.gatewayOrderId },
    });
    if (!payment) {
      throw new NotFoundException('Referenced payment intent was not found');
    }

    const nextStatus = dto.status as PaymentStatus;
    if (
      payment.status === PaymentStatus.CANCELLED ||
      payment.status === PaymentStatus.REFUNDED ||
      (payment.status === PaymentStatus.FAILED && nextStatus !== PaymentStatus.FAILED)
    ) {
      throw new ConflictException(
        `Cannot apply gateway event '${nextStatus}' to payment in '${payment.status}' status`,
      );
    }

    if (dto.amount !== undefined && toMinorUnits(dto.amount) !== toMinorUnits(payment.amount)) {
      await this.auditService.logFromRequest(
        req,
        null,
        'PAYMENT_WEBHOOK_AMOUNT_MISMATCH',
        'Payment',
        payment.id,
        { webhookAmount: dto.amount, recordedAmount: decimalToNumber(payment.amount) },
      );
      throw new BadRequestException('Webhook amount mismatch against authoritative payment record');
    }

    let updated;
    try {
      updated = await this.prisma.$transaction(async (tx) => {
        const updatedPayment = await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: nextStatus,
            gatewayPaymentId: dto.gatewayPaymentId,
            gatewayEventId: dto.eventId,
            webhookVerifiedAt: new Date(),
          },
        });

        await tx.transaction.updateMany({
          where: { paymentId: payment.id },
          data: { status: nextStatus },
        });

        if (nextStatus === PaymentStatus.CAPTURED) {
          if (payment.orderId) {
            await tx.order.updateMany({
              where: { id: payment.orderId, status: OrderStatus.PENDING },
              data: { status: OrderStatus.CONFIRMED },
            });
          }
          if (payment.bookingId) {
            await tx.booking.updateMany({
              where: { id: payment.bookingId, status: BookingStatus.SCHEDULED },
              data: { status: BookingStatus.CONFIRMED },
            });
          }
        }

        return updatedPayment;
      });
    } catch (error) {
      if (isPrismaUniqueOrSerializationConflict(error)) {
        throw new ConflictException(
          'Gateway webhook conflicts with an active or already-processed payment record',
        );
      }
      throw error;
    }

    await this.auditService.logFromRequest(
      req,
      null,
      `PAYMENT_WEBHOOK_${nextStatus}`,
      'Payment',
      updated.id,
      { eventId: dto.eventId, gatewayPaymentId: dto.gatewayPaymentId },
    );

    return {
      received: true,
      duplicate: false,
      payment: this.serializePayment(updated),
    };
  }

  async cancelGatewayIntent(userId: string, paymentId: string, req?: Request) {
    this.ensureDb();

    const payment = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment) {
      throw new NotFoundException('Referenced payment intent was not found');
    }
    if (payment.userId !== userId) {
      await this.auditService.logFromRequest(
        req,
        userId,
        'PAYMENT_OWNERSHIP_VIOLATION',
        'Payment',
        payment.id,
        { actualOwnerId: payment.userId },
      );
      throw new ForbiddenException('You are not authorized to cancel this payment intent');
    }
    if (payment.status !== PaymentStatus.PENDING_GATEWAY) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'PAYMENT_NOT_CANCELLABLE',
        message: `Cannot cancel payment intent in '${payment.status}' status`,
      });
    }

    const cancelledAt = new Date();
    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.payment.update({
        where: { id: paymentId },
        data: { status: PaymentStatus.CANCELLED, cancelledAt },
      });
      await tx.transaction.updateMany({
        where: { paymentId },
        data: { status: PaymentStatus.CANCELLED },
      });
      return saved;
    });

    await this.auditService.logFromRequest(
      req,
      userId,
      'PAYMENT_INTENT_CANCELLED',
      'Payment',
      updated.id,
      { orderId: updated.orderId, bookingId: updated.bookingId, method: updated.method },
    );

    return this.serializePayment(updated);
  }

  async refundPayment(paymentId: string, actorId: string, reason?: string, req?: Request) {
    this.ensureDb();

    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
      include: { order: true, booking: true },
    });
    if (!payment) {
      throw new NotFoundException('Payment record not found');
    }
    if (payment.status === PaymentStatus.REFUNDED) {
      throw new BadRequestException('Payment has already been refunded');
    }
    if (payment.status !== PaymentStatus.CAPTURED) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'PAYMENT_NOT_REFUNDABLE',
        message: `Only CAPTURED payments can be refunded (current status: '${payment.status}')`,
      });
    }

    const vendorId = payment.order?.vendorId ?? payment.booking?.vendorId ?? null;
    const { updatedPayment, refundRef } = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.payment.update({
        where: { id: paymentId },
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
      const finalRef = `TXN-${100000 + refundTx.sequenceNo}`;
      await tx.transaction.update({
        where: { id: refundTx.id },
        data: { referenceCode: finalRef },
      });
      return { updatedPayment: saved, refundRef: finalRef };
    });

    await this.auditService.logFromRequest(req, actorId, 'PAYMENT_REFUNDED', 'Payment', payment.id, {
      reason: reason ?? null,
      amount: decimalToNumber(payment.amount),
      refundTransactionReference: refundRef,
    });

    return {
      ...this.serializePayment(updatedPayment),
      refundTransactionReference: refundRef,
    };
  }

  async listTransactions(principal: AuthenticatedPrincipal) {
    this.ensureDb();
    const isAdmin =
      principal.role === UserRole.ADMIN ||
      principal.role === UserRole.SUPER_ADMIN ||
      Boolean(principal.roles?.includes(UserRole.ADMIN)) ||
      Boolean(principal.roles?.includes(UserRole.SUPER_ADMIN));

    const rows = await this.prisma.transaction.findMany({
      where: isAdmin ? undefined : { userId: principal.userId },
      include: { payment: true },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return rows.map((row) => ({
      ...row,
      amount: decimalToNumber(row.amount),
      commissionAmount: decimalToNumber(row.commissionAmount),
      netAmount: decimalToNumber(row.netAmount),
      payment: row.payment
        ? {
            ...row.payment,
            amount: decimalToNumber(row.payment.amount),
          }
        : null,
    }));
  }
}
