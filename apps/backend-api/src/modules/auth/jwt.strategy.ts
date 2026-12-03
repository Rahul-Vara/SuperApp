import {
  ForbiddenException,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { UserRole } from '@superapp/types';
import type { AuthenticatedPrincipal } from '../../common/decorators/current-user.decorator';
import { PrismaService } from '../../prisma/prisma.module';

export const ACCESS_COOKIE_NAME = 'superapp_access_token';
export const REFRESH_COOKIE_NAME = 'superapp_refresh_token';

function extractAccessCookie(req: Request): string | null {
  const token = req?.cookies?.[ACCESS_COOKIE_NAME];
  return typeof token === 'string' && token.length > 0 ? token : null;
}

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  roles?: UserRole[];
  tv?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        extractAccessCookie,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedPrincipal> {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException(
        'Authorization service is temporarily unavailable; database connection is offline',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                permissions: {
                  include: { permission: true },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('User account no longer exists');
    }

    if (!user.isActive) {
      throw new ForbiddenException('Account is suspended; contact platform support');
    }

    if (typeof payload.tv !== 'number' || user.tokenVersion !== payload.tv) {
      throw new UnauthorizedException('Session token revoked or superseded; please sign in again');
    }

    const liveAssignedRoles = user.userRoles.map((ur) => ur.role.code as UserRole);
    const liveRoles =
      liveAssignedRoles.length > 0
        ? Array.from(new Set([user.role as UserRole, ...liveAssignedRoles]))
        : [user.role as UserRole];

    const permissionSet = new Set<string>();
    for (const assignment of user.userRoles) {
      for (const rp of assignment.role.permissions) {
        permissionSet.add(rp.permission.key);
      }
    }

    if (permissionSet.size === 0) {
      const primaryRoleDef = await this.prisma.roleDefinition.findUnique({
        where: { code: user.role },
        include: { permissions: { include: { permission: true } } },
      });
      for (const rp of primaryRoleDef?.permissions ?? []) {
        permissionSet.add(rp.permission.key);
      }
    }

    return {
      userId: user.id,
      email: user.email,
      role: user.role as UserRole,
      roles: liveRoles,
      permissions: Array.from(permissionSet),
      tokenVersion: user.tokenVersion,
      passwordRotationRequired: user.passwordRotationRequired,
    };
  }
}
