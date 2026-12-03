import { useMemo, useState } from 'react';
import { Heart, Star } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Button, Card } from '@superapp/ui';
import { RESTAURANT_DISCOVERY } from '@/data/homeFeed';
import { useCustomerStore } from '@/store/useCustomerStore';
import { SmartImage } from '@/components/SmartImage';

export function RestaurantDiscoveryGrid({ cityName }: { cityName: string }) {
  const { favoriteIds, toggleFavorite, addToCart, setCartOpen } = useCustomerStore();
  const [diningFilter, setDiningFilter] = useState<
    'All' | 'Rating 4.7+' | 'Pure Veg' | 'Fast Delivery'
  >('All');

  const filteredRestaurants = useMemo(() => {
    return RESTAURANT_DISCOVERY.filter((rest) => {
      if (diningFilter === 'Rating 4.7+') return rest.rating >= 4.7;
      if (diningFilter === 'Pure Veg') return Boolean(rest.pureVeg);
      if (diningFilter === 'Fast Delivery') return rest.etaMins <= 24;
      return true;
    });
  }, [diningFilter]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
            Food &amp; Dining Discovery
          </div>
          <h2 className="mt-0.5 font-display text-xl font-extrabold tracking-tight text-stone-900 dark:text-stone-50">
            Top Kitchens &amp; Restaurants in {cityName}
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['All', 'Rating 4.7+', 'Pure Veg', 'Fast Delivery'] as const).map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => setDiningFilter(chip)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                diningFilter === chip
                  ? 'border-rose-600 bg-rose-600 text-white shadow-sm'
                  : 'border-[#EAE2D6] bg-[#FFFDF9] text-stone-700 hover:border-rose-300 dark:border-[#2B252E] dark:bg-[#171419] dark:text-stone-300'
              }`}
            >
              {chip}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {filteredRestaurants.map((rest) => {
          const isFav = favoriteIds.includes(rest.id);
          return (
            <Card
              key={rest.id}
              className="group overflow-hidden transition-all duration-200 hover:-translate-y-1 hover:shadow-elevated"
            >
              <div className={`relative h-44 overflow-hidden bg-gradient-to-br ${rest.accentBg}`}>
                <SmartImage
                  src={rest.image}
                  alt={rest.name}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />

                <button
                  type="button"
                  onClick={() => toggleFavorite(rest.id)}
                  aria-label={`Save ${rest.name}`}
                  className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-[#FFFDF9]/90 text-stone-700 shadow-sm backdrop-blur-sm transition hover:scale-110 dark:bg-[#171419]/90 dark:text-stone-200"
                >
                  <Heart className={`h-4 w-4 ${isFav ? 'fill-rose-500 text-rose-500' : ''}`} />
                </button>

                {rest.offerText && (
                  <div className="absolute bottom-3 left-3 rounded-lg bg-gradient-to-r from-orange-600 to-rose-600 px-2.5 py-1 text-[11px] font-extrabold text-white shadow-sm">
                    {rest.offerText}
                  </div>
                )}
                <span className="absolute bottom-3 right-3 rounded-lg bg-[#FFFDF9]/95 px-2 py-0.5 text-[11px] font-bold text-stone-800 dark:bg-[#171419]/90 dark:text-stone-100">
                  {rest.etaMins} mins
                </span>
              </div>

              <div className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-base font-bold text-stone-900 dark:text-stone-50">
                      {rest.name}
                    </h3>
                    <p className="truncate text-xs text-stone-500 dark:text-stone-400">
                      {rest.cuisines.join(', ')}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-emerald-600 px-2 py-0.5 text-xs font-bold text-white">
                    {rest.rating} <Star className="h-3 w-3 fill-white" />
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs text-stone-500 dark:text-stone-400">
                  <span className="truncate">{rest.area}</span>
                  <span className="font-semibold text-stone-700 dark:text-stone-200">
                    {formatCurrency(rest.priceForOne)} for one
                  </span>
                </div>

                <div className="flex items-center justify-between border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
                  <div className="min-w-0 pr-2">
                    <div className="text-[10px] font-bold uppercase text-stone-400">
                      Signature Dish
                    </div>
                    <div className="truncate text-xs font-semibold text-stone-800 dark:text-stone-200">
                      {rest.featuredDish} • {formatCurrency(rest.featuredPrice)}
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0 rounded-xl border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-500/40 dark:text-rose-400 dark:hover:bg-rose-500/15"
                    onClick={() => {
                      addToCart({
                        id: `dish-${rest.id}`,
                        title: rest.featuredDish,
                        subtitle: rest.name,
                        price: rest.featuredPrice,
                        unit: '1 Portion',
                        categorySlug: 'food',
                        image: rest.image,
                      });
                      setCartOpen(true);
                    }}
                  >
                    + Order
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}

