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
import { BookingStatus } from '@prisma/client';
import { AuditService } from '../../common/audit/audit.module';
import { OrdersService } from '../orders/orders.service';
import { ServicesService } from '../services/services.service';
import {
  AdminListServicesQueryDto,
  AdminReviewServiceDto,
  AdminServiceActiveDto,
} from '../services/dto/services.dto';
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
  constructor(
    private readonly adminService: AdminService,
    private readonly servicesService: ServicesService,
    private readonly ordersService: OrdersService,
    private readonly auditService: AuditService,
  ) {}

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

  @UseGuards(PermissionsGuard)
  @Permissions('vendors:approve')
  @Get('services')
  async listVendorServices(@Query() query: AdminListServicesQueryDto) {
    const result = await this.servicesService.adminListServices(query);
    return {
      success: true,
      data: result.items,
      pagination: result.pagination,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(PermissionsGuard)
  @Permissions('vendors:approve')
  @Patch('services/:id/review')
  async reviewVendorService(
    @Param('id') id: string,
    @Body() dto: AdminReviewServiceDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return {
      success: true,
      data: await this.servicesService.adminReviewService(id, dto, admin.userId, req),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(PermissionsGuard)
  @Permissions('vendors:approve')
  @Patch('services/:id/status')
  async setVendorServiceStatus(
    @Param('id') id: string,
    @Body() dto: AdminServiceActiveDto,
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    return {
      success: true,
      data: await this.servicesService.adminSetServiceActive(id, dto.isActive, admin.userId, req),
      timestamp: new Date().toISOString(),
    };
  }

  @Get('bookings')
  async listBookings(
    @Query('status') status?: BookingStatus,
    @Query('vendorId') vendorId?: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const result = await this.ordersService.listAdminBookings({
      status: status || undefined,
      vendorId: vendorId || undefined,
      q: q || undefined,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
    return {
      success: true,
      data: result.items,
      pagination: result.pagination,
      timestamp: new Date().toISOString(),
    };
  }

  @Patch('bookings/:id/status')
  async updateBookingStatus(
    @Param('id') id: string,
    @Body() body: { status: BookingStatus },
    @CurrentUser() admin: AuthenticatedPrincipal,
    @Req() req: Request,
  ) {
    const updated = await this.ordersService.updateBookingStatus(id, body.status, admin);
    await this.auditService.logFromRequest(
      req,
      admin.userId,
      'ADMIN_BOOKING_STATUS_UPDATED',
      'Booking',
      id,
      { nextStatus: body.status },
    );
    return {
      success: true,
      data: updated,
      timestamp: new Date().toISOString(),
    };
  }
}
