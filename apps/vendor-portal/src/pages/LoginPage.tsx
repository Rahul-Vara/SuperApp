import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Building2, Lock, Mail, MapPin, Phone, UserPlus } from 'lucide-react';
import { loginSchema } from '@superapp/validation';
import {
  Button,
  Card,
  Input,
  NoticeBanner,
  SuperAppLogo,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  ThemeToggle,
} from '@superapp/ui';
import { vendorApi } from '@/lib/api';
import { useVendorStore } from '@/store/useVendorStore';

export function LoginPage() {
  const { loginSuccess } = useVendorStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [categorySlug, setCategorySlug] = useState('grocery');

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const { data: categoriesRes } = useQuery({
    queryKey: ['vendor-register-categories'],
    queryFn: () => vendorApi.categories.list({ includeSubcategories: false }),
  });
  const categories = Array.isArray(categoriesRes?.data) ? categoriesRes.data : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid credentials');
      return;
    }

    setLoading(true);
    try {
      const response = await vendorApi.auth.vendorLogin(parsed.data);
      loginSuccess(response.data.user);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Invalid email or password. Please verify your partner credentials.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (regName.trim().length < 2 || businessName.trim().length < 2) {
      setError('Owner name and business name must be at least 2 characters.');
      return;
    }
    if (regPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setLoading(true);
    try {
      const response = await vendorApi.auth.vendorRegister({
        name: regName.trim(),
        email: regEmail.trim(),
        phone: regPhone.trim() || undefined,
        password: regPassword,
        businessName: businessName.trim(),
        city: city.trim() || 'Bengaluru',
        categorySlug,
      });
      loginSuccess(response.data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Vendor registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[#FAF7F2] p-4 transition-colors dark:bg-[#0D0B0E]">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>

      <Card className="w-full max-w-lg p-6 sm:p-8">
        <div className="flex justify-center">
          <SuperAppLogo subtitle="Merchant & Service Partner Portal" />
        </div>

        <h1 className="mt-6 text-center font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          Vendor Partner Access
        </h1>
        <p className="mt-1 text-center text-sm text-stone-500 dark:text-stone-400">
          Sign in or register your business. New vendors remain PENDING until admin verification.
        </p>

        <NoticeBanner
          className="mt-5"
          title="Partner Authentication"
          description="Authenticates via /api/v1/auth/vendor/* using httpOnly session cookies."
        />

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
          >
            {error}
          </div>
        )}

        <Tabs defaultValue="signin" className="mt-5">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="signin">Sign In</TabsTrigger>
            <TabsTrigger value="register">Register Partner</TabsTrigger>
          </TabsList>

          <TabsContent value="signin">
            <form onSubmit={handleSubmit} className="mt-3 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-200">
                  Vendor Email
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                  <Input
                    type="email"
                    placeholder="vendor@example.com"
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

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Signing in...' : 'Enter Vendor Dashboard'}
              </Button>
            </form>
          </TabsContent>

          <TabsContent value="register">
            <form onSubmit={handleRegister} className="mt-3 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Owner Name</label>
                  <Input
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Priya Nair"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Business Name</label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                    <Input
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="GreenLeaf Mart"
                      className="pl-9"
                      required
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Email</label>
                  <Input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="owner@business.in"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Phone</label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                    <Input
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="+91-98..."
                      className="pl-9"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">City</label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                    <Input
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="pl-9"
                      required
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Primary Category</label>
                  <select
                    value={categorySlug}
                    onChange={(e) => setCategorySlug(e.target.value)}
                    aria-label="Primary Category"
                    className="h-10 w-full rounded-xl border border-[#EAE2D6] bg-[#FFFDF9] px-3 text-xs dark:border-[#2B252E] dark:bg-[#171419]"
                  >
                    {categories.length > 0 ? (
                      categories.map((cat) => (
                        <option key={cat.id} value={cat.slug}>
                          {cat.name}
                        </option>
                      ))
                    ) : (
                      <option value="grocery">Grocery</option>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Password (min 8 chars)</label>
                <Input
                  type="password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="Strong password"
                  required
                />
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                <UserPlus className="h-4 w-4" />
                {loading ? 'Submitting Onboarding...' : 'Register Vendor Account'}
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  );
}
