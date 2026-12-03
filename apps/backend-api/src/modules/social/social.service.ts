import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.module';
import type { CreateSocialPostDto } from './dto/social.dto';

const FOUNDATION_FEED_POSTS = [
  {
    id: 'post-preview-1',
    title: 'Weekend Farmers & Organic Produce Pop-up in Indiranagar',
    caption: 'Early morning sourdough, cold-pressed oils, and pesticide-free greens available for 20-min neighborhood delivery.',
    format: 'Community Note',
    tags: ['Grocery', 'Local', 'Indiranagar'],
    likesCount: 48,
    commentsCount: 9,
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    author: { id: 'preview-vendor-1', name: 'FreshBasket Co.' },
  },
  {
    id: 'post-preview-2',
    title: 'Monsoon AC & Inverter Readiness Checklist',
    caption: 'Clean condenser coils and check voltage stabilizers before peak summer load. Certified technicians available today.',
    format: 'Guide',
    tags: ['Home Services', 'Care'],
    likesCount: 34,
    commentsCount: 5,
    createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
    author: { id: 'preview-customer-1', name: 'UrbanCare Collective' },
  },
  {
    id: 'post-preview-3',
    title: 'Sunset Acoustic & Street Food Night at Koramangala Amphitheatre',
    caption: 'Doors open at 6 PM. Zero convenience fee for SuperApp Plus members.',
    format: 'Event Highlight',
    tags: ['Events', 'Music', 'Dining'],
    likesCount: 92,
    commentsCount: 16,
    createdAt: new Date(Date.now() - 9 * 60 * 60 * 1000).toISOString(),
    author: { id: 'preview-admin-1', name: 'SuperApp Live' },
  },
];

@Injectable()
export class SocialService {
  constructor(private readonly prisma: PrismaService) {}

  async listPosts() {
    if (!this.prisma.isConnected) {
      return {
        source: 'foundation-config' as const,
        items: FOUNDATION_FEED_POSTS,
      };
    }

    const posts = await this.prisma.socialPost.findMany({
      include: { author: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 40,
    });

    if (posts.length === 0) {
      return {
        source: 'foundation-config' as const,
        items: FOUNDATION_FEED_POSTS,
      };
    }

    return {
      source: 'database' as const,
      items: posts,
    };
  }

  async createPost(authorId: string, dto: CreateSocialPostDto) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to publish community posts');
    }

    return this.prisma.socialPost.create({
      data: {
        authorId,
        title: dto.title.trim(),
        caption: dto.caption.trim(),
        format: dto.format?.trim() || 'Post',
        tags: dto.tags ?? ['Community'],
      },
      include: { author: { select: { id: true, name: true } } },
    });
  }

  async likePost(postId: string) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('Database connection required to persist likes');
    }

    const existing = await this.prisma.socialPost.findUnique({ where: { id: postId } });
    if (!existing) {
      throw new NotFoundException('Social post not found');
    }

    return this.prisma.socialPost.update({
      where: { id: postId },
      data: { likesCount: { increment: 1 } },
      include: { author: { select: { id: true, name: true } } },
    });
  }
}
