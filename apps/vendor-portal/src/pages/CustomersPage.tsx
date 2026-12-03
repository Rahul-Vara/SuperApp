import { formatCurrency } from '@superapp/utils';
import { Avatar, Card } from '@superapp/ui';
import { useVendorBookingsQuery, useVendorOrdersQuery } from '@/hooks/useVendorQueries';

interface LiveOrderCustomerRow {
  totalAmount: number;
  status: string;
  customer?: { id: string; name?: string; email?: string } | null;
}

interface LiveBookingCustomerRow {
  amount: number;
  status: string;
  customer?: { id: string; name?: string; email?: string } | null;
}

export function CustomersPage() {
  const { data: ordersRes, isLoading: loadingOrders } = useVendorOrdersQuery({ page: 1, limit: 50 });
  const { data: bookingsRes, isLoading: loadingBookings } = useVendorBookingsQuery({
    page: 1,
    limit: 50,
  });

  const customerMap = new Map<
    string,
    { id: string; name: string; email: string; visits: number; totalSpend: number }
  >();

  const orders = Array.isArray(ordersRes?.data) ? (ordersRes.data as LiveOrderCustomerRow[]) : [];
  for (const o of orders) {
    if (!o.customer?.id) continue;
    const prev = customerMap.get(o.customer.id) ?? {
      id: o.customer.id,
      name: o.customer.name ?? 'Customer',
      email: o.customer.email ?? '',
      visits: 0,
      totalSpend: 0,
    };
    prev.visits += 1;
    if (o.status !== 'CANCELLED') prev.totalSpend += o.totalAmount;
    customerMap.set(o.customer.id, prev);
  }

  const bookings = Array.isArray(bookingsRes?.data)
    ? (bookingsRes.data as LiveBookingCustomerRow[])
    : [];
  for (const b of bookings) {
    if (!b.customer?.id) continue;
    const prev = customerMap.get(b.customer.id) ?? {
      id: b.customer.id,
      name: b.customer.name ?? 'Customer',
      email: b.customer.email ?? '',
      visits: 0,
      totalSpend: 0,
    };
    prev.visits += 1;
    if (b.status !== 'CANCELLED') prev.totalSpend += b.amount;
    customerMap.set(b.customer.id, prev);
  }

  const customers = Array.from(customerMap.values()).sort((a, b) => b.totalSpend - a.totalSpend);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          Customer Management
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Live customers derived from your storefront orders and scheduled service bookings.
        </p>
      </div>

      {loadingOrders || loadingBookings ? (
        <Card className="p-8 text-center text-sm text-stone-500">Loading customer insights...</Card>
      ) : customers.length === 0 ? (
        <Card className="p-8 text-center text-sm text-stone-500">
          No customer orders or bookings recorded yet.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {customers.map((cust) => (
            <Card key={cust.id} className="p-5">
              <div className="flex items-center gap-3">
                <Avatar name={cust.name} />
                <div className="min-w-0">
                  <h2 className="truncate font-display text-base font-bold text-stone-900 dark:text-stone-50">
                    {cust.name}
                  </h2>
                  <p className="truncate text-xs text-stone-500 dark:text-stone-400">
                    {cust.email || 'Verified Customer'}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-[#EAE2D6] pt-3 text-xs dark:border-[#2B252E]">
                <span className="text-stone-500 dark:text-stone-400">
                  {cust.visits} order(s)/booking(s)
                </span>
                <span className="font-bold text-stone-900 dark:text-stone-50">
                  {formatCurrency(cust.totalSpend)}
                </span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
