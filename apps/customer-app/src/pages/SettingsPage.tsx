import { Link } from 'react-router-dom';
import { Bell, Lock, MapPin, Palette, ShieldCheck } from 'lucide-react';
import { SUPPORTED_LOCATIONS } from '@superapp/config';
import { Badge, Button, Card, Switch, ThemeToggle } from '@superapp/ui';
import { useCustomerStore } from '@/store/useCustomerStore';

export function SettingsPage() {
  const { selectedLocation, setLocation, preferences, updatePreferences, currentUser } =
    useCustomerStore();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          App &amp; Privacy Settings
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Customize theme, city preferences, alert channels, and httpOnly cookie session state.
        </p>
      </div>

      <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
            <Palette className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold">Appearance Theme</h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Warm Ivory Light Mode &amp; Obsidian Dark Mode
            </p>
          </div>
        </div>
        <ThemeToggle />
      </Card>

      <Card className="p-5 space-y-4">
        <div className="flex items-center gap-2 font-display text-base font-bold">
          <MapPin className="h-4 w-4 text-orange-600 dark:text-orange-400" />
          Default Metro &amp; Service City
        </div>
        <div className="flex flex-wrap gap-2">
          {SUPPORTED_LOCATIONS.map((loc) => (
            <button
              key={loc.id}
              type="button"
              onClick={() => setLocation(loc.id)}
              className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                selectedLocation.id === loc.id
                  ? 'border-orange-500 bg-orange-50 text-orange-700 dark:border-orange-500/50 dark:bg-orange-500/15 dark:text-orange-300'
                  : 'border-[#EAE2D6] hover:border-orange-300 dark:border-[#2B252E]'
              }`}
            >
              {loc.city} ({loc.area})
            </button>
          ))}
        </div>
      </Card>

      <Card className="p-5 space-y-4">
        <div className="flex items-center gap-2 font-display text-base font-bold">
          <Bell className="h-4 w-4 text-orange-600 dark:text-orange-400" />
          Notification &amp; Checkout Preferences
        </div>

        <div className="space-y-3">
          {[
            {
              key: 'pushNotifications' as const,
              title: 'Live Order & Dispatch Alerts',
              desc: 'Receive real-time timeline updates while tracking deliveries.',
            },
            {
              key: 'emailDigests' as const,
              title: 'Invoices & Booking Confirmations',
              desc: 'Email copies for confirmed bookings and marketplace receipts.',
            },
            {
              key: 'smsAlerts' as const,
              title: 'Critical SMS Fallback',
              desc: 'SMS OTP & high-priority pickup alerts when data signal drops.',
            },
            {
              key: 'expressAutoApplyCoupons' as const,
              title: 'Auto-suggest Eligible Coupons',
              desc: 'Highlight eligible coupon codes on Cart & Checkout pages.',
            },
          ].map((row) => (
            <div
              key={row.key}
              className="flex items-center justify-between gap-4 rounded-2xl border border-[#EAE2D6] p-3.5 dark:border-[#2B252E]"
            >
              <div>
                <div className="text-sm font-bold">{row.title}</div>
                <div className="text-xs text-stone-500 dark:text-stone-400">{row.desc}</div>
              </div>
              <Switch
                checked={preferences[row.key]}
                onCheckedChange={(checked) => updatePreferences({ [row.key]: checked })}
                aria-label={row.title}
              />
            </div>
          ))}
        </div>
      </Card>

      <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-base font-bold">Session Security</span>
              <Badge variant="success">
                <ShieldCheck className="mr-1 h-3 w-3" /> httpOnly Cookie Auth
              </Badge>
            </div>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {currentUser
                ? `Signed in as ${currentUser.email}`
                : 'Browsing in preview mode without browser token storage.'}
            </p>
          </div>
        </div>
        <Link to="/login">
          <Button variant="outline" size="sm">Manage Account Session</Button>
        </Link>
      </Card>
    </div>
  );
}

