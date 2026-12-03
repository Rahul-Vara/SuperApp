import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  MapPin,
  PhoneCall,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { INITIAL_SERVICE_REGISTRY } from '@superapp/config';
import type { CategorySummary, RegulatoryBody } from '@superapp/types';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button, Card, CategoryIcon, NoticeBanner, Skeleton } from '@superapp/ui';
import {
  ENTERTAINMENT_SHOWS,
  NEARBY_BUSINESSES,
  POPULAR_SERVICES,
  QUICK_GROCERY_ITEMS,
  RECOMMENDED_SERVICES,
  RESTAURANT_DISCOVERY,
  type EntertainmentEventItem,
  type HomePreviewItem,
} from '@/data/homeFeed';
import { ECOSYSTEM_ITEMS } from '@/data/ecosystems';
import {
  useCategoryCatalog,
  useCategoryDetailQuery,
  useServiceRegistryQuery,
  useSuperSearchQuery,
} from '@/hooks/useSuperAppQueries';
import { DemoCategoryNotice } from '@/components/DemoCategoryNotice';
import { useCustomerStore } from '@/store/useCustomerStore';
import { SeatBookingModal } from '@/components/SeatBookingModal';
import { QuickBookingModal } from '@/components/QuickBookingModal';
import { SmartImage } from '@/components/SmartImage';
import { FinanceToolsWorkspace } from '@/components/FinanceToolsWorkspace';

const REGULATORY_NOTICES: Partial<Record<RegulatoryBody, { title: string; body: string }>> = {
  RBI: {
    title: 'RBI Compliance & Banking Partner Disclosure',
    body: 'SuperApp is a technology facilitator, not a bank or NBFC. Deposits, cards, and credit products execute solely via RBI-regulated partner institutions.',
  },
  SEBI: {
    title: 'SEBI Disclosure — Informational Discovery Only',
    body: 'Securities, IPO, mutual fund, and bond listings are informational only. SuperApp is not a SEBI-registered broker or investment advisor; execution requires an authorized broker/RTA.',
  },
  RBI_SEBI: {
    title: 'RBI & SEBI Compliance Notice',
    body: 'SuperApp is not a licensed bank, lender, broker, or investment advisor. Banking, loans, stocks, IPOs, and mutual funds connect exclusively to authorized RBI/SEBI entities.',
  },
  IRDAI: {
    title: 'IRDAI Compliance Disclosure',
    body: 'Insurance comparisons and policy servicing connect through IRDAI-licensed web aggregators, brokers, or insurers. SuperApp is not an insurance underwriter.',
  },
  CDSCO_NMC: {
    title: 'Healthcare & Pharmacy Verification Notice',
    body: 'Schedule H/H1 prescription medicines require valid Rx verification by a licensed pharmacist. Consults connect strictly to registered practitioners, with 112/108 prioritized for emergencies.',
  },
  NPCI_BBPS: {
    title: 'NPCI / Payment Gateway Notice',
    body: 'BBPS bill fetch/payment and wallet top-ups run in gateway-ready preview mode until live NPCI/RBI Payment Aggregator keys are connected.',
  },
  GOV_INDIA: {
    title: 'Official Government Portal Redirects',
    body: 'Links inside Government & Civic Services redirect directly to official .gov.in portals (DigiLocker, UMANG, Parivahan, Passport Seva).',
  },
};

function findCategoryInTree(categories: CategorySummary[], slug: string): CategorySummary | undefined {
  for (const category of categories) {
    if (category.slug === slug) return category;
    const child = category.children?.find((item) => item.slug === slug);
    if (child) return child;
  }
  return undefined;
}

export function CategoryDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { addToCart, setCartOpen, selectedLocation } = useCustomerStore();
  const [activeShow, setActiveShow] = useState<EntertainmentEventItem | null>(null);
  const [activeService, setActiveService] = useState<HomePreviewItem | null>(null);
  const [subFilter, setSubFilter] = useState<string>('All');
  const [externalNote, setExternalNote] = useState<string | null>(null);

  const { data: catResponse, isLoading } = useCategoryDetailQuery(slug);
  const { data: regResponse } = useServiceRegistryQuery();
  const { categories, isDemoFallback } = useCategoryCatalog();

  const demoCategory = slug ? findCategoryInTree(categories, slug) : undefined;
  const usingDemoCategory = !catResponse?.data && isDemoFallback && Boolean(demoCategory);
  const category = catResponse?.data ?? (usingDemoCategory ? demoCategory : undefined);
  const lookupSlug = category?.parentSlug ?? category?.slug ?? slug ?? '';

  const { data: searchPreview } = useSuperSearchQuery(
    {
      category: category?.slug,
      city: selectedLocation.city,
      limit: 6,
    },
    Boolean(category?.slug),
  );

  if (isLoading && !category) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!category) {
    return (
      <Card className="p-8 text-center">
        <h1 className="font-display text-xl font-bold">Category Not Found</h1>
        <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
          The requested module slug &quot;{slug}&quot; is not active or registered yet.
        </p>
        <Link to="/categories" className="mt-4 inline-block">
          <Button>Back to Categories</Button>
        </Link>
      </Card>
    );
  }

  const registrySource = regResponse?.data ?? INITIAL_SERVICE_REGISTRY;
  const linkedModules = registrySource.filter(
    (m) => m.categorySlug === category.slug || m.categorySlug === category.parentSlug,
  );

  const ecosystemEntries = ECOSYSTEM_ITEMS.filter(
    (e) => e.categorySlug === category.slug || e.categorySlug === category.parentSlug,
  );
  const subTypes = ['All', ...Array.from(new Set(ecosystemEntries.map((e) => e.subType)))];
  const filteredEco = ecosystemEntries.filter(
    (e) => subFilter === 'All' || e.subType === subFilter,
  );

  const matchingProducts = QUICK_GROCERY_ITEMS.filter((p) => p.categorySlug === lookupSlug);
  const matchingServices = [
    ...POPULAR_SERVICES,
    ...NEARBY_BUSINESSES,
    ...RECOMMENDED_SERVICES,
  ].filter((s) => s.categorySlug === lookupSlug);

  const regNotice =
    category.regulatoryBody && category.regulatoryBody !== 'NONE'
      ? REGULATORY_NOTICES[category.regulatoryBody]
      : undefined;

  const isHealthcare =
    category.slug === 'healthcare' ||
    category.parentSlug === 'healthcare' ||
    category.slug === 'emergency-help';

  const domainSearchResults = searchPreview?.data?.items ?? [];

  return (
    <div className="space-y-6">
      {usingDemoCategory && <DemoCategoryNotice />}
      <div className="flex flex-wrap items-center gap-2 text-sm text-stone-600 dark:text-stone-300">
        <Link
          to="/categories"
          className="inline-flex items-center gap-1.5 font-semibold hover:text-orange-600 dark:hover:text-orange-400"
        >
          <ArrowLeft className="h-4 w-4" /> All Categories
        </Link>
        {category.parentSlug && (
          <>
            <ChevronRight className="h-4 w-4 text-stone-400" />
            <Link
              to={`/categories/${category.parentSlug}`}
              className="font-semibold capitalize hover:text-orange-600 dark:hover:text-orange-400"
            >
              {category.parentSlug.replace(/-/g, ' ')}
            </Link>
          </>
        )}
        <ChevronRight className="h-4 w-4 text-stone-400" />
        <span className="font-bold text-stone-900 dark:text-stone-50">{category.name}</span>
      </div>

      <Card className="p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
              <CategoryIcon name={category.iconName} className="h-7 w-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
                  {category.name}
                </h1>
                <Badge variant="success">Active Module</Badge>
                {category.regulatoryBody && category.regulatoryBody !== 'NONE' && (
                  <Badge variant="warning">
                    <ShieldCheck className="mr-1 h-3 w-3" />
                    {category.regulatoryBody.replace('_', '/')} Regulated
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
                {category.description}
              </p>
            </div>
          </div>
          <Link to={`/search?category=${encodeURIComponent(category.parentSlug ?? category.slug)}`}>
            <Button variant="outline" size="sm">
              <Search className="h-3.5 w-3.5" /> Search inside {category.name}
            </Button>
          </Link>
        </div>

        {category.children && category.children.length > 0 && (
          <div className="mt-5 border-t border-[#EAE2D6] pt-4 dark:border-[#2B252E]">
            <div className="mb-2.5 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              Subdomains inside {category.name} ({category.children.length})
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {category.children.map((sub) => (
                <Link
                  key={sub.id}
                  to={`/categories/${sub.slug}`}
                  className="flex items-start gap-3 rounded-2xl border border-[#EAE2D6] bg-[#FAF7F2] p-3.5 transition hover:border-orange-400 dark:border-[#2B252E] dark:bg-[#1E1A22]"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-100/70 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
                    <CategoryIcon name={sub.iconName} className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-xs font-bold text-stone-900 dark:text-stone-100">
                      {sub.name}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-stone-500 dark:text-stone-400">
                      {sub.description}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </Card>

      {isHealthcare && (
        <Card className="border-rose-200 bg-rose-50/70 p-5 dark:border-rose-500/30 dark:bg-rose-500/10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
              <div>
                <h2 className="font-display text-base font-bold text-rose-900 dark:text-rose-200">
                  Free Government Emergency Medical &amp; Ambulance Priority
                </h2>
                <p className="mt-1 text-xs text-rose-800 dark:text-rose-300">
                  Always prioritize official free government emergency services (112 / 108 / 102 /
                  104) before private clinics. Private listings never display simulated real-time
                  ambulance availability.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <a href="tel:112">
                <Button variant="destructive" size="sm">
                  <PhoneCall className="h-3.5 w-3.5" /> Call 112
                </Button>
              </a>
              <a href="tel:108">
                <Button variant="destructive" size="sm">
                  <PhoneCall className="h-3.5 w-3.5" /> Call 108
                </Button>
              </a>
              <a href="tel:102">
                <Button variant="outline" size="sm">
                  <PhoneCall className="h-3.5 w-3.5" /> 102 Maternal
                </Button>
              </a>
            </div>
          </div>
        </Card>
      )}

      {regNotice && !isHealthcare && (
        <NoticeBanner title={regNotice.title} description={regNotice.body} tone="warning" />
      )}

      {category.slug === 'finance-tools' && <FinanceToolsWorkspace />}

      {domainSearchResults.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">
              Live Discovery Index for {category.name}
            </h2>
            <Link
              to={`/search?category=${encodeURIComponent(category.parentSlug ?? category.slug)}`}
              className="text-xs font-bold text-orange-600 hover:underline dark:text-orange-400"
            >
              Open Full Super Search →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {domainSearchResults.map((item) => (
              <Card key={item.id} className="flex flex-col justify-between p-4 space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary">{item.badge}</Badge>
                    {item.isLocationRelevant && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-stone-500">
                        <MapPin className="h-3 w-3 text-orange-500" />
                        {item.city}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-sm font-bold">{item.title}</h3>
                  <p className="text-xs text-stone-600 dark:text-stone-300">{item.subtitle}</p>
                  {item.complianceNote && (
                    <p className="rounded-lg bg-amber-50/70 px-2.5 py-1.5 text-[11px] text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                      {item.complianceNote}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between border-t border-[#EAE2D6] pt-2.5 text-xs dark:border-[#2B252E]">
                  <span className="font-bold text-stone-900 dark:text-stone-100">
                    {item.priceLabel ?? item.authorizationMode.replace(/_/g, ' ')}
                  </span>
                  <Link
                    to={`/search?q=${encodeURIComponent(item.title)}&entityType=${item.entityType}`}
                    className="font-bold text-orange-600 hover:underline dark:text-orange-400"
                  >
                    Inspect Details →
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {ecosystemEntries.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold">
              {category.name} Capabilities &amp; Previews
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {subTypes.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setSubFilter(tab)}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    subFilter === tab
                      ? 'border-orange-600 bg-orange-600 text-white'
                      : 'border-[#EAE2D6] bg-[#FFFDF9] text-stone-700 hover:border-orange-300 dark:border-[#2B252E] dark:bg-[#171419] dark:text-stone-300'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {externalNote && (
            <NoticeBanner
              title="External Partner Handoff Notice"
              description={externalNote}
              tone="warning"
            />
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredEco.map((item) => (
              <Card key={item.id} className="flex flex-col justify-between p-5 space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge>{item.subType}</Badge>
                    <Badge variant="outline">{item.integrationBadge}</Badge>
                  </div>
                  <h3 className="mt-3 font-display text-base font-bold text-stone-900 dark:text-stone-50">
                    {item.title}
                  </h3>
                  <div className="mt-0.5 text-xs font-semibold text-orange-600 dark:text-orange-400">
                    {item.provider}
                  </div>
                  <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">
                    {item.description}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
                  <span className="font-display text-base font-extrabold">{item.priceLabel}</span>
                  {item.actionKind === 'cart' ? (
                    <Button
                      size="sm"
                      onClick={() => {
                        addToCart({
                          id: item.id,
                          title: item.title,
                          subtitle: item.provider,
                          price: item.price,
                          unit: item.unit ?? '1 Unit',
                          categorySlug: item.categorySlug,
                          image: '/images/grocery-fresh.jpg',
                        });
                        setCartOpen(true);
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" /> Add to Cart
                    </Button>
                  ) : item.actionKind === 'external-info' ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setExternalNote(
                          `${item.title} uses an authorized external partner handoff (${item.provider}) rather than scraping third-party sites.`,
                        )
                      }
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Partner Info
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() =>
                        setActiveService({
                          id: item.id,
                          title: item.title,
                          subtitle: item.description,
                          categorySlug: item.categorySlug,
                          badge: item.subType,
                          price: item.price,
                          priceLabel: item.priceLabel,
                          locationLabel: item.provider,
                          image: '/images/lifestyle-gear.jpg',
                          accentBg: 'from-orange-100 to-amber-50',
                        })
                      }
                    >
                      Schedule Preview
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {matchingProducts.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold">Quick-Commerce Items</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {matchingProducts.map((p) => (
              <Card key={p.id} className="overflow-hidden p-4 space-y-3">
                <div className="h-36 overflow-hidden rounded-xl bg-stone-100 dark:bg-[#241F29]">
                  <SmartImage src={p.image} alt={p.title} />
                </div>
                <div>
                  <div className="text-[11px] text-stone-400">{p.unit}</div>
                  <h3 className="font-display text-sm font-bold">{p.title}</h3>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="font-bold">{formatCurrency(p.price)}</span>
                    <Button
                      size="sm"
                      onClick={() => {
                        addToCart({
                          id: p.id,
                          title: p.title,
                          subtitle: p.subtitle,
                          price: p.price,
                          mrp: p.mrp,
                          unit: p.unit,
                          categorySlug: p.categorySlug,
                          image: p.image,
                        });
                        setCartOpen(true);
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {lookupSlug === 'food' && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold">Featured Kitchens</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {RESTAURANT_DISCOVERY.map((r) => (
              <Card key={r.id} className="overflow-hidden p-4 space-y-2.5">
                <div className="h-32 overflow-hidden rounded-xl bg-stone-100 dark:bg-[#241F29]">
                  <SmartImage src={r.image} alt={r.name} />
                </div>
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold">{r.name}</h3>
                  <span className="inline-flex items-center gap-0.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    {r.rating} <Star className="h-3 w-3 fill-emerald-600" />
                  </span>
                </div>
                <p className="text-xs text-stone-500 dark:text-stone-400">{r.featuredDish}</p>
                <div className="flex items-center justify-between pt-1">
                  <span className="font-bold">{formatCurrency(r.featuredPrice)}</span>
                  <Button
                    size="sm"
                    onClick={() => {
                      addToCart({
                        id: `dish-${r.id}`,
                        title: r.featuredDish,
                        subtitle: r.name,
                        price: r.featuredPrice,
                        unit: '1 Portion',
                        categorySlug: 'food',
                        image: r.image,
                      });
                      setCartOpen(true);
                    }}
                  >
                    + Order
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {lookupSlug === 'entertainment' && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold">Live Shows &amp; Movies</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ENTERTAINMENT_SHOWS.map((show) => (
              <Card key={show.id} className="overflow-hidden p-4 space-y-2.5">
                <div className="h-32 overflow-hidden rounded-xl bg-stone-900">
                  <SmartImage src={show.image} alt={show.title} />
                </div>
                <Badge>{show.type}</Badge>
                <h3 className="font-display text-sm font-bold">{show.title}</h3>
                <p className="text-xs text-stone-500 dark:text-stone-400">{show.venue}</p>
                <div className="flex items-center justify-between pt-1">
                  <span className="font-bold">From {formatCurrency(show.priceFrom)}</span>
                  <Button size="sm" onClick={() => setActiveShow(show)}>
                    Book Seats
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {matchingServices.length > 0 && ecosystemEntries.length === 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold">Available Previews</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {matchingServices.map((item) => (
              <Card key={item.id} className="flex items-center justify-between gap-4 p-4">
                <div>
                  <h3 className="font-display text-sm font-bold">{item.title}</h3>
                  <p className="text-xs text-stone-500 dark:text-stone-400">{item.subtitle}</p>
                  <div className="mt-1 text-xs font-bold text-orange-600 dark:text-orange-400">
                    {item.priceLabel}
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => setActiveService(item)}>
                  Book Preview
                </Button>
              </Card>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">Registered Service Architecture Hooks</h2>
        {linkedModules.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {linkedModules.map((mod) => (
              <Card key={mod.id} className="p-5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-orange-600 dark:text-orange-400">
                    {mod.apiPrefix}
                  </span>
                  <Badge>{mod.integrationType}</Badge>
                </div>
                <h3 className="mt-2 font-display text-base font-bold">{mod.name}</h3>
                <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{mod.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {mod.capabilities.map((cap) => (
                    <Badge key={cap} variant="secondary">
                      {cap}
                    </Badge>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="p-5 text-sm text-stone-600 dark:text-stone-300">
            Module boundary reserved at{' '}
            <code className="font-mono text-orange-600 dark:text-orange-400">
              /api/v1/modules/{category.slug}
            </code>
            .
          </Card>
        )}
      </section>

      <SeatBookingModal eventItem={activeShow} onClose={() => setActiveShow(null)} />
      <QuickBookingModal item={activeService} onClose={() => setActiveService(null)} />
    </div>
  );
}
