import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@superapp/types';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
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
import {
  CreateVendorServiceDto,
  ListServicesQueryDto,
  UpdateVendorServiceDto,
} from './dto/services.dto';
import { ServicesService } from './services.service';

@Controller('services')
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Get()
  async list(@Query() query: ListServicesQueryDto) {
    const result = await this.servicesService.listPublic(query);
    return {
      success: true,
      data: result.items,
      pagination: result.pagination,
      message: `Services loaded from ${result.source}`,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.VENDOR)
  @Get('mine')
  async listMine(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Query() query: PaginationQueryDto,
  ) {
    const result = await this.servicesService.listMine(user.userId, query);
    return {
      success: true,
      data: result.items,
      pagination: result.pagination,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CUSTOMER)
  @Get('favorites/me')
  async listFavorites(@CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.servicesService.listFavorites(user.userId),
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

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CUSTOMER)
  @Post(':id/favorite')
  async saveFavorite(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return {
      success: true,
      data: await this.servicesService.saveFavorite(user.userId, id),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.CUSTOMER)
  @Delete(':id/favorite')
  async removeFavorite(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return {
      success: true,
      data: await this.servicesService.removeFavorite(user.userId, id),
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

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard, VerifiedProviderGuard)
  @Roles(UserRole.VENDOR)
  @Permissions('services:manage')
  @Post(':id/submit')
  async submitForApproval(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return {
      success: true,
      data: await this.servicesService.submitForApproval(id, user.userId),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard, VerifiedProviderGuard)
  @Roles(UserRole.VENDOR)
  @Permissions('services:manage')
  @Delete(':id')
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return {
      success: true,
      data: await this.servicesService.deleteService(id, user.userId),
      timestamp: new Date().toISOString(),
    };
  }
}
