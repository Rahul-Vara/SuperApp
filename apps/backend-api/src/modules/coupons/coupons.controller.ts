import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { UserRole } from '@superapp/types';
import {
  CurrentUser,
  JwtAuthGuard,
  OptionalJwtAuthGuard,
  Roles,
  RolesGuard,
  type AuthenticatedPrincipal,
} from '../auth/auth.guards';
import { CouponsService } from './coupons.service';
import { CreatePublicCouponDto, ValidateCouponDto } from './dto/coupons.dto';

@Controller('coupons')
export class CouponsController {
  constructor(private readonly couponsService: CouponsService) {}

  @Get()
  async list() {
    const result = await this.couponsService.listActiveCoupons();
    return {
      success: true,
      data: result.items,
      message: `Coupons loaded from ${result.source}`,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Post('validate')
  async validate(
    @Body() dto: ValidateCouponDto,
    @CurrentUser() user: AuthenticatedPrincipal | null,
  ) {
    return {
      success: true,
      data: await this.couponsService.validateCoupon(dto, user?.userId),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Post()
  async create(@Body() dto: CreatePublicCouponDto) {
    return {
      success: true,
      data: await this.couponsService.createCoupon(dto),
      timestamp: new Date().toISOString(),
    };
  }
}

