import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { UserRole } from '@superapp/types';
import { PrismaService } from '../../prisma/prisma.module';
import { EventsGateway } from '../../realtime/realtime.module';
import { principalHasAnyRole, type AuthenticatedPrincipal } from '../auth/auth.guards';
import type { CreateTrackingEventDto } from './dto/tracking.dto';

@Injectable()
export class TrackingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventsGateway: EventsGateway,
  ) {}

  async getByReferenceCode(referenceCode: string, principal: AuthenticatedPrincipal) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required for tracking lookup');
    }

    const code = referenceCode.trim().toUpperCase();
    const isAdmin = principalHasAnyRole(principal, [UserRole.ADMIN, UserRole.SUPER_ADMIN]);

    const [events, order, booking] = await Promise.all([
      this.prisma.trackingEvent.findMany({
        where: { referenceCode: code },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.order.findUnique({
        where: { orderNumber: code },
        include: {
          vendor: { select: { id: true, userId: true, businessName: true, city: true } },
        },
      }),
      this.prisma.booking.findUnique({
        where: { bookingCode: code },
        include: {
          vendor: { select: { id: true, userId: true, businessName: true, city: true } },
          vendorService: { select: { id: true, name: true, durationLabel: true } },
        },
      }),
    ]);

    if (!order && !booking) {
      throw new NotFoundException(`Tracking reference '${code}' was not found`);
    }

    const isOwner =
      (order && (order.customerId === principal.userId || order.vendor.userId === principal.userId)) ||
      (booking &&
        (booking.customerId === principal.userId || booking.vendor.userId === principal.userId));

    if (!isAdmin && !isOwner) {
      throw new ForbiddenException('You do not have permission to view tracking for this reference');
    }

    return {
      referenceCode: code,
      source: 'database' as const,
      status: order?.status ?? booking?.status ?? events[events.length - 1]?.stepKey ?? 'ACTIVE',
      order: order
        ? {
            id: order.id,
            orderNumber: order.orderNumber,
            status: order.status,
            vendor: {
              id: order.vendor.id,
              businessName: order.vendor.businessName,
              city: order.vendor.city,
            },
          }
        : null,
      booking: booking
        ? {
            id: booking.id,
            bookingCode: booking.bookingCode,
            status: booking.status,
            scheduledAt: booking.scheduledAt,
            vendorService: booking.vendorService,
            vendor: {
              id: booking.vendor.id,
              businessName: booking.vendor.businessName,
              city: booking.vendor.city,
            },
          }
        : null,
      events,
    };
  }

  async appendEvent(
    referenceCode: string,
    dto: CreateTrackingEventDto,
    principal: AuthenticatedPrincipal,
  ) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to append tracking events');
    }

    const code = referenceCode.trim().toUpperCase();
    const isAdmin = principalHasAnyRole(principal, [UserRole.ADMIN, UserRole.SUPER_ADMIN]);

    const [order, booking] = await Promise.all([
      this.prisma.order.findUnique({
        where: { orderNumber: code },
        select: { id: true, vendor: { select: { userId: true } } },
      }),
      this.prisma.booking.findUnique({
        where: { bookingCode: code },
        select: { id: true, vendor: { select: { userId: true } } },
      }),
    ]);

    if (!order && !booking) {
      throw new NotFoundException(`Tracking reference '${code}' was not found`);
    }

    const isVendorOwner =
      (order && order.vendor.userId === principal.userId) ||
      (booking && booking.vendor.userId === principal.userId);
    if (!isAdmin && !isVendorOwner) {
      throw new ForbiddenException('You do not have permission to update tracking for this reference');
    }

    const created = await this.prisma.trackingEvent.create({
      data: {
        referenceCode: code,
        orderId: order?.id,
        bookingId: booking?.id,
        stepKey: dto.stepKey.trim().toUpperCase(),
        title: dto.title.trim(),
        description: dto.description.trim(),
        locationLabel: dto.locationLabel?.trim(),
      },
    });

    this.eventsGateway.server?.emit('tracking:update', {
      referenceCode: code,
      event: created,
    });

    return created;
  }
}
