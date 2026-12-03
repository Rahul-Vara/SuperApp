import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button, Card } from '@superapp/ui';
import { useUpdateVendorOrderStatusMutation, useVendorOrdersQuery } from '@/hooks/useVendorQueries';

interface VendorOrderRecord {
  id: string;
  orderNumber: string;
  status: string;
  paymentMethod: string;
  totalAmount: number;
  customer?: { name?: string; email?: string } | null;
  items?: Array<{ quantity: number; product?: { name?: string } | null }>;
}

export function OrdersPage() {
  const [page, setPage] = useState(1);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );
  const { data: ordersRes, isLoading } = useVendorOrdersQuery({ page, limit: 10 });
  const updateStatus = useUpdateVendorOrderStatusMutation();

  const orders = Array.isArray(ordersRes?.data)
    ? (ordersRes.data as VendorOrderRecord[])
    : [];
  const pagination = ordersRes?.pagination;

  const handleTransition = async (order: VendorOrderRecord, nextStatus: string) => {
    setFeedback(null);
    try {
      await updateStatus.mutateAsync({ id: order.id, status: nextStatus });
      setFeedback({
        type: 'success',
        text: `Order ${order.orderNumber} updated to ${nextStatus}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to transition order status.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          Orders Overview
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Process customer orders and transition fulfillment statuses with backend FSM enforcement.
        </p>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-2xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#EAE2D6] bg-[#FAF7F2] text-xs font-semibold uppercase text-stone-500 dark:border-[#2B252E] dark:bg-[#1E1A22] dark:text-stone-400">
              <tr>
                <th className="px-5 py-3">Order #</th>
                <th className="px-5 py-3">Customer</th>
                <th className="px-5 py-3">Items &amp; Rail</th>
                <th className="px-5 py-3">Amount</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE2D6] dark:divide-[#2B252E]">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-stone-500">
                    Loading vendor orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-stone-500">
                    No customer orders for this vendor yet.
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="hover:bg-stone-50/70 dark:hover:bg-[#1E1A22]/70">
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-stone-600 dark:text-stone-300">
                      {order.orderNumber}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-stone-900 dark:text-stone-100">
                        {order.customer?.name ?? 'Customer'}
                      </div>
                      <div className="text-xs text-stone-500 dark:text-stone-400">
                        {order.customer?.email ?? ''}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-stone-600 dark:text-stone-300">
                      <div>
                        {order.items?.map((i) => `${i.quantity}x ${i.product?.name ?? 'Item'}`).join(', ') ||
                          'Items'}
                      </div>
                      <div className="mt-0.5 text-[11px] text-stone-400">
                        Rail: {order.paymentMethod}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-stone-900 dark:text-stone-50">
                      {formatCurrency(order.totalAmount)}
                    </td>
                    <td className="px-5 py-3.5">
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
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {order.status === 'PENDING' && (
                          <Button
                            size="sm"
                            disabled={updateStatus.isPending}
                            onClick={() => void handleTransition(order, 'CONFIRMED')}
                          >
                            Confirm
                          </Button>
                        )}
                        {(order.status === 'CONFIRMED' || order.status === 'IN_PROGRESS') && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={updateStatus.isPending}
                            onClick={() => void handleTransition(order, 'COMPLETED')}
                          >
                            Complete
                          </Button>
                        )}
                        {(order.status === 'PENDING' ||
                          order.status === 'CONFIRMED' ||
                          order.status === 'IN_PROGRESS') && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={updateStatus.isPending}
                            onClick={() => void handleTransition(order, 'CANCELLED')}
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-xs text-stone-500">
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
}
