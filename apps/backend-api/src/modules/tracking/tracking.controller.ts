import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@superapp/types';
import {
  CurrentUser,
  JwtAuthGuard,
  Roles,
  RolesGuard,
  type AuthenticatedPrincipal,
} from '../auth/auth.guards';
import { CreateTrackingEventDto } from './dto/tracking.dto';
import { TrackingService } from './tracking.service';

@Controller('tracking')
@UseGuards(JwtAuthGuard)
export class TrackingController {
  constructor(private readonly trackingService: TrackingService) {}

  @Get(':referenceCode')
  async track(
    @Param('referenceCode') referenceCode: string,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return {
      success: true,
      data: await this.trackingService.getByReferenceCode(referenceCode, user),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.VENDOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Post(':referenceCode/events')
  async addEvent(
    @Param('referenceCode') referenceCode: string,
    @Body() dto: CreateTrackingEventDto,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return {
      success: true,
      data: await this.trackingService.appendEvent(referenceCode, dto, user),
      timestamp: new Date().toISOString(),
    };
  }
}

