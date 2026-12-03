import {
  BadRequestException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import type {
  CategorySummary,
  SearchEntityType,
  SearchResultItem,
  SearchSortBy,
  SearchSuggestionItem,
  SuperSearchResponse,
  TrendingSearchItem,
} from '@superapp/types';
import { PrismaService } from '../../prisma/prisma.module';
import { CategoriesService } from '../categories/categories.service';
import type { SearchQueryDto } from './dto/search.dto';
import {
  SUPER_SEARCH_PROVIDERS,
  type NormalizedSearchQuery,
  type SearchDocumentResult,
  type SuperSearchProvider,
} from './interfaces/search-provider.interface';
import {
  preprocessSearchQuery,
  scoreCategoryMatch,
  type PreprocessedSearchQuery,
} from './utils/search-query-preprocessor.util';
import {
  computeSearchFacets,
  scoreSearchDocument,
  sortRankedResults,
} from './utils/search-ranking.util';

const VALID_SORTS = new Set<SearchSortBy>([
  'relevance',
  'rating',
  'popularity',
  'price_asc',
  'price_desc',
]);

export interface SearchSuggestOptions {
  city?: string;
  categoryId?: string;
  lat?: string;
  lng?: string;
  sessionId?: string;
  limit?: number;
}

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly categoriesService: CategoriesService,
    @Inject(SUPER_SEARCH_PROVIDERS)
    private readonly providers: SuperSearchProvider[],
  ) {}

  private normalizeQuery(dto: SearchQueryDto): NormalizedSearchQuery {
    const q = (dto.q ?? '').trim().slice(0, 200);
    const preprocessed = preprocessSearchQuery(q);
    const sortBy: SearchSortBy = VALID_SORTS.has(dto.sort as SearchSortBy)
      ? (dto.sort as SearchSortBy)
      : 'relevance';
    const page = Math.max(1, Number.parseInt(dto.page ?? '1', 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(dto.limit ?? '12', 10) || 12));
    const lat = this.parseCoordinate(dto.lat ?? dto.latitude, -90, 90, 'latitude');
    const lng = this.parseCoordinate(dto.lng ?? dto.longitude, -180, 180, 'longitude');
    if ((lat === undefined) !== (lng === undefined)) {
      throw new BadRequestException(
        'Both latitude (lat) and longitude (lng) are required for location ranking',
      );
    }
    const sessionId = this.normalizeSessionId(dto.sessionId);

    return {
      q,
      qLower: q.toLowerCase(),
      preprocessed,
      category: dto.category && dto.category !== 'all' ? dto.category.trim() : undefined,
      categoryId: dto.categoryId?.trim() || undefined,
      subcategory: dto.subcategory?.trim() || undefined,
      entityType:
        dto.entityType && dto.entityType !== 'ALL'
          ? (dto.entityType.trim().toUpperCase() as SearchEntityType)
          : undefined,
      city: dto.city?.trim() || undefined,
      lat,
      lng,
      sessionId,
      locationOnly: dto.locationOnly === 'true',
      sortBy,
      page,
      limit,
      fetchLimit: Math.min(250, Math.max(80, page * limit + 40)),
    };
  }

  private parseCoordinate(value: string | undefined, min: number, max: number, name: string) {
    if (value === undefined || value.trim() === '') return undefined;
    const number = Number(value);
    if (!Number.isFinite(number) || number < min || number > max) {
      throw new BadRequestException(`${name} must be a valid coordinate between ${min} and ${max}`);
    }
    return number;
  }

  private normalizeSessionId(value?: string) {
    if (!value) return undefined;
    const sessionId = value.trim();
    if (!/^[A-Za-z0-9_-]{16,128}$/.test(sessionId)) {
      throw new BadRequestException('sessionId must be 16 to 128 URL-safe characters');
    }
    return sessionId;
  }

  private resolveCategoryScopeSlugs(
    allCategories: CategorySummary[],
    ctx: Pick<NormalizedSearchQuery, 'categoryId' | 'category'>,
  ): { scopeSlugs?: string[]; emptyMatch: boolean } {
    if (ctx.categoryId) {
      const selected = allCategories.find((c) => c.id === ctx.categoryId);
      if (!selected) {
        return { scopeSlugs: [], emptyMatch: true };
      }
      const children = allCategories.filter((c) => c.parentId === selected.id).map((c) => c.slug);
      return { scopeSlugs: [selected.slug, ...children], emptyMatch: false };
    }

    if (ctx.category) {
      const selected = allCategories.find(
        (c) => c.slug === ctx.category || c.id === ctx.category,
      );
      if (!selected) {
        return { scopeSlugs: [ctx.category], emptyMatch: false };
      }
      const children = allCategories.filter((c) => c.parentId === selected.id).map((c) => c.slug);
      return { scopeSlugs: [selected.slug, ...children], emptyMatch: false };
    }

    return { scopeSlugs: undefined, emptyMatch: false };
  }

  private matchesPreprocessedCategory(
    cat: CategorySummary,
    prep: PreprocessedSearchQuery,
    prefixMode = false,
  ): boolean {
    return scoreCategoryMatch(cat, prep, prefixMode) > 0;
  }

  private filterCategories(all: CategorySummary[], ctx: NormalizedSearchQuery): CategorySummary[] {
    return all.filter((cat) => {
      if (!cat.isActive || cat.isVisible === false) return false;
      if (ctx.categoryId && cat.id !== ctx.categoryId && cat.parentId !== ctx.categoryId) {
        return false;
      }
      if (ctx.category && cat.slug !== ctx.category && cat.parentSlug !== ctx.category) {
        return false;
      }
      if (!ctx.qLower) return true;
      return this.matchesPreprocessedCategory(cat, ctx.preprocessed);
    });
  }

  async searchAll(dto: SearchQueryDto): Promise<SuperSearchResponse> {
    const ctx = this.normalizeQuery(dto);
    const { items: allCategories } = await this.categoriesService.list({
      includeSubcategories: true,
      includeHidden: false,
    });

    const { scopeSlugs, emptyMatch } = this.resolveCategoryScopeSlugs(allCategories, ctx);
    const scopedCtx: NormalizedSearchQuery = {
      ...ctx,
      categorySlugs: scopeSlugs,
    };

    const matchingCategories = this.filterCategories(allCategories, scopedCtx);

    if (emptyMatch) {
      return {
        source: 'database',
        query: ctx.q,
        page: 1,
        limit: ctx.limit,
        total: 0,
        totalPages: 1,
        sortBy: ctx.sortBy,
        categories: [],
        items: [],
        facets: { entityTypes: [], categories: [], cities: [] },
        providersUsed: this.providers.map((p) => p.providerKey),
      };
    }

    const providerBatches = await Promise.all(
      this.providers.map((provider) => provider.search(scopedCtx)),
    );

    const merged = new Map<string, SearchDocumentResult>();
    for (const batch of providerBatches) {
      for (const doc of batch) {
        const dedupKey = `${doc.entityType}:${doc.title.trim().toLowerCase()}`;
        const existing = merged.get(dedupKey);
        if (!existing || (doc.relevanceScore ?? 0) > (existing.relevanceScore ?? 0)) {
          merged.set(dedupKey, doc);
        }
      }
    }

    const filteredDocs = Array.from(merged.values()).filter((doc) => {
      if (scopeSlugs && !scopeSlugs.includes(doc.categorySlug) && !scopeSlugs.includes(doc.subcategorySlug ?? '')) {
        return false;
      }
      if (
        ctx.subcategory &&
        doc.subcategorySlug !== ctx.subcategory &&
        doc.categorySlug !== ctx.subcategory
      ) {
        return false;
      }
      if (ctx.entityType && doc.entityType !== ctx.entityType) {
        return false;
      }
      if (ctx.locationOnly) {
        if (!doc.isLocationRelevant) return false;
        if (doc.distanceKm !== null && doc.distanceKm !== undefined) {
          if (doc.distanceKm > 50) return false;
        } else if (ctx.city && doc.city.toLowerCase() !== ctx.city.toLowerCase()) {
          return false;
        }
      }
      return true;
    });

    const rawScored: SearchResultItem[] = filteredDocs.map((doc) => {
      const { relevanceScore = 0, ...result } = doc;
      const penalty = ctx.preprocessed.suppressedCategories[doc.categorySlug];
      const adjustedProviderScore =
        penalty !== undefined ? Math.round(relevanceScore * penalty) : Math.round(relevanceScore);
      return {
        ...result,
        rankScore: scoreSearchDocument(doc, scopedCtx) + adjustedProviderScore,
      };
    });

    const maxScore = rawScored.reduce((max, item) => Math.max(max, item.rankScore), 0);
    const minScoreThreshold = ctx.q
      ? maxScore >= 400
        ? Math.max(150, Math.round(maxScore * 0.16))
        : Math.min(maxScore, Math.max(70, Math.round(maxScore * 0.3)))
      : 0;
    const scored = ctx.q
      ? rawScored.filter((item) => item.rankScore >= minScoreThreshold)
      : rawScored;

    const facets = computeSearchFacets(scored);
    const sorted = sortRankedResults(scored, ctx.sortBy);
    const total = sorted.length;
    const totalPages = Math.max(1, Math.ceil(total / ctx.limit));
    const safePage = Math.min(ctx.page, totalPages);
    const offset = (safePage - 1) * ctx.limit;
    const items = sorted.slice(offset, offset + ctx.limit);

    if (ctx.sessionId && ctx.q) {
      await this.recordSearchHistory(ctx);
    }

    return {
      source: 'database',
      query: ctx.q,
      page: safePage,
      limit: ctx.limit,
      total,
      totalPages,
      sortBy: ctx.sortBy,
      categories: matchingCategories.slice(0, 12),
      items,
      facets,
      providersUsed: this.providers.map((p) => p.providerKey),
    };
  }

  private async recordSearchHistory(ctx: NormalizedSearchQuery) {
    if (!this.prisma.isConnected || !ctx.sessionId) return;
    await this.prisma.searchHistoryEntry.upsert({
      where: { sessionId_query: { sessionId: ctx.sessionId, query: ctx.q } },
      create: {
        sessionId: ctx.sessionId,
        query: ctx.q,
        categoryId: ctx.categoryId,
        latitude: ctx.lat,
        longitude: ctx.lng,
      },
      update: {
        searchedAt: new Date(),
        categoryId: ctx.categoryId,
        latitude: ctx.lat,
        longitude: ctx.lng,
      },
    });

    const staleEntries = await this.prisma.searchHistoryEntry.findMany({
      where: { sessionId: ctx.sessionId },
      orderBy: { searchedAt: 'desc' },
      skip: 20,
      select: { id: true },
    });
    if (staleEntries.length) {
      await this.prisma.searchHistoryEntry.deleteMany({
        where: { id: { in: staleEntries.map((entry) => entry.id) } },
      });
    }
  }

  async suggest(q = '', options: SearchSuggestOptions = {}): Promise<SearchSuggestionItem[]> {
    const clean = q.trim();
    const preprocessed = preprocessSearchQuery(clean);
    const maxItems = Math.min(20, Math.max(1, options.limit ?? 10));
    const lat = this.parseCoordinate(options.lat, -90, 90, 'latitude');
    const lng = this.parseCoordinate(options.lng, -180, 180, 'longitude');
    if ((lat === undefined) !== (lng === undefined)) {
      throw new BadRequestException(
        'Both latitude (lat) and longitude (lng) are required for location ranking',
      );
    }
    const sessionId = this.normalizeSessionId(options.sessionId);

    const { items: allCategories } = await this.categoriesService.list({
      includeSubcategories: true,
      includeHidden: false,
    });
    const { scopeSlugs } = this.resolveCategoryScopeSlugs(allCategories, {
      categoryId: options.categoryId?.trim() || undefined,
    });

    const filters: Partial<NormalizedSearchQuery> = {
      city: options.city?.trim() || undefined,
      categoryId: options.categoryId?.trim() || undefined,
      categorySlugs: scopeSlugs,
      preprocessed,
      lat,
      lng,
      sessionId,
    };

    const providerSuggestions = await Promise.all(
      this.providers.map((p) =>
        p.suggest ? p.suggest(clean, options.city, maxItems, filters) : Promise.resolve([]),
      ),
    );

    const historyRows =
      sessionId && this.prisma.isConnected
        ? await this.prisma.searchHistoryEntry.findMany({
            where: {
              sessionId,
              ...(clean ? { query: { contains: clean, mode: 'insensitive' as const } } : {}),
            },
            orderBy: { searchedAt: 'desc' },
            take: 5,
          })
        : [];

    const historySuggestions: SearchSuggestionItem[] = historyRows.map((row) => ({
      id: `sug-history-${row.id}`,
      text: row.query,
      kind: 'HISTORY',
      ...(row.categoryId
        ? {
            categorySlug: allCategories.find((cat) => cat.id === row.categoryId)?.slug,
            categoryId: row.categoryId,
          }
        : {}),
      targetRoute: `/search?q=${encodeURIComponent(row.query)}${row.categoryId ? `&categoryId=${encodeURIComponent(row.categoryId)}` : ''}`,
      badge: 'Recent',
    }));

    const categorySuggestions: SearchSuggestionItem[] = allCategories
      .filter((c) => {
        if (filters.categoryId && c.id !== filters.categoryId && c.parentId !== filters.categoryId) {
          return false;
        }
        if (!clean) return c.depth === 0 && c.isFeatured;
        return this.matchesPreprocessedCategory(c, preprocessed, true);
      })
      .map((c) => ({
        category: c,
        score: clean ? scoreCategoryMatch(c, preprocessed, true) : (c.isFeatured ? 10 : 1),
      }))
      .sort(
        (a, b) =>
          b.score - a.score ||
          (b.category.depth === 0 ? 1 : 0) - (a.category.depth === 0 ? 1 : 0),
      )
      .slice(0, 4)
      .map(({ category: c }) => ({
        id: `sug-cat-${c.id}`,
        text: c.name,
        kind: 'CATEGORY' as const,
        entityType: 'CATEGORY' as const,
        categorySlug: c.slug,
        categoryId: c.id,
        targetRoute: `/categories/${c.slug}`,
        badge: c.depth === 1 ? 'Subcategory' : 'Category',
      }));

    const dedup = new Map<string, SearchSuggestionItem>();
    for (const s of [
      ...historySuggestions,
      ...categorySuggestions,
      ...providerSuggestions.flat(),
    ]) {
      const key = `${s.kind}:${s.text.toLowerCase()}`;
      if (!dedup.has(key)) dedup.set(key, s);
    }

    return Array.from(dedup.values()).slice(0, maxItems);
  }

  async getTrending(city?: string): Promise<TrendingSearchItem[]> {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('PostgreSQL connection required for trending searches');
    }

    const rows = await this.prisma.searchTrendingQuery.findMany({
      where: { isActive: true },
      orderBy: { score: 'desc' },
      take: 12,
    });

    return rows.map((row) => {
      const item = {
        query: row.query,
        label: row.label,
        categorySlug: row.categorySlug,
        entityType: row.entityType ? (row.entityType as SearchEntityType) : undefined,
        score: row.score,
      };
      return city && (item.entityType === 'PROPERTY' || item.entityType === 'DOCTOR')
        ? { ...item, label: `${item.label} (${city})` }
        : item;
    });
  }
}
