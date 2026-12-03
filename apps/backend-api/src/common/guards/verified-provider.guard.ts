import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { DocumentType, DocumentVerificationStatus, VendorStatus } from '@prisma/client';
import { UserRole } from '@superapp/types';
import { PrismaService } from '../../prisma/prisma.module';
import {
  principalHasAnyRole,
  type AuthenticatedPrincipal,
} from '../decorators/current-user.decorator';

export const REGULATED_PROVIDER_ROLES: UserRole[] = [
  UserRole.SERVICE_PROVIDER,
  UserRole.DOCTOR,
  UserRole.DELIVERY_PARTNER,
  UserRole.RECRUITER,
  UserRole.FINANCIAL_SERVICE_PROVIDER,
];

export const REQUIRED_DOCUMENT_TYPES_BY_ROLE: Record<string, DocumentType[]> = {
  [UserRole.DOCTOR]: [DocumentType.MEDICAL_LICENSE, DocumentType.IDENTITY_KYC],
  [UserRole.FINANCIAL_SERVICE_PROVIDER]: [
    DocumentType.BUSINESS_LICENSE,
    DocumentType.IDENTITY_KYC,
  ],
  [UserRole.RECRUITER]: [
    DocumentType.BUSINESS_LICENSE,
    DocumentType.GST_CERTIFICATE,
    DocumentType.IDENTITY_KYC,
  ],
  [UserRole.DELIVERY_PARTNER]: [DocumentType.DRIVER_LICENSE, DocumentType.IDENTITY_KYC],
  [UserRole.SERVICE_PROVIDER]: [
    DocumentType.IDENTITY_KYC,
    DocumentType.BUSINESS_LICENSE,
    DocumentType.MEDICAL_LICENSE,
  ],
  [UserRole.VENDOR]: [
    DocumentType.BUSINESS_LICENSE,
    DocumentType.GST_CERTIFICATE,
    DocumentType.IDENTITY_KYC,
  ],
};

@Injectable()
export class VerifiedProviderGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedPrincipal }>();
    const principal = request.user;
    if (!principal) return false;

    if (principalHasAnyRole(principal, [UserRole.ADMIN, UserRole.SUPER_ADMIN])) {
      return true;
    }

    if (!this.prisma.isConnected) {
      return false;
    }

    const isRegulatedProvider = principalHasAnyRole(principal, REGULATED_PROVIDER_ROLES);
    const isVendor = principalHasAnyRole(principal, [UserRole.VENDOR]);

    if (isRegulatedProvider) {
      const profile = await this.prisma.serviceProviderProfile.findUnique({
        where: { userId: principal.userId },
      });
      if (!profile || !profile.isVerified || profile.verificationStatus !== VendorStatus.APPROVED) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'PROVIDER_VERIFICATION_REQUIRED',
          message:
            'Provider profile must be approved after compliance verification before accessing operational functions',
        });
      }

      const requiredTypes =
        REQUIRED_DOCUMENT_TYPES_BY_ROLE[profile.providerRole] ?? [DocumentType.IDENTITY_KYC];
      const verifiedDoc = await this.prisma.documentRecord.findFirst({
        where: {
          ownerId: principal.userId,
          verificationStatus: DocumentVerificationStatus.VERIFIED,
          scanStatus: { not: 'INFECTED' },
          documentType: { in: requiredTypes },
        },
      });
      if (!verifiedDoc) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'PROVIDER_DOCUMENT_VERIFICATION_REQUIRED',
          message:
            'A verified compliance/license document is required before accessing protected provider operations',
        });
      }
      return true;
    }

    if (isVendor) {
      const vendor = await this.prisma.vendor.findUnique({
        where: { userId: principal.userId },
      });
      if (!vendor || !vendor.isVerified || vendor.status !== VendorStatus.APPROVED) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'VENDOR_VERIFICATION_REQUIRED',
          message:
            'Vendor account approval is pending before managing catalog or fulfilling orders',
        });
      }
      return true;
    }

    return true;
  }
}

