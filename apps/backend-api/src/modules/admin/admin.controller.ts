import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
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
import { AdminService } from './admin.service';
import {
  AssignRoleDto,
  AuditLogsQueryDto,
  CreateCouponDto,
  VerifyProviderAccountDto,
} from './dto/admin.dto';

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('overview')
  async overview() {
    return {
      success: true,
      data: await this.adminService.getOverview(),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(PermissionsGuard)
  @Permissions('admin:settings')
  @Get('rbac/roles')
  async roles() {
    return {
      success: true,
      data: await this.adminService.listRolesAndPermissions(),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(PermissionsGuard)
  @Permissions('admin:settings')
  @Post('rbac/assign')
  async assignRole(
    @Body() dto: AssignRoleDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return {
      success: true,
      data: await this.adminService.assignRoleToUser(dto, admin.userId, req),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(PermissionsGuard)
  @Permissions('admin:settings')
  @Delete('rbac/assign')
  async revokeRole(
    @Body() dto: AssignRoleDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return {
      success: true,
      data: await this.adminService.revokeRoleFromUser(dto, admin.userId, req),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(PermissionsGuard)
  @Permissions('vendors:approve')
  @Patch('providers/:userId/verify')
  async verifyProvider(
    @Param('userId') userId: string,
    @Body() dto: VerifyProviderAccountDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return {
      success: true,
      data: await this.adminService.verifyProviderAccount(userId, dto, admin.userId, req),
      timestamp: new Date().toISOString(),
    };
  }

  @Get('coupons')
  async coupons() {
    return {
      success: true,
      data: await this.adminService.listCoupons(),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(PermissionsGuard)
  @Permissions('admin:settings')
  @Post('coupons')
  async createCoupon(
    @Body() dto: CreateCouponDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return {
      success: true,
      data: await this.adminService.createCoupon(dto, admin.userId, req),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(PermissionsGuard)
  @Permissions('audit:read')
  @Get('audit-logs')
  async auditLogs(@Query() query: AuditLogsQueryDto) {
    const result = await this.adminService.listAuditLogs(query);
    return {
      success: true,
      data: result.items,
      pagination: result.pagination,
      timestamp: new Date().toISOString(),
    };
  }
}
