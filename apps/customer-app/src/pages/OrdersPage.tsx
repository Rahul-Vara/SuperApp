import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, CreditCard, Navigation, Package, Search, XCircle } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import {
  Badge,
  Button,
  Card,
  Input,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@superapp/ui';
import {
  useBookingsQuery,
  useCancelOrderMutation,
  useCancelPaymentIntentMutation,
  useCreatePaymentIntentMutation,
  useOrdersQuery,
} from '@/hooks/useSuperAppQueries';
import { useCustomerStore } from '@/store/useCustomerStore';

interface OrderPaymentSummary {
  id: string;
  method: string;
  status: string;
  amount: number;
}

interface ApiOrderItem {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: string;
  totalAmount: number;
  createdAt: string;
  vendor?: { businessName?: string } | null;
  payments?: OrderPaymentSummary[];
}

interface ApiBookingItem {
  id: string;
  bookingCode: string;
  status: string;
  amount: number;
  scheduledAt: string;
  vendorService?: { name?: string } | null;
  vendor?: { businessName?: string } | null;
}

export function OrdersPage() {
  const { currentUser } = useCustomerStore();
  const isRealUser = Boolean(currentUser && !currentUser.id.startsWith('preview-'));
  const [page, setPage] = useState(1);
  const [filterText, setFilterText] = useState('');
  const [actionMsg, setActionMsg] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  const { data: ordersResponse, isLoading } = useOrdersQuery(isRealUser, { page, limit: 8 });
  const { data: bookingsResponse } = useBookingsQuery(isRealUser, { page: 1, limit: 20 });

  const cancelOrder = useCancelOrderMutation();
  const cancelIntent = useCancelPaymentIntentMutation();
  const createIntent = useCreatePaymentIntentMutation();

  const apiOrders = Array.isArray(ordersResponse?.data)
    ? (ordersResponse.data as ApiOrderItem[])
    : [];
  const pagination = ordersResponse?.pagination;

  const apiBookings = Array.isArray(bookingsResponse?.data)
    ? (bookingsResponse.data as ApiBookingItem[])
    : [];

  const filteredOrders = apiOrders.filter(
    (o) =>
      !filterText.trim() ||
      o.orderNumber.toLowerCase().includes(filterText.toLowerCase()) ||
      (o.vendor?.businessName ?? '').toLowerCase().includes(filterText.toLowerCase()),
  );

  const filteredBookings = apiBookings.filter(
    (b) =>
      !filterText.trim() ||
      b.bookingCode.toLowerCase().includes(filterText.toLowerCase()) ||
      (b.vendorService?.name ?? '').toLowerCase().includes(filterText.toLowerCase()),
  );

  const handleCancelOrder = async (order: ApiOrderItem) => {
    setActionMsg(null);
    try {
      await cancelOrder.mutateAsync(order.id);
      setActionMsg({
        type: 'success',
        text: `Order ${order.orderNumber} cancelled and stock/refund status updated.`,
      });
    } catch (err) {
      setActionMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to cancel order.',
      });
    }
  };

  const handleSwitchOrRetryPayment = async (
    order: ApiOrderItem,
    activePaymentId: string | undefined,
    method: 'UPI' | 'CARD',
  ) => {
    setActionMsg(null);
    try {
      if (activePaymentId) {
        await cancelIntent.mutateAsync(activePaymentId);
      }
      await createIntent.mutateAsync({ orderId: order.id, method });
      setActionMsg({
        type: 'success',
        text: `Created new ${method} PENDING_GATEWAY payment intent for ${order.orderNumber}.`,
      });
    } catch (err) {
      setActionMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update payment intent.',
      });
    }
  };

  const renderOrders = () =>
    !isRealUser ? (
      <Card className="p-8 text-center space-y-3">
        <div className="text-sm text-stone-600 dark:text-stone-300">
          Sign in with your customer account to view real order history, payment status, and
          cancellations.
        </div>
        <Link to="/login">
          <Button size="sm">Sign In</Button>
        </Link>
      </Card>
    ) : isLoading ? (
      <Card className="p-8 text-center text-sm text-stone-500">Loading orders...</Card>
    ) : filteredOrders.length === 0 ? (
      <Card className="p-8 text-center text-sm text-stone-500 dark:text-stone-400">
        No matching orders found.
      </Card>
    ) : (
      <div className="space-y-3">
        {filteredOrders.map((o) => {
          const latestPayment = o.payments?.[0];
          const canCancel = o.status === 'PENDING' || o.status === 'CONFIRMED';
          const canPayOnline =
            o.paymentMethod !== 'COD' &&
            canCancel &&
            (!latestPayment ||
              latestPayment.status === 'PENDING_GATEWAY' ||
              latestPayment.status === 'CANCELLED' ||
              latestPayment.status === 'FAILED');

          return (
            <Card
              key={o.id}
              className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
                  <Package className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-stone-500">
                      {o.orderNumber}
                    </span>
                    <Badge
                      variant={
                        o.status === 'COMPLETED'
                          ? 'success'
                          : o.status === 'CANCELLED'
                            ? 'danger'
                            : 'secondary'
                      }
                    >
                      {o.status}
                    </Badge>
                    <Badge variant="outline">{o.paymentMethod}</Badge>
                    {latestPayment && (
                      <Badge
                        variant={
                          latestPayment.status === 'CAPTURED'
                            ? 'success'
                            : latestPayment.status === 'REFUNDED' ||
                                latestPayment.status === 'CANCELLED' ||
                                latestPayment.status === 'FAILED'
                              ? 'warning'
                              : 'secondary'
                        }
                      >
                        Payment: {latestPayment.status}
                      </Badge>
                    )}
                  </div>
                  <h2 className="mt-1 font-display text-base font-bold">
                    {o.vendor?.businessName ?? 'Partner Order'}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Placed {new Date(o.createdAt).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <div className="mr-2 font-display text-lg font-extrabold">
                  {formatCurrency(o.totalAmount)}
                </div>

                {canPayOnline && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={createIntent.isPending || cancelIntent.isPending}
                    onClick={() =>
                      void handleSwitchOrRetryPayment(
                        o,
                        latestPayment?.status === 'PENDING_GATEWAY' ? latestPayment.id : undefined,
                        latestPayment?.method === 'UPI' ? 'CARD' : 'UPI',
                      )
                    }
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    {latestPayment?.status === 'PENDING_GATEWAY'
                      ? `Switch to ${latestPayment.method === 'UPI' ? 'Card' : 'UPI'}`
                      : 'Retry Payment'}
                  </Button>
                )}

                {canCancel && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={cancelOrder.isPending}
                    onClick={() => void handleCancelOrder(o)}
                  >
                    <XCircle className="h-3.5 w-3.5" /> Cancel
                  </Button>
                )}

                <Link to={`/tracking/${encodeURIComponent(o.orderNumber)}`}>
                  <Button size="sm" variant="outline">
                    <Navigation className="h-3.5 w-3.5" /> Track
                  </Button>
                </Link>
              </div>
            </Card>
          );
        })}

        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-stone-500 dark:text-stone-400">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={!pagination.hasPrevious}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4" /> Prev
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!pagination.hasNext}
                onClick={() => setPage((p) => p + 1)}
              >
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
            Orders &amp; History
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Track live orders, switch abandoned payment intents, cancel eligible orders, and view
            refund status.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
          <Input
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter by code or vendor..."
            className="pl-9"
          />
        </div>
      </div>

      {actionMsg && (
        <div
          role={actionMsg.type === 'error' ? 'alert' : 'status'}
          className={`rounded-2xl border px-4 py-3 text-xs font-semibold ${
            actionMsg.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
          }`}
        >
          {actionMsg.text}
        </div>
      )}

      <Tabs defaultValue="orders">
        <TabsList>
          <TabsTrigger value="orders">
            Orders ({pagination?.total ?? filteredOrders.length})
          </TabsTrigger>
          <TabsTrigger value="bookings">Bookings ({filteredBookings.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="orders">{renderOrders()}</TabsContent>
        <TabsContent value="bookings">
          {filteredBookings.length === 0 ? (
            <Card className="p-8 text-center text-sm text-stone-500 dark:text-stone-400">
              No service bookings found.
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredBookings.map((b) => (
                <Card
                  key={b.id}
                  className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-stone-500">
                        {b.bookingCode}
                      </span>
                      <Badge variant={b.status === 'CANCELLED' ? 'danger' : 'success'}>
                        {b.status}
                      </Badge>
                    </div>
                    <div className="mt-1 font-display text-base font-bold">
                      {b.vendorService?.name ?? 'Booked Service'}
                    </div>
                    <div className="text-xs text-stone-500 dark:text-stone-400">
                      {b.vendor?.businessName ?? 'Partner'} •{' '}
                      {new Date(b.scheduledAt).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-display text-lg font-extrabold">
                      {formatCurrency(b.amount)}
                    </span>
                    <Link to={`/tracking/${encodeURIComponent(b.bookingCode)}`}>
                      <Button size="sm" variant="outline">
                        <Navigation className="h-3.5 w-3.5" /> Track
                      </Button>
                    </Link>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
