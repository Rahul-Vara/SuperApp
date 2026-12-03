import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.module';
import { EventsGateway } from '../../realtime/realtime.module';
import type { CreateTrackingEventDto } from './dto/tracking.dto';

function buildTemplateTimeline(referenceCode: string) {
  return [
    {
      id: `${referenceCode}-step-1`,
      referenceCode,
      stepKey: 'CONFIRMED',
      title: 'Order or booking confirmed',
      description: `Reference ${referenceCode} verified with fulfillment partner.`,
      locationLabel: 'Partner Hub',
      createdAt: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
    },
    {
      id: `${referenceCode}-step-2`,
      referenceCode,
      stepKey: 'DISPATCHED',
      title: 'Assigned for dispatch',
      description: 'Package sealed and handoff checklist completed.',
      locationLabel: 'Dispatch Bay',
      createdAt: new Date(Date.now() - 8 * 60 * 1000).toISOString(),
    },
    {
      id: `${referenceCode}-step-3`,
      referenceCode,
      stepKey: 'EN_ROUTE',
      title: 'Live status channel ready',
      description: 'Connected to Socket.IO /events stream for milestone updates.',
      locationLabel: 'In Transit',
      createdAt: new Date().toISOString(),
    },
  ];
}

@Injectable()
export class TrackingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eventsGateway: EventsGateway,
  ) {}

  async getByReferenceCode(referenceCode: string) {
    const code = referenceCode.trim().toUpperCase();

    if (!this.prisma.isConnected) {
      return {
        referenceCode: code,
        source: 'foundation-preview' as const,
        status: 'EN_ROUTE',
        notice:
          'PostgreSQL is not connected; displaying structured milestone template for reference lookup.',
        events: buildTemplateTimeline(code),
      };
    }

    const [events, order, booking] = await Promise.all([
      this.prisma.trackingEvent.findMany({
        where: { referenceCode: code },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.order.findUnique({
        where: { orderNumber: code },
        include: { vendor: { select: { id: true, businessName: true, city: true } } },
      }),
      this.prisma.booking.findUnique({
        where: { bookingCode: code },
        include: {
          vendor: { select: { id: true, businessName: true, city: true } },
          vendorService: { select: { id: true, name: true, durationLabel: true } },
        },
      }),
    ]);

    if (events.length === 0 && !order && !booking) {
      return {
        referenceCode: code,
        source: 'preview-template' as const,
        status: 'SCHEDULED',
        notice: `Reference ${code} is not yet in database orders/bookings; showing sample milestone flow.`,
        events: buildTemplateTimeline(code),
      };
    }

    return {
      referenceCode: code,
      source: 'database' as const,
      status: order?.status ?? booking?.status ?? events[events.length - 1]?.stepKey ?? 'ACTIVE',
      order,
      booking,
      events,
    };
  }

  async appendEvent(referenceCode: string, dto: CreateTrackingEventDto) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to append tracking events');
    }

    const code = referenceCode.trim().toUpperCase();
    const [order, booking] = await Promise.all([
      this.prisma.order.findUnique({ where: { orderNumber: code }, select: { id: true } }),
      this.prisma.booking.findUnique({ where: { bookingCode: code }, select: { id: true } }),
    ]);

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
