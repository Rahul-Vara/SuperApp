import { QueryClient } from '@tanstack/react-query';
import { createSuperAppApi } from '@superapp/api-client';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api/v1';

export const customerApi = createSuperAppApi({
  baseUrl: API_BASE_URL,
});

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});
