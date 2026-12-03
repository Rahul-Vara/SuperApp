import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import {
  CurrentUser,
  JwtAuthGuard,
  type AuthenticatedPrincipal,
} from '../auth/auth.guards';
import { CreateSocialPostDto } from './dto/social.dto';
import { SocialService } from './social.service';

@Controller('social')
export class SocialController {
  constructor(private readonly socialService: SocialService) {}

  @Get('posts')
  async list() {
    const result = await this.socialService.listPosts();
    return {
      success: true,
      data: result.items,
      message: `Feed posts loaded from ${result.source}`,
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('posts')
  async create(
    @CurrentUser() user: AuthenticatedPrincipal,
    @Body() dto: CreateSocialPostDto,
  ) {
    return {
      success: true,
      data: await this.socialService.createPost(user.userId, dto),
      timestamp: new Date().toISOString(),
    };
  }

  @UseGuards(JwtAuthGuard)
  @Post('posts/:id/like')
  async like(@Param('id') id: string) {
    return {
      success: true,
      data: await this.socialService.likePost(id),
      timestamp: new Date().toISOString(),
    };
  }
}

