import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import {
  CurrentUser,
  JwtAuthGuard,
  type AuthenticatedPrincipal,
} from '../auth/auth.guards';
import { SubscribeMembershipDto } from './dto/membership.dto';
import { MembershipService } from './membership.service';

@Controller('membership')
export class MembershipController {
  constructor(private readonly membershipService: MembershipService) {}

  @Get('plans')
  async plans() {
    const result = await this.membershipService.listPlans();
    return {
      success: true,
      data: result.items,
      message: `Membership plans loaded from ${result.source}`,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async myMembership(@CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.membershipService.getMySubscription(user.userId),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('subscribe')
  async subscribe(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() dto: SubscribeMembershipDto,
  ) {
    return {
      success: true,
      data: await this.membershipService.subscribe(user.userId, dto),
      timestamp: new Date().toISOString(),
    };
  }
}

