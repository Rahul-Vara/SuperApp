import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@superapp/types';
import { PrismaService } from '../../prisma/prisma.module';
import type { AuthenticatedPrincipal } from '../decorators/current-user.decorator';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator';

const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  [UserRole.CUSTOMER]: ['profile:read', 'cart:manage', 'orders:create', 'documents:manage'],
  [UserRole.VENDOR]: [
    'profile:read',
    'orders:manage',
    'products:manage',
    'services:manage',
    'documents:manage',
  ],
  [UserRole.SERVICE_PROVIDER]: [
    'profile:read',
    'services:manage',
    'provider:manage',
    'documents:manage',
  ],
  [UserRole.DELIVERY_PARTNER]: ['profile:read', 'delivery:manage', 'documents:manage'],
  [UserRole.RECRUITER]: ['profile:read', 'jobs:manage', 'documents:manage'],
  [UserRole.DOCTOR]: [
    'profile:read',
    'clinical:manage',
    'services:manage',
    'documents:manage',
  ],
  [UserRole.FINANCIAL_SERVICE_PROVIDER]: [
    'profile:read',
    'finance:manage',
    'documents:manage',
  ],
  [UserRole.ADMIN]: [
    'profile:read',
    'users:read',
    'vendors:approve',
    'categories:manage',
    'orders:manage',
    'payments:inspect',
    'notifications:send',
    'documents:manage',
    'documents:verify',
    'locations:manage',
    'audit:read',
  ],
  [UserRole.SUPER_ADMIN]: ['*'],
};

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredPermissions || requiredPermissions.length === 0) return true;

    const request = context.switchToHttp().getRequest<{ user?: AuthenticatedPrincipal }>();
    const principal = request.user;
    if (!principal) return false;

    const roles =
      Array.isArray(principal.roles) && principal.roles.length > 0
        ? principal.roles
        : principal.role
          ? [principal.role]
          : [];

    if (roles.length === 0) return false;
    if (roles.includes(UserRole.SUPER_ADMIN)) return true;

    if (Array.isArray(principal.permissions) && principal.permissions.length > 0) {
      const liveSet = new Set(principal.permissions);
      return requiredPermissions.every((reqPerm) => liveSet.has(reqPerm));
    }

    if (this.prisma.isConnected) {
      const roleDefs = await this.prisma.roleDefinition.findMany({
        where: { code: { in: roles } },
        include: { permissions: { include: { permission: true } } },
      });
      if (roleDefs.length > 0) {
        const granted = new Set<string>();
        for (const roleDef of roleDefs) {
          for (const rp of roleDef.permissions) {
            granted.add(rp.permission.key);
          }
        }
        return requiredPermissions.every((reqPerm) => granted.has(reqPerm));
      }
    }

    const fallbackGranted = new Set<string>();
    for (const role of roles) {
      for (const perm of DEFAULT_ROLE_PERMISSIONS[role] ?? []) {
        fallbackGranted.add(perm);
      }
    }
    return requiredPermissions.every((reqPerm) => fallbackGranted.has(reqPerm));
  }
}
