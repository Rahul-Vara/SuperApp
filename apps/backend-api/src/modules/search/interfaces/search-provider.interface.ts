import type {
  SearchAuthorizationMode,
  SearchEntityType,
  SearchSortBy,
  SearchSuggestionItem,
} from '@superapp/types';
import type { PreprocessedSearchQuery } from '../utils/search-query-preprocessor.util';

export interface NormalizedSearchQuery {
  q: string;
  qLower: string;
  preprocessed: PreprocessedSearchQuery;
  prefixMode?: boolean;
  category?: string;
  categoryId?: string;
  categorySlugs?: string[];
  subcategory?: string;
  entityType?: SearchEntityType;
  city?: string;
  lat?: number;
  lng?: number;
  sessionId?: string;
  locationOnly: boolean;
  sortBy: SearchSortBy;
  page: number;
  limit: number;
  fetchLimit: number;
}

export interface SearchDocumentResult {
  id: string;
  relevanceScore?: number;
  title: string;
  subtitle: string;
  description: string;
  entityType: SearchEntityType;
  categorySlug: string;
  subcategorySlug?: string | null;
  badge: string;
  city: string;
  distanceKm?: number | null;
  isLocationRelevant: boolean;
  priceValue?: number | null;
  priceLabel?: string | null;
  rating?: number | null;
  popularityScore: number;
  authorizationMode: SearchAuthorizationMode;
  complianceNote?: string | null;
  partnerName?: string | null;
  actionLabel: string;
  targetRoute: string;
  externalUrl?: string | null;
  tags: string[];
  isDemoData?: boolean;
}

export interface SuperSearchProvider {
  readonly providerKey: string;
  readonly supportedTypes: SearchEntityType[];
  search(ctx: NormalizedSearchQuery): Promise<SearchDocumentResult[]>;
  suggest?(
    prefix: string,
    city?: string,
    limit?: number,
    filters?: Partial<NormalizedSearchQuery>,
  ): Promise<SearchSuggestionItem[]>;
}

export const SUPER_SEARCH_PROVIDERS = 'SUPER_SEARCH_PROVIDERS';
