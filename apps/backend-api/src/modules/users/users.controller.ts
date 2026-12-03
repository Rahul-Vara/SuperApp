import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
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
  CreateAddressDto,
  ListUsersQueryDto,
  UpdateProfileDto,
  UpdateUserStatusDto,
} from './dto/users.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Permissions('users:read')
  @Get()
  async list(@Query() query: ListUsersQueryDto) {
    const result = await this.usersService.listUsers(query);
    return {
      success: true,
      data: result.items,
      pagination: result.pagination,
      message: `Users fetched from ${result.source}`,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get('me')
  async me(@CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.usersService.getProfile(user.userId),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Patch('me')
  async updateMe(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() dto: UpdateProfileDto,
    @Req() req: Request,
  ) {
    return {
      success: true,
      data: await this.usersService.updateProfile(user.userId, dto, req),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Get('me/addresses')
  async myAddresses(@CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.usersService.listAddresses(user.userId),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('me/addresses')
  async createMyAddress(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() dto: CreateAddressDto,
  ) {
    return {
      success: true,
      data: await this.usersService.addAddress(user.userId, dto),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Patch(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return {
      success: true,
      data: await this.usersService.setUserStatus(id, dto.isActive, admin.userId, req),
      timestamp: new Date().toISOString(),
    };
  }
}
