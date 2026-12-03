import { IndianRupee, Percent, Wallet } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Card, NoticeBanner, StatCard } from '@superapp/ui';
import {
  useVendorBookingsQuery,
  useVendorOrdersQuery,
  useVendorProfileQuery,
} from '@/hooks/useVendorQueries';

export function EarningsPage() {
  const { data: profileRes } = useVendorProfileQuery();
  const { data: ordersRes } = useVendorOrdersQuery({ page: 1, limit: 100 });
  const { data: bookingsRes } = useVendorBookingsQuery({ page: 1, limit: 100 });

  const profile = profileRes?.data as
    | { commissionOverride?: number | null; category?: { commissionRate?: number } | null }
    | undefined;
  const commissionRate = profile?.commissionOverride ?? profile?.category?.commissionRate ?? 10;

  const orders = Array.isArray(ordersRes?.data)
    ? (ordersRes.data as Array<{ status: string; totalAmount: number }>)
    : [];
  const bookings = Array.isArray(bookingsRes?.data)
    ? (bookingsRes.data as Array<{ status: string; amount: number }>)
    : [];

  const activeOrderVolume = orders
    .filter((o) => o.status !== 'CANCELLED')
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const activeBookingVolume = bookings
    .filter((b) => b.status !== 'CANCELLED')
    .reduce((sum, b) => sum + b.amount, 0);

  const grossVolume = Number((activeOrderVolume + activeBookingVolume).toFixed(2));
  const estimatedCommission = Number(((grossVolume * commissionRate) / 100).toFixed(2));
  const netPayout = Number(Math.max(0, grossVolume - estimatedCommission).toFixed(2));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          Earnings Overview
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Live gross volume and category commission split calculated from your database orders and
          bookings.
        </p>
      </div>

      <NoticeBanner
        title="Gateway Settlement Rule"
        description="Online payments require verified gateway capture webhooks before disbursement. Cancelled and refunded orders are excluded from active payout estimates."
        tone="info"
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <StatCard
          label="Gross Active Volume"
          value={formatCurrency(grossVolume)}
          changeLabel={`${orders.length} orders • ${bookings.length} bookings`}
          icon={<IndianRupee className="h-5 w-5" />}
          tone="blue"
        />
        <StatCard
          label={`Platform Commission (${commissionRate}%)`}
          value={formatCurrency(estimatedCommission)}
          changeLabel="Per category / vendor rate"
          icon={<Percent className="h-5 w-5" />}
          tone="amber"
        />
        <StatCard
          label="Net Expected Payout"
          value={formatCurrency(netPayout)}
          changeLabel="After platform commission"
          icon={<Wallet className="h-5 w-5" />}
          tone="emerald"
        />
      </div>

      <Card className="p-5 text-sm text-stone-600 dark:text-stone-300">
        Settlement records are reconciled server-side via{' '}
        <code className="font-mono text-orange-600 dark:text-orange-400">
          /api/v1/payments/transactions
        </code>{' '}
        when gateway settlement events arrive.
      </Card>
    </div>
  );
}
