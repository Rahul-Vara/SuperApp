import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import type { Request } from 'express';
import { AuditService } from '../../common/audit/audit.module';
import { REQUIRED_DOCUMENT_TYPES_BY_ROLE } from '../../common/guards/verified-provider.guard';
import { PrismaService } from '../../prisma/prisma.module';

@Injectable()
export class ProvidersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private ensureDb() {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required for provider operations');
    }
  }

  async getMyOnboardingStatus(userId: string) {
    this.ensureDb();
    const profile = await this.prisma.serviceProviderProfile.findUnique({
      where: { userId },
      include: { category: true },
    });
    if (!profile) {
      throw new NotFoundException('Service provider profile not found for this account');
    }
    const documents = await this.prisma.documentRecord.findMany({
      where: { ownerId: userId },
      orderBy: { createdAt: 'desc' },
    });
    const requiredDocumentTypes =
      REQUIRED_DOCUMENT_TYPES_BY_ROLE[profile.providerRole] ?? ['IDENTITY_KYC'];

    return {
      profile,
      requiredDocumentTypes,
      uploadedDocuments: documents,
    };
  }

  async getOperationalDashboard(userId: string) {
    this.ensureDb();
    const profile = await this.prisma.serviceProviderProfile.findUnique({
      where: { userId },
      include: { category: true },
    });
    if (!profile) {
      throw new NotFoundException('Service provider profile not found');
    }
    return {
      operationalAccessGranted: true,
      providerRole: profile.providerRole,
      displayName: profile.displayName,
      verificationStatus: profile.verificationStatus,
      isVerified: profile.isVerified,
      city: profile.city,
      serviceRadiusKm: profile.serviceRadiusKm,
      metadata: profile.metadata ?? {},
    };
  }

  async setOperationalAvailability(userId: string, isAvailable: boolean, req?: Request) {
    this.ensureDb();
    const profile = await this.prisma.serviceProviderProfile.findUnique({
      where: { userId },
    });
    if (!profile) {
      throw new NotFoundException('Service provider profile not found');
    }

    const prevMeta =
      typeof profile.metadata === 'object' && profile.metadata !== null
        ? (profile.metadata as Record<string, unknown>)
        : {};

    const updated = await this.prisma.serviceProviderProfile.update({
      where: { userId },
      data: {
        metadata: {
          ...prevMeta,
          isAvailable,
          availabilityUpdatedAt: new Date().toISOString(),
        },
      },
    });

    await this.auditService.logFromRequest(
      req,
      userId,
      'PROVIDER_AVAILABILITY_UPDATED',
      'ServiceProviderProfile',
      updated.id,
      { isAvailable },
    );

    return updated;
  }
}

