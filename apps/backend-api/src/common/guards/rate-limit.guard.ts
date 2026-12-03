import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { RedisService } from '../../redis/redis.module';
import { RATE_LIMIT_KEY, type RateLimitOptions } from '../decorators/rate-limit.decorator';

interface MemoryBucket {
  count: number;
  resetAtMs: number;
}

@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly memoryBuckets = new Map<string, MemoryBucket>();

  constructor(
    private readonly reflector: Reflector,
    private readonly redis: RedisService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== 'http') return true;

    const request = context.switchToHttp().getRequest<Request & { user?: { userId?: string } }>();
    const response = context.switchToHttp().getResponse<Response>();

    const override = this.reflector.getAllAndOverride<RateLimitOptions>(RATE_LIMIT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const windowSeconds =
      override?.windowSeconds ??
      (this.config.get<number>('RATE_LIMIT_WINDOW_SECONDS') || 60);
    const maxRequests =
      override?.maxRequests ??
      (this.config.get<number>('RATE_LIMIT_MAX_REQUESTS') || 240);

    if (maxRequests <= 0) return true;

    const prefix = override?.keyPrefix ?? 'global';
    const rawIp = request.ip || request.socket?.remoteAddress || 'unknown';
    const principalKey = request.user?.userId ? `u:${request.user.userId}` : `ip:${rawIp.trim()}`;
    const bucketKey = `rl:${prefix}:${principalKey}:${request.route?.path ?? request.path}`;

    const result = await this.consumeToken(bucketKey, windowSeconds);
    const remaining = Math.max(0, maxRequests - result.count);

    response.setHeader('X-RateLimit-Limit', String(maxRequests));
    response.setHeader('X-RateLimit-Remaining', String(remaining));
    response.setHeader('X-RateLimit-Reset', String(result.ttlSeconds));

    if (result.count > maxRequests) {
      response.setHeader('Retry-After', String(result.ttlSeconds));
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          code: 'RATE_LIMIT_EXCEEDED',
          message: `Rate limit exceeded. Retry in ${result.ttlSeconds} seconds.`,
          retryAfterSeconds: result.ttlSeconds,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }

  private async consumeToken(
    bucketKey: string,
    windowSeconds: number,
  ): Promise<{ count: number; ttlSeconds: number }> {
    const client = this.redis.getClient();
    if (client && this.redis.isConnected) {
      try {
        const count = await client.incr(bucketKey);
        if (count === 1) {
          await client.expire(bucketKey, windowSeconds);
        }
        const ttl = await client.ttl(bucketKey);
        return {
          count,
          ttlSeconds: ttl > 0 ? ttl : windowSeconds,
        };
      } catch {
        // Fall through to fail-closed check or dev in-memory fallback
      }
    }

    const isProd = (this.config.get<string>('NODE_ENV') ?? 'development') === 'production';
    const failClosed = this.config.get<boolean>('RATE_LIMIT_FAIL_CLOSED_IN_PROD') ?? isProd;
    if (isProd && failClosed) {
      throw new ServiceUnavailableException(
        'Distributed rate limiting store (Redis) is unavailable',
      );
    }

    const now = Date.now();
    if (this.memoryBuckets.size > 5000) {
      for (const [k, v] of this.memoryBuckets.entries()) {
        if (v.resetAtMs <= now) {
          this.memoryBuckets.delete(k);
        }
      }
    }

    const existing = this.memoryBuckets.get(bucketKey);
    if (!existing || existing.resetAtMs <= now) {
      const resetAtMs = now + windowSeconds * 1000;
      this.memoryBuckets.set(bucketKey, { count: 1, resetAtMs });
      return { count: 1, ttlSeconds: windowSeconds };
    }

    existing.count += 1;
    const ttlSeconds = Math.max(1, Math.ceil((existing.resetAtMs - now) / 1000));
    return { count: existing.count, ttlSeconds };
  }
}

