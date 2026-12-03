import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Bell,
  Bot,
  Crown,
  Heart,
  LogIn,
  MapPin,
  Navigation,
  Package,
  Palette,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import { Avatar, Badge, Button, Card, Input, NoticeBanner, ThemeToggle } from '@superapp/ui';
import {
  useApiHealthQuery,
  useAuthMutations,
  useMyProfileQuery,
  useRevokeSessionMutation,
  useSessionsQuery,
  useUpdateMyProfileMutation,
} from '@/hooks/useSuperAppQueries';
import { useCustomerStore } from '@/store/useCustomerStore';

const ACCOUNT_SHORTCUTS = [
  { to: '/wallet', label: 'Wallet & UPI Hub', desc: 'UPI validation, ledger & expenses', icon: Wallet },
  { to: '/membership', label: 'SuperApp Plus', desc: 'Zero delivery fees & priority pass', icon: Crown },
  { to: '/orders', label: 'Orders & History', desc: 'Marketplace orders & receipts', icon: Package },
  { to: '/tracking', label: 'Live Tracking', desc: 'Track delivery & dispatch milestones', icon: Navigation },
  { to: '/cart', label: 'Cart & Coupons', desc: 'Full basket editor & promo validation', icon: ShoppingBag },
  { to: '/social', label: 'Community Feed', desc: 'Neighborhood guides & event posts', icon: Sparkles },
  { to: '/notifications', label: 'Notifications', desc: 'Dispatches, alerts & safety notices', icon: Bell },
  { to: '/chat', label: 'AI & Support Chat', desc: 'Gemini concierge & help desk', icon: Bot },
  { to: '/wishlist', label: 'Saved Wishlist', desc: 'Favorite dishes, products & events', icon: Heart },
  { to: '/addresses', label: 'Saved Addresses', desc: 'Manage Home, Work & delivery drops', icon: MapPin },
  { to: '/settings', label: 'App Settings', desc: 'Theme, alerts & cookie session status', icon: Settings },
];

interface ProfileDetails {
  name?: string;
  email?: string;
  phone?: string | null;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  customerProfile?: {
    defaultCity?: string;
    defaultArea?: string;
    emergencyContact?: string | null;
  } | null;
}

export function ProfilePage() {
  const { selectedLocation, currentUser } = useCustomerStore();
  const isAuthenticated = Boolean(currentUser);
  const { data: health, isError } = useApiHealthQuery();
  const { data: profileRes } = useMyProfileQuery(isAuthenticated);
  const { data: sessionsRes } = useSessionsQuery(isAuthenticated);
  const updateProfile = useUpdateMyProfileMutation();
  const revokeSession = useRevokeSessionMutation();
  const {
    logoutMutation,
    logoutAllMutation,
    requestEmailVerifyMutation,
    verifyEmailMutation,
  } = useAuthMutations();

  const profile = (profileRes?.data ?? {}) as ProfileDetails;
  const sessions = Array.isArray(sessionsRes?.data) ? sessionsRes.data : [];

  const [name, setName] = useState(currentUser?.name ?? '');
  const [phone, setPhone] = useState(currentUser?.phone ?? '');
  const [defaultCity, setDefaultCity] = useState('Bengaluru');
  const [defaultArea, setDefaultArea] = useState('Indiranagar');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [verifyOtp, setVerifyOtp] = useState('');
  const [profileMsg, setProfileMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  useEffect(() => {
    if (profileRes?.data) {
      setName(profile.name ?? currentUser?.name ?? '');
      setPhone(profile.phone ?? '');
      setDefaultCity(profile.customerProfile?.defaultCity ?? 'Bengaluru');
      setDefaultArea(profile.customerProfile?.defaultArea ?? 'Indiranagar');
      setEmergencyContact(profile.customerProfile?.emergencyContact ?? '');
    }
  }, [profileRes, profile.name, profile.phone, profile.customerProfile, currentUser?.name]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    try {
      await updateProfile.mutateAsync({
        name: name.trim(),
        phone: phone.trim() || undefined,
        defaultCity: defaultCity.trim() || undefined,
        defaultArea: defaultArea.trim() || undefined,
        emergencyContact: emergencyContact.trim() || undefined,
      });
      setProfileMsg({ type: 'success', text: 'Profile updated cleanly in PostgreSQL.' });
    } catch (err) {
      setProfileMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save profile.',
      });
    }
  };

  const handleSendEmailVerify = async () => {
    const email = profile.email ?? currentUser?.email;
    if (!email) return;
    setProfileMsg(null);
    try {
      const res = await requestEmailVerifyMutation.mutateAsync(email);
      if (res.data.sandboxPreviewOtp) setVerifyOtp(res.data.sandboxPreviewOtp);
      setProfileMsg({
        type: 'success',
        text: `Verification OTP sent to ${email}.${res.data.sandboxPreviewOtp ? ` Preview OTP: ${res.data.sandboxPreviewOtp}` : ''}`,
      });
    } catch (err) {
      setProfileMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to send verification OTP.',
      });
    }
  };

  const handleVerifyEmail = async () => {
    const email = profile.email ?? currentUser?.email;
    if (!email || !verifyOtp.trim()) return;
    setProfileMsg(null);
    try {
      await verifyEmailMutation.mutateAsync({ email, otp: verifyOtp.trim() });
      setVerifyOtp('');
      setProfileMsg({ type: 'success', text: 'Email verified successfully.' });
    } catch (err) {
      setProfileMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Email verification failed.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Avatar name={currentUser?.name ?? 'Guest User'} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-xl font-bold text-stone-900 dark:text-stone-50">
                  {currentUser?.name ?? 'Guest Customer'}
                </h1>
                <Badge variant={currentUser ? 'success' : 'secondary'}>
                  {currentUser ? 'Authenticated Session' : 'Not Signed In'}
                </Badge>
                {currentUser && (
                  <Badge variant={profile.emailVerified ? 'success' : 'warning'}>
                    {profile.emailVerified ? 'Email Verified' : 'Email Unverified'}
                  </Badge>
                )}
              </div>
              <p className="text-sm text-stone-500 dark:text-stone-400">
                {currentUser
                  ? `${currentUser.email} • ${profile.phone ?? currentUser.phone ?? 'No phone added'}`
                  : 'Sign in or register to edit profile, manage addresses, and place verified orders.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-xl border border-[#EAE2D6] bg-[#FAF7F2] px-3 py-2 text-xs font-medium text-stone-700 dark:border-[#2B252E] dark:bg-[#1E1A22] dark:text-stone-200">
              <MapPin className="h-4 w-4 text-orange-600 dark:text-orange-400" />
              {selectedLocation.area}, {selectedLocation.city}
            </div>
            {currentUser ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => logoutMutation.mutate()}
                disabled={logoutMutation.isPending}
              >
                Sign Out
              </Button>
            ) : (
              <Link to="/login">
                <Button size="sm">
                  <LogIn className="h-3.5 w-3.5" /> Sign In / Register
                </Button>
              </Link>
            )}
          </div>
        </div>
      </Card>

      {profileMsg && (
        <div
          role={profileMsg.type === 'error' ? 'alert' : 'status'}
          className={`rounded-2xl border px-4 py-3 text-xs font-semibold ${
            profileMsg.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
          }`}
        >
          {profileMsg.text}
        </div>
      )}

      {isAuthenticated && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Card className="p-5 space-y-4">
            <h2 className="font-display text-base font-bold">Edit Customer Profile</h2>
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">Full Name</label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Phone</label>
                  <Input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91-9..."
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold">Default City</label>
                  <Input value={defaultCity} onChange={(e) => setDefaultCity(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold">Default Area</label>
                  <Input value={defaultArea} onChange={(e) => setDefaultArea(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Emergency Contact</label>
                <Input
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  placeholder="Optional emergency phone"
                />
              </div>
              <Button type="submit" disabled={updateProfile.isPending}>
                {updateProfile.isPending ? 'Saving...' : 'Save Profile'}
              </Button>
            </form>

            {!profile.emailVerified && (
              <div className="border-t border-[#EAE2D6] pt-4 space-y-2 dark:border-[#2B252E]">
                <div className="text-xs font-bold">Verify Your Email</div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={requestEmailVerifyMutation.isPending}
                    onClick={() => void handleSendEmailVerify()}
                  >
                    Send Code
                  </Button>
                  <Input
                    value={verifyOtp}
                    onChange={(e) => setVerifyOtp(e.target.value)}
                    placeholder="6-digit OTP"
                    maxLength={6}
                    className="h-9"
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={verifyEmailMutation.isPending}
                    onClick={() => void handleVerifyEmail()}
                  >
                    Verify
                  </Button>
                </div>
              </div>
            )}
          </Card>

          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold">Active Sessions ({sessions.length})</h2>
              <Button
                size="sm"
                variant="outline"
                disabled={logoutAllMutation.isPending}
                onClick={() => logoutAllMutation.mutate()}
              >
                Sign Out All Devices
              </Button>
            </div>
            <div className="space-y-2">
              {sessions.length === 0 ? (
                <p className="text-xs text-stone-500">No active refresh sessions recorded.</p>
              ) : (
                sessions.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-xl border border-[#EAE2D6] p-3 text-xs dark:border-[#2B252E]"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="truncate font-semibold">
                        {s.userAgent || 'Browser / HTTP Session'}
                      </div>
                      <div className="text-stone-500 dark:text-stone-400">
                        IP: {s.ipAddress ?? 'local'} • Expires{' '}
                        {new Date(s.expiresAt).toLocaleDateString()}
                      </div>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Revoke session"
                      onClick={() => revokeSession.mutate(s.id)}
                    >
                      <Trash2 className="h-4 w-4 text-rose-600" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}

      <div>
        <h2 className="mb-3 font-display text-base font-bold text-stone-900 dark:text-stone-50">
          Customer Hub &amp; Screens
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ACCOUNT_SHORTCUTS.map(({ to, label, desc, icon: Icon }) => (
            <Link key={to} to={to} className="group">
              <Card className="flex h-full items-start gap-3 p-4 transition hover:border-orange-300 dark:hover:border-orange-500/40">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600 transition group-hover:bg-orange-600 group-hover:text-white dark:bg-orange-500/15 dark:text-orange-400">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-display text-sm font-bold text-stone-900 dark:text-stone-100">
                    {label}
                  </div>
                  <div className="text-xs text-stone-500 dark:text-stone-400">{desc}</div>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </div>

      <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
            <Palette className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-stone-900 dark:text-stone-50">
              Appearance Theme
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Switch between warm Ivory Light Mode and Obsidian Dark Mode across all portals
            </p>
          </div>
        </div>
        <ThemeToggle />
      </Card>

      <NoticeBanner
        title="Account & Security Architecture"
        description="Authentication issues httpOnly session cookies from apps/backend-api (/api/v1/auth) with zero browser localStorage token storage."
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center gap-2 font-display text-base font-bold">
            <Activity className="h-4 w-4 text-orange-600 dark:text-orange-400" />
            Backend API Connectivity
          </div>
          <div className="mt-3 text-sm text-stone-600 dark:text-stone-300">
            {health ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span>API Status</span>
                  <Badge variant={health.status === 'ok' ? 'success' : 'warning'}>
                    {health.status.toUpperCase()}
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span>PostgreSQL</span>
                  <span className="font-semibold">{health.dependencies.database}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span>Redis</span>
                  <span className="font-semibold">{health.dependencies.redis}</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {isError
                  ? 'Backend API not reachable right now.'
                  : 'Checking backend API health...'}
              </p>
            )}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2 font-display text-base font-bold">
            <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Independent Monorepo Portals
          </div>
          <p className="mt-2 text-xs text-stone-500 dark:text-stone-400">
            Customer, Vendor, and Admin run as isolated Vite apps sharing packages/ui &amp;
            packages/types.
          </p>
          <div className="mt-3 space-y-1.5 text-xs">
            <div>
              Customer App:{' '}
              <code className="font-mono text-orange-600 dark:text-orange-400">
                http://localhost:5173
              </code>
            </div>
            <div>
              Vendor Portal:{' '}
              <code className="font-mono text-orange-600 dark:text-orange-400">
                http://localhost:5174
              </code>
            </div>
            <div>
              Admin Portal:{' '}
              <code className="font-mono text-orange-600 dark:text-orange-400">
                http://localhost:5175
              </code>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
