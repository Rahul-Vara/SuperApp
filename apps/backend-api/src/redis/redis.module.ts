import { Global, Injectable, Logger, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  public isConnected = false;

  async onModuleInit(): Promise<void> {
    const redisUrl = process.env.REDIS_URL;
    if (!redisUrl) {
      this.logger.warn('REDIS_URL not configured. Redis caching foundation is in standby mode.');
      return;
    }

    try {
      this.client = new Redis(redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        retryStrategy: () => null,
      });

      this.client.on('error', () => {
        this.isConnected = false;
      });

      await this.client.connect();
      await this.client.ping();
      this.isConnected = true;
      this.logger.log('Connected to Redis cache.');
    } catch {
      this.isConnected = false;
      this.logger.warn('Redis unavailable on startup. Continuing without active Redis connection.');
    }
  }

  getClient(): Redis | null {
    return this.isConnected ? this.client : null;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client) {
      await this.client.quit().catch(() => undefined);
    }
  }
}

@Global()
@Module({
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}

