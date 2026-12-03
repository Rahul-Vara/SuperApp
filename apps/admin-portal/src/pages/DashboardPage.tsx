import { Layers, MapPin, ShieldCheck, ShoppingBag, Store, Users, CalendarCheck2 } from 'lucide-react';
import { formatNumber } from '@superapp/utils';
import { Badge, Card, CardContent, CardHeader, CardTitle, StatCard } from '@superapp/ui';
import {
  useAdminCategoriesQuery,
  useAdminOverviewQuery,
  useAdminServiceRegistryQuery,
  useAdminVendorsQuery,
} from '@/hooks/useAdminQueries';

interface AdminOverviewData {
  usersCount?: number;
  vendorsCount?: number;
  ordersCount?: number;
  bookingsCount?: number;
  categoriesCount?: number;
  locationZonesCount?: number;
  documentsCount?: number;
}

export function DashboardPage() {
  const { data: overviewRes, isLoading, isError, error } = useAdminOverviewQuery();
  const { data: vendorsRes } = useAdminVendorsQuery();
  const { data: categoriesRes } = useAdminCategoriesQuery();
  const { data: registryRes } = useAdminServiceRegistryQuery();

  const overview = (overviewRes?.data ?? {}) as AdminOverviewData;
  const vendors = Array.isArray(vendorsRes?.data) ? vendorsRes.data : [];
  const categories = Array.isArray(categoriesRes?.data) ? categoriesRes.data : [];
  const services = Array.isArray(registryRes?.data) ? registryRes.data : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          Super Admin Dashboard
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Live platform telemetry queried from PostgreSQL via /api/v1/admin/overview.
        </p>
      </div>

      {isError && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
        >
          {error instanceof Error ? error.message : 'Unable to load admin overview.'}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          label="Registered Users"
          value={isLoading ? '...' : formatNumber(overview.usersCount ?? 0)}
          changeLabel="PostgreSQL User table"
          icon={<Users className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Vendors"
          value={isLoading ? '...' : formatNumber(overview.vendorsCount ?? vendors.length)}
          changeLabel={`${vendors.filter((v) => v.status === 'PENDING').length} pending review`}
          icon={<Store className="h-5 w-5" />}
          tone="emerald"
        />
        <StatCard
          label="Orders"
          value={isLoading ? '...' : formatNumber(overview.ordersCount ?? 0)}
          changeLabel="Marketplace & grocery"
          icon={<ShoppingBag className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label="Bookings"
          value={isLoading ? '...' : formatNumber(overview.bookingsCount ?? 0)}
          changeLabel="Scheduled services"
          icon={<CalendarCheck2 className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          label="Categories / Zones"
          value={isLoading ? '...' : `${overview.categoriesCount ?? categories.length}`}
          changeLabel={`${overview.locationZonesCount ?? 0} location zones • ${overview.documentsCount ?? 0} KYC docs`}
          icon={<MapPin className="h-5 w-5" />}
          tone="emerald"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-orange-500" />
              Active Categories ({categories.filter((c) => c.isActive).length}/{categories.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {categories.slice(0, 8).map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between rounded-xl border border-[#EAE2D6] px-3 py-2 text-sm dark:border-[#2B252E]"
              >
                <span className="font-medium text-stone-800 dark:text-stone-100">{cat.name}</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-stone-500 dark:text-stone-400">
                    {cat.commissionRate}% fee
                  </span>
                  <Badge variant={cat.isActive ? 'success' : 'secondary'}>
                    {cat.isActive ? 'Active' : 'Paused'}
                  </Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              Registered Backend Service Modules ({services.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {services.slice(0, 8).map((srv) => (
              <div
                key={srv.id}
                className="flex items-center justify-between rounded-xl border border-[#EAE2D6] px-3 py-2 text-sm dark:border-[#2B252E]"
              >
                <div>
                  <div className="font-medium text-stone-800 dark:text-stone-100">{srv.name}</div>
                  <div className="text-xs text-stone-500 dark:text-stone-400">{srv.apiPrefix}</div>
                </div>
                <Badge variant={srv.status === 'ACTIVE' ? 'success' : 'secondary'}>
                  {srv.status}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
