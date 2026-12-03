import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '@/lib/api';

export function useAdminOverviewQuery() {
  return useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: () => adminApi.admin.overview(),
  });
}

export function useAdminVendorsQuery() {
  return useQuery({
    queryKey: ['admin', 'vendors'],
    queryFn: () => adminApi.vendors.list(),
  });
}

export function useUpdateAdminVendorStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; status: string }) =>
      adminApi.vendors.updateStatus(vars.id, vars.status),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'vendors'] });
      void qc.invalidateQueries({ queryKey: ['admin', 'overview'] });
    },
  });
}

export function useAdminUsersQuery(opts?: { page?: number; limit?: number; search?: string }) {
  return useQuery({
    queryKey: ['admin', 'users', opts?.page ?? 1, opts?.limit ?? 20, opts?.search ?? ''],
    queryFn: () => adminApi.users.list(opts),
  });
}

export function useUpdateAdminUserStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; isActive: boolean }) =>
      adminApi.users.updateStatus(vars.id, vars.isActive),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
  });
}

export function useAdminCategoriesQuery() {
  return useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: () => adminApi.categories.list({ includeSubcategories: true, includeHidden: true }),
  });
}

export function useAdminServiceRegistryQuery() {
  return useQuery({
    queryKey: ['admin', 'service-registry'],
    queryFn: () => adminApi.serviceRegistry.list(),
  });
}

export function useAdminVendorServicesQuery(params?: {
  approvalStatus?: string;
  q?: string;
  page?: number;
  limit?: number;
}) {
  return useQuery({
    queryKey: [
      'admin',
      'vendor-services',
      params?.approvalStatus ?? 'ALL',
      params?.q ?? '',
      params?.page ?? 1,
      params?.limit ?? 20,
    ],
    queryFn: () => adminApi.admin.services(params),
  });
}

export function useReviewAdminVendorServiceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      id: string;
      status: 'APPROVED' | 'REJECTED';
      rejectionReason?: string;
    }) =>
      adminApi.admin.reviewService(vars.id, {
        status: vars.status,
        rejectionReason: vars.rejectionReason,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'vendor-services'] });
    },
  });
}

export function useSetAdminVendorServiceStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; isActive: boolean }) =>
      adminApi.admin.setServiceStatus(vars.id, vars.isActive),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'vendor-services'] });
    },
  });
}

