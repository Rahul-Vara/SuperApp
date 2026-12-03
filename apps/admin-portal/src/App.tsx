import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Lock, ShieldAlert } from 'lucide-react';
import { UserRole } from '@superapp/types';
import { Button, Card, Input, NoticeBanner, SuperAppLogo } from '@superapp/ui';
import { adminApi, queryClient } from '@/lib/api';
import { useAdminStore } from '@/store/useAdminStore';
import { AdminLayout } from '@/components/AdminLayout';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { CategoriesPage } from '@/pages/CategoriesPage';
import { VendorsPage } from '@/pages/VendorsPage';
import { ServicesPage } from '@/pages/ServicesPage';
import { BookingsPage } from '@/pages/BookingsPage';
import { UsersPage } from '@/pages/UsersPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { RbacAndSessionsPage } from '@/pages/RbacAndSessionsPage';

function MandatoryPasswordRotationGate() {
  const { adminEmail, loginSuccess, logout } = useAdminStore();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRotate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setLoading(true);
    try {
      const response = await adminApi.auth.changePassword({
        currentPassword,
        newPassword,
      });
      loginSuccess(response.data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to rotate password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2] p-4 dark:bg-[#0D0B0E]">
      <Card className="w-full max-w-md p-6 sm:p-8">
        <div className="flex justify-center">
          <SuperAppLogo subtitle="Security Compliance" />
        </div>
        <div className="mt-5 flex items-center justify-center gap-1.5 text-xs font-semibold text-amber-600 dark:text-amber-400">
          <ShieldAlert className="h-4 w-4" /> Password Rotation Required
        </div>
        <h1 className="mt-1 text-center font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          Rotate Admin Password
        </h1>
        <p className="mt-1 text-center text-xs text-stone-500 dark:text-stone-400">
          Account {adminEmail} requires a password update before accessing the Operations Console.
        </p>

        <NoticeBanner
          className="mt-4"
          title="Mandatory Security Step"
          description="Your current password must be rotated via /api/v1/auth/password/change."
        />

        {error && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleRotate} className="mt-4 space-y-3">
          <div className="relative">
            <Lock className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
            <Input
              type="password"
              placeholder="Current password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="pl-9"
              required
            />
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
            <Input
              type="password"
              placeholder="New password (min 8 chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="pl-9"
              required
            />
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
            <Input
              type="password"
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="pl-9"
              required
            />
          </div>
          <div className="flex gap-2 pt-1">
            <Button type="submit" className="flex-1" disabled={loading}>
              {loading ? 'Updating...' : 'Update Password'}
            </Button>
            <Button type="button" variant="outline" onClick={logout}>
              Sign Out
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

export function App() {
  const { isAuthenticated, adminUser, loginSuccess, markSessionChecked, logout } = useAdminStore();

  useEffect(() => {
    adminApi.setOnUnauthorizedHandler(() => {
      logout();
    });
    return () => {
      adminApi.setOnUnauthorizedHandler(undefined);
    };
  }, [logout]);

  useEffect(() => {
    let active = true;
    adminApi.auth
      .me()
      .then((res) => {
        if (!active) return;
        const user = res.data;
        const roles = [user.role, ...(user.roles ?? [])];
        if (roles.includes(UserRole.ADMIN) || roles.includes(UserRole.SUPER_ADMIN)) {
          loginSuccess(user);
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
  }, [loginSuccess, markSessionChecked]);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        {!isAuthenticated ? (
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        ) : adminUser?.passwordRotationRequired ? (
          <MandatoryPasswordRotationGate />
        ) : (
          <AdminLayout>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="/vendors" element={<VendorsPage />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/bookings" element={<BookingsPage />} />
              <Route path="/users" element={<UsersPage />} />
              <Route path="/rbac" element={<RbacAndSessionsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AdminLayout>
        )}
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;

