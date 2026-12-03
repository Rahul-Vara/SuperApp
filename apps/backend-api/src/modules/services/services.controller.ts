import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@superapp/types';
import {
  CurrentUser,
  JwtAuthGuard,
  Permissions,
  PermissionsGuard,
  Roles,
  RolesGuard,
  VerifiedProviderGuard,
  type AuthenticatedPrincipal,
} from '../auth/auth.guards';
import { CreateVendorServiceDto, UpdateVendorServiceDto } from './dto/services.dto';
import { ServicesService } from './services.service';

@Controller('services')
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Get()
  async list(@Query('category') categorySlug?: string) {
    const result = await this.servicesService.listPublic(categorySlug);
    return {
      success: true,
      data: result.items,
      message: `Services loaded from ${result.source}`,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.VENDOR)
  @Get('mine')
  async listMine(@CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.servicesService.listMine(user.userId),
      timestamp: new Date().toISOString(),
    };
  }

  @Get(':id')
  async getById(@Param('id') id: string) {
    return {
      success: true,
      data: await this.servicesService.getServiceById(id),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard, VerifiedProviderGuard)
  @Roles(UserRole.VENDOR)
  @Permissions('services:manage')
  @Post()
  async create(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() dto: CreateVendorServiceDto,
  ) {
    return {
      success: true,
      data: await this.servicesService.createForVendor(user.userId, dto),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard, VerifiedProviderGuard)
  @Roles(UserRole.VENDOR)
  @Permissions('services:manage')
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() dto: UpdateVendorServiceDto,
  ) {
    return {
      success: true,
      data: await this.servicesService.updateService(id, user.userId, dto),
      timestamp: new Date().toISOString(),
    };
  }
}

