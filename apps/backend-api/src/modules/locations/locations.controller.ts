import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { UserRole } from '@superapp/types';
import {
  CurrentUser,
  JwtAuthGuard,
  Permissions,
  PermissionsGuard,
  Roles,
  RolesGuard,
  type AuthenticatedPrincipal,
} from '../auth/auth.guards';
import {
  CheckServiceabilityQueryDto,
  ListLocationsQueryDto,
  NearestLocationQueryDto,
  UpsertLocationZoneDto,
} from './dto/locations.dto';
import { LocationsService } from './locations.service';

@Controller('locations')
export class LocationsController {
  constructor(private readonly locationsService: LocationsService) {}

  @Get()
  async list(@Query() query: ListLocationsQueryDto) {
    const result = await this.locationsService.listZones(query);
    return {
      success: true,
      data: result.items,
      message: `Location zones fetched from ${result.source}`,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('nearest')
  async nearest(@Query() query: NearestLocationQueryDto) {
    return {
      success: true,
      data: await this.locationsService.findNearestZone(query.lat, query.lng),
      timestamp: new Date().toISOString(),
    };
  }

  @Get('check')
  async check(@Query() query: CheckServiceabilityQueryDto) {
    return {
      success: true,
      data: await this.locationsService.checkServiceability(query),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Permissions('locations:manage')
  @Post()
  async upsert(
    @Body() dto: UpsertLocationZoneDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return {
      success: true,
      data: await this.locationsService.upsertZone(dto, admin.userId, req),
      timestamp: new Date().toISOString(),
    };
  }
}

