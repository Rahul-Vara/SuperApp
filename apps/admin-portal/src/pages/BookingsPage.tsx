import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button, Card, Input } from '@superapp/ui';
import { adminApi } from '@/lib/api';

interface AdminBookingItem {
  id: string;
  bookingCode: string;
  status: string;
  amount: number;
  scheduledAt: string;
  notes?: string | null;
  customer?: { name?: string; email?: string } | null;
  vendor?: { businessName?: string; city?: string } | null;
  vendorService?: { name?: string; durationLabel?: string } | null;
}

export function BookingsPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  const bookingsQuery = useQuery({
    queryKey: ['admin', 'bookings', statusFilter, searchText, page],
    queryFn: () =>
      adminApi.admin.bookings({
        status: statusFilter || undefined,
        q: searchText.trim() || undefined,
        page,
        limit: 20,
      }),
  });

  const updateStatus = useMutation({
    mutationFn: (vars: { id: string; status: string }) =>
      adminApi.admin.updateBookingStatus(vars.id, vars.status),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'bookings'] }),
  });

  const bookings = Array.isArray(bookingsQuery.data?.data)
    ? (bookingsQuery.data.data as AdminBookingItem[])
    : [];
  const pagination = bookingsQuery.data?.pagination;

  const handleTransition = async (bk: AdminBookingItem, status: string) => {
    setFeedback(null);
    try {
      await updateStatus.mutateAsync({ id: bk.id, status });
      setFeedback({ type: 'success', text: `Booking ${bk.bookingCode} moved to ${status}.` });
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
          Booking Monitoring &amp; Controls
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Monitor cross-vendor service appointments, filter by status, and apply audited administrative interventions.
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

      <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
          <Input
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
              setPage(1);
            }}
            placeholder="Search booking code, customer, vendor, or service..."
            className="pl-9"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter bookings by status"
          className="h-10 rounded-xl border border-[#EAE2D6] bg-[#FFFDF9] px-3 text-xs dark:border-[#2B252E] dark:bg-[#171419]"
        >
          <option value="">All Statuses</option>
          <option value="SCHEDULED">Scheduled</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      </Card>

      {bookingsQuery.isLoading ? (
        <Card className="p-8 text-center text-sm text-stone-500">Loading bookings...</Card>
      ) : bookingsQuery.isError ? (
        <Card className="p-8 text-center text-sm text-rose-600">
          {bookingsQuery.error instanceof Error
            ? bookingsQuery.error.message
            : 'Failed to load bookings.'}
        </Card>
      ) : bookings.length === 0 ? (
        <Card className="p-8 text-center text-sm text-stone-500">
          No bookings match the current filter.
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
                        : 'warning'
                  }
                >
                  {bk.status}
                </Badge>
              </div>
              <div>
                <div className="font-display text-base font-bold">
                  {bk.vendorService?.name ?? 'Service Booking'}
                </div>
                <div className="text-xs text-stone-500 dark:text-stone-400">
                  Customer: {bk.customer?.name ?? 'Customer'} ({bk.customer?.email ?? ''})
                </div>
                <div className="text-xs text-stone-500 dark:text-stone-400">
                  Vendor: {bk.vendor?.businessName ?? 'Vendor'} • Slot:{' '}
                  {new Date(bk.scheduledAt).toLocaleString()}
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
                <span className="font-display text-sm font-bold">{formatCurrency(bk.amount)}</span>
                <div className="flex flex-wrap gap-2">
                  {bk.status === 'SCHEDULED' && (
                    <Button
                      size="sm"
                      disabled={updateStatus.isPending}
                      onClick={() => void handleTransition(bk, 'CONFIRMED')}
                    >
                      Confirm
                    </Button>
                  )}
                  {bk.status === 'CONFIRMED' && (
                    <Button
                      size="sm"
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

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-xs text-stone-500">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} bookings)
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={!pagination.hasPrevious}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!pagination.hasNext}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

