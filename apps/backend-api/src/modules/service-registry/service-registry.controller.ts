import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@superapp/types';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guards';
import { RegisterServiceModuleDto } from './dto/service-registry.dto';
import { ServiceRegistryService } from './service-registry.service';

@Controller('service-registry')
export class ServiceRegistryController {
  constructor(private readonly serviceRegistryService: ServiceRegistryService) {}

  @Get()
  async list() {
    const result = await this.serviceRegistryService.listModules();
    return {
      success: true,
      data: result.items,
      message: `Service modules loaded from ${result.source}`,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Post()
  async register(@Body() dto: RegisterServiceModuleDto) {
    return {
      success: true,
      data: await this.serviceRegistryService.registerModule(dto),
      timestamp: new Date().toISOString(),
    };
  }
}

