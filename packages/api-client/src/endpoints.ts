import type {
  ApiResponse,
  AuthSession,
  CategoryDomainKind,
  CategorySummary,
  HealthCheckPayload,
  RegulatoryBody,
  SearchEntityType,
  SearchSortBy,
  SearchSuggestionItem,
  ServiceRegistryEntry,
  SuperSearchResponse,
  TrendingSearchItem,
  UserSummary,
  VendorSummary,
} from '@superapp/types';
import { SuperAppHttpClient, type ApiClientConfig } from './client';

export interface SearchQueryInput {
  q?: string;
  category?: string;
  categoryId?: string;
  subcategory?: string;
  entityType?: SearchEntityType | 'ALL';
  city?: string;
  lat?: number;
  lng?: number;
  sessionId?: string;
  locationOnly?: boolean;
  sort?: SearchSortBy;
  page?: number;
  limit?: number;
}

export interface WalletSummaryData {
  account: {
    id: string;
    userId: string;
    upiHandle: string | null;
    gatewayStatus: string;
  };
  liveBalanceInr: number;
  settlementMode: string;
  notice: string;
  recentTransactions: unknown[];
}

export interface MembershipPlanItem {
  id: string;
  code: string;
  name: string;
  tagline: string;
  monthlyPrice: number;
  annualPrice: number;
  benefits: string[];
  isActive: boolean;
}

export interface CouponValidationResult {
  valid: boolean;
  code: string;
  discountAmount: number;
  finalTotal: number;
  title?: string;
  reason?: string;
}

export interface TrackingLookupResult {
  referenceCode: string;
  source: string;
  status: string;
  notice?: string;
  events: Array<{
    id: string;
    referenceCode: string;
    stepKey: string;
    title: string;
    description: string;
    locationLabel?: string | null;
    createdAt: string;
  }>;
  order?: unknown;
  booking?: unknown;
}

export interface SocialPostItem {
  id: string;
  title: string;
  caption: string;
  format: string;
  tags: string[];
  likesCount: number;
  commentsCount: number;
  createdAt: string;
  author: { id: string; name: string };
}

export interface AiChatResponseData {
  reply: string;
  provider: string;
  model: string;
  suggestions: Array<{ label: string; route: string }>;
  emergencyNotice?: string;
  notice?: string;
}

export function createSuperAppApi(config: ApiClientConfig) {
  const http = new SuperAppHttpClient(config);

  return {
    setOnUnauthorizedHandler: (handler?: () => void) => http.setOnUnauthorizedHandler(handler),
    health: {
      check: () => http.request<HealthCheckPayload>('/health'),
    },
    auth: {
      login: (body: { email: string; password: string }) =>
        http.request<ApiResponse<AuthSession>>('/auth/login', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      customerLogin: (body: { email: string; password: string }) =>
        http.request<ApiResponse<AuthSession>>('/auth/customer/login', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      vendorLogin: (body: { email: string; password: string }) =>
        http.request<ApiResponse<AuthSession>>('/auth/vendor/login', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      adminLogin: (body: { email: string; password: string }) =>
        http.request<ApiResponse<AuthSession>>('/auth/admin/login', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      superAdminLogin: (body: { email: string; password: string }) =>
        http.request<ApiResponse<AuthSession>>('/auth/super-admin/login', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      register: (body: {
        name: string;
        email: string;
        password: string;
        phone?: string;
        city?: string;
      }) =>
        http.request<ApiResponse<AuthSession>>('/auth/register', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      vendorRegister: (body: {
        name: string;
        email: string;
        password: string;
        phone?: string;
        businessName: string;
        city: string;
        categorySlug: string;
      }) =>
        http.request<ApiResponse<AuthSession>>('/auth/vendor/register', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      requestOtp: (body: {
        identifier: string;
        purpose?: 'LOGIN' | 'VERIFY_PHONE' | 'VERIFY_EMAIL' | 'PASSWORD_RESET';
      }) =>
        http.request<
          ApiResponse<{
            identifier: string;
            expiresInMinutes: number;
            deliveryMode: string;
            sandboxPreviewOtp?: string;
          }>
        >('/auth/otp/request', { method: 'POST', body: JSON.stringify(body) }),
      verifyOtp: (body: {
        identifier: string;
        otp: string;
        purpose?: 'LOGIN' | 'VERIFY_PHONE' | 'VERIFY_EMAIL' | 'PASSWORD_RESET';
      }) =>
        http.request<
          ApiResponse<{
            verified: boolean;
            identifier: string;
            purpose?: string;
            hasAccount?: boolean;
            session?: AuthSession;
          }>
        >('/auth/otp/verify', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      requestEmailVerification: (email: string) =>
        http.request<
          ApiResponse<{
            email: string;
            expiresInMinutes: number;
            deliveryMode: string;
            sandboxPreviewOtp?: string;
          }>
        >('/auth/email/request-verification', {
          method: 'POST',
          body: JSON.stringify({ email }),
        }),
      verifyEmail: (body: { email: string; otp: string }) =>
        http.request<ApiResponse<{ email: string; emailVerified: boolean }>>(
          '/auth/email/verify',
          {
            method: 'POST',
            body: JSON.stringify(body),
          },
        ),
      forgotPassword: (email: string) =>
        http.request<
          ApiResponse<{
            email: string;
            expiresInMinutes: number;
            deliveryMode: string;
            sandboxPreviewOtp?: string;
          }>
        >('/auth/password/forgot', {
          method: 'POST',
          body: JSON.stringify({ email }),
        }),
      resetPassword: (body: { email: string; otp: string; newPassword: string }) =>
        http.request<ApiResponse<{ reset: boolean; sessionsRevoked: boolean }>>(
          '/auth/password/reset',
          {
            method: 'POST',
            body: JSON.stringify(body),
          },
        ),
      changePassword: (body: { currentPassword: string; newPassword: string }) =>
        http.request<ApiResponse<AuthSession>>('/auth/password/change', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      refresh: () =>
        http.request<ApiResponse<AuthSession>>('/auth/refresh', {
          method: 'POST',
          body: JSON.stringify({}),
        }),
      logout: () =>
        http.request<ApiResponse<{ revoked: boolean }>>('/auth/logout', {
          method: 'POST',
          body: JSON.stringify({}),
        }),
      logoutAll: () =>
        http.request<ApiResponse<{ revoked: boolean }>>('/auth/logout-all', {
          method: 'POST',
          body: JSON.stringify({}),
        }),
      sessions: () =>
        http.request<
          ApiResponse<
            Array<{
              id: string;
              userAgent?: string | null;
              ipAddress?: string | null;
              createdAt: string;
              expiresAt: string;
            }>
          >
        >('/auth/sessions'),
      revokeSession: (sessionId: string) =>
        http.request<ApiResponse<{ revoked: boolean }>>(
          `/auth/sessions/${encodeURIComponent(sessionId)}`,
          { method: 'DELETE' },
        ),
      me: () => http.request<ApiResponse<UserSummary>>('/auth/me'),
    },
    categories: {
      list: (opts?: {
        tree?: boolean;
        includeSubcategories?: boolean;
        includeHidden?: boolean;
      }) => {
        const params = new URLSearchParams();
        if (opts?.tree) params.set('tree', 'true');
        if (opts?.includeSubcategories !== undefined) {
          params.set('includeSubcategories', String(opts.includeSubcategories));
        }
        if (opts?.includeHidden !== undefined) {
          params.set('includeHidden', String(opts.includeHidden));
        }
        const qs = params.toString();
        return http.request<ApiResponse<CategorySummary[]>>(
          qs ? `/categories?${qs}` : '/categories',
        );
      },
      getBySlug: (slug: string) =>
        http.request<ApiResponse<CategorySummary>>(`/categories/${slug}`),
      create: (body: {
        slug: string;
        name: string;
        description: string;
        iconName: string;
        accentColor?: string;
        commissionRate?: number;
        displayOrder?: number;
        isActive?: boolean;
        isVisible?: boolean;
        parentId?: string | null;
        domainKind?: CategoryDomainKind;
        regulatoryBody?: RegulatoryBody;
        keywords?: string[];
      }) =>
        http.request<ApiResponse<CategorySummary>>('/categories', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      update: (
        id: string,
        body: Partial<{
          name: string;
          description: string;
          iconName: string;
          accentColor: string;
          commissionRate: number;
          displayOrder: number;
          isActive: boolean;
          isVisible: boolean;
          parentId: string | null;
          domainKind: CategoryDomainKind;
          regulatoryBody: RegulatoryBody;
          keywords: string[];
        }>,
      ) =>
        http.request<ApiResponse<CategorySummary>>(`/categories/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
    },
    vendors: {
      list: (opts?: { city?: string; category?: string }) => {
        const params = new URLSearchParams();
        if (opts?.city) params.set('city', opts.city);
        if (opts?.category) params.set('category', opts.category);
        const qs = params.toString();
        return http.request<ApiResponse<VendorSummary[]>>(qs ? `/vendors?${qs}` : '/vendors');
      },
      me: () => http.request<ApiResponse<Record<string, unknown>>>('/vendors/me'),
      updateMe: (body: {
        businessName?: string;
        ownerName?: string;
        city?: string;
        categorySlug?: string;
        gstNumber?: string;
        panNumber?: string;
        supportEmail?: string;
        supportPhone?: string;
      }) =>
        http.request<ApiResponse<Record<string, unknown>>>('/vendors/me', {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
      updateStatus: (id: string, status: string) =>
        http.request<ApiResponse<VendorSummary>>(`/vendors/${encodeURIComponent(id)}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }),
    },
    users: {
      list: (opts?: { page?: number; limit?: number; role?: string; search?: string }) => {
        const params = new URLSearchParams();
        if (opts?.page) params.set('page', String(opts.page));
        if (opts?.limit) params.set('limit', String(opts.limit));
        if (opts?.role) params.set('role', opts.role);
        if (opts?.search) params.set('search', opts.search);
        const qs = params.toString();
        return http.request<ApiResponse<UserSummary[]>>(qs ? `/users?${qs}` : '/users');
      },
      updateStatus: (id: string, isActive: boolean) =>
        http.request<ApiResponse<UserSummary>>(`/users/${encodeURIComponent(id)}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ isActive }),
        }),
      me: () => http.request<ApiResponse<Record<string, unknown>>>('/users/me'),
      updateMe: (body: {
        name?: string;
        phone?: string;
        defaultCity?: string;
        defaultArea?: string;
        emergencyContact?: string;
      }) =>
        http.request<ApiResponse<Record<string, unknown>>>('/users/me', {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
      myAddresses: () => http.request<ApiResponse<unknown[]>>('/users/me/addresses'),
      addAddress: (body: {
        label?: string;
        line1: string;
        landmark?: string;
        area: string;
        city: string;
        state: string;
        pincode: string;
        isDefault?: boolean;
      }) =>
        http.request<ApiResponse<unknown>>('/users/me/addresses', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
    },
    serviceRegistry: {
      list: () => http.request<ApiResponse<ServiceRegistryEntry[]>>('/service-registry'),
    },
    services: {
      list: (
        params?:
          | string
          | {
              category?: string;
              q?: string;
              city?: string;
              minPrice?: number;
              maxPrice?: number;
              availableOnly?: boolean;
              sortBy?: string;
              page?: number;
              limit?: number;
            },
      ) => {
        if (!params) return http.request<ApiResponse<unknown[]>>('/services');
        if (typeof params === 'string') {
          return http.request<ApiResponse<unknown[]>>(
            `/services?category=${encodeURIComponent(params)}`,
          );
        }
        const qs = new URLSearchParams();
        if (params.category) qs.set('category', params.category);
        if (params.q) qs.set('q', params.q);
        if (params.city) qs.set('city', params.city);
        if (params.minPrice !== undefined) qs.set('minPrice', String(params.minPrice));
        if (params.maxPrice !== undefined) qs.set('maxPrice', String(params.maxPrice));
        if (params.availableOnly !== undefined) qs.set('availableOnly', String(params.availableOnly));
        if (params.sortBy) qs.set('sortBy', params.sortBy);
        if (params.page) qs.set('page', String(params.page));
        if (params.limit) qs.set('limit', String(params.limit));
        const queryStr = qs.toString();
        return http.request<ApiResponse<unknown[]>>(queryStr ? `/services?${queryStr}` : '/services');
      },
      getById: (id: string) =>
        http.request<ApiResponse<unknown>>(`/services/${encodeURIComponent(id)}`),
      favorites: () => http.request<ApiResponse<unknown[]>>('/services/favorites/me'),
      saveFavorite: (id: string) =>
        http.request<ApiResponse<{ saved: boolean; vendorServiceId: string }>>(
          `/services/${encodeURIComponent(id)}/favorite`,
          { method: 'POST' },
        ),
      removeFavorite: (id: string) =>
        http.request<ApiResponse<{ saved: boolean; vendorServiceId: string }>>(
          `/services/${encodeURIComponent(id)}/favorite`,
          { method: 'DELETE' },
        ),
      mine: () => http.request<ApiResponse<unknown[]>>('/services/mine'),
      create: (body: {
        categorySlug: string;
        name: string;
        description?: string;
        basePrice: number;
        durationLabel?: string;
        imageUrl?: string;
        serviceAreas?: string[];
        availabilityDays?: string[];
        slotStartHour?: number;
        slotEndHour?: number;
        submitForApproval?: boolean;
      }) =>
        http.request<ApiResponse<unknown>>('/services', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      update: (
        id: string,
        body: {
          categorySlug?: string;
          name?: string;
          description?: string;
          durationLabel?: string;
          basePrice?: number;
          isActive?: boolean;
          imageUrl?: string;
          serviceAreas?: string[];
          availabilityDays?: string[];
          slotStartHour?: number;
          slotEndHour?: number;
        },
      ) =>
        http.request<ApiResponse<unknown>>(`/services/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
      submitForApproval: (id: string) =>
        http.request<ApiResponse<unknown>>(`/services/${encodeURIComponent(id)}/submit`, {
          method: 'POST',
        }),
      remove: (id: string) =>
        http.request<ApiResponse<{ id: string; deleted: boolean; deactivated: boolean }>>(
          `/services/${encodeURIComponent(id)}`,
          { method: 'DELETE' },
        ),
    },
    products: {
      list: (category?: string) =>
        http.request<ApiResponse<unknown[]>>(
          category ? `/products?category=${encodeURIComponent(category)}` : '/products',
        ),
      getById: (id: string) =>
        http.request<ApiResponse<unknown>>(`/products/${encodeURIComponent(id)}`),
      mine: () => http.request<ApiResponse<unknown[]>>('/products/mine'),
      create: (body: {
        categorySlug: string;
        sku: string;
        name: string;
        description?: string;
        price: number;
        mrp?: number;
        unit?: string;
        stock: number;
      }) =>
        http.request<ApiResponse<unknown>>('/products', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      update: (id: string, body: { price?: number; stock?: number; isActive?: boolean }) =>
        http.request<ApiResponse<unknown>>(`/products/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
    },
    orders: {
      getCart: () => http.request<ApiResponse<unknown>>('/orders/cart'),
      upsertCartItem: (body: { productId: string; quantity: number }) =>
        http.request<ApiResponse<unknown>>('/orders/cart/items', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      clearCart: () =>
        http.request<ApiResponse<{ cleared: boolean }>>('/orders/cart', { method: 'DELETE' }),
      list: (opts?: { page?: number; limit?: number; status?: string; sortOrder?: 'asc' | 'desc' }) => {
        const params = new URLSearchParams();
        if (opts?.page) params.set('page', String(opts.page));
        if (opts?.limit) params.set('limit', String(opts.limit));
        if (opts?.status) params.set('status', opts.status);
        if (opts?.sortOrder) params.set('sortOrder', opts.sortOrder);
        const qs = params.toString();
        return http.request<ApiResponse<unknown[]>>(qs ? `/orders?${qs}` : '/orders');
      },
      create: (body: {
        vendorId: string;
        items: Array<{ productId: string; quantity: number }>;
        couponCode?: string;
        paymentMethod?: string;
      }) =>
        http.request<ApiResponse<unknown>>('/orders', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      updateStatus: (id: string, status: string) =>
        http.request<ApiResponse<unknown>>(`/orders/${encodeURIComponent(id)}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }),
      cancel: (id: string) =>
        http.request<ApiResponse<unknown>>(`/orders/${encodeURIComponent(id)}/cancel`, {
          method: 'POST',
        }),
      listBookings: (opts?: { page?: number; limit?: number; status?: string }) => {
        const params = new URLSearchParams();
        if (opts?.page) params.set('page', String(opts.page));
        if (opts?.limit) params.set('limit', String(opts.limit));
        if (opts?.status) params.set('status', opts.status);
        const qs = params.toString();
        return http.request<ApiResponse<unknown[]>>(
          qs ? `/orders/bookings?${qs}` : '/orders/bookings',
        );
      },
      createBooking: (body: { vendorServiceId: string; scheduledAt: string; notes?: string }) =>
        http.request<ApiResponse<unknown>>('/orders/bookings', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      cancelBooking: (id: string) =>
        http.request<ApiResponse<unknown>>(`/orders/bookings/${encodeURIComponent(id)}/cancel`, {
          method: 'POST',
        }),
      updateBookingStatus: (id: string, status: string) =>
        http.request<ApiResponse<unknown>>(
          `/orders/bookings/${encodeURIComponent(id)}/status`,
          {
            method: 'PATCH',
            body: JSON.stringify({ status }),
          },
        ),
    },
    payments: {
      createIntent: (body: {
        orderId?: string;
        bookingId?: string;
        method: string;
        amount?: number;
        idempotencyKey?: string;
      }) =>
        http.request<ApiResponse<unknown>>('/payments/intents', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      cancelIntent: (id: string) =>
        http.request<ApiResponse<unknown>>(`/payments/intents/${encodeURIComponent(id)}/cancel`, {
          method: 'POST',
        }),
      refund: (id: string, reason?: string) =>
        http.request<ApiResponse<unknown>>(`/payments/${encodeURIComponent(id)}/refund`, {
          method: 'POST',
          body: JSON.stringify({ reason }),
        }),
      listTransactions: () => http.request<ApiResponse<unknown[]>>('/payments/transactions'),
    },
    notifications: {
      listMine: () => http.request<ApiResponse<unknown[]>>('/notifications/me'),
      markRead: (id: string) =>
        http.request<ApiResponse<unknown>>(`/notifications/me/${id}/read`, { method: 'PATCH' }),
      markAllRead: () =>
        http.request<ApiResponse<{ markedCount: number }>>('/notifications/me/read-all', {
          method: 'PATCH',
        }),
    },
    search: {
      query: (input: string | SearchQueryInput, legacyCategory?: string) => {
        const opts: SearchQueryInput =
          typeof input === 'string' ? { q: input, category: legacyCategory } : input;
        const params = new URLSearchParams();
        if (opts.q) params.set('q', opts.q);
        if (opts.category && opts.category !== 'all') params.set('category', opts.category);
        if (opts.categoryId) params.set('categoryId', opts.categoryId);
        if (opts.subcategory) params.set('subcategory', opts.subcategory);
        if (opts.entityType && opts.entityType !== 'ALL') params.set('entityType', opts.entityType);
        if (opts.city) params.set('city', opts.city);
        if (opts.lat !== undefined) params.set('lat', String(opts.lat));
        if (opts.lng !== undefined) params.set('lng', String(opts.lng));
        if (opts.sessionId) params.set('sessionId', opts.sessionId);
        if (opts.locationOnly) params.set('locationOnly', 'true');
        if (opts.sort) params.set('sort', opts.sort);
        if (opts.page) params.set('page', String(opts.page));
        if (opts.limit) params.set('limit', String(opts.limit));
        const qs = params.toString();
        return http.request<ApiResponse<SuperSearchResponse>>(qs ? `/search?${qs}` : '/search');
      },
      suggest: (
        q: string,
        city?: string,
        limit = 10,
        filters?: { categoryId?: string; lat?: number; lng?: number; sessionId?: string },
      ) => {
        const params = new URLSearchParams();
        if (q) params.set('q', q);
        if (city) params.set('city', city);
        if (filters?.categoryId) params.set('categoryId', filters.categoryId);
        if (filters?.lat !== undefined) params.set('lat', String(filters.lat));
        if (filters?.lng !== undefined) params.set('lng', String(filters.lng));
        if (filters?.sessionId) params.set('sessionId', filters.sessionId);
        params.set('limit', String(limit));
        return http.request<ApiResponse<SearchSuggestionItem[]>>(
          `/search/suggest?${params.toString()}`,
        );
      },
      trending: (city?: string) => {
        const qs = city ? `?city=${encodeURIComponent(city)}` : '';
        return http.request<ApiResponse<TrendingSearchItem[]>>(`/search/trending${qs}`);
      },
    },
    wallet: {
      me: () => http.request<ApiResponse<WalletSummaryData>>('/wallet/me'),
      validateUpi: (upiHandle: string) =>
        http.request<ApiResponse<{ syntaxValid: boolean; pspVerified: boolean; notice: string }>>(
          '/wallet/upi/validate',
          { method: 'POST', body: JSON.stringify({ upiHandle }) },
        ),
      ledger: () => http.request<ApiResponse<unknown[]>>('/wallet/ledger'),
    },
    membership: {
      plans: () => http.request<ApiResponse<MembershipPlanItem[]>>('/membership/plans'),
      me: () =>
        http.request<ApiResponse<{ subscription: unknown; billingMode: string }>>('/membership/me'),
      subscribe: (body: { planCode: string; billingCycle: 'MONTHLY' | 'ANNUAL' }) =>
        http.request<ApiResponse<{ subscription: unknown; notice: string }>>(
          '/membership/subscribe',
          {
            method: 'POST',
            body: JSON.stringify(body),
          },
        ),
    },
    coupons: {
      list: () => http.request<ApiResponse<unknown[]>>('/coupons'),
      validate: (body: { code: string; subtotal: number; categorySlug?: string }) =>
        http.request<ApiResponse<CouponValidationResult>>('/coupons/validate', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
    },
    tracking: {
      get: (referenceCode: string) =>
        http.request<ApiResponse<TrackingLookupResult>>(
          `/tracking/${encodeURIComponent(referenceCode)}`,
        ),
    },
    social: {
      listPosts: () => http.request<ApiResponse<SocialPostItem[]>>('/social/posts'),
      createPost: (body: { title: string; caption: string; format?: string; tags?: string[] }) =>
        http.request<ApiResponse<SocialPostItem>>('/social/posts', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      likePost: (id: string) =>
        http.request<ApiResponse<SocialPostItem>>(`/social/posts/${id}/like`, { method: 'POST' }),
    },
    ai: {
      chat: (body: {
        message: string;
        city?: string;
        categorySlug?: string;
        history?: Array<{ role: 'user' | 'model'; text: string }>;
      }) =>
        http.request<ApiResponse<AiChatResponseData>>('/ai/chat', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
    },
    uploads: {
      uploadDocument: (formData: FormData) =>
        http.request<ApiResponse<Record<string, unknown>>>('/uploads/documents', {
          method: 'POST',
          body: formData,
        }),
      uploadServiceImage: (file: File) => {
        const form = new FormData();
        form.append('file', file);
        return http.request<
          ApiResponse<{ filename: string; mimeType: string; sizeBytes: number; imageUrl: string }>
        >('/uploads/service-image', { method: 'POST', body: form });
      },
      myDocuments: (page = 1, limit = 20) =>
        http.request<ApiResponse<unknown[]>>(`/uploads/documents/me?page=${page}&limit=${limit}`),
      verifyDocument: (id: string, status: 'VERIFIED' | 'REJECTED', notes?: string) =>
        http.request<ApiResponse<Record<string, unknown>>>(
          `/uploads/documents/${encodeURIComponent(id)}/verify`,
          {
            method: 'PATCH',
            body: JSON.stringify({ status, notes }),
          },
        ),
    },
    admin: {
      overview: () => http.request<ApiResponse<Record<string, unknown>>>('/admin/overview'),
      roles: () => http.request<ApiResponse<unknown[]>>('/admin/rbac/roles'),
      assignRole: (body: { userId: string; role: string; isPrimary?: boolean }) =>
        http.request<ApiResponse<unknown>>('/admin/rbac/assign', {
          method: 'POST',
          body: JSON.stringify(body),
        }),
      revokeRole: (body: { userId: string; role: string }) =>
        http.request<ApiResponse<unknown>>('/admin/rbac/assign', {
          method: 'DELETE',
          body: JSON.stringify(body),
        }),
      coupons: () => http.request<ApiResponse<unknown[]>>('/admin/coupons'),
      auditLogs: () => http.request<ApiResponse<unknown[]>>('/admin/audit-logs'),
      services: (params?: {
        approvalStatus?: string;
        vendorId?: string;
        category?: string;
        q?: string;
        page?: number;
        limit?: number;
      }) => {
        const qs = new URLSearchParams();
        if (params?.approvalStatus) qs.set('approvalStatus', params.approvalStatus);
        if (params?.vendorId) qs.set('vendorId', params.vendorId);
        if (params?.category) qs.set('category', params.category);
        if (params?.q) qs.set('q', params.q);
        if (params?.page) qs.set('page', String(params.page));
        if (params?.limit) qs.set('limit', String(params.limit));
        const str = qs.toString();
        return http.request<ApiResponse<unknown[]>>(str ? `/admin/services?${str}` : '/admin/services');
      },
      reviewService: (id: string, body: { status: 'APPROVED' | 'REJECTED'; rejectionReason?: string }) =>
        http.request<ApiResponse<unknown>>(`/admin/services/${encodeURIComponent(id)}/review`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        }),
      setServiceStatus: (id: string, isActive: boolean) =>
        http.request<ApiResponse<unknown>>(`/admin/services/${encodeURIComponent(id)}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ isActive }),
        }),
      bookings: (params?: {
        status?: string;
        vendorId?: string;
        q?: string;
        page?: number;
        limit?: number;
      }) => {
        const qs = new URLSearchParams();
        if (params?.status) qs.set('status', params.status);
        if (params?.vendorId) qs.set('vendorId', params.vendorId);
        if (params?.q) qs.set('q', params.q);
        if (params?.page) qs.set('page', String(params.page));
        if (params?.limit) qs.set('limit', String(params.limit));
        const str = qs.toString();
        return http.request<ApiResponse<unknown[]>>(str ? `/admin/bookings?${str}` : '/admin/bookings');
      },
      updateBookingStatus: (id: string, status: string) =>
        http.request<ApiResponse<unknown>>(`/admin/bookings/${encodeURIComponent(id)}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }),
    },
  };
}
