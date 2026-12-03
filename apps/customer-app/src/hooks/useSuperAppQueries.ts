import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SearchQueryInput } from '@superapp/api-client';
import { customerApi } from '@/lib/api';
import { DEMO_CATEGORY_TREE } from '@/lib/categoryCatalog';
import { getSearchSessionId } from '@/lib/searchSession';
import { useCustomerStore } from '@/store/useCustomerStore';

export function useApiHealthQuery() {
  return useQuery({
    queryKey: ['api-health'],
    queryFn: () => customerApi.health.check(),
  });
}

export function useCategoriesQuery(opts?: { tree?: boolean; includeSubcategories?: boolean }) {
  return useQuery({
    queryKey: ['categories', opts?.tree ? 'tree' : 'flat', opts?.includeSubcategories ?? true],
    queryFn: () => customerApi.categories.list(opts),
  });
}

export function useCategoryTreeQuery() {
  return useCategoriesQuery({ tree: true, includeSubcategories: true });
}

export function useCategoryCatalog() {
  const query = useCategoryTreeQuery();
  return {
    ...query,
    categories: query.data?.data ?? DEMO_CATEGORY_TREE,
    isDemoFallback: !query.data,
  };
}

export function useCategoryDetailQuery(slug?: string) {
  return useQuery({
    queryKey: ['categories', 'detail', slug ?? ''],
    queryFn: () => customerApi.categories.getBySlug(slug ?? ''),
    enabled: Boolean(slug),
  });
}

export function useServiceRegistryQuery() {
  return useQuery({
    queryKey: ['service-registry'],
    queryFn: () => customerApi.serviceRegistry.list(),
  });
}

export function useCurrentUserQuery() {
  return useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => customerApi.auth.me(),
    retry: false,
  });
}

export function useSuperSearchQuery(input: SearchQueryInput, enabled = true) {
  return useQuery({
    queryKey: ['super-search', input],
    queryFn: () => customerApi.search.query({ ...input, sessionId: getSearchSessionId() }),
    enabled,
  });
}

export function useSearchResultsQuery(q: string, category?: string) {
  return useSuperSearchQuery({ q, category });
}

export function useSearchSuggestQuery(
  q: string,
  city?: string,
  enabled = true,
  filters?: Partial<Pick<SearchQueryInput, 'categoryId' | 'lat' | 'lng'>>,
) {
  return useQuery({
    queryKey: ['search-suggest', q, city ?? 'all', filters],
    queryFn: () =>
      customerApi.search.suggest(q, city, 10, {
        ...filters,
        sessionId: getSearchSessionId(),
      }),
    enabled,
    staleTime: 30_000,
  });
}

export function useTrendingSearchesQuery(city?: string) {
  return useQuery({
    queryKey: ['search-trending', city ?? 'all'],
    queryFn: () => customerApi.search.trending(city),
    staleTime: 120_000,
  });
}

export function useWalletQuery(enabled = true) {
  return useQuery({
    queryKey: ['wallet', 'me'],
    queryFn: () => customerApi.wallet.me(),
    enabled,
    retry: false,
  });
}

export function useValidateUpiMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (upiHandle: string) => customerApi.wallet.validateUpi(upiHandle),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['wallet', 'me'] });
    },
  });
}

export function useMembershipPlansQuery() {
  return useQuery({
    queryKey: ['membership', 'plans'],
    queryFn: () => customerApi.membership.plans(),
  });
}

export function useMyMembershipQuery(enabled = true) {
  return useQuery({
    queryKey: ['membership', 'me'],
    queryFn: () => customerApi.membership.me(),
    enabled,
    retry: false,
  });
}

export function useSubscribeMembershipMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { planCode: string; billingCycle: 'MONTHLY' | 'ANNUAL' }) =>
      customerApi.membership.subscribe(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['membership', 'me'] });
    },
  });
}

export function useCouponsQuery() {
  return useQuery({
    queryKey: ['coupons'],
    queryFn: () => customerApi.coupons.list(),
  });
}

export function useValidateCouponMutation() {
  return useMutation({
    mutationFn: (body: { code: string; subtotal: number; categorySlug?: string }) =>
      customerApi.coupons.validate(body),
  });
}

export function useOrdersQuery(
  enabled = true,
  opts?: { page?: number; limit?: number; status?: string },
) {
  return useQuery({
    queryKey: ['orders', 'list', opts?.page ?? 1, opts?.limit ?? 10, opts?.status ?? 'ALL'],
    queryFn: () => customerApi.orders.list(opts),
    enabled,
    retry: false,
  });
}

export function useProductsQuery(category?: string) {
  return useQuery({
    queryKey: ['products', 'list', category ?? 'ALL'],
    queryFn: () => customerApi.products.list(category),
  });
}

export function useServicesQuery(params?: {
  category?: string;
  q?: string;
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  availableOnly?: boolean;
  sortBy?: string;
  page?: number;
  limit?: number;
}) {
  return useQuery({
    queryKey: [
      'services',
      'list',
      params?.category ?? 'ALL',
      params?.q ?? '',
      params?.city ?? '',
      params?.minPrice ?? '',
      params?.maxPrice ?? '',
      params?.availableOnly ?? false,
      params?.sortBy ?? 'newest',
      params?.page ?? 1,
      params?.limit ?? 12,
    ],
    queryFn: () => customerApi.services.list(params),
  });
}

export function useServiceDetailQuery(id?: string) {
  return useQuery({
    queryKey: ['services', 'detail', id ?? ''],
    queryFn: () => customerApi.services.getById(id!),
    enabled: Boolean(id),
    retry: false,
  });
}

export function useFavoriteServicesQuery(enabled = true) {
  return useQuery({
    queryKey: ['services', 'favorites'],
    queryFn: () => customerApi.services.favorites(),
    enabled,
    retry: false,
  });
}

export function useSaveFavoriteServiceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => customerApi.services.saveFavorite(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['services', 'favorites'] });
    },
  });
}

export function useRemoveFavoriteServiceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => customerApi.services.removeFavorite(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['services', 'favorites'] });
    },
  });
}

export function useMyCartQuery(enabled = true) {
  return useQuery({
    queryKey: ['orders', 'cart'],
    queryFn: () => customerApi.orders.getCart(),
    enabled,
    retry: false,
  });
}

export function useUpsertCartItemMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { productId: string; quantity: number }) =>
      customerApi.orders.upsertCartItem(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['orders', 'cart'] });
    },
  });
}

export function useClearCartMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => customerApi.orders.clearCart(),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['orders', 'cart'] });
    },
  });
}

export function useCreateOrderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      vendorId: string;
      items: Array<{ productId: string; quantity: number }>;
      couponCode?: string;
      paymentMethod?: string;
    }) => customerApi.orders.create(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['orders', 'list'] });
      void qc.invalidateQueries({ queryKey: ['orders', 'cart'] });
      void qc.invalidateQueries({ queryKey: ['products', 'list'] });
    },
  });
}

export function useCancelOrderMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (orderId: string) => customerApi.orders.cancel(orderId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['orders', 'list'] });
      void qc.invalidateQueries({ queryKey: ['products', 'list'] });
    },
  });
}

export function useBookingsQuery(
  enabled = true,
  opts?: { page?: number; limit?: number; status?: string },
) {
  return useQuery({
    queryKey: ['orders', 'bookings', opts?.page ?? 1, opts?.limit ?? 20, opts?.status ?? 'ALL'],
    queryFn: () => customerApi.orders.listBookings(opts),
    enabled,
    retry: false,
  });
}

export function useCreateBookingMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { vendorServiceId: string; scheduledAt: string; notes?: string }) =>
      customerApi.orders.createBooking(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['orders', 'bookings'] });
    },
  });
}

export function useCancelBookingMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) => customerApi.orders.cancelBooking(bookingId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['orders', 'bookings'] });
    },
  });
}

export function useCreatePaymentIntentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      orderId?: string;
      bookingId?: string;
      method: string;
      idempotencyKey?: string;
    }) => customerApi.payments.createIntent(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['orders', 'list'] });
      void qc.invalidateQueries({ queryKey: ['orders', 'bookings'] });
    },
  });
}

export function useCancelPaymentIntentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (paymentId: string) => customerApi.payments.cancelIntent(paymentId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['orders', 'list'] });
      void qc.invalidateQueries({ queryKey: ['orders', 'bookings'] });
    },
  });
}

export function useCartActions() {
  const {
    currentUser,
    cart,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
  } = useCustomerStore();
  const upsertMutation = useUpsertCartItemMutation();
  const clearMutation = useClearCartMutation();
  const isRealUser = Boolean(currentUser && !currentUser.id.startsWith('preview-'));

  const addProduct = async (product: {
    id: string;
    name: string;
    description?: string | null;
    price: number;
    mrp?: number | null;
    unit?: string;
    stock?: number;
    vendorId?: string;
    vendorName?: string;
    categorySlug?: string;
    image?: string;
  }) => {
    const existing = cart.find((c) => (c.productId ?? c.id) === product.id);
    const nextQty = (existing?.quantity ?? 0) + 1;
    if (isRealUser) {
      await upsertMutation.mutateAsync({ productId: product.id, quantity: nextQty });
    }
    addToCart({
      id: product.id,
      productId: product.id,
      vendorId: product.vendorId,
      vendorName: product.vendorName,
      stock: product.stock,
      title: product.name,
      subtitle: product.description ?? product.vendorName ?? 'Marketplace item',
      price: product.price,
      mrp: product.mrp ?? undefined,
      unit: product.unit ?? '1 Unit',
      categorySlug: product.categorySlug ?? 'marketplace',
      image: product.image ?? '',
    });
  };

  const changeQty = async (id: string, delta: number) => {
    const existing = cart.find((c) => c.id === id);
    if (!existing) return;
    const nextQty = Math.max(0, existing.quantity + delta);
    if (isRealUser) {
      await upsertMutation.mutateAsync({
        productId: existing.productId ?? existing.id,
        quantity: nextQty,
      });
    }
    updateCartQty(id, delta);
  };

  const removeItem = async (id: string) => {
    const existing = cart.find((c) => c.id === id);
    if (isRealUser) {
      await upsertMutation.mutateAsync({
        productId: existing?.productId ?? id,
        quantity: 0,
      });
    }
    removeFromCart(id);
  };

  const clearBasket = async () => {
    if (isRealUser) {
      await clearMutation.mutateAsync();
    }
    clearCart();
  };

  return {
    isRealUser,
    isPending: upsertMutation.isPending || clearMutation.isPending,
    addProduct,
    changeQty,
    removeItem,
    clearBasket,
  };
}

export function useTrackingQuery(referenceCode: string) {
  return useQuery({
    queryKey: ['tracking', referenceCode],
    queryFn: () => customerApi.tracking.get(referenceCode),
    enabled: Boolean(referenceCode.trim()),
  });
}

export function useNotificationsQuery(enabled = true) {
  return useQuery({
    queryKey: ['notifications', 'me'],
    queryFn: () => customerApi.notifications.listMine(),
    enabled,
    retry: false,
  });
}

export function useAddressesQuery(enabled = true) {
  return useQuery({
    queryKey: ['users', 'me', 'addresses'],
    queryFn: () => customerApi.users.myAddresses(),
    enabled,
    retry: false,
  });
}

export function useSocialPostsQuery() {
  return useQuery({
    queryKey: ['social', 'posts'],
    queryFn: () => customerApi.social.listPosts(),
  });
}

export function useCreateSocialPostMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { title: string; caption: string; format?: string; tags?: string[] }) =>
      customerApi.social.createPost(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['social', 'posts'] });
    },
  });
}

export function useLikeSocialPostMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) => customerApi.social.likePost(postId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['social', 'posts'] });
    },
  });
}

export function useAiChatMutation() {
  return useMutation({
    mutationFn: (body: {
      message: string;
      city?: string;
      categorySlug?: string;
      history?: Array<{ role: 'user' | 'model'; text: string }>;
    }) => customerApi.ai.chat(body),
  });
}

export function useAuthMutations() {
  const qc = useQueryClient();
  const { setCurrentUser, setCart, setSessionExpiredMessage } = useCustomerStore();

  const loginMutation = useMutation({
    mutationFn: (body: { email: string; password: string }) => customerApi.auth.customerLogin(body),
    onSuccess: (res) => {
      setCurrentUser(res.data.user);
      setSessionExpiredMessage(null);
      void qc.invalidateQueries({ queryKey: ['auth', 'me'] });
      void qc.invalidateQueries({ queryKey: ['users', 'me'] });
    },
  });

  const registerMutation = useMutation({
    mutationFn: (body: {
      name: string;
      email: string;
      password: string;
      phone?: string;
      city?: string;
    }) => customerApi.auth.register(body),
    onSuccess: (res) => {
      setCurrentUser(res.data.user);
      setSessionExpiredMessage(null);
      void qc.invalidateQueries({ queryKey: ['auth', 'me'] });
      void qc.invalidateQueries({ queryKey: ['users', 'me'] });
    },
  });

  const requestOtpMutation = useMutation({
    mutationFn: (body: {
      identifier: string;
      purpose?: 'LOGIN' | 'VERIFY_PHONE' | 'VERIFY_EMAIL' | 'PASSWORD_RESET';
    }) => customerApi.auth.requestOtp(body),
  });

  const verifyOtpMutation = useMutation({
    mutationFn: (body: {
      identifier: string;
      otp: string;
      purpose?: 'LOGIN' | 'VERIFY_PHONE' | 'VERIFY_EMAIL' | 'PASSWORD_RESET';
    }) => customerApi.auth.verifyOtp(body),
    onSuccess: (res) => {
      if (res.data.session?.user) {
        setCurrentUser(res.data.session.user);
        setSessionExpiredMessage(null);
        void qc.invalidateQueries({ queryKey: ['auth', 'me'] });
      }
      void qc.invalidateQueries({ queryKey: ['users', 'me'] });
    },
  });

  const requestEmailVerifyMutation = useMutation({
    mutationFn: (email: string) => customerApi.auth.requestEmailVerification(email),
  });

  const verifyEmailMutation = useMutation({
    mutationFn: (body: { email: string; otp: string }) => customerApi.auth.verifyEmail(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['auth', 'me'] });
      void qc.invalidateQueries({ queryKey: ['users', 'me'] });
    },
  });

  const forgotPasswordMutation = useMutation({
    mutationFn: (email: string) => customerApi.auth.forgotPassword(email),
  });

  const resetPasswordMutation = useMutation({
    mutationFn: (body: { email: string; otp: string; newPassword: string }) =>
      customerApi.auth.resetPassword(body),
  });

  const logoutMutation = useMutation({
    mutationFn: () => customerApi.auth.logout(),
    onSuccess: () => {
      setCurrentUser(null);
      setCart([]);
      void qc.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
  });

  const logoutAllMutation = useMutation({
    mutationFn: () => customerApi.auth.logoutAll(),
    onSuccess: () => {
      setCurrentUser(null);
      setCart([]);
      void qc.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
  });

  return {
    loginMutation,
    registerMutation,
    requestOtpMutation,
    verifyOtpMutation,
    requestEmailVerifyMutation,
    verifyEmailMutation,
    forgotPasswordMutation,
    resetPasswordMutation,
    logoutMutation,
    logoutAllMutation,
  };
}

export function useMyProfileQuery(enabled = true) {
  return useQuery({
    queryKey: ['users', 'me'],
    queryFn: () => customerApi.users.me(),
    enabled,
    retry: false,
  });
}

export function useUpdateMyProfileMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      name?: string;
      phone?: string;
      defaultCity?: string;
      defaultArea?: string;
      emergencyContact?: string;
    }) => customerApi.users.updateMe(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['users', 'me'] });
      void qc.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
  });
}

export function useSessionsQuery(enabled = true) {
  return useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: () => customerApi.auth.sessions(),
    enabled,
    retry: false,
  });
}

export function useRevokeSessionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) => customerApi.auth.revokeSession(sessionId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    },
  });
}
