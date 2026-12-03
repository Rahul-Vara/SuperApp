import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarCheck2, Clock, Heart, MapPin, Star, Store } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import {
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Input,
  Skeleton,
} from '@superapp/ui';
import {
  useCreateBookingMutation,
  useFavoriteServicesQuery,
  useRemoveFavoriteServiceMutation,
  useSaveFavoriteServiceMutation,
  useServiceDetailQuery,
} from '@/hooks/useSuperAppQueries';
import { useCustomerStore } from '@/store/useCustomerStore';

interface ServiceDetailData {
  id: string;
  name: string;
  description?: string | null;
  basePrice: number;
  durationLabel: string;
  imageUrl?: string | null;
  serviceAreas?: string[];
  availabilityDays?: string[];
  slotStartHour?: number;
  slotEndHour?: number;
  averageRating?: number;
  reviewCount?: number;
  vendorId?: string;
  category?: { slug?: string; name?: string } | null;
  vendor?: { id: string; businessName: string; city?: string; rating?: number } | null;
  recentReviews?: Array<{
    id: string;
    rating: number;
    comment?: string | null;
    createdAt: string;
    author?: { name?: string } | null;
  }>;
}

function defaultTomorrowSlot(): string {
  const dt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}T10:00`;
}

export function ServiceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { currentUser } = useCustomerStore();
  const isRealUser = Boolean(currentUser && !currentUser.id.startsWith('preview-'));

  const { data: detailRes, isLoading, isError, error } = useServiceDetailQuery(id);
  const { data: favRes } = useFavoriteServicesQuery(isRealUser);
  const saveFav = useSaveFavoriteServiceMutation();
  const removeFav = useRemoveFavoriteServiceMutation();
  const createBooking = useCreateBookingMutation();

  const [bookingOpen, setBookingOpen] = useState(false);
  const [scheduledLocal, setScheduledLocal] = useState(defaultTomorrowSlot);
  const [notes, setNotes] = useState('');
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmedBookingCode, setConfirmedBookingCode] = useState<string | null>(null);

  const service = (detailRes?.data ?? null) as ServiceDetailData | null;
  const favList = Array.isArray(favRes?.data) ? (favRes.data as Array<{ id: string }>) : [];
  const isSaved = Boolean(service && favList.some((f) => f.id === service.id));

  const toggleFavorite = async () => {
    if (!service) return;
    if (!isRealUser) {
      navigate('/login');
      return;
    }
    if (isSaved) {
      await removeFav.mutateAsync(service.id);
    } else {
      await saveFav.mutateAsync(service.id);
    }
  };

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!service) return;
    setBookingError(null);
    if (!isRealUser) {
      setBookingError('Please sign in with your customer account first to book a service slot.');
      return;
    }
    const parsedDate = new Date(scheduledLocal);
    if (Number.isNaN(parsedDate.getTime())) {
      setBookingError('Please select a valid date and time.');
      return;
    }
    try {
      const res = await createBooking.mutateAsync({
        vendorServiceId: service.id,
        scheduledAt: parsedDate.toISOString(),
        notes: notes.trim() || undefined,
      });
      const created = res.data as { bookingCode?: string };
      setBookingOpen(false);
      setNotes('');
      setConfirmedBookingCode(created.bookingCode ?? 'BOOKED');
    } catch (err) {
      setBookingError(
        err instanceof Error ? err.message : 'Unable to create booking for this slot.',
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <Link to="/services" className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-600 hover:underline dark:text-orange-400">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Services
        </Link>
      </div>

      {confirmedBookingCode && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
        >
          <span>
            Booking confirmed under reference <strong className="font-mono">{confirmedBookingCode}</strong>.
          </span>
          <Button size="sm" onClick={() => navigate('/bookings')}>
            View Bookings
          </Button>
        </div>
      )}

      {isLoading ? (
        <Skeleton className="h-72 rounded-2xl" />
      ) : isError || !service ? (
        <Card className="p-8 text-center text-sm text-rose-600 dark:text-rose-400">
          {error instanceof Error ? error.message : 'Service offering not found or unavailable.'}
        </Card>
      ) : (
        <Card className="overflow-hidden p-6 space-y-5">
          {service.imageUrl && (
            <div className="h-56 w-full overflow-hidden rounded-2xl bg-stone-100 dark:bg-[#241F29]">
              <img
                src={service.imageUrl}
                alt={service.name}
                className="h-full w-full object-cover"
              />
            </div>
          )}

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{service.category?.name ?? 'Services'}</Badge>
                <span className="inline-flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400">
                  <Clock className="h-3.5 w-3.5" /> {service.durationLabel}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  {service.averageRating && service.averageRating > 0
                    ? `${service.averageRating} (${service.reviewCount ?? 0} reviews)`
                    : `Vendor Rating: ${service.vendor?.rating ?? 0}`}
                </span>
              </div>
              <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
                {service.name}
              </h1>
              {service.description && (
                <p className="max-w-2xl text-sm text-stone-600 dark:text-stone-300">
                  {service.description}
                </p>
              )}
            </div>

            <div className="text-right space-y-2">
              <div className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
                {formatCurrency(service.basePrice)}
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void toggleFavorite()}
                  disabled={saveFav.isPending || removeFav.isPending}
                >
                  <Heart className={`h-4 w-4 ${isSaved ? 'fill-rose-500 text-rose-500' : ''}`} />
                  {isSaved ? 'Saved' : 'Save'}
                </Button>
                <Button size="sm" onClick={() => setBookingOpen(true)}>
                  <CalendarCheck2 className="h-4 w-4" /> Book Slot
                </Button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 border-t border-[#EAE2D6] pt-4 text-xs dark:border-[#2B252E] sm:grid-cols-2">
            <div className="space-y-1">
              <div className="font-semibold text-stone-700 dark:text-stone-200 flex items-center gap-1.5">
                <Store className="h-4 w-4 text-orange-500" /> Verified Service Provider
              </div>
              <div className="text-stone-600 dark:text-stone-300">
                {service.vendor?.businessName ?? 'Verified Partner'}
                {service.vendor?.city ? ` • ${service.vendor.city}` : ''}
              </div>
            </div>
            <div className="space-y-1">
              <div className="font-semibold text-stone-700 dark:text-stone-200 flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-orange-500" /> Service Areas &amp; Availability
              </div>
              <div className="text-stone-600 dark:text-stone-300">
                {(service.serviceAreas && service.serviceAreas.length > 0
                  ? service.serviceAreas.join(', ')
                  : service.vendor?.city) || 'Standard city coverage'}{' '}
                • {(service.availabilityDays ?? ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']).join(', ')}{' '}
                ({String(service.slotStartHour ?? 6).padStart(2, '0')}:00–
                {String(service.slotEndHour ?? 22).padStart(2, '0')}:00)
              </div>
            </div>
          </div>

          {service.recentReviews && service.recentReviews.length > 0 && (
            <div className="border-t border-[#EAE2D6] pt-4 space-y-2 dark:border-[#2B252E]">
              <h2 className="font-display text-sm font-bold">Customer Reviews</h2>
              <div className="space-y-2">
                {service.recentReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-[#EAE2D6] p-3 text-xs dark:border-[#2B252E]"
                  >
                    <div className="flex items-center justify-between font-semibold">
                      <span>{rev.author?.name ?? 'Verified Customer'}</span>
                      <span>★ {rev.rating}/5</span>
                    </div>
                    {rev.comment && (
                      <p className="mt-1 text-stone-600 dark:text-stone-300">{rev.comment}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      )}

      <Dialog open={bookingOpen} onOpenChange={setBookingOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule {service?.name}</DialogTitle>
            <DialogDescription>
              Select a future time slot ({String(service?.slotStartHour ?? 6).padStart(2, '0')}:00–
              {String(service?.slotEndHour ?? 22).padStart(2, '0')}:00 IST).
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmitBooking} className="space-y-4">
            {bookingError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
              >
                {bookingError}
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold">Date &amp; Time</label>
              <Input
                type="datetime-local"
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Notes (optional)</label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Landmark, flat number, or instructions"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setBookingOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createBooking.isPending}>
                {createBooking.isPending ? 'Booking...' : 'Confirm Booking'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

