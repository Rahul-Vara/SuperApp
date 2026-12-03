import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { HealthCheckPayload } from '@superapp/types';
import { PrismaService } from '../../prisma/prisma.module';
import { RedisService } from '../../redis/redis.module';

@Injectable()
export class HealthService {
  private readonly startedAt = Date.now();

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async getHealth(): Promise<HealthCheckPayload> {
    let dbConnected = false;
    if (this.prisma.isConnected) {
      try {
        await this.prisma.$queryRaw`SELECT 1`;
        dbConnected = true;
      } catch {
        dbConnected = false;
      }
    }

    return {
      status: dbConnected ? 'ok' : 'degraded',
      service: 'superapp-backend-api',
      version: '0.1.0',
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      timestamp: new Date().toISOString(),
      dependencies: {
        database: dbConnected ? 'connected' : 'disconnected',
        redis: this.redis.isConnected ? 'connected' : 'unavailable',
        websocket: 'ready',
      },
    };
  }

  async getDbReadiness() {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('PostgreSQL connection is not active');
    }
    await this.prisma.$queryRaw`SELECT 1`;
    return {
      success: true,
      database: 'connected',
      timestamp: new Date().toISOString(),
    };
  }
}
