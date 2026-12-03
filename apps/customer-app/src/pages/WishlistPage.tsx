import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button, Card } from '@superapp/ui';
import { SmartImage } from '@/components/SmartImage';
import {
  QUICK_GROCERY_ITEMS,
  RESTAURANT_DISCOVERY,
  ENTERTAINMENT_SHOWS,
  POPULAR_SERVICES,
} from '@/data/homeFeed';
import { useCustomerStore } from '@/store/useCustomerStore';
import {
  useFavoriteServicesQuery,
  useRemoveFavoriteServiceMutation,
} from '@/hooks/useSuperAppQueries';

export function WishlistPage() {
  const { currentUser, favoriteIds, toggleFavorite, addToCart, setCartOpen } = useCustomerStore();
  const isRealUser = Boolean(currentUser && !currentUser.id.startsWith('preview-'));
  const { data: backendFavRes } = useFavoriteServicesQuery(isRealUser);
  const removeBackendFav = useRemoveFavoriteServiceMutation();
  const backendSavedServices = Array.isArray(backendFavRes?.data)
    ? (backendFavRes.data as Array<{
        id: string;
        name: string;
        basePrice: number;
        durationLabel: string;
        vendor?: { businessName?: string; city?: string } | null;
      }>)
    : [];

  const savedProducts = QUICK_GROCERY_ITEMS.filter((i) => favoriteIds.includes(i.id));
  const savedRestaurants = RESTAURANT_DISCOVERY.filter((r) => favoriteIds.includes(r.id));
  const savedShows = ENTERTAINMENT_SHOWS.filter((s) => favoriteIds.includes(s.id));
  const savedServices = POPULAR_SERVICES.filter((p) => favoriteIds.includes(p.id));

  const totalCount =
    backendSavedServices.length +
    savedProducts.length +
    savedRestaurants.length +
    savedShows.length +
    savedServices.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
            Saved &amp; Wishlist ({totalCount})
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Quickly revisit favorite groceries, restaurants, live events, and home services.
          </p>
        </div>
        <Link to="/categories">
          <Button variant="outline" size="sm">Explore Catalog</Button>
        </Link>
      </div>

      {totalCount === 0 ? (
        <Card className="p-10 text-center space-y-3">
          <Heart className="mx-auto h-10 w-10 text-rose-400" />
          <div className="font-display text-lg font-bold">Your wishlist is empty</div>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Bookmark groceries, dining spots, or shows from the home feed to see them here.
          </p>
          <Link to="/" className="inline-block">
            <Button size="sm">Browse Home Feed</Button>
          </Link>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {backendSavedServices.map((srv) => (
            <Card key={srv.id} className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Badge variant="secondary">Saved Service</Badge>
                  <Link
                    to={`/services/${srv.id}`}
                    className="mt-2 block font-display text-base font-bold hover:text-orange-600 dark:hover:text-orange-400"
                  >
                    {srv.name}
                  </Link>
                  <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                    {srv.vendor?.businessName ?? 'Verified Partner'} • {srv.durationLabel}
                  </p>
                </div>
                <div className="font-display text-sm font-extrabold">
                  {formatCurrency(srv.basePrice)}
                </div>
              </div>
              <div className="flex justify-between gap-2 border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
                <Link to={`/services/${srv.id}`}>
                  <Button size="sm" variant="outline">
                    View Service
                  </Button>
                </Link>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={removeBackendFav.isPending}
                  onClick={() => void removeBackendFav.mutateAsync(srv.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </Button>
              </div>
            </Card>
          ))}
          {savedProducts.map((item) => (
            <Card key={item.id} className="overflow-hidden p-4 space-y-3">
              <div className="h-36 overflow-hidden rounded-2xl bg-stone-100 dark:bg-[#241F29]">
                <SmartImage src={item.image} alt={item.title} />
              </div>
              <div>
                <Badge variant="secondary">{item.badge}</Badge>
                <h2 className="mt-1.5 font-display text-base font-bold">{item.title}</h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">{item.unit}</p>
              </div>
              <div className="flex items-center justify-between pt-2">
                <span className="font-display text-lg font-extrabold">{formatCurrency(item.price)}</span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      addToCart({
                        id: item.id,
                        title: item.title,
                        subtitle: item.subtitle,
                        price: item.price,
                        mrp: item.mrp,
                        unit: item.unit,
                        categorySlug: item.categorySlug,
                        image: item.image,
                      });
                      setCartOpen(true);
                    }}
                  >
                    <ShoppingBag className="h-3.5 w-3.5" /> Add
                  </Button>
                  <Button
                    size="icon"
                    variant="outline"
                    aria-label={`Remove ${item.title}`}
                    onClick={() => toggleFavorite(item.id)}
                  >
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}

          {savedRestaurants.map((rest) => (
            <Card key={rest.id} className="overflow-hidden p-4 space-y-3">
              <div className="h-36 overflow-hidden rounded-2xl bg-stone-100 dark:bg-[#241F29]">
                <SmartImage src={rest.image} alt={rest.name} />
              </div>
              <div>
                <Badge variant="success">{rest.rating} ★ • {rest.etaMins} mins</Badge>
                <h2 className="mt-1.5 font-display text-base font-bold">{rest.name}</h2>
                <p className="text-xs text-stone-500 dark:text-stone-400">{rest.cuisines.join(', ')}</p>
              </div>
              <div className="flex items-center justify-between pt-2">
                <span className="font-bold text-sm">
                  {rest.featuredDish} • {formatCurrency(rest.featuredPrice)}
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      addToCart({
                        id: `${rest.id}-dish`,
                        title: `${rest.featuredDish} (${rest.name})`,
                        subtitle: rest.area,
                        price: rest.featuredPrice,
                        unit: '1 Plate',
                        categorySlug: 'food',
                        image: rest.image,
                      });
                      setCartOpen(true);
                    }}
                  >
                    Order
                  </Button>
                  <Button size="icon" variant="outline" onClick={() => toggleFavorite(rest.id)}>
                    <Trash2 className="h-4 w-4 text-rose-600" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}

          {[...savedShows, ...savedServices].map((entry) => (
            <Card key={entry.id} className="flex flex-col justify-between p-4 space-y-3">
              <div>
                <Badge>Saved Highlight</Badge>
                <h2 className="mt-2 font-display text-base font-bold">{entry.title}</h2>
              </div>
              <div className="flex justify-between items-center">
                <Link to="/bookings" className="text-xs font-bold text-orange-600 hover:underline">
                  Book Now →
                </Link>
                <Button size="icon" variant="outline" onClick={() => toggleFavorite(entry.id)}>
                  <Trash2 className="h-4 w-4 text-rose-600" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

