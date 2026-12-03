import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@superapp/types';
import {
  CurrentUser,
  JwtAuthGuard,
  Permissions,
  PermissionsGuard,
  Roles,
  RolesGuard,
  VerifiedProviderGuard,
  type AuthenticatedPrincipal,
} from '../auth/auth.guards';
import {
  CartItemDto,
  CreateBookingDto,
  CreateOrderDto,
  ListBookingsQueryDto,
  ListOrdersQueryDto,
  UpdateBookingStatusDto,
  UpdateOrderStatusDto,
} from './dto/orders.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get('cart')
  async getCart(@CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.ordersService.getMyCart(user.userId),
      timestamp: new Date().toISOString(),
    };
  }

  @Post('cart/items')
  async addCartItem(@CurrentUser() user: AuthenticatedPrincipal, @Body() dto: CartItemDto) {
    return {
      success: true,
      data: await this.ordersService.upsertCartItem(user.userId, dto),
      timestamp: new Date().toISOString(),
    };
  }

  @Delete('cart')
  async clearCart(@CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.ordersService.clearMyCart(user.userId),
      timestamp: new Date().toISOString(),
    };
  }

  @Get()
  async listOrders(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Query() query: ListOrdersQueryDto,
  ) {
    const result = await this.ordersService.listOrders(user, query);
    return {
      success: true,
      data: result.items,
      pagination: result.pagination,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(RolesGuard, PermissionsGuard)
  @Roles(UserRole.CUSTOMER)
  @Permissions('orders:create')
  @Post()
  async createOrder(@CurrentUser() user: AuthenticatedPrincipal, @Body() dto: CreateOrderDto) {
    return {
      success: true,
      data: await this.ordersService.createOrder(user.userId, dto),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.CUSTOMER)
  @Post(':id/cancel')
  async cancelMyOrder(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return {
      success: true,
      data: await this.ordersService.cancelMyOrder(id, user.userId),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(RolesGuard, PermissionsGuard, VerifiedProviderGuard)
  @Roles(UserRole.VENDOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Permissions('orders:manage')
  @Patch(':id/status')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateOrderStatusDto,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return {
      success: true,
      data: await this.ordersService.updateOrderStatus(id, dto.status, user),
      timestamp: new Date().toISOString(),
    };
  }

  @Get('bookings')
  async listBookings(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Query() query: ListBookingsQueryDto,
  ) {
    const result = await this.ordersService.listBookings(user, query);
    return {
      success: true,
      data: result.items,
      pagination: result.pagination,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.CUSTOMER)
  @Post('bookings')
  async createBooking(@CurrentUser() user: AuthenticatedPrincipal, @Body() dto: CreateBookingDto) {
    return {
      success: true,
      data: await this.ordersService.createBooking(user.userId, dto),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(RolesGuard)
  @Roles(UserRole.CUSTOMER)
  @Post('bookings/:id/cancel')
  async cancelBooking(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return {
      success: true,
      data: await this.ordersService.cancelMyBooking(id, user.userId),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(RolesGuard, PermissionsGuard, VerifiedProviderGuard)
  @Roles(UserRole.VENDOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Permissions('orders:manage')
  @Patch('bookings/:id/status')
  async updateBookingStatus(
    @Param('id') id: string,
    @Body() dto: UpdateBookingStatusDto,
    @CurrentUser() user: AuthenticatedPrincipal,
  ) {
    return {
      success: true,
      data: await this.ordersService.updateBookingStatus(id, dto.status, user),
      timestamp: new Date().toISOString(),
    };
  }
}

