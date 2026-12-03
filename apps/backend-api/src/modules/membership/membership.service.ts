import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { MembershipStatus, type Prisma } from '@prisma/client';
import { decimalToNumber, toDecimal } from '../../common/utils/money.util';
import { PrismaService } from '../../prisma/prisma.module';
import type { SubscribeMembershipDto } from './dto/membership.dto';
import { MEMBERSHIP_TIER_DEFINITIONS } from './membership.plans';

@Injectable()
export class MembershipService {
  constructor(private readonly prisma: PrismaService) {}

  private serializePlan<
    T extends { monthlyPrice: Prisma.Decimal | number; annualPrice: Prisma.Decimal | number },
  >(plan: T) {
    return {
      ...plan,
      monthlyPrice: decimalToNumber(plan.monthlyPrice),
      annualPrice: decimalToNumber(plan.annualPrice),
    };
  }

  async listPlans() {
    if (!this.prisma.isConnected) {
      return {
        source: 'foundation-config' as const,
        items: MEMBERSHIP_TIER_DEFINITIONS,
      };
    }

    const dbPlans = await this.prisma.membershipPlan.findMany({
      where: { isActive: true },
      orderBy: { monthlyPrice: 'asc' },
    });

    if (dbPlans.length === 0) {
      return {
        source: 'foundation-config' as const,
        items: MEMBERSHIP_TIER_DEFINITIONS,
      };
    }

    return {
      source: 'database' as const,
      items: dbPlans.map((p) => this.serializePlan(p)),
    };
  }

  async getMySubscription(userId: string) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException(
        'Database connection required to inspect membership status',
      );
    }

    const subscription = await this.prisma.membershipSubscription.findFirst({
      where: { userId },
      include: { plan: true },
      orderBy: { startedAt: 'desc' },
    });

    return {
      subscription: subscription
        ? {
            ...subscription,
            plan: this.serializePlan(subscription.plan),
          }
        : null,
      billingMode: 'PREVIEW_SUBSCRIPTION',
    };
  }

  async subscribe(userId: string, dto: SubscribeMembershipDto) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException(
        'Database connection required to enroll in membership',
      );
    }

    const normalizedCode = dto.planCode.trim().toUpperCase();
    let plan = await this.prisma.membershipPlan.findUnique({
      where: { code: normalizedCode },
    });

    if (!plan) {
      const seedDef = MEMBERSHIP_TIER_DEFINITIONS.find((p) => p.code === normalizedCode);
      if (!seedDef) {
        throw new NotFoundException(`Membership plan '${dto.planCode}' not found`);
      }
      plan = await this.prisma.membershipPlan.create({
        data: {
          code: seedDef.code,
          name: seedDef.name,
          tagline: seedDef.tagline,
          monthlyPrice: toDecimal(seedDef.monthlyPrice),
          annualPrice: toDecimal(seedDef.annualPrice),
          benefits: seedDef.benefits,
          isActive: true,
        },
      });
    }

    const days = dto.billingCycle === 'ANNUAL' ? 365 : 30;
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    const subscription = await this.prisma.membershipSubscription.create({
      data: {
        userId,
        planId: plan.id,
        billingCycle: dto.billingCycle,
        status: MembershipStatus.PREVIEW,
        expiresAt,
      },
      include: { plan: true },
    });

    return {
      subscription: {
        ...subscription,
        plan: this.serializePlan(subscription.plan),
      },
      notice:
        'Membership preview enrollment recorded. Paid auto-renewal activates once subscription billing gateway webhooks are configured.',
    };
  }
}
