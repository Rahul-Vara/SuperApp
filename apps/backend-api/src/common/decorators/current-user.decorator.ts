import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { UserRole } from '@superapp/types';

export interface AuthenticatedPrincipal {
  userId: string;
  email: string;
  role: UserRole;
  roles: UserRole[];
  permissions?: string[];
  tokenVersion?: number;
  passwordRotationRequired?: boolean;
}

export function principalHasAnyRole(
  principal: AuthenticatedPrincipal | undefined,
  accepted: UserRole[],
): boolean {
  if (!principal) return false;
  const userRoles =
    Array.isArray(principal.roles) && principal.roles.length > 0
      ? principal.roles
      : [principal.role];
  return userRoles.some((r) => accepted.includes(r));
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedPrincipal | undefined => {
    const request = ctx.switchToHttp().getRequest<{ user?: AuthenticatedPrincipal }>();
    return request.user;
  },
);
