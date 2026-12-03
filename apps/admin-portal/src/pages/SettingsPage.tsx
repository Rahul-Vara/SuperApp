import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Palette } from 'lucide-react';
import { Badge, Button, Card, Input, ThemeToggle } from '@superapp/ui';
import { adminApi } from '@/lib/api';
import { useAdminStore } from '@/store/useAdminStore';

export function SettingsPage() {
  const { defaultCommissionRate, maintenanceMode, setPlatformSettings } = useAdminStore();
  const [commission, setCommission] = useState(String(defaultCommissionRate));
  const [maintenance, setMaintenance] = useState(maintenanceMode);
  const [saved, setSaved] = useState(false);

  const { data: health } = useQuery({
    queryKey: ['admin-api-health'],
    queryFn: () => adminApi.health.check(),
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setPlatformSettings(Number(commission) || 10, maintenance);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          Platform Settings
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Global platform governance defaults, theme appearance, and backend infrastructure
          telemetry.
        </p>
      </div>

      <Card className="flex items-center justify-between p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
            <Palette className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold">Console Appearance</h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Switch between Ivory Light Mode and Obsidian Dark Mode
            </p>
          </div>
        </div>
        <ThemeToggle />
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="font-display text-base font-bold text-stone-900 dark:text-stone-50">
            Global Commission &amp; Operations
          </h2>
          <form onSubmit={handleSave} className="mt-4 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-200">
                Default Commission Rate (%)
              </label>
              <Input
                type="number"
                value={commission}
                onChange={(e) => setCommission(e.target.value)}
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm text-stone-700 dark:text-stone-200">
              <input
                type="checkbox"
                checked={maintenance}
                onChange={(e) => setMaintenance(e.target.checked)}
                className="h-4 w-4 rounded border-stone-300 text-orange-600 focus:ring-orange-500"
              />
              Enable maintenance mode banner across customer portal
            </label>

            <div className="flex items-center gap-3">
              <Button type="submit">Apply Platform Settings</Button>
              {saved && (
                <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  Updated!
                </span>
              )}
            </div>
          </form>
        </Card>

        <Card className="p-6">
          <h2 className="font-display text-base font-bold text-stone-900 dark:text-stone-50">
            Backend Health &amp; Dependencies
          </h2>
          <div className="mt-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-stone-600 dark:text-stone-300">Backend API</span>
              <Badge variant={health ? 'success' : 'secondary'}>
                {health ? health.status.toUpperCase() : 'Offline / Preview'}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-600 dark:text-stone-300">PostgreSQL (Prisma)</span>
              <span className="font-mono text-xs font-semibold">
                {health?.dependencies.database ?? 'not polled'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-600 dark:text-stone-300">Redis Cache</span>
              <span className="font-mono text-xs font-semibold">
                {health?.dependencies.redis ?? 'not polled'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-600 dark:text-stone-300">Socket.IO Gateway</span>
              <span className="font-mono text-xs font-semibold">
                {health?.dependencies.websocket ?? 'standby'}
              </span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
