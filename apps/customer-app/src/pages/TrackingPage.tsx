import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, MapPin, Navigation, RefreshCw, Search } from 'lucide-react';
import { Badge, Button, Card, Input, NoticeBanner, Skeleton } from '@superapp/ui';
import { useTrackingQuery, useBookingsQuery, useOrdersQuery } from '@/hooks/useSuperAppQueries';
import { useCustomerStore } from '@/store/useCustomerStore';

export function TrackingPage() {
  const navigate = useNavigate();
  const { id } = useParams<{ id?: string }>();
  const { currentUser } = useCustomerStore();
  const isRealUser = Boolean(currentUser && !currentUser.id.startsWith('preview-'));

  const bookingsQuery = useBookingsQuery(isRealUser);
  const ordersQuery = useOrdersQuery(isRealUser);
  const bookingCodes = (
    Array.isArray(bookingsQuery.data?.data)
      ? (bookingsQuery.data.data as Array<{ bookingCode?: string }>)
      : []
  )
    .map((b) => b.bookingCode)
    .filter((v): v is string => Boolean(v));
  const orderCodes = (
    Array.isArray(ordersQuery.data?.data)
      ? (ordersQuery.data.data as Array<{ orderNumber?: string }>)
      : []
  )
    .map((o) => o.orderNumber)
    .filter((v): v is string => Boolean(v));
  const quickCodes = [...bookingCodes.slice(0, 3), ...orderCodes.slice(0, 3)];

  const defaultCode = id?.trim() || quickCodes[0] || '';
  const [lookupInput, setLookupInput] = useState(defaultCode);
  const [activeRef, setActiveRef] = useState(defaultCode);

  const { data: trackingResponse, isLoading, isError, error, isFetching, refetch } =
    useTrackingQuery(activeRef);
  const tracking = trackingResponse?.data;

  const handleTrackSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = lookupInput.trim().toUpperCase();
    if (!clean) return;
    setActiveRef(clean);
    navigate(`/tracking/${encodeURIComponent(clean)}`, { replace: true });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
            Live Order &amp; Dispatch Tracking
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Inspect step-by-step fulfillment events for any order (`ORD-*`), booking (`BK-*`), or preview (`SA-*`).
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void refetch()} disabled={isFetching}>
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          Refresh Status
        </Button>
      </div>

      <Card className="p-5 space-y-4">
        <form onSubmit={handleTrackSubmit} className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
            <Input
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="Enter reference code (e.g. SA-409218 or ORD-100001)"
              className="pl-9 font-mono uppercase"
            />
          </div>
          <Button type="submit">
            <Navigation className="h-4 w-4" /> Track Reference
          </Button>
        </form>

        {quickCodes.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-stone-500">Quick references:</span>
            {quickCodes
              .filter((v, idx, arr) => arr.indexOf(v) === idx)
              .map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => {
                    setLookupInput(code);
                    setActiveRef(code);
                    navigate(`/tracking/${encodeURIComponent(code)}`, { replace: true });
                  }}
                  className={`rounded-full border px-3 py-1 font-mono font-bold transition ${
                    activeRef === code
                      ? 'border-orange-500 bg-orange-50 text-orange-700 dark:border-orange-500/50 dark:bg-orange-500/15 dark:text-orange-300'
                      : 'border-[#EAE2D6] hover:border-orange-300 dark:border-[#2B252E]'
                  }`}
                >
                  {code}
                </button>
              ))}
          </div>
        )}
      </Card>

      {tracking?.notice && (
        <NoticeBanner title="Tracking Mode" description={tracking.notice} />
      )}

      {!activeRef ? (
        <Card className="p-8 text-center text-sm text-stone-500">
          Enter an order (`ORD-*`) or booking (`BK-*`) code above to view live tracking events.
        </Card>
      ) : isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : isError ? (
        <Card className="p-8 text-center text-sm text-rose-600 dark:text-rose-400">
          {error instanceof Error ? error.message : 'Unable to load tracking events.'}
        </Card>
      ) : (
        <Card className="p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE2D6] pb-4 dark:border-[#2B252E]">
            <div>
              <div className="text-xs text-stone-500">Active Tracking Code</div>
              <div className="font-mono text-xl font-extrabold text-stone-900 dark:text-stone-50">
                {tracking?.referenceCode ?? activeRef}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="success">{tracking?.status ?? 'EN_ROUTE'}</Badge>
              <Badge variant="secondary">{tracking?.source ?? 'preview'}</Badge>
            </div>
          </div>

          <div className="space-y-4">
            {(tracking?.events ?? []).map((ev, index, arr) => {
              const isLatest = index === arr.length - 1;
              return (
                <div key={ev.id} className="flex gap-3.5">
                  <div className="flex flex-col items-center">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full ${
                        isLatest
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300'
                      }`}
                    >
                      {isLatest ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <Clock className="h-4 w-4" />
                      )}
                    </div>
                    {index < arr.length - 1 && (
                      <div className="my-1 h-8 w-0.5 bg-stone-200 dark:bg-[#2B252E]" />
                    )}
                  </div>
                  <div className="flex-1 pb-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold">{ev.title}</span>
                      <span className="text-[11px] text-stone-400">
                        {new Date(ev.createdAt).toLocaleTimeString('en-IN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-300">
                      {ev.description}
                    </p>
                    {ev.locationLabel && (
                      <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-stone-500">
                        <MapPin className="h-3 w-3 text-orange-500" />
                        {ev.locationLabel}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end pt-2">
            <Link to="/orders">
              <Button variant="outline" size="sm">Back to Orders &amp; Bookings</Button>
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}

