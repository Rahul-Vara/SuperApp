import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MapPin, Sparkles, Star, Tag } from 'lucide-react';
import { Badge, Button, Card, CategoryIcon } from '@superapp/ui';
import {
  NEARBY_BUSINESSES,
  POPULAR_SERVICES,
  RECOMMENDED_SERVICES,
  SPECIAL_OFFERS,
  type HomePreviewItem,
} from '@/data/homeFeed';
import { ECOSYSTEM_SPOTLIGHTS } from '@/data/ecosystems';
import { SmartImage } from '@/components/SmartImage';

export function ServicesAndEcosystemsSection({
  cityName,
  areaName,
  onSelectService,
}: {
  cityName: string;
  areaName: string;
  onSelectService: (item: HomePreviewItem) => void;
}) {
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  return (
    <div className="space-y-12">
      {/* Popular Services + Nearby Businesses */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <section className="space-y-4 lg:col-span-7">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="font-display text-xl font-extrabold text-stone-900 dark:text-stone-50">
                Popular Services
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Book rides, AC servicing, parcel pickups, and clinics in seconds
              </p>
            </div>
            <Link
              to="/categories"
              className="text-xs font-bold text-orange-600 hover:underline dark:text-orange-400"
            >
              Explore all →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {POPULAR_SERVICES.map((item) => (
              <Card
                key={item.id}
                className="flex flex-col justify-between p-4 transition hover:-translate-y-0.5 hover:border-orange-300 hover:shadow-elevated dark:hover:border-orange-500/40"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <Badge variant="secondary">{item.badge}</Badge>
                    {item.rating && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-stone-700 dark:text-stone-200">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {item.rating}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-3 font-display text-base font-bold text-stone-900 dark:text-stone-50">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{item.subtitle}</p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
                  <span className="text-sm font-extrabold text-stone-900 dark:text-stone-50">
                    {item.priceLabel}
                  </span>
                  <Button size="sm" variant="outline" onClick={() => onSelectService(item)}>
                    Book Preview
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </section>

        <section className="space-y-4 lg:col-span-5">
          <div>
            <h2 className="font-display text-xl font-extrabold text-stone-900 dark:text-stone-50">
              Nearby Businesses
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Verified local partners near {areaName}
            </p>
          </div>
          <div className="space-y-3">
            {NEARBY_BUSINESSES.map((biz) => (
              <Card
                key={biz.id}
                className="flex items-center gap-3.5 p-3.5 transition hover:border-orange-300 hover:shadow-elevated dark:hover:border-orange-500/40"
              >
                <div
                  className={`h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br ${biz.accentBg}`}
                >
                  <SmartImage src={biz.image} alt={biz.title} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{biz.badge}</Badge>
                    {biz.rating && (
                      <span className="inline-flex items-center gap-0.5 text-xs font-bold text-stone-700 dark:text-stone-200">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {biz.rating}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1 truncate font-display text-sm font-bold text-stone-900 dark:text-stone-50">
                    {biz.title}
                  </h3>
                  <p className="truncate text-xs text-stone-500 dark:text-stone-400">
                    {biz.subtitle}
                  </p>
                  <div className="mt-1 flex items-center gap-1 text-[11px] font-medium text-stone-500 dark:text-stone-400">
                    <MapPin className="h-3 w-3 text-rose-500" />
                    {biz.locationLabel} • {biz.priceLabel}
                  </div>
                </div>
                <Link to={`/categories/${biz.categorySlug}`}>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-orange-600 dark:text-orange-400"
                  >
                    Visit
                  </Button>
                </Link>
              </Card>
            ))}
          </div>
        </section>
      </div>

      {/* Special Offers */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-xl font-extrabold text-stone-900 dark:text-stone-50">
            Special Offers
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Click any offer to copy its demo promo code for Cart Checkout
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {SPECIAL_OFFERS.map((offer) => (
            <div
              key={offer.id}
              className={`rounded-3xl bg-gradient-to-r ${offer.gradient} p-6 text-white shadow-elevated`}
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-bold">
                    <Tag className="h-3 w-3" /> {offer.tag}
                  </span>
                  <h3 className="mt-2 font-display text-lg font-extrabold">{offer.title}</h3>
                  <p className="mt-1 text-xs text-white/85">{offer.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(offer.code).catch(() => undefined);
                    setCopiedCode(offer.code);
                    setTimeout(() => setCopiedCode(null), 2000);
                  }}
                  className="shrink-0 rounded-2xl border border-white/30 bg-white/15 px-4 py-2.5 text-center backdrop-blur-sm transition hover:bg-white/25"
                >
                  <div className="text-[10px] uppercase tracking-wider text-white/80">
                    {copiedCode === offer.code ? 'Copied!' : 'Tap to Copy'}
                  </div>
                  <div className="font-mono text-sm font-extrabold">{offer.code}</div>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recommended Services with Visual Thumbnails */}
      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <div className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 dark:text-orange-400">
              <Sparkles className="h-3.5 w-3.5" /> CURATED FOR {cityName.toUpperCase()}
            </div>
            <h2 className="mt-0.5 font-display text-xl font-extrabold text-stone-900 dark:text-stone-50">
              Recommended Services
            </h2>
          </div>
          <Link
            to="/categories"
            className="text-xs font-bold text-orange-600 hover:underline dark:text-orange-400"
          >
            View Registry →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {RECOMMENDED_SERVICES.map((item) => (
            <Card
              key={item.id}
              className="group flex flex-col justify-between overflow-hidden transition hover:-translate-y-1 hover:border-orange-300 hover:shadow-elevated dark:hover:border-orange-500/40"
            >
              <div>
                <div className={`relative h-32 overflow-hidden bg-gradient-to-br ${item.accentBg}`}>
                  <SmartImage
                    src={item.image}
                    alt={item.title}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                  <div className="absolute left-3 top-3">
                    <Badge>{item.badge}</Badge>
                  </div>
                </div>
                <div className="p-4 pb-2">
                  <h3 className="font-display text-base font-bold text-stone-900 group-hover:text-orange-600 dark:text-stone-50 dark:group-hover:text-orange-400">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{item.subtitle}</p>
                </div>
              </div>
              <div className="flex items-center justify-between border-t border-[#EAE2D6] px-4 py-3 dark:border-[#2B252E]">
                <span className="text-sm font-extrabold text-stone-900 dark:text-stone-50">
                  {item.priceLabel}
                </span>
                <Button size="sm" onClick={() => onSelectService(item)}>
                  Schedule
                </Button>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Recommended Ecosystems & Productivity */}
      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
              Core Ecosystems &amp; Productivity
            </div>
            <h2 className="mt-0.5 font-display text-xl font-extrabold tracking-tight text-stone-900 dark:text-stone-50">
              Healthcare, Education, Travel, Auto, Agri &amp; Smart Tools
            </h2>
          </div>
          <Link
            to="/categories/finance-tools"
            className="text-xs font-bold text-orange-600 hover:underline dark:text-orange-400"
          >
            Open Expense &amp; To-Do →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ECOSYSTEM_SPOTLIGHTS.map((eco) => (
            <Link key={eco.slug} to={`/categories/${eco.slug}`} className="group block">
              <Card className="h-full overflow-hidden p-5 transition-all duration-200 hover:-translate-y-1 hover:border-orange-300 hover:shadow-elevated dark:hover:border-orange-500/40">
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br ${eco.gradient} text-white shadow-sm`}
                  >
                    <CategoryIcon name={eco.iconName} className="h-5 w-5" />
                  </div>
                  <Badge variant="outline">{eco.badge}</Badge>
                </div>
                <h3 className="mt-3.5 font-display text-base font-bold text-stone-900 group-hover:text-orange-600 dark:text-stone-50 dark:group-hover:text-orange-400">
                  {eco.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                  {eco.subtitle}
                </p>
                <div className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-orange-600 dark:text-orange-400">
                  Explore Ecosystem <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </Card>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

