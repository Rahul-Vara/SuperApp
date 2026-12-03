import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { UserRole } from '@superapp/types';
import { queryClient, vendorApi } from '@/lib/api';
import { useVendorStore } from '@/store/useVendorStore';
import { VendorLayout } from '@/components/VendorLayout';
import { LoginPage } from '@/pages/LoginPage';
import { OverviewPage } from '@/pages/OverviewPage';
import { OrdersPage } from '@/pages/OrdersPage';
import { BookingsPage } from '@/pages/BookingsPage';
import { NotificationsPage } from '@/pages/NotificationsPage';
import { ProductsPage } from '@/pages/ProductsPage';
import { ServicesPage } from '@/pages/ServicesPage';
import { CustomersPage } from '@/pages/CustomersPage';
import { EarningsPage } from '@/pages/EarningsPage';
import { SettingsPage } from '@/pages/SettingsPage';

export function App() {
  const { isAuthenticated, sessionChecked, loginSuccess, setVendorProfile, markSessionChecked, logout } =
    useVendorStore();

  useEffect(() => {
    vendorApi.setOnUnauthorizedHandler(() => {
      logout();
    });
    return () => {
      vendorApi.setOnUnauthorizedHandler(undefined);
    };
  }, [logout]);

  useEffect(() => {
    let active = true;
    vendorApi.auth
      .me()
      .then((res) => {
        if (!active) return;
        const user = res.data;
        const hasVendorRole =
          user.role === UserRole.VENDOR || user.roles?.includes(UserRole.VENDOR);
        if (hasVendorRole) {
          loginSuccess({ name: user.name, email: user.email });
          void vendorApi.vendors
            .me()
            .then((vRes) => {
              if (!active || !vRes.data) return;
              const v = vRes.data as {
                businessName?: string;
                ownerName?: string;
                city?: string;
                status?: string;
                category?: { name?: string };
              };
              setVendorProfile({
                businessName: v.businessName ?? 'Vendor Workspace',
                ownerName: v.ownerName ?? user.name,
                city: v.city ?? '',
                status: v.status,
                category: v.category?.name ?? '',
              });
            })
            .catch(() => undefined);
        } else {
          markSessionChecked();
        }
      })
      .catch(() => {
        if (active) markSessionChecked();
      });
    return () => {
      active = false;
    };
  }, [loginSuccess, markSessionChecked, setVendorProfile]);

  if (!sessionChecked && !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2] text-sm text-stone-500 dark:bg-[#0D0B0E] dark:text-stone-400">
        Verifying partner session...
      </div>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        {!isAuthenticated ? (
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        ) : (
          <VendorLayout>
            <Routes>
              <Route path="/" element={<OverviewPage />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="/bookings" element={<BookingsPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />
              <Route path="/products" element={<ProductsPage />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/customers" element={<CustomersPage />} />
              <Route path="/earnings" element={<EarningsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </VendorLayout>
        )}
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;

