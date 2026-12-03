import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import type { CategoryDomainKind, CategorySummary, RegulatoryBody } from '@superapp/types';
import { decimalToNumber, toDecimal } from '../../common/utils/money.util';
import { PrismaService } from '../../prisma/prisma.module';
import type { CreateCategoryDto, UpdateCategoryDto } from './dto/categories.dto';

export interface ListCategoriesOptions {
  tree?: boolean;
  includeSubcategories?: boolean;
  includeHidden?: boolean;
  parentSlug?: string;
}

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  private buildTree(flat: CategorySummary[]): CategorySummary[] {
    const byId = new Map<string, CategorySummary>();
    const cloned = flat.map((item) => ({ ...item, children: [] as CategorySummary[] }));
    for (const item of cloned) {
      byId.set(item.id, item);
    }

    const roots: CategorySummary[] = [];
    for (const item of cloned) {
      if (item.parentId && byId.has(item.parentId)) {
        const parent = byId.get(item.parentId)!;
        item.parentSlug = parent.slug;
        parent.children = parent.children ?? [];
        parent.children.push(item);
      } else {
        roots.push(item);
      }
    }

    for (const root of roots) {
      root.children?.sort((a, b) => a.displayOrder - b.displayOrder);
    }
    return roots.sort((a, b) => a.displayOrder - b.displayOrder);
  }

  private async loadFlatCategories(): Promise<{
    items: CategorySummary[];
    source: 'database';
  }> {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('PostgreSQL connection required to read categories');
    }

    const rows = await this.prisma.category.findMany({
      include: {
        parent: { select: { id: true, slug: true } },
        _count: { select: { services: true } },
      },
      orderBy: [{ depth: 'asc' }, { displayOrder: 'asc' }],
    });

    return {
      source: 'database',
      items: rows.map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description,
        iconName: c.iconName,
        accentColor: c.accentColor,
        isActive: c.isActive,
        isVisible: c.isVisible,
        isFeatured: c.isFeatured,
        displayOrder: c.displayOrder,
        commissionRate: decimalToNumber(c.commissionRate),
        parentId: c.parentId,
        parentSlug: c.parent?.slug ?? null,
        depth: c.depth,
        domainKind: c.domainKind as CategoryDomainKind,
        regulatoryBody: c.regulatoryBody as RegulatoryBody,
        keywords: c.keywords,
        serviceCount: c._count.services,
      })),
    };
  }

  async list(options: ListCategoriesOptions = {}): Promise<{
    items: CategorySummary[];
    source: 'database';
  }> {
    const { items: raw, source } = await this.loadFlatCategories();
    const includeHidden = options.includeHidden ?? false;
    const includeSubcategories = options.includeSubcategories ?? true;

    let filtered = raw.filter((cat) =>
      includeHidden ? true : cat.isActive && (cat.isVisible ?? true),
    );

    if (options.parentSlug) {
      const parent = raw.find((c) => c.slug === options.parentSlug);
      filtered = parent ? filtered.filter((c) => c.parentId === parent.id) : [];
      return { source, items: filtered };
    }

    if (options.tree) {
      return { source, items: this.buildTree(filtered) };
    }

    if (!includeSubcategories) {
      filtered = filtered.filter((c) => !c.parentId && (c.depth ?? 0) === 0);
    }

    return { source, items: filtered };
  }

  async getBySlug(slug: string): Promise<CategorySummary> {
    const { items } = await this.loadFlatCategories();
    const tree = this.buildTree(items.filter((c) => c.isActive));
    for (const root of tree) {
      if (root.slug === slug) {
        return root;
      }
      const child = root.children?.find((sub) => sub.slug === slug);
      if (child) {
        return {
          ...child,
          parentSlug: root.slug,
        };
      }
    }
    throw new NotFoundException(`Category '${slug}' not found`);
  }

  async create(dto: CreateCategoryDto) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('PostgreSQL connection required to persist categories');
    }

    let depth = 0;
    if (dto.parentId) {
      const parent = await this.prisma.category.findUnique({ where: { id: dto.parentId } });
      if (!parent) {
        throw new NotFoundException(`Parent category '${dto.parentId}' not found`);
      }
      depth = parent.depth + 1;
    }

    const created = await this.prisma.category.create({
      data: {
        slug: dto.slug.trim().toLowerCase(),
        name: dto.name.trim(),
        description: dto.description.trim(),
        iconName: dto.iconName,
        accentColor: dto.accentColor ?? 'orange',
        commissionRate: toDecimal(dto.commissionRate ?? 10),
        displayOrder: dto.displayOrder ?? 99,
        isActive: dto.isActive ?? true,
        isVisible: dto.isVisible ?? true,
        isFeatured: dto.isFeatured ?? false,
        parentId: dto.parentId ?? null,
        depth,
        domainKind: dto.domainKind ?? 'COMMERCE',
        regulatoryBody: dto.regulatoryBody ?? 'NONE',
        keywords: dto.keywords ?? [],
      },
    });
    return {
      ...created,
      commissionRate: decimalToNumber(created.commissionRate),
    };
  }

  async update(id: string, dto: UpdateCategoryDto) {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('PostgreSQL connection required to update categories');
    }
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException(`Category '${id}' not found`);
    }

    let depth = existing.depth;
    if (dto.parentId !== undefined) {
      if (dto.parentId === null) {
        depth = 0;
      } else {
        const parent = await this.prisma.category.findUnique({ where: { id: dto.parentId } });
        if (!parent) {
          throw new NotFoundException(`Parent category '${dto.parentId}' not found`);
        }
        depth = parent.depth + 1;
      }
    }

    const updated = await this.prisma.category.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
        ...(dto.iconName !== undefined ? { iconName: dto.iconName } : {}),
        ...(dto.accentColor !== undefined ? { accentColor: dto.accentColor } : {}),
        ...(dto.commissionRate !== undefined ? { commissionRate: toDecimal(dto.commissionRate) } : {}),
        ...(dto.displayOrder !== undefined ? { displayOrder: dto.displayOrder } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.isVisible !== undefined ? { isVisible: dto.isVisible } : {}),
        ...(dto.isFeatured !== undefined ? { isFeatured: dto.isFeatured } : {}),
        ...(dto.parentId !== undefined ? { parentId: dto.parentId, depth } : {}),
        ...(dto.domainKind !== undefined ? { domainKind: dto.domainKind } : {}),
        ...(dto.regulatoryBody !== undefined ? { regulatoryBody: dto.regulatoryBody } : {}),
        ...(dto.keywords !== undefined ? { keywords: dto.keywords } : {}),
      },
    });
    return {
      ...updated,
      commissionRate: decimalToNumber(updated.commissionRate),
    };
  }
}
