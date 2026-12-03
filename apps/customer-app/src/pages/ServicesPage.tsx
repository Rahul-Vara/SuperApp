import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Briefcase, CalendarCheck2, Clock, Heart, Search, Star, Store } from 'lucide-react';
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
  useCategoriesQuery,
  useCreateBookingMutation,
  useFavoriteServicesQuery,
  useRemoveFavoriteServiceMutation,
  useSaveFavoriteServiceMutation,
  useServicesQuery,
} from '@/hooks/useSuperAppQueries';
import { useCustomerStore } from '@/store/useCustomerStore';

interface ServiceCatalogItem {
  id: string;
  name: string;
  description?: string | null;
  basePrice: number;
  durationLabel: string;
  isActive: boolean;
  vendorId?: string;
  imageUrl?: string | null;
  averageRating?: number;
  reviewCount?: number;
  serviceAreas?: string[];
  category?: { slug?: string; name?: string } | null;
  vendor?: { id: string; businessName: string; city?: string; rating?: number } | null;
}

function defaultTomorrowSlot(): string {
  const dt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const year = dt.getFullYear();
  const month = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}T10:00`;
}

export function ServicesPage() {
  const navigate = useNavigate();
  const { currentUser } = useCustomerStore();
  const isRealUser = Boolean(currentUser && !currentUser.id.startsWith('preview-'));

  const { data: categoriesRes } = useCategoriesQuery({ includeSubcategories: false });
  const [selectedCategory, setSelectedCategory] = useState('');
  const [searchText, setSearchText] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'name' | 'rating'>('newest');
  const [page, setPage] = useState(1);
  const [selectedService, setSelectedService] = useState<ServiceCatalogItem | null>(null);
  const [scheduledLocal, setScheduledLocal] = useState(defaultTomorrowSlot);
  const [notes, setNotes] = useState('');
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmedBookingCode, setConfirmedBookingCode] = useState<string | null>(null);

  const parsedMin = minPrice.trim() ? Number(minPrice) : undefined;
  const parsedMax = maxPrice.trim() ? Number(maxPrice) : undefined;

  const { data: servicesRes, isLoading, isError, error } = useServicesQuery({
    category: selectedCategory || undefined,
    q: searchText.trim() || undefined,
    city: cityFilter.trim() || undefined,
    minPrice: parsedMin !== undefined && Number.isFinite(parsedMin) ? parsedMin : undefined,
    maxPrice: parsedMax !== undefined && Number.isFinite(parsedMax) ? parsedMax : undefined,
    availableOnly,
    sortBy,
    page,
    limit: 10,
  });
  const { data: favRes } = useFavoriteServicesQuery(isRealUser);
  const saveFav = useSaveFavoriteServiceMutation();
  const removeFav = useRemoveFavoriteServiceMutation();
  const createBooking = useCreateBookingMutation();

  const categories = Array.isArray(categoriesRes?.data) ? categoriesRes.data : [];
  const filteredServices = Array.isArray(servicesRes?.data)
    ? (servicesRes.data as ServiceCatalogItem[])
    : [];
  const favIds = new Set(
    (Array.isArray(favRes?.data) ? (favRes.data as Array<{ id: string }>) : []).map((f) => f.id),
  );
  const pagination = servicesRes?.pagination;

  const handleSubmitBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedService) return;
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
        vendorServiceId: selectedService.id,
        scheduledAt: parsedDate.toISOString(),
        notes: notes.trim() || undefined,
      });
      const created = res.data as { bookingCode?: string };
      setSelectedService(null);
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
            Bookable Services
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Reserve home care, repairs, wellness, and on-demand slots from verified service vendors
            (06:00–22:00 IST, up to 365 days ahead).
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isRealUser && (
            <Link to="/login">
              <Button variant="outline" size="sm">
                Sign In to Book
              </Button>
            </Link>
          )}
          <Button variant="outline" size="sm" onClick={() => navigate('/bookings')}>
            <CalendarCheck2 className="h-4 w-4" /> My Bookings
          </Button>
        </div>
      </div>

      {confirmedBookingCode && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300"
        >
          <span>
            Service slot reserved cleanly under reference{' '}
            <strong className="font-mono">{confirmedBookingCode}</strong>.
          </span>
          <Button size="sm" onClick={() => navigate('/bookings')}>
            View Bookings
          </Button>
        </div>
      )}

      <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
          <Input
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
              setPage(1);
            }}
            placeholder="Search service or vendor..."
            className="pl-9"
          />
        </div>
        <Input
          value={cityFilter}
          onChange={(e) => {
            setCityFilter(e.target.value);
            setPage(1);
          }}
          placeholder="Filter by city (e.g. Bengaluru)"
        />
        <select
          value={selectedCategory}
          onChange={(e) => {
            setSelectedCategory(e.target.value);
            setPage(1);
          }}
          aria-label="Filter services by category"
          className="h-10 rounded-xl border border-[#EAE2D6] bg-[#FFFDF9] px-3 text-xs font-medium text-stone-800 focus:outline-none focus:ring-2 focus:ring-orange-500/30 dark:border-[#2B252E] dark:bg-[#171419] dark:text-stone-100"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.slug}>
              {cat.name}
            </option>
          ))}
        </select>
        <select
          value={sortBy}
          onChange={(e) => {
            setSortBy(e.target.value as 'newest' | 'price_asc' | 'price_desc' | 'name' | 'rating');
            setPage(1);
          }}
          aria-label="Sort services"
          className="h-10 rounded-xl border border-[#EAE2D6] bg-[#FFFDF9] px-3 text-xs font-medium text-stone-800 focus:outline-none focus:ring-2 focus:ring-orange-500/30 dark:border-[#2B252E] dark:bg-[#171419] dark:text-stone-100"
        >
          <option value="newest">Sort: Newest</option>
          <option value="rating">Top Rated Vendors</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="name">Name: A to Z</option>
        </select>
        <Input
          type="number"
          min={0}
          value={minPrice}
          onChange={(e) => {
            setMinPrice(e.target.value);
            setPage(1);
          }}
          placeholder="Min price (INR)"
        />
        <Input
          type="number"
          min={0}
          value={maxPrice}
          onChange={(e) => {
            setMaxPrice(e.target.value);
            setPage(1);
          }}
          placeholder="Max price (INR)"
        />
        <label className="flex h-10 cursor-pointer items-center gap-2 text-xs font-medium text-stone-700 dark:text-stone-200 sm:col-span-2">
          <input
            type="checkbox"
            checked={availableOnly}
            onChange={(e) => {
              setAvailableOnly(e.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 rounded border-stone-300 text-orange-600"
          />
          <span>Show services with active weekly availability only</span>
        </label>
      </Card>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-44 rounded-2xl" />
          ))}
        </div>
      ) : isError ? (
        <Card className="p-8 text-center text-sm text-rose-600 dark:text-rose-400">
          {error instanceof Error ? error.message : 'Failed to load services.'}
        </Card>
      ) : filteredServices.length === 0 ? (
        <Card className="p-10 text-center space-y-2">
          <Briefcase className="mx-auto h-9 w-9 text-stone-400" />
          <div className="font-display text-base font-bold">No matching approved services</div>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Try choosing another category filter or check back later.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredServices.map((srv) => (
            <Card key={srv.id} className="flex flex-col justify-between p-5 space-y-4">
              <div className="space-y-2">
                {srv.imageUrl && (
                  <Link to={`/services/${srv.id}`} className="block h-36 overflow-hidden rounded-xl bg-stone-100 dark:bg-[#241F29]">
                    <img src={srv.imageUrl} alt={srv.name} className="h-full w-full object-cover" />
                  </Link>
                )}
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="secondary">{srv.category?.name ?? 'Home Services'}</Badge>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      {srv.averageRating && srv.averageRating > 0
                        ? srv.averageRating
                        : srv.vendor?.rating ?? 0}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-500 dark:text-stone-400">
                      <Clock className="h-3.5 w-3.5" /> {srv.durationLabel}
                    </span>
                  </div>
                </div>
                <Link
                  to={`/services/${srv.id}`}
                  className="block font-display text-base font-bold text-stone-900 hover:text-orange-600 dark:text-stone-50 dark:hover:text-orange-400"
                >
                  {srv.name}
                </Link>
                {srv.description && (
                  <p className="text-xs text-stone-500 dark:text-stone-400">{srv.description}</p>
                )}
                <div className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                  <Store className="h-3.5 w-3.5 text-orange-500" />
                  <span>
                    {srv.vendor?.businessName ?? 'Verified Partner'}
                    {srv.vendor?.city ? ` • ${srv.vendor.city}` : ''}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
                <div className="font-display text-lg font-extrabold">
                  {formatCurrency(srv.basePrice)}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={favIds.has(srv.id) ? 'Remove from saved services' : 'Save service'}
                    onClick={() => {
                      if (!isRealUser) {
                        navigate('/login');
                        return;
                      }
                      if (favIds.has(srv.id)) {
                        void removeFav.mutateAsync(srv.id);
                      } else {
                        void saveFav.mutateAsync(srv.id);
                      }
                    }}
                  >
                    <Heart
                      className={`h-4 w-4 ${favIds.has(srv.id) ? 'fill-rose-500 text-rose-500' : ''}`}
                    />
                  </Button>
                  <Link to={`/services/${srv.id}`}>
                    <Button size="sm" variant="outline">
                      Details
                    </Button>
                  </Link>
                  <Button
                    size="sm"
                    disabled={!srv.vendorId}
                    onClick={() => {
                      setBookingError(null);
                      setSelectedService(srv);
                    }}
                  >
                    <CalendarCheck2 className="h-4 w-4" /> Book
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-stone-500 dark:text-stone-400">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} services)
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

      <Dialog
        open={Boolean(selectedService)}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedService(null);
            setBookingError(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule {selectedService?.name}</DialogTitle>
            <DialogDescription>
              {selectedService?.vendor?.businessName} • {selectedService?.durationLabel} •{' '}
              {selectedService ? formatCurrency(selectedService.basePrice) : ''}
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
              <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-200">
                Preferred Date &amp; Time (06:00–22:00 IST)
              </label>
              <Input
                type="datetime-local"
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700 dark:text-stone-200">
                Notes / Instructions (Optional)
              </label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Gate code, appliance model, landmark..."
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSelectedService(null);
                  setBookingError(null);
                }}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createBooking.isPending}>
                {createBooking.isPending ? 'Scheduling...' : 'Confirm Booking'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

