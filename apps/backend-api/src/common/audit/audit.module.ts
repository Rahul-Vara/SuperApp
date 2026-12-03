import { Global, Injectable, Logger, Module } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.module';

export interface AuditLogInput {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
}

const REDACTED_KEYS = new Set([
  'password',
  'passwordHash',
  'newPassword',
  'currentPassword',
  'otp',
  'otpHash',
  'token',
  'refreshToken',
  'accessToken',
  'tokenHash',
  'secret',
  'authorization',
]);

function sanitizeMetadata(input?: Record<string, unknown>): Prisma.InputJsonValue | undefined {
  if (!input) return undefined;
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (REDACTED_KEYS.has(key)) {
      output[key] = '[REDACTED]';
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      output[key] = sanitizeMetadata(value as Record<string, unknown>);
    } else if (value !== undefined) {
      output[key] = value;
    }
  }
  return output as Prisma.InputJsonValue;
}

export function extractRequestContext(req?: Request): {
  ipAddress: string | null;
  userAgent: string | null;
} {
  if (!req) {
    return { ipAddress: null, userAgent: null };
  }
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
      ? forwarded.split(',')[0]
      : req.ip || req.socket?.remoteAddress || null;
  const userAgentHeader = req.headers['user-agent'];
  const userAgent =
    typeof userAgentHeader === 'string' ? userAgentHeader.slice(0, 240) : null;
  return {
    ipAddress: rawIp ? String(rawIp).trim().slice(0, 64) : null,
    userAgent,
  };
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async logEvent(input: AuditLogInput): Promise<void> {
    if (!this.prisma.isConnected) {
      this.logger.warn(
        `Skipping persistent audit log (${input.action} on ${input.entityType}:${input.entityId}) — database offline`,
      );
      return;
    }

    try {
      await this.prisma.auditLog.create({
        data: {
          actorId: input.actorId ?? null,
          action: input.action,
          entityType: input.entityType,
          entityId: input.entityId,
          ipAddress: input.ipAddress ?? null,
          userAgent: input.userAgent ?? null,
          metadata: sanitizeMetadata(input.metadata),
        },
      });
    } catch (error) {
      this.logger.warn(
        `Failed to write audit log (${input.action}): ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  async logFromRequest(
    req: Request | undefined,
    actorId: string | null | undefined,
    action: string,
    entityType: string,
    entityId: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    const ctx = extractRequestContext(req);
    await this.logEvent({
      actorId,
      action,
      entityType,
      entityId,
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
      metadata,
    });
  }
}

@Global()
@Module({
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}

