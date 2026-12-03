import { Global, Injectable, Logger, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);
  public isConnected = false;
  public hasPgTrgm = false;

  async onModuleInit(): Promise<void> {
    if (!process.env.DATABASE_URL) {
      this.logger.warn(
        'DATABASE_URL is not set. Backend running in database-disconnected foundation mode.',
      );
      return;
    }

    try {
      await this.$connect();
      this.isConnected = true;
      this.logger.log('Connected to PostgreSQL via Prisma.');
      await this.ensureSearchExtensions();
    } catch (error) {
      this.isConnected = false;
      this.hasPgTrgm = false;
      this.logger.warn(
        `PostgreSQL connection unavailable on startup (${error instanceof Error ? error.message : 'unknown'}). Health endpoint will report database: disconnected.`,
      );
    }
  }

  public async ensureSearchExtensions(): Promise<boolean> {
    if (!this.isConnected) {
      return false;
    }

    try {
      await this.$executeRawUnsafe('CREATE EXTENSION IF NOT EXISTS "pg_trgm"');
    } catch (error) {
      this.logger.warn(
        `Automatic pg_trgm extension creation skipped (${error instanceof Error ? error.message : 'unknown'}). Checking extension state...`,
      );
    }

    try {
      const rows = await this.$queryRaw<Array<{ exists: boolean }>>`
        SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm') AS "exists"
      `;
      this.hasPgTrgm = Boolean(rows[0]?.exists);
      if (this.hasPgTrgm) {
        this.logger.log('PostgreSQL pg_trgm extension active.');
      } else {
        this.logger.warn('PostgreSQL pg_trgm extension not available; trigram fuzzy ranking disabled.');
      }
    } catch (error) {
      this.hasPgTrgm = false;
      this.logger.warn(
        `Unable to verify pg_trgm extension (${error instanceof Error ? error.message : 'unknown'}).`,
      );
    }

    return this.hasPgTrgm;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.isConnected) {
      await this.$disconnect();
    }
  }
}

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}

