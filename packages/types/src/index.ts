export enum UserRole {
  CUSTOMER = 'CUSTOMER',
  VENDOR = 'VENDOR',
  SERVICE_PROVIDER = 'SERVICE_PROVIDER',
  DELIVERY_PARTNER = 'DELIVERY_PARTNER',
  RECRUITER = 'RECRUITER',
  DOCTOR = 'DOCTOR',
  FINANCIAL_SERVICE_PROVIDER = 'FINANCIAL_SERVICE_PROVIDER',
  ADMIN = 'ADMIN',
  SUPER_ADMIN = 'SUPER_ADMIN',
}

export enum VendorStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  SUSPENDED = 'SUSPENDED',
}

export enum IntegrationType {
  INTERNAL = 'INTERNAL',
  DIRECT_VENDOR = 'DIRECT_VENDOR',
  PARTNER_API = 'PARTNER_API',
  EXTERNAL_REDIRECT = 'EXTERNAL_REDIRECT',
}

export enum ServiceStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  COMING_SOON = 'COMING_SOON',
}

export type CategoryDomainKind =
  | 'COMMERCE'
  | 'BOOKING'
  | 'HEALTHCARE'
  | 'FINANCE'
  | 'INSURANCE'
  | 'OTT'
  | 'JOBS'
  | 'UTILITY'
  | 'TRAVEL'
  | 'CIVIC'
  | 'PROFESSIONAL'
  | 'COMMUNITY';

export type RegulatoryBody =
  'NONE' | 'RBI' | 'SEBI' | 'RBI_SEBI' | 'IRDAI' | 'CDSCO_NMC' | 'NPCI_BBPS' | 'GOV_INDIA';

export type SearchEntityType =
  | 'CATEGORY'
  | 'PRODUCT'
  | 'SERVICE'
  | 'DOCTOR'
  | 'MEDICINE'
  | 'BANKING'
  | 'INSURANCE'
  | 'STOCK'
  | 'IPO'
  | 'MUTUAL_FUND'
  | 'OTT'
  | 'JOB'
  | 'PROPERTY'
  | 'TRAVEL'
  | 'LOCAL_BUSINESS';

export type SearchAuthorizationMode =
  | 'INTERNAL_CATALOG'
  | 'VERIFIED_VENDOR'
  | 'AUTHORIZED_PARTNER_LINK'
  | 'INFORMATIONAL_DISCOVERY'
  | 'OFFICIAL_GOV_REDIRECT';

export type SearchSortBy = 'relevance' | 'rating' | 'popularity' | 'price_asc' | 'price_desc';

export interface ApiPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrevious: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  pagination?: ApiPaginationMeta;
  message?: string;
  timestamp: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  roles?: UserRole[];
  permissions?: string[];
  emailVerified?: boolean;
  phoneVerified?: boolean;
  passwordRotationRequired?: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface AuthSession {
  user: UserSummary;
  sessionMode?: 'cookie' | 'token';
  accessToken?: string;
}

export interface CategorySummary {
  id: string;
  slug: string;
  name: string;
  description: string;
  iconName: string;
  accentColor: string;
  isActive: boolean;
  isVisible?: boolean;
  isFeatured?: boolean;
  displayOrder: number;
  commissionRate: number;
  parentId?: string | null;
  parentSlug?: string | null;
  depth?: number;
  domainKind?: CategoryDomainKind;
  regulatoryBody?: RegulatoryBody;
  keywords?: string[];
  serviceCount?: number;
  children?: CategorySummary[];
}

export interface SearchResultItem {
  id: string;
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
  rankScore: number;
  tags: string[];
  isDemoData?: boolean;
}

export interface SearchFacetCount {
  key: string;
  label: string;
  count: number;
}

export interface SuperSearchResponse {
  source: 'database';
  query: string;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  sortBy: SearchSortBy;
  categories: CategorySummary[];
  items: SearchResultItem[];
  facets: {
    entityTypes: SearchFacetCount[];
    categories: SearchFacetCount[];
    cities: SearchFacetCount[];
  };
  providersUsed: string[];
}

export interface SearchSuggestionItem {
  id: string;
  text: string;
  kind: 'CATEGORY' | 'ENTITY' | 'KEYWORD' | 'HISTORY';
  entityType?: SearchEntityType;
  categorySlug?: string;
  categoryId?: string;
  targetRoute: string;
  badge?: string;
}

export interface TrendingSearchItem {
  query: string;
  label: string;
  categorySlug: string;
  entityType?: SearchEntityType;
  score: number;
}

export interface ServiceRegistryEntry {
  id: string;
  key: string;
  name: string;
  categorySlug: string;
  description: string;
  integrationType: IntegrationType;
  status: ServiceStatus;
  routePath: string;
  apiPrefix: string;
  version: string;
  capabilities: string[];
}

export interface VendorSummary {
  id: string;
  businessName: string;
  ownerName: string;
  email: string;
  city: string;
  categorySlug: string;
  status: VendorStatus;
  rating: number;
  totalOrders: number;
  isDemoData?: boolean;
}

export interface VendorProductItem {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  stock: number;
  status: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
}

export interface VendorServiceItem {
  id: string;
  name: string;
  category: string;
  basePrice: number;
  durationLabel: string;
  isActive: boolean;
}

export interface OrderPreview {
  id: string;
  orderNumber: string;
  customerName: string;
  category: string;
  itemsSummary: string;
  amount: number;
  status: 'PENDING' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
}

export interface BookingPreview {
  id: string;
  bookingCode: string;
  customerName: string;
  serviceName: string;
  category: string;
  scheduledAt: string;
  amount: number;
  status: 'SCHEDULED' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
}

export interface HealthCheckPayload {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  uptimeSeconds: number;
  timestamp: string;
  dependencies: {
    database: 'connected' | 'disconnected';
    redis: 'connected' | 'unavailable';
    websocket: 'ready';
  };
}
