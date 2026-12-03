import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@superapp/types';
import { JwtAuthGuard, Roles, RolesGuard } from '../auth/auth.guards';
import { CategoriesService } from './categories.service';
import {
  CreateCategoryDto,
  ListCategoriesQueryDto,
  UpdateCategoryDto,
} from './dto/categories.dto';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  async list(@Query() query: ListCategoriesQueryDto) {
    const result = await this.categoriesService.list({
      tree: query.tree === 'true',
      includeSubcategories: query.includeSubcategories !== 'false',
      includeHidden: query.includeHidden === 'true',
      parentSlug: query.parentSlug,
    });
    return {
      success: true,
      data: result.items,
      source: result.source,
      message: `Categories loaded from ${result.source}`,
      timestamp: new Date().toISOString(),
    };
  }

  @Get(':slug')
  async getBySlug(@Param('slug') slug: string) {
    return {
      success: true,
      data: await this.categoriesService.getBySlug(slug),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Post()
  async create(@Body() dto: CreateCategoryDto) {
    return {
      success: true,
      data: await this.categoriesService.create(dto),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateCategoryDto) {
    return {
      success: true,
      data: await this.categoriesService.update(id, dto),
      timestamp: new Date().toISOString(),
    };
  }
}
