import { Controller, Get } from '@nestjs/common';
import type { HealthCheckPayload } from '@superapp/types';
import { HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  async getHealth(): Promise<HealthCheckPayload> {
    return this.healthService.getHealth();
  }

  @Get('db')
  async getDbHealth() {
    return this.healthService.getDbReadiness();
  }
}
