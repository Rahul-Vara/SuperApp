import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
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
import { CreateProductDto, UpdateProductDto } from './dto/products.dto';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  async list(@Query('category') categorySlug?: string) {
    const result = await this.productsService.listProducts(categorySlug);
    return {
      success: true,
      data: result.items,
      message: `Products loaded from ${result.source}`,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.VENDOR)
  @Get('mine')
  async listMine(@CurrentUser() user: AuthenticatedPrincipal) {
    return {
      success: true,
      data: await this.productsService.listMine(user.userId),
      timestamp: new Date().toISOString(),
    };
  }

  @Get(':id')
  async getById(@Param('id') id: string) {
    return {
      success: true,
      data: await this.productsService.getProductById(id),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard, VerifiedProviderGuard)
  @Roles(UserRole.VENDOR)
  @Permissions('products:manage')
  @Post()
  async create(@CurrentUser() user: AuthenticatedPrincipal, @Body() dto: CreateProductDto) {
    return {
      success: true,
      data: await this.productsService.createForVendor(user.userId, dto),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard, VerifiedProviderGuard)
  @Roles(UserRole.VENDOR)
  @Permissions('products:manage')
  @Patch(':id')
  async update(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() dto: UpdateProductDto,
  ) {
    return {
      success: true,
      data: await this.productsService.updateProduct(id, user.userId, dto),
      timestamp: new Date().toISOString(),
    };
  }
}

