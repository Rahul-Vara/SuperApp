import {
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { ALLOW_UNROTATED_PASSWORD_KEY } from '../decorators/allow-unrotated-password.decorator';
import type { AuthenticatedPrincipal } from '../decorators/current-user.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  override handleRequest<TUser = AuthenticatedPrincipal>(
    err: unknown,
    user: TUser,
    _info: unknown,
    context: ExecutionContext,
  ): TUser {
    if (err) {
      throw err;
    }
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }

    const principal = user as unknown as AuthenticatedPrincipal;
    if (principal.passwordRotationRequired) {
      const allowed = this.reflector.getAllAndOverride<boolean>(
        ALLOW_UNROTATED_PASSWORD_KEY,
        [context.getHandler(), context.getClass()],
      );
      if (!allowed) {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'PASSWORD_ROTATION_REQUIRED',
          message:
            'Initial password rotation is required via POST /api/v1/auth/password/change before accessing protected resources',
        });
      }
    }

    return user;
  }
}

@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    try {
      await super.canActivate(context);
    } catch {
      return true;
    }
    return true;
  }

  override handleRequest<TUser = AuthenticatedPrincipal>(err: unknown, user: TUser): TUser {
    if (err || !user) {
      return null as unknown as TUser;
    }
    return user;
  }
}
