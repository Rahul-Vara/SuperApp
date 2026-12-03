import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { UserRole } from '@superapp/types';
import {
  CurrentUser,
  JwtAuthGuard,
  Roles,
  RolesGuard,
  VerifiedProviderGuard,
  type AuthenticatedPrincipal,
} from '../auth/auth.guards';
import { UpdateProviderAvailabilityDto } from './dto/providers.dto';
import { ProvidersService } from './providers.service';

@Controller('providers')
@UseGuards(JwtAuthGuard)
export class ProvidersController {
  constructor(private readonly providersService: ProvidersService) {}

  @Get('me')
  async myProfile(@CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.providersService.getMyOnboardingStatus(user.userId),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(RolesGuard, VerifiedProviderGuard)
  @Roles(
    UserRole.SERVICE_PROVIDER,
    UserRole.DOCTOR,
    UserRole.DELIVERY_PARTNER,
    UserRole.RECRUITER,
    UserRole.FINANCIAL_SERVICE_PROVIDER,
  )
  @Get('operations/dashboard')
  async operationalDashboard(@CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.providersService.getOperationalDashboard(user.userId),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(RolesGuard, VerifiedProviderGuard)
  @Roles(
    UserRole.SERVICE_PROVIDER,
    UserRole.DOCTOR,
    UserRole.DELIVERY_PARTNER,
    UserRole.RECRUITER,
    UserRole.FINANCIAL_SERVICE_PROVIDER,
  )
  @Post('operations/availability')
  async updateAvailability(
    @Body() dto: UpdateProviderAvailabilityDto,
    @CurrentUser() user: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return {
      success: true,
      data: await this.providersService.setOperationalAvailability(
        user.userId,
        dto.isAvailable,
        req,
      ),
      timestamp: new Date().toISOString(),
    };
  }
}

