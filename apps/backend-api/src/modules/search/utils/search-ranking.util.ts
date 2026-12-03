import type { SearchFacetCount, SearchResultItem, SearchSortBy } from '@superapp/types';
import type {
  NormalizedSearchQuery,
  SearchDocumentResult,
} from '../interfaces/search-provider.interface';
import { hasWholeWordMatch } from './search-query-preprocessor.util';

const ENTITY_LABELS: Record<string, string> = {
  CATEGORY: 'Categories',
  PRODUCT: 'Products',
  SERVICE: 'Services',
  DOCTOR: 'Doctors',
  MEDICINE: 'Medicines',
  BANKING: 'Banking & Loans',
  INSURANCE: 'Insurance',
  STOCK: 'Stocks & ETFs',
  IPO: 'IPOs',
  MUTUAL_FUND: 'Mutual Funds',
  OTT: 'OTT & Streaming',
  JOB: 'Jobs & Careers',
  PROPERTY: 'Properties',
  TRAVEL: 'Travel & Stays',
  LOCAL_BUSINESS: 'Local Businesses',
};

export function scoreSearchDocument(doc: SearchDocumentResult, ctx: NormalizedSearchQuery): number {
  let textScore = 0;
  const titleLower = doc.title.toLowerCase();
  const subtitleLower = doc.subtitle.toLowerCase();
  const descLower = doc.description.toLowerCase();
  const badgeLower = doc.badge.toLowerCase();
  const tagsLower = doc.tags.map((t) => t.toLowerCase());
  const { preprocessed } = ctx;

  if (preprocessed.normalizedQuery) {
    if (titleLower === preprocessed.normalizedQuery) {
      textScore += 95;
    } else if (titleLower.startsWith(preprocessed.normalizedQuery)) {
      textScore += 55;
    }

    for (const token of preprocessed.correctedTokens) {
      if (hasWholeWordMatch(titleLower, token)) {
        textScore += 48;
      } else if (token.length >= 4 && titleLower.includes(token)) {
        textScore += 28;
      }

      if (hasWholeWordMatch(badgeLower, token) || tagsLower.some((t) => t === token)) {
        textScore += 32;
      } else if (tagsLower.some((t) => hasWholeWordMatch(t, token))) {
        textScore += 24;
      }

      if (hasWholeWordMatch(subtitleLower, token)) {
        textScore += 18;
      }
      if (hasWholeWordMatch(descLower, token)) {
        textScore += 10;
      }
    }

    if (preprocessed.correctedTokens.length >= 2) {
      const allMatched = preprocessed.correctedTokens.every(
        (token) =>
          hasWholeWordMatch(titleLower, token) ||
          hasWholeWordMatch(badgeLower, token) ||
          tagsLower.some((t) => hasWholeWordMatch(t, token)),
      );
      if (allMatched) {
        textScore += 75;
      }
    }

    for (const term of preprocessed.expandedTerms) {
      if (preprocessed.correctedTokens.includes(term)) continue;
      if (hasWholeWordMatch(titleLower, term) || tagsLower.some((t) => hasWholeWordMatch(t, term))) {
        textScore += 18;
      } else if (hasWholeWordMatch(subtitleLower, term) || hasWholeWordMatch(descLower, term)) {
        textScore += 8;
      }
    }

    if (preprocessed.preferredCategories.includes(doc.categorySlug)) {
      textScore += 42;
    }
    if (doc.subcategorySlug && preprocessed.preferredSubcategories.includes(doc.subcategorySlug)) {
      textScore += 28;
    }
    if (preprocessed.preferredEntityTypes.includes(doc.entityType)) {
      textScore += 14;
    }

    const penalty = preprocessed.suppressedCategories[doc.categorySlug];
    if (penalty !== undefined) {
      textScore = Math.round(textScore * penalty);
    }
  } else {
    textScore += 25;
  }

  let contextScore = 0;
  if (ctx.category && doc.categorySlug === ctx.category) {
    contextScore += 20;
  }
  if (ctx.subcategory && doc.subcategorySlug === ctx.subcategory) {
    contextScore += 24;
  }

  if (doc.distanceKm !== null && doc.distanceKm !== undefined) {
    contextScore += Math.round(35 / (1 + doc.distanceKm / 12));
  } else if (ctx.city) {
    const cityLower = ctx.city.toLowerCase();
    if (doc.isLocationRelevant && doc.city.toLowerCase() === cityLower) {
      contextScore += 28;
    } else if (doc.city === 'Pan-India') {
      contextScore += 6;
    }
  }

  contextScore += Math.round((doc.rating ?? 4.2) * 3);
  contextScore += Math.round(doc.popularityScore * 0.2);

  return textScore + contextScore;
}

export function sortRankedResults(items: SearchResultItem[], sortBy: SearchSortBy): SearchResultItem[] {
  const copy = [...items];
  switch (sortBy) {
    case 'rating':
      return copy.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || b.rankScore - a.rankScore);
    case 'popularity':
      return copy.sort((a, b) => b.popularityScore - a.popularityScore || b.rankScore - a.rankScore);
    case 'price_asc':
      return copy.sort(
        (a, b) =>
          (a.priceValue ?? Number.MAX_SAFE_INTEGER) - (b.priceValue ?? Number.MAX_SAFE_INTEGER) ||
          b.rankScore - a.rankScore,
      );
    case 'price_desc':
      return copy.sort(
        (a, b) => (b.priceValue ?? -1) - (a.priceValue ?? -1) || b.rankScore - a.rankScore,
      );
    case 'relevance':
    default:
      return copy.sort((a, b) => b.rankScore - a.rankScore || b.popularityScore - a.popularityScore);
  }
}

export function computeSearchFacets(items: SearchResultItem[]): {
  entityTypes: SearchFacetCount[];
  categories: SearchFacetCount[];
  cities: SearchFacetCount[];
} {
  const typeCounts = new Map<string, number>();
  const categoryCounts = new Map<string, number>();
  const cityCounts = new Map<string, number>();

  for (const item of items) {
    typeCounts.set(item.entityType, (typeCounts.get(item.entityType) ?? 0) + 1);
    categoryCounts.set(item.categorySlug, (categoryCounts.get(item.categorySlug) ?? 0) + 1);
    cityCounts.set(item.city, (cityCounts.get(item.city) ?? 0) + 1);
  }

  return {
    entityTypes: Array.from(typeCounts.entries())
      .map(([key, count]) => ({ key, label: ENTITY_LABELS[key] ?? key, count }))
      .sort((a, b) => b.count - a.count),
    categories: Array.from(categoryCounts.entries())
      .map(([key, count]) => ({ key, label: key, count }))
      .sort((a, b) => b.count - a.count),
    cities: Array.from(cityCounts.entries())
      .map(([key, count]) => ({ key, label: key, count }))
      .sort((a, b) => b.count - a.count),
  };
}
