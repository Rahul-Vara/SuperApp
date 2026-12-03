import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { vendorApi } from '@/lib/api';

export function useVendorProfileQuery() {
  return useQuery({
    queryKey: ['vendor', 'me'],
    queryFn: () => vendorApi.vendors.me(),
  });
}

export function useVendorCategoriesQuery() {
  return useQuery({
    queryKey: ['vendor', 'categories'],
    queryFn: () => vendorApi.categories.list({ includeSubcategories: false }),
  });
}

export function useVendorProductsQuery() {
  return useQuery({
    queryKey: ['vendor', 'products'],
    queryFn: () => vendorApi.products.mine(),
  });
}

export function useCreateVendorProductMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      categorySlug: string;
      sku: string;
      name: string;
      description?: string;
      price: number;
      mrp?: number;
      unit?: string;
      stock: number;
    }) => vendorApi.products.create(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['vendor', 'products'] });
      void qc.invalidateQueries({ queryKey: ['vendor', 'me'] });
    },
  });
}

export function useUpdateVendorProductMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; body: { price?: number; stock?: number; isActive?: boolean } }) =>
      vendorApi.products.update(vars.id, vars.body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['vendor', 'products'] });
    },
  });
}

export function useVendorServicesQuery() {
  return useQuery({
    queryKey: ['vendor', 'services'],
    queryFn: () => vendorApi.services.mine(),
  });
}

export function useCreateVendorServiceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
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
    }) => vendorApi.services.create(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['vendor', 'services'] });
      void qc.invalidateQueries({ queryKey: ['vendor', 'me'] });
    },
  });
}

export function useUpdateVendorServiceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: {
      id: string;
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
      };
    }) => vendorApi.services.update(vars.id, vars.body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['vendor', 'services'] });
    },
  });
}

export function useSubmitVendorServiceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => vendorApi.services.submitForApproval(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['vendor', 'services'] });
    },
  });
}

export function useUploadServiceImageMutation() {
  return useMutation({
    mutationFn: (file: File) => vendorApi.uploads.uploadServiceImage(file),
  });
}

export function useDeleteVendorServiceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => vendorApi.services.remove(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['vendor', 'services'] });
    },
  });
}

export function useVendorOrdersQuery(opts?: { page?: number; limit?: number; status?: string }) {
  return useQuery({
    queryKey: ['vendor', 'orders', opts?.page ?? 1, opts?.limit ?? 20, opts?.status ?? 'ALL'],
    queryFn: () => vendorApi.orders.list(opts),
  });
}

export function useUpdateVendorOrderStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; status: string }) =>
      vendorApi.orders.updateStatus(vars.id, vars.status),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['vendor', 'orders'] });
      void qc.invalidateQueries({ queryKey: ['vendor', 'products'] });
      void qc.invalidateQueries({ queryKey: ['vendor', 'me'] });
    },
  });
}

export function useVendorBookingsQuery(opts?: { page?: number; limit?: number; status?: string }) {
  return useQuery({
    queryKey: ['vendor', 'bookings', opts?.page ?? 1, opts?.limit ?? 20, opts?.status ?? 'ALL'],
    queryFn: () => vendorApi.orders.listBookings(opts),
  });
}

export function useUpdateVendorBookingStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; status: string }) =>
      vendorApi.orders.updateBookingStatus(vars.id, vars.status),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['vendor', 'bookings'] });
      void qc.invalidateQueries({ queryKey: ['vendor', 'me'] });
    },
  });
}

export function useUpdateVendorProfileMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      businessName?: string;
      ownerName?: string;
      city?: string;
      categorySlug?: string;
      gstNumber?: string;
      panNumber?: string;
      supportEmail?: string;
      supportPhone?: string;
    }) => vendorApi.vendors.updateMe(body),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['vendor', 'me'] });
    },
  });
}

export function useVendorDocumentsQuery() {
  return useQuery({
    queryKey: ['vendor', 'documents'],
    queryFn: () => vendorApi.uploads.myDocuments(1, 20),
  });
}

export function useUploadVendorDocumentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (formData: FormData) => vendorApi.uploads.uploadDocument(formData),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['vendor', 'documents'] });
    },
  });
}

export function useVendorSessionsQuery() {
  return useQuery({
    queryKey: ['vendor', 'sessions'],
    queryFn: () => vendorApi.auth.sessions(),
  });
}

export function useRevokeVendorSessionMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (sessionId: string) => vendorApi.auth.revokeSession(sessionId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['vendor', 'sessions'] });
    },
  });
}

