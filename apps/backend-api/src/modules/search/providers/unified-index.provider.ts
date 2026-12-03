import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type {
  SearchAuthorizationMode,
  SearchEntityType,
  SearchSuggestionItem,
} from '@superapp/types';
import { PrismaService } from '../../../prisma/prisma.module';
import type {
  NormalizedSearchQuery,
  SearchDocumentResult,
  SuperSearchProvider,
} from '../interfaces/search-provider.interface';
import {
  buildSqlRankFragments,
  buildSqlSearchParameters,
  preprocessSearchQuery,
} from '../utils/search-query-preprocessor.util';

interface SearchIndexRow {
  id: string;
  ftsRank: number;
  trigramRank: number;
  intentRank: number;
  cityRank: number;
  distanceRank: number;
  distanceKm: number | null;
  title: string;
  subtitle: string;
  description: string;
  entityType: SearchEntityType;
  categorySlug: string;
  subcategorySlug: string | null;
  badge: string;
  city: string;
  isLocationRelevant: boolean;
  priceValue: number | null;
  priceLabel: string | null;
  rating: number | null;
  popularityScore: number;
  authorizationMode: SearchAuthorizationMode;
  complianceNote: string | null;
  partnerName: string | null;
  actionLabel: string;
  targetRoute: string;
  externalUrl: string | null;
  tags: string[];
  isDemoData: boolean;
}

@Injectable()
export class UnifiedIndexSearchProvider implements SuperSearchProvider {
  readonly providerKey = 'postgres-full-text-trigram';
  readonly supportedTypes: SearchEntityType[] = [
    'PRODUCT',
    'SERVICE',
    'DOCTOR',
    'MEDICINE',
    'BANKING',
    'INSURANCE',
    'STOCK',
    'IPO',
    'MUTUAL_FUND',
    'OTT',
    'JOB',
    'PROPERTY',
    'TRAVEL',
    'LOCAL_BUSINESS',
  ];

  constructor(private readonly prisma: PrismaService) {}

  private async findRows(
    query: string,
    filters: Partial<NormalizedSearchQuery> = {},
    city?: string,
    limit = 120,
  ): Promise<SearchIndexRow[]> {
    if (!this.prisma.isConnected) {
      throw new ServiceUnavailableException('PostgreSQL connection required for search');
    }

    const useTrigram = this.prisma.hasPgTrgm || (await this.prisma.ensureSearchExtensions());
    const preprocessed = filters.preprocessed ?? preprocessSearchQuery(query);
    const sqlParams = buildSqlSearchParameters(preprocessed, Boolean(filters.prefixMode));
    const requestedCity = filters.city ?? city ?? null;
    const categorySlugs = filters.categorySlugs?.length ? filters.categorySlugs : null;
    const sortBy = filters.sortBy ?? 'relevance';
    const {
      trigramRankExpr,
      trigramWhereExpr,
      shortWordWhereExpr,
      shortTitleCase,
      primaryWordBoostExpr,
      preferredCatBoostExpr,
    } = buildSqlRankFragments('b', useTrigram, sqlParams);

    return this.prisma.$queryRaw<SearchIndexRow[]>(Prisma.sql`
      WITH input AS (
        SELECT
          ${sqlParams.hasQuery}::boolean AS has_query,
          ${sqlParams.normalizedTerm}::text AS normalized_term,
          CASE
            WHEN ${sqlParams.expandedTsExpr}::text IS NULL OR btrim(${sqlParams.expandedTsExpr}::text) = '' THEN NULL
            ELSE to_tsquery('simple', ${sqlParams.expandedTsExpr}::text)
          END AS ts_query,
          CASE
            WHEN ${sqlParams.primaryTsExpr}::text IS NULL OR btrim(${sqlParams.primaryTsExpr}::text) = '' THEN NULL
            ELSE to_tsquery('simple', ${sqlParams.primaryTsExpr}::text)
          END AS primary_ts_query,
          ${categorySlugs}::text[] AS category_slugs,
          ${filters.category ?? null}::text AS category_slug,
          ${filters.subcategory ?? null}::text AS subcategory_slug,
          ${filters.entityType ?? null}::text AS entity_type,
          ${filters.locationOnly ?? false}::boolean AS location_only,
          ${requestedCity}::text AS city,
          ${filters.lat ?? null}::double precision AS latitude,
          ${filters.lng ?? null}::double precision AS longitude
      ), base AS (
        SELECT
          e."id",
          e."title",
          e."subtitle",
          e."description",
          e."entityType",
          e."categorySlug",
          e."subcategorySlug",
          e."badge",
          e."city",
          e."isLocationRelevant",
          e."isDemoData",
          CASE
            WHEN input.latitude IS NULL OR input.longitude IS NULL
              OR e."latitude" IS NULL OR e."longitude" IS NULL THEN NULL
            ELSE 6371.0 * 2.0 * asin(sqrt(LEAST(
              1.0,
              power(sin(radians(e."latitude" - input.latitude) / 2.0), 2.0)
              + cos(radians(input.latitude)) * cos(radians(e."latitude"))
              * power(sin(radians(e."longitude" - input.longitude) / 2.0), 2.0)
            )))
          END AS "distanceKm",
          e."priceValue",
          e."priceLabel",
          e."rating",
          e."popularityScore",
          e."authorizationMode",
          e."complianceNote",
          e."partnerName",
          e."actionLabel",
          e."targetRoute",
          e."externalUrl",
          e."tags",
          (
            setweight(to_tsvector('simple', coalesce(e."title", '')), 'A')
            || setweight(to_tsvector('simple', coalesce(e."badge", '') || ' ' || coalesce(e."categorySlug", '') || ' ' || coalesce(array_to_string(e."tags", ' '), '')), 'B')
            || setweight(to_tsvector('simple', coalesce(e."subtitle", '')), 'C')
            || setweight(to_tsvector('simple', coalesce(e."description", '')), 'D')
          ) AS doc_vector
        FROM "SearchIndexEntry" AS e
        CROSS JOIN input
        WHERE e."isActive" = true
          AND (
            input.category_slugs IS NULL
            OR e."categorySlug" = ANY(input.category_slugs)
            OR coalesce(e."subcategorySlug", '') = ANY(input.category_slugs)
          )
          AND (
            input.category_slug IS NULL
            OR input.category_slugs IS NOT NULL
            OR e."categorySlug" = input.category_slug
            OR e."subcategorySlug" = input.category_slug
          )
          AND (
            input.subcategory_slug IS NULL
            OR e."subcategorySlug" = input.subcategory_slug
            OR e."categorySlug" = input.subcategory_slug
          )
          AND (
            input.entity_type IS NULL
            OR e."entityType"::text = input.entity_type
          )
      ), matched AS (
        SELECT
          b.*,
          CASE
            WHEN input.ts_query IS NULL THEN 0::real
            ELSE ts_rank_cd(b.doc_vector, input.ts_query)
          END AS "ftsRank",
          CASE
            WHEN NOT input.has_query THEN 0::real
            ELSE ${trigramRankExpr}
          END AS "trigramRank",
          (
            CASE
              WHEN lower(b."title") = input.normalized_term THEN 120
              ${shortTitleCase}
              ELSE 0
            END
            + ${primaryWordBoostExpr}
            + ${preferredCatBoostExpr}
          )::double precision AS "intentRank",
          CASE
            WHEN input.city IS NOT NULL
              AND b."isLocationRelevant"
              AND lower(b."city") = lower(input.city) THEN 28
            WHEN NOT b."isLocationRelevant" THEN 6
            ELSE 0
          END::double precision AS "cityRank",
          CASE
            WHEN b."distanceKm" IS NOT NULL THEN 35.0 / (1.0 + (b."distanceKm" / 12.0))
            ELSE 0.0
          END AS "distanceRank"
        FROM base AS b
        CROSS JOIN input
        WHERE (
          NOT input.has_query
          OR (input.ts_query IS NOT NULL AND b.doc_vector @@ input.ts_query)
          ${shortWordWhereExpr}
          ${trigramWhereExpr}
        )
        AND (
          NOT input.location_only
          OR (
            b."isLocationRelevant" = true
            AND (
              (b."distanceKm" IS NOT NULL AND b."distanceKm" <= 50.0)
              OR (b."distanceKm" IS NULL AND input.city IS NOT NULL AND lower(b."city") = lower(input.city))
            )
          )
        )
      )
      SELECT
        "id",
        "ftsRank",
        "trigramRank",
        "intentRank",
        "cityRank",
        "distanceRank",
        "distanceKm",
        "title",
        "subtitle",
        "description",
        "entityType",
        "categorySlug",
        "subcategorySlug",
        "badge",
        "city",
        "isLocationRelevant",
        "priceValue",
        "priceLabel",
        "rating",
        "popularityScore",
        "authorizationMode",
        "complianceNote",
        "partnerName",
        "actionLabel",
        "targetRoute",
        "externalUrl",
        "tags",
        "isDemoData"
      FROM matched
      ORDER BY
        CASE WHEN ${sortBy} = 'rating' THEN COALESCE("rating", 0) END DESC NULLS LAST,
        CASE WHEN ${sortBy} = 'popularity' THEN "popularityScore" END DESC NULLS LAST,
        CASE WHEN ${sortBy} = 'price_asc' THEN COALESCE("priceValue", 999999999) END ASC,
        CASE WHEN ${sortBy} = 'price_desc' THEN COALESCE("priceValue", -1) END DESC,
        ("ftsRank" * 80.0 + "trigramRank" * 85.0 + "intentRank" + "cityRank" + "distanceRank" + ("popularityScore" * 0.2)) DESC,
        "popularityScore" DESC
      LIMIT ${limit}
    `);
  }

  private toDocument(row: SearchIndexRow): SearchDocumentResult {
    return {
      id: row.id,
      relevanceScore:
        row.ftsRank * 80 + row.trigramRank * 85 + row.intentRank + row.distanceRank,
      title: row.title,
      subtitle: row.subtitle,
      description: row.description,
      entityType: row.entityType,
      categorySlug: row.categorySlug,
      subcategorySlug: row.subcategorySlug,
      badge: row.badge,
      city: row.city,
      distanceKm: row.distanceKm,
      isLocationRelevant: row.isLocationRelevant,
      priceValue: row.priceValue,
      priceLabel: row.priceLabel,
      rating: row.rating,
      popularityScore: row.popularityScore,
      authorizationMode: row.authorizationMode,
      complianceNote: row.complianceNote,
      partnerName: row.partnerName,
      actionLabel: row.actionLabel,
      targetRoute: row.targetRoute,
      externalUrl: row.externalUrl,
      tags: row.tags,
      isDemoData: row.isDemoData,
    };
  }

  async search(ctx: NormalizedSearchQuery): Promise<SearchDocumentResult[]> {
    const rows = await this.findRows(ctx.q, ctx, ctx.city, ctx.fetchLimit);
    return rows.map((row) => this.toDocument(row));
  }

  async suggest(
    prefix: string,
    city?: string,
    limit = 6,
    filters: Partial<NormalizedSearchQuery> = {},
  ): Promise<SearchSuggestionItem[]> {
    const clean = prefix.trim();
    if (!clean) return [];

    const rows = await this.findRows(
      clean,
      { ...filters, prefixMode: true },
      city,
      Math.min(20, Math.max(1, limit)),
    );
    return rows.map((row) => ({
      id: `sug-${row.id}`,
      text: row.title,
      kind: 'ENTITY' as const,
      entityType: row.entityType,
      categorySlug: row.categorySlug,
      targetRoute: `/search?q=${encodeURIComponent(row.title)}&entityType=${row.entityType}`,
      badge: row.badge,
    }));
  }
}
