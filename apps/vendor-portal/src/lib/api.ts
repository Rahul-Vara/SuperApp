import { QueryClient } from '@tanstack/react-query';
import { createSuperAppApi } from '@superapp/api-client';

export const vendorApi = createSuperAppApi({
  baseUrl: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1',
});

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
    },
  },
});

