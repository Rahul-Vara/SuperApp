import { useState } from 'react';
import { Lock, Mail, ShieldCheck } from 'lucide-react';
import { loginSchema } from '@superapp/validation';
import { Button, Card, Input, NoticeBanner, SuperAppLogo, ThemeToggle } from '@superapp/ui';
import { adminApi } from '@/lib/api';
import { useAdminStore } from '@/store/useAdminStore';

export function LoginPage() {
  const { loginSuccess } = useAdminStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [superAdminMode, setSuperAdminMode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid admin credentials');
      return;
    }

    setLoading(true);
    try {
      const response = superAdminMode
        ? await adminApi.auth.superAdminLogin(parsed.data)
        : await adminApi.auth.adminLogin(parsed.data);
      loginSuccess(response.data.user);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Invalid admin credentials. Please verify email and password.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#FAF7F2] p-4 transition-colors dark:bg-[#0D0B0E]">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>

      <Card className="w-full max-w-md p-6 sm:p-8">
        <div className="flex justify-center">
          <SuperAppLogo subtitle="Super Admin Portal" />
        </div>

        <div className="mt-6 flex items-center justify-center gap-1.5 text-xs font-semibold text-orange-600 dark:text-orange-400">
          <ShieldCheck className="h-4 w-4" /> Restricted Operations Console
        </div>
        <h1 className="mt-1 text-center font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          Admin Sign In
        </h1>
        <p className="mt-1 text-center text-sm text-stone-500 dark:text-stone-400">
          Configure categories, approve vendors, inspect service registry modules, and oversee users.
        </p>

        <NoticeBanner
          className="mt-5"
          title="Administrator Authentication"
          description="Requires valid ADMIN or SUPER_ADMIN credentials authenticated by /api/v1/auth/admin/login."
        />

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-200">
              Admin Email
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
              <Input
                type="email"
                placeholder="admin@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-200">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
              <Input
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-600 dark:text-stone-300">
            <input
              type="checkbox"
              checked={superAdminMode}
              onChange={(e) => setSuperAdminMode(e.target.checked)}
              className="h-4 w-4 rounded border-stone-300 text-orange-600 focus:ring-orange-500"
            />
            <span>Sign in via Super Admin endpoint (`/auth/super-admin/login`)</span>
          </label>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading
              ? 'Authenticating...'
              : superAdminMode
                ? 'Open Super Admin Console'
                : 'Open Admin Console'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
