import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck2, Navigation, Plus, XCircle } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button, Card } from '@superapp/ui';
import { useBookingsQuery, useCancelBookingMutation } from '@/hooks/useSuperAppQueries';
import { useCustomerStore } from '@/store/useCustomerStore';

interface ApiBookingRecord {
  id: string;
  bookingCode: string;
  status: string;
  amount: number;
  scheduledAt: string;
  notes?: string | null;
  vendorService?: { name?: string; durationLabel?: string } | null;
  vendor?: { businessName?: string; city?: string } | null;
}

export function BookingsPage() {
  const { currentUser } = useCustomerStore();
  const isRealUser = Boolean(currentUser && !currentUser.id.startsWith('preview-'));
  const { data: bookingsRes, isLoading } = useBookingsQuery(isRealUser);
  const cancelBooking = useCancelBookingMutation();
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  const bookings = Array.isArray(bookingsRes?.data)
    ? (bookingsRes.data as ApiBookingRecord[])
    : [];

  const handleCancel = async (bk: ApiBookingRecord) => {
    setFeedback(null);
    try {
      await cancelBooking.mutateAsync(bk.id);
      setFeedback({
        type: 'success',
        text: `Booking ${bk.bookingCode} cancelled cleanly.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to cancel booking.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
            Service Bookings
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Track live scheduled appointments, vendor confirmations, and cancellations.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/services">
            <Button size="sm">
              <Plus className="h-3.5 w-3.5" /> Book Service
            </Button>
          </Link>
          <Link to="/orders">
            <Button variant="outline" size="sm">
              View Orders →
            </Button>
          </Link>
        </div>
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

      {!isRealUser ? (
        <Card className="p-8 text-center space-y-3">
          <div className="text-sm text-stone-600 dark:text-stone-300">
            Sign in with your customer account to view and manage scheduled service bookings.
          </div>
          <Link to="/login">
            <Button size="sm">Sign In</Button>
          </Link>
        </Card>
      ) : isLoading ? (
        <Card className="p-8 text-center text-sm text-stone-500">Loading bookings...</Card>
      ) : bookings.length === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <CalendarCheck2 className="mx-auto h-9 w-9 text-stone-400" />
          <div className="font-display text-base font-bold">No bookings yet</div>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Browse verified home &amp; local services to schedule a slot.
          </p>
          <Link to="/services">
            <Button size="sm">Browse Services</Button>
          </Link>
        </Card>
      ) : (
        <div className="space-y-3">
          {bookings.map((bk) => {
            const canCancel = bk.status === 'SCHEDULED' || bk.status === 'CONFIRMED';
            return (
              <Card
                key={bk.id}
                className="flex flex-col gap-3 p-5 transition hover:border-orange-300 dark:hover:border-orange-500/40 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
                    <CalendarCheck2 className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-stone-500 dark:text-stone-400">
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
                    <h2 className="mt-1 font-display text-base font-bold text-stone-900 dark:text-stone-50">
                      {bk.vendorService?.name ?? 'Booked Service'}
                    </h2>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {bk.vendor?.businessName ?? 'Verified Partner'} • Slot:{' '}
                      {new Date(bk.scheduledAt).toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                  <div className="mr-2 font-display text-lg font-extrabold text-stone-900 dark:text-stone-50">
                    {formatCurrency(bk.amount)}
                  </div>
                  {canCancel && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={cancelBooking.isPending}
                      onClick={() => void handleCancel(bk)}
                    >
                      <XCircle className="h-3.5 w-3.5" /> Cancel
                    </Button>
                  )}
                  <Link to={`/tracking/${encodeURIComponent(bk.bookingCode)}`}>
                    <Button size="sm" variant="outline">
                      <Navigation className="h-3.5 w-3.5" /> Track
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
