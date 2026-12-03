import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@superapp/types';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guards';
import { CreateTrackingEventDto } from './dto/tracking.dto';
import { TrackingService } from './tracking.service';

@Controller('tracking')
export class TrackingController {
  constructor(private readonly trackingService: TrackingService) {}

  @Get(':referenceCode')
  async track(@Param('referenceCode') referenceCode: string) {
    return {
      success: true,
      data: await this.trackingService.getByReferenceCode(referenceCode),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.VENDOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Post(':referenceCode/events')
  async addEvent(
    @Param('referenceCode') referenceCode: string,
    @Body() dto: CreateTrackingEventDto,
  ) {
    return {
      success: true,
      data: await this.trackingService.appendEvent(referenceCode, dto),
      timestamp: new Date().toISOString(),
    };
  }
}

