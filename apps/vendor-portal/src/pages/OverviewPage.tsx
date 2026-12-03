import { CalendarCheck2, IndianRupee, Package, ShoppingCart } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Badge, Card, CardContent, CardHeader, CardTitle, NoticeBanner, StatCard } from '@superapp/ui';
import {
  useVendorBookingsQuery,
  useVendorOrdersQuery,
  useVendorProductsQuery,
  useVendorProfileQuery,
  useVendorServicesQuery,
} from '@/hooks/useVendorQueries';

interface LiveOrderRow {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: number;
  customer?: { name?: string; email?: string } | null;
  items?: Array<{ quantity: number; product?: { name?: string } | null }>;
}

interface LiveBookingRow {
  id: string;
  bookingCode: string;
  status: string;
  amount: number;
  scheduledAt: string;
  customer?: { name?: string } | null;
  vendorService?: { name?: string } | null;
}

export function OverviewPage() {
  const { data: profileRes } = useVendorProfileQuery();
  const { data: ordersRes } = useVendorOrdersQuery({ page: 1, limit: 20 });
  const { data: bookingsRes } = useVendorBookingsQuery({ page: 1, limit: 20 });
  const { data: productsRes } = useVendorProductsQuery();
  const { data: servicesRes } = useVendorServicesQuery();

  const orders = Array.isArray(ordersRes?.data) ? (ordersRes.data as LiveOrderRow[]) : [];
  const bookings = Array.isArray(bookingsRes?.data) ? (bookingsRes.data as LiveBookingRow[]) : [];
  const products = Array.isArray(productsRes?.data) ? productsRes.data : [];
  const services = Array.isArray(servicesRes?.data) ? servicesRes.data : [];
  const profile = profileRes?.data as
    | { businessName?: string; status?: string; isVerified?: boolean }
    | undefined;

  const grossValue =
    orders
      .filter((o) => o.status !== 'CANCELLED')
      .reduce((sum, o) => sum + o.totalAmount, 0) +
    bookings
      .filter((b) => b.status !== 'CANCELLED')
      .reduce((s, b) => s + b.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
            Business Overview
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Live partner metrics for {profile?.businessName ?? 'your storefront'} synced from
            PostgreSQL.
          </p>
        </div>
        {profile?.status && (
          <Badge variant={profile.status === 'APPROVED' ? 'success' : 'warning'}>
            Account: {profile.status}
          </Badge>
        )}
      </div>

      {profile && (!profile.isVerified || profile.status !== 'APPROVED') && (
        <NoticeBanner
          title="Verification Required for Catalog Mutations"
          description="Your vendor profile is awaiting admin approval/verification before catalog changes go live."
          tone="warning"
        />
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Live Orders"
          value={String(ordersRes?.pagination?.total ?? orders.length)}
          changeLabel={`${orders.filter((o) => o.status === 'PENDING').length} pending confirmation`}
          icon={<ShoppingCart className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label="Service Bookings"
          value={String(bookingsRes?.pagination?.total ?? bookings.length)}
          changeLabel={`${bookings.filter((b) => b.status === 'SCHEDULED').length} awaiting accept`}
          icon={<CalendarCheck2 className="h-5 w-5" />}
          tone="violet"
        />
        <StatCard
          label="Catalog Items"
          value={`${products.length + services.length}`}
          changeLabel={`${products.length} products • ${services.length} services`}
          icon={<Package className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label="Active Order + Booking Value"
          value={formatCurrency(grossValue)}
          changeLabel="Excludes cancelled orders"
          icon={<IndianRupee className="h-5 w-5" />}
          tone="emerald"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Recent Orders Queue</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {orders.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-stone-400">No orders placed yet.</p>
            ) : (
              orders.slice(0, 5).map((order) => (
                <div
                  key={order.id}
                  className="flex items-center justify-between rounded-xl border border-[#EAE2D6] p-3 text-sm dark:border-[#2B252E]"
                >
                  <div>
                    <div className="font-semibold text-stone-900 dark:text-stone-100">
                      {order.orderNumber} • {order.customer?.name ?? 'Customer'}
                    </div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {order.items?.map((i) => `${i.quantity}x ${i.product?.name ?? 'Item'}`).join(', ') ||
                        'Order items'}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-stone-900 dark:text-stone-50">
                      {formatCurrency(order.totalAmount)}
                    </div>
                    <Badge
                      variant={
                        order.status === 'COMPLETED'
                          ? 'success'
                          : order.status === 'CANCELLED'
                            ? 'danger'
                            : 'secondary'
                      }
                    >
                      {order.status}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming Service Slots</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {bookings.length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-stone-400">
                No service bookings scheduled yet.
              </p>
            ) : (
              bookings.slice(0, 5).map((bk) => (
                <div
                  key={bk.id}
                  className="flex items-center justify-between rounded-xl border border-[#EAE2D6] p-3 text-sm dark:border-[#2B252E]"
                >
                  <div>
                    <div className="font-semibold text-stone-900 dark:text-stone-100">
                      {bk.bookingCode} • {bk.vendorService?.name ?? 'Service'}
                    </div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {bk.customer?.name ?? 'Customer'} •{' '}
                      {new Date(bk.scheduledAt).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-stone-900 dark:text-stone-50">
                      {formatCurrency(bk.amount)}
                    </div>
                    <Badge
                      variant={
                        bk.status === 'COMPLETED'
                          ? 'success'
                          : bk.status === 'CANCELLED'
                            ? 'danger'
                            : 'secondary'
                      }
                    >
                      {bk.status}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
