import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@superapp/types';
import {
  CurrentUser,
  JwtAuthGuard,
  OptionalJwtAuthGuard,
  Permissions,
  PermissionsGuard,
  Roles,
  RolesGuard,
  type AuthenticatedPrincipal,
} from '../auth/auth.guards';
import { UpdateMyVendorProfileDto, UpdateVendorStatusDto } from './dto/vendors.dto';
import { VendorsService } from './vendors.service';

@Controller('vendors')
export class VendorsController {
  constructor(private readonly vendorsService: VendorsService) {}

  @UseGuards(OptionalJwtAuthGuard)
  @Get()
  async list(
    @CurrentUser() user: AuthenticatedPrincipal | null,
    @Query('city') city?: string,
    @Query('category') categorySlug?: string,
  ) {
    const result = await this.vendorsService.listVendors({ city, categorySlug }, user);
    return {
      success: true,
      data: result.items,
      message: `Vendors fetched from ${result.source}`,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.VENDOR)
  @Get('me')
  async myVendorProfile(@CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.vendorsService.getVendorByUserId(user.userId),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.VENDOR)
  @Patch('me')
  async updateMyVendorProfile(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() dto: UpdateMyVendorProfileDto,
  ) {
    return {
      success: true,
      data: await this.vendorsService.updateMyVendorProfile(user.userId, dto),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Permissions('vendors:approve')
  @Patch(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateVendorStatusDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
  ) {
    return {
      success: true,
      data: await this.vendorsService.updateStatus(id, dto.status, admin.userId),
      timestamp: new Date().toISOString(),
    };
  }
}

