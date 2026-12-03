import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { SearchEntityType, SearchSuggestionItem } from '@superapp/types';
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

interface CatalogSqlRow {
  id: string;
  entityType: SearchEntityType;
  title: string;
  subtitle: string;
  description: string;
  categorySlug: string;
  subcategorySlug: string | null;
  badge: string;
  city: string;
  distanceKm: number | null;
  priceValue: number | null;
  priceLabel: string | null;
  rating: number | null;
  popularityScore: number;
  partnerName: string;
  actionLabel: string;
  targetRoute: string;
  tags: string[];
  isDemoData: boolean;
  ftsRank: number;
  trigramRank: number;
  intentRank: number;
  cityRank: number;
  distanceRank: number;
}

@Injectable()
export class DatabaseCatalogSearchProvider implements SuperSearchProvider {
  readonly providerKey = 'db-catalog-provider';
  readonly supportedTypes: SearchEntityType[] = ['PRODUCT', 'SERVICE', 'LOCAL_BUSINESS'];

  constructor(private readonly prisma: PrismaService) {}

  private async queryCatalogRows(
    query: string,
    filters: Partial<NormalizedSearchQuery> = {},
    city?: string,
    limit = 100,
  ): Promise<CatalogSqlRow[]> {
    if (!this.prisma.isConnected) {
      return [];
    }

    if (filters.entityType && !this.supportedTypes.includes(filters.entityType)) {
      return [];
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
    } = buildSqlRankFragments('c', useTrigram, sqlParams);

    return this.prisma.$queryRaw<CatalogSqlRow[]>(Prisma.sql`
      WITH input AS (
        SELECT
          ${sqlParams.hasQuery}::boolean AS has_query,
          ${sqlParams.normalizedTerm}::text AS normalized_term,
          CASE
            WHEN ${sqlParams.expandedTsExpr}::text IS NULL OR btrim(${sqlParams.expandedTsExpr}::text) = '' THEN NULL
            ELSE to_tsquery('simple', ${sqlParams.expandedTsExpr}::text)
          END AS ts_query,
          ${categorySlugs}::text[] AS category_slugs,
          ${filters.category ?? null}::text AS category_slug,
          ${filters.subcategory ?? null}::text AS subcategory_slug,
          ${filters.entityType ?? null}::text AS entity_type,
          ${filters.locationOnly ?? false}::boolean AS location_only,
          ${requestedCity}::text AS city,
          ${filters.lat ?? null}::double precision AS latitude,
          ${filters.lng ?? null}::double precision AS longitude
      ), catalog_union AS (
        -- 1. Active Products from Approved Vendors
        SELECT
          ('db-prod-' || p."id")::text AS "id",
          'PRODUCT'::text AS "entityType",
          p."name" AS "title",
          (p."unit" || ' • ' || v."businessName")::text AS "subtitle",
          coalesce(p."description", cat."name" || ' product from verified partner.')::text AS "description",
          coalesce(pcat."slug", cat."slug") AS "categorySlug",
          CASE WHEN pcat."slug" IS NOT NULL THEN cat."slug" ELSE NULL END AS "subcategorySlug",
          cat."name" AS "badge",
          v."city",
          coalesce(v."latitude", addr."latitude") AS "latVal",
          coalesce(v."longitude", addr."longitude") AS "lngVal",
          p."price"::double precision AS "priceValue",
          ('₹' || round(p."price")::text)::text AS "priceLabel",
          v."rating"::double precision AS "rating",
          CASE WHEN p."stock" > 0 THEN 86 ELSE 55 END::int AS "popularityScore",
          v."businessName" AS "partnerName",
          'Open Category'::text AS "actionLabel",
          ('/categories/' || cat."slug")::text AS "targetRoute",
          (
            cat."keywords"
            || ARRAY[cat."slug", lower(cat."name"), lower(v."city"), lower(p."sku")]
            || CASE WHEN v."isDemoData" THEN ARRAY['demo'] ELSE ARRAY[]::text[] END
          ) AS "tags",
          v."isDemoData"
        FROM "Product" AS p
        JOIN "Vendor" AS v ON v."id" = p."vendorId"
        JOIN "Category" AS cat ON cat."id" = p."categoryId"
        LEFT JOIN "Category" AS pcat ON pcat."id" = cat."parentId"
        LEFT JOIN LATERAL (
          SELECT a."latitude", a."longitude"
          FROM "Address" AS a
          WHERE a."userId" = v."userId" AND a."latitude" IS NOT NULL AND a."longitude" IS NOT NULL
          ORDER BY a."isDefault" DESC
          LIMIT 1
        ) AS addr ON true
        WHERE p."isActive" = true
          AND v."status" = 'APPROVED'
          AND cat."isActive" = true
          AND cat."isVisible" = true

        UNION ALL

        -- 2. Active Vendor Services from Approved Vendors
        SELECT
          ('db-srv-' || s."id")::text AS "id",
          'SERVICE'::text AS "entityType",
          s."name" AS "title",
          (s."durationLabel" || ' • ' || v."businessName")::text AS "subtitle",
          coalesce(s."description", cat."name" || ' service offered by verified partner.')::text AS "description",
          coalesce(pcat."slug", cat."slug") AS "categorySlug",
          CASE WHEN pcat."slug" IS NOT NULL THEN cat."slug" ELSE NULL END AS "subcategorySlug",
          cat."name" AS "badge",
          v."city",
          coalesce(v."latitude", addr."latitude") AS "latVal",
          coalesce(v."longitude", addr."longitude") AS "lngVal",
          s."basePrice"::double precision AS "priceValue",
          ('₹' || round(s."basePrice")::text)::text AS "priceLabel",
          v."rating"::double precision AS "rating",
          85::int AS "popularityScore",
          v."businessName" AS "partnerName",
          'Book Service'::text AS "actionLabel",
          ('/categories/' || cat."slug")::text AS "targetRoute",
          (
            cat."keywords"
            || ARRAY[cat."slug", lower(cat."name"), lower(v."city")]
            || CASE WHEN v."isDemoData" THEN ARRAY['demo'] ELSE ARRAY[]::text[] END
          ) AS "tags",
          v."isDemoData"
        FROM "VendorService" AS s
        JOIN "Vendor" AS v ON v."id" = s."vendorId"
        JOIN "Category" AS cat ON cat."id" = s."categoryId"
        LEFT JOIN "Category" AS pcat ON pcat."id" = cat."parentId"
        LEFT JOIN LATERAL (
          SELECT a."latitude", a."longitude"
          FROM "Address" AS a
          WHERE a."userId" = v."userId" AND a."latitude" IS NOT NULL AND a."longitude" IS NOT NULL
          ORDER BY a."isDefault" DESC
          LIMIT 1
        ) AS addr ON true
        WHERE s."isActive" = true
          AND v."status" = 'APPROVED'
          AND cat."isActive" = true
          AND cat."isVisible" = true

        UNION ALL

        -- 3. Approved Local Vendors / Businesses
        SELECT
          ('db-biz-' || v."id")::text AS "id",
          'LOCAL_BUSINESS'::text AS "entityType",
          v."businessName" AS "title",
          (cat."name" || ' • ' || v."city" || CASE WHEN v."isDemoData" THEN ' • Demo Partner' ELSE '' END)::text AS "subtitle",
          coalesce(v."description", 'Verified ' || cat."name" || ' partner in ' || v."city" || '.')::text AS "description",
          coalesce(pcat."slug", cat."slug") AS "categorySlug",
          CASE WHEN pcat."slug" IS NOT NULL THEN cat."slug" ELSE NULL END AS "subcategorySlug",
          CASE WHEN v."isDemoData" THEN 'Demo Partner' ELSE 'Verified Partner' END AS "badge",
          v."city",
          coalesce(v."latitude", addr."latitude") AS "latVal",
          coalesce(v."longitude", addr."longitude") AS "lngVal",
          NULL::double precision AS "priceValue",
          v."city" AS "priceLabel",
          v."rating"::double precision AS "rating",
          82::int AS "popularityScore",
          v."businessName" AS "partnerName",
          'Explore Partner'::text AS "actionLabel",
          ('/categories/' || cat."slug")::text AS "targetRoute",
          (
            cat."keywords"
            || ARRAY[lower(v."city"), cat."slug", lower(cat."name")]
            || CASE WHEN v."isDemoData" THEN ARRAY['demo'] ELSE ARRAY[]::text[] END
          ) AS "tags",
          v."isDemoData"
        FROM "Vendor" AS v
        JOIN "Category" AS cat ON cat."id" = v."categoryId"
        LEFT JOIN "Category" AS pcat ON pcat."id" = cat."parentId"
        LEFT JOIN LATERAL (
          SELECT a."latitude", a."longitude"
          FROM "Address" AS a
          WHERE a."userId" = v."userId" AND a."latitude" IS NOT NULL AND a."longitude" IS NOT NULL
          ORDER BY a."isDefault" DESC
          LIMIT 1
        ) AS addr ON true
        WHERE v."status" = 'APPROVED'
          AND cat."isActive" = true
          AND cat."isVisible" = true
      ), base AS (
        SELECT
          c.*,
          CASE
            WHEN input.latitude IS NULL OR input.longitude IS NULL
              OR c."latVal" IS NULL OR c."lngVal" IS NULL THEN NULL
            ELSE 6371.0 * 2.0 * asin(sqrt(LEAST(
              1.0,
              power(sin(radians(c."latVal" - input.latitude) / 2.0), 2.0)
              + cos(radians(input.latitude)) * cos(radians(c."latVal"))
              * power(sin(radians(c."lngVal" - input.longitude) / 2.0), 2.0)
            )))
          END AS "distanceKm",
          (
            setweight(to_tsvector('simple', coalesce(c."title", '')), 'A')
            || setweight(to_tsvector('simple', coalesce(c."badge", '') || ' ' || coalesce(c."categorySlug", '') || ' ' || coalesce(array_to_string(c."tags", ' '), '')), 'B')
            || setweight(to_tsvector('simple', coalesce(c."subtitle", '')), 'C')
            || setweight(to_tsvector('simple', coalesce(c."description", '')), 'D')
          ) AS doc_vector
        FROM catalog_union AS c
        CROSS JOIN input
        WHERE (
          input.category_slugs IS NULL
          OR c."categorySlug" = ANY(input.category_slugs)
          OR coalesce(c."subcategorySlug", '') = ANY(input.category_slugs)
        )
        AND (
          input.category_slug IS NULL
          OR input.category_slugs IS NOT NULL
          OR c."categorySlug" = input.category_slug
          OR c."subcategorySlug" = input.category_slug
        )
        AND (
          input.subcategory_slug IS NULL
          OR c."subcategorySlug" = input.subcategory_slug
          OR c."categorySlug" = input.subcategory_slug
        )
        AND (
          input.entity_type IS NULL
          OR c."entityType" = input.entity_type
        )
      ), matched AS (
        SELECT
          c.*,
          CASE
            WHEN input.ts_query IS NULL THEN 0::real
            ELSE ts_rank_cd(c.doc_vector, input.ts_query)
          END AS "ftsRank",
          CASE
            WHEN NOT input.has_query THEN 0::real
            ELSE ${trigramRankExpr}
          END AS "trigramRank",
          (
            CASE
              WHEN lower(c."title") = input.normalized_term THEN 120
              ${shortTitleCase}
              ELSE 0
            END
            + ${primaryWordBoostExpr}
            + ${preferredCatBoostExpr}
          )::double precision AS "intentRank",
          CASE
            WHEN input.city IS NOT NULL AND lower(c."city") = lower(input.city) THEN 28
            ELSE 0
          END::double precision AS "cityRank",
          CASE
            WHEN c."distanceKm" IS NOT NULL THEN 35.0 / (1.0 + (c."distanceKm" / 12.0))
            ELSE 0.0
          END AS "distanceRank"
        FROM base AS c
        CROSS JOIN input
        WHERE (
          NOT input.has_query
          OR (input.ts_query IS NOT NULL AND c.doc_vector @@ input.ts_query)
          ${shortWordWhereExpr}
          ${trigramWhereExpr}
        )
        AND (
          NOT input.location_only
          OR (c."distanceKm" IS NOT NULL AND c."distanceKm" <= 50.0)
          OR (c."distanceKm" IS NULL AND input.city IS NOT NULL AND lower(c."city") = lower(input.city))
        )
      )
      SELECT
        "id",
        "entityType"::text AS "entityType",
        "title",
        "subtitle",
        "description",
        "categorySlug",
        "subcategorySlug",
        "badge",
        "city",
        "distanceKm",
        "priceValue",
        "priceLabel",
        "rating",
        "popularityScore",
        "partnerName",
        "actionLabel",
        "targetRoute",
        "tags",
        "isDemoData",
        "ftsRank",
        "trigramRank",
        "intentRank",
        "cityRank",
        "distanceRank"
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

  async search(ctx: NormalizedSearchQuery): Promise<SearchDocumentResult[]> {
    const rows = await this.queryCatalogRows(ctx.q, ctx, ctx.city, ctx.fetchLimit);
    return rows.map((row) => ({
      id: row.id,
      relevanceScore: row.ftsRank * 80 + row.trigramRank * 85 + row.intentRank + row.distanceRank,
      title: row.title,
      subtitle: row.subtitle,
      description: row.description,
      entityType: row.entityType,
      categorySlug: row.categorySlug,
      subcategorySlug: row.subcategorySlug,
      badge: row.badge,
      city: row.city,
      distanceKm: row.distanceKm,
      isLocationRelevant: true,
      priceValue: row.priceValue,
      priceLabel: row.priceLabel,
      rating: row.rating,
      popularityScore: row.popularityScore,
      authorizationMode: 'VERIFIED_VENDOR',
      partnerName: row.partnerName,
      actionLabel: row.actionLabel,
      targetRoute: row.targetRoute,
      tags: row.tags,
      isDemoData: row.isDemoData,
    }));
  }

  async suggest(
    prefix: string,
    city?: string,
    limit = 6,
    filters: Partial<NormalizedSearchQuery> = {},
  ): Promise<SearchSuggestionItem[]> {
    const clean = prefix.trim();
    if (!this.prisma.isConnected || !clean) {
      return [];
    }

    const rows = await this.queryCatalogRows(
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
