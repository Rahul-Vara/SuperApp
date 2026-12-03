import { useState } from 'react';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button, Card } from '@superapp/ui';
import {
  useUpdateVendorBookingStatusMutation,
  useVendorBookingsQuery,
} from '@/hooks/useVendorQueries';

interface VendorBookingRecord {
  id: string;
  bookingCode: string;
  status: string;
  amount: number;
  scheduledAt: string;
  notes?: string | null;
  customer?: { name?: string; email?: string } | null;
  vendorService?: { name?: string; durationLabel?: string } | null;
}

export function BookingsPage() {
  const { data: bookingsRes, isLoading } = useVendorBookingsQuery({ page: 1, limit: 30 });
  const updateStatus = useUpdateVendorBookingStatusMutation();
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  const bookings = Array.isArray(bookingsRes?.data)
    ? (bookingsRes.data as VendorBookingRecord[])
    : [];

  const handleTransition = async (bk: VendorBookingRecord, status: string) => {
    setFeedback(null);
    try {
      await updateStatus.mutateAsync({ id: bk.id, status });
      setFeedback({
        type: 'success',
        text: `Booking ${bk.bookingCode} moved to ${status}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update booking status.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          Bookings Overview
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Accept, complete, or cancel scheduled customer appointments from PostgreSQL.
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

      {isLoading ? (
        <Card className="p-8 text-center text-sm text-stone-500">Loading bookings...</Card>
      ) : bookings.length === 0 ? (
        <Card className="p-8 text-center text-sm text-stone-500">
          No customer service bookings yet.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {bookings.map((bk) => (
            <Card key={bk.id} className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-orange-600 dark:text-orange-400">
                  {bk.bookingCode}
                </span>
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
              <div>
                <h2 className="font-display text-base font-bold text-stone-900 dark:text-stone-50">
                  {bk.vendorService?.name ?? 'Booked Service'}
                </h2>
                <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                  Customer: {bk.customer?.name ?? 'Customer'} ({bk.customer?.email ?? ''})
                </p>
                <p className="text-xs text-stone-500 dark:text-stone-400">
                  Slot: {new Date(bk.scheduledAt).toLocaleString('en-IN')}
                </p>
                {bk.notes && (
                  <p className="mt-1 text-xs italic text-stone-500 dark:text-stone-400">
                    Note: {bk.notes}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAE2D6] pt-3 text-sm dark:border-[#2B252E]">
                <span className="font-bold text-stone-900 dark:text-stone-50">
                  {formatCurrency(bk.amount)}
                </span>
                <div className="flex gap-1.5">
                  {bk.status === 'SCHEDULED' && (
                    <Button
                      size="sm"
                      disabled={updateStatus.isPending}
                      onClick={() => void handleTransition(bk, 'CONFIRMED')}
                    >
                      Accept
                    </Button>
                  )}
                  {bk.status === 'CONFIRMED' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={updateStatus.isPending}
                      onClick={() => void handleTransition(bk, 'COMPLETED')}
                    >
                      Complete
                    </Button>
                  )}
                  {(bk.status === 'SCHEDULED' || bk.status === 'CONFIRMED') && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={updateStatus.isPending}
                      onClick={() => void handleTransition(bk, 'CANCELLED')}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
