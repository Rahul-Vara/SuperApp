import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@superapp/types';
import { ROLES_KEY } from '../decorators/roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) return true;

    const request = context
      .switchToHttp()
      .getRequest<{ user?: { role?: UserRole; roles?: UserRole[] } }>();
    const assignedRoles =
      Array.isArray(request.user?.roles) && request.user.roles.length > 0
        ? request.user.roles
        : request.user?.role
          ? [request.user.role]
          : [];
    return assignedRoles.some((role) => requiredRoles.includes(role));
  }
}

