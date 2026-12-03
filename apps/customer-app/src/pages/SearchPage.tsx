import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  History,
  MapPin,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  TrendingUp,
  X,
} from 'lucide-react';
import { SUPPORTED_LOCATIONS } from '@superapp/config';
import type { SearchEntityType, SearchSortBy } from '@superapp/types';
import {
  Badge,
  Button,
  Card,
  CategoryIcon,
  Input,
  NoticeBanner,
  Skeleton,
  Switch,
} from '@superapp/ui';
import {
  useCategoryCatalog,
  useSearchSuggestQuery,
  useSuperSearchQuery,
  useTrendingSearchesQuery,
} from '@/hooks/useSuperAppQueries';
import { DemoCategoryNotice } from '@/components/DemoCategoryNotice';
import { useCustomerStore } from '@/store/useCustomerStore';

const ENTITY_FILTER_OPTIONS: Array<{ key: 'ALL' | SearchEntityType; label: string }> = [
  { key: 'ALL', label: 'All Types' },
  { key: 'PRODUCT', label: 'Products' },
  { key: 'SERVICE', label: 'Services' },
  { key: 'DOCTOR', label: 'Doctors' },
  { key: 'MEDICINE', label: 'Medicines' },
  { key: 'BANKING', label: 'Banking & Loans' },
  { key: 'INSURANCE', label: 'Insurance' },
  { key: 'STOCK', label: 'Stocks & ETFs' },
  { key: 'IPO', label: 'IPOs' },
  { key: 'MUTUAL_FUND', label: 'Mutual Funds' },
  { key: 'OTT', label: 'OTT & Music' },
  { key: 'JOB', label: 'Jobs' },
  { key: 'PROPERTY', label: 'Properties' },
  { key: 'TRAVEL', label: 'Travel' },
  { key: 'LOCAL_BUSINESS', label: 'Local Business' },
];

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const {
    selectedLocation,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
  } = useCustomerStore();

  const [queryInput, setQueryInput] = useState(params.get('q') ?? '');
  const [submittedQuery, setSubmittedQuery] = useState(params.get('q') ?? '');
  const [categorySelection, setCategorySelection] = useState(
    params.get('categoryId') ?? params.get('category') ?? 'all',
  );
  const [entityType, setEntityType] = useState<'ALL' | SearchEntityType>(
    (params.get('entityType') ?? 'ALL').toUpperCase() as 'ALL' | SearchEntityType,
  );
  const [city, setCity] = useState(params.get('city') ?? selectedLocation.city);
  const [locationOnly, setLocationOnly] = useState(params.get('locationOnly') === 'true');
  const [sortBy, setSortBy] = useState<SearchSortBy>(
    (params.get('sort') as SearchSortBy) ?? 'relevance',
  );
  const [page, setPage] = useState(1);
  const [showSuggest, setShowSuggest] = useState(false);

  useEffect(() => {
    const paramQ = params.get('q') ?? '';
    const paramCat = params.get('categoryId') ?? params.get('category') ?? 'all';
    const paramType = (params.get('entityType') ?? 'ALL').toUpperCase() as 'ALL' | SearchEntityType;
    setQueryInput(paramQ);
    setSubmittedQuery(paramQ);
    setCategorySelection(paramCat);
    setEntityType(paramType);
    setCity(params.get('city') ?? selectedLocation.city);
    setLocationOnly(params.get('locationOnly') === 'true');
    setSortBy((params.get('sort') as SearchSortBy) ?? 'relevance');
    setPage(1);
  }, [params, selectedLocation.city]);

  const { categories, isDemoFallback } = useCategoryCatalog();
  const rootCategories = categories.filter((category) => !category.parentId);
  const selectedCategory = categories.find(
    (category) => category.id === categorySelection || category.slug === categorySelection,
  );
  const selectedRootCategory = selectedCategory?.parentId
    ? rootCategories.find((category) => category.id === selectedCategory.parentId)
    : selectedCategory;
  const selectedLocationForCity =
    SUPPORTED_LOCATIONS.find((location) => location.city === city) ?? selectedLocation;

  const {
    data: searchRes,
    isLoading,
    isFetching,
    isError: isSearchError,
  } = useSuperSearchQuery({
    q: submittedQuery,
    categoryId: selectedCategory?.id,
    entityType,
    city,
    lat: selectedLocationForCity.latitude,
    lng: selectedLocationForCity.longitude,
    locationOnly,
    sort: sortBy,
    page,
    limit: 9,
  });

  const { data: suggestRes } = useSearchSuggestQuery(queryInput.trim(), city, showSuggest, {
    categoryId: selectedCategory?.id,
    lat: selectedLocationForCity.latitude,
    lng: selectedLocationForCity.longitude,
  });
  const { data: trendingRes } = useTrendingSearchesQuery(city);

  const searchPayload = searchRes?.data;
  const matchingCategories = searchPayload?.categories ?? [];
  const results = searchPayload?.items ?? [];
  const suggestions = suggestRes?.data ?? [];
  const trending = trendingRes?.data ?? [];

  const applyParams = (next: {
    q?: string;
    categoryId?: string;
    entityType?: 'ALL' | SearchEntityType;
    sort?: SearchSortBy;
    city?: string;
    locationOnly?: boolean;
  }) => {
    const qVal = next.q ?? submittedQuery;
    const catVal = next.categoryId ?? selectedCategory?.id;
    const typeVal = next.entityType ?? entityType;
    const nextParams = new URLSearchParams();
    if (qVal.trim()) nextParams.set('q', qVal.trim());
    if (catVal) nextParams.set('categoryId', catVal);
    if (typeVal && typeVal !== 'ALL') nextParams.set('entityType', typeVal);
    const nextCity = next.city ?? city;
    if (nextCity) nextParams.set('city', nextCity);
    const nextSort = next.sort ?? sortBy;
    if (nextSort !== 'relevance') nextParams.set('sort', nextSort);
    const nextLocationOnly = next.locationOnly ?? locationOnly;
    if (nextLocationOnly) nextParams.set('locationOnly', 'true');
    setParams(nextParams, { replace: true });
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = queryInput.trim();
    if (clean) addRecentSearch(clean);
    setShowSuggest(false);
    setSubmittedQuery(clean);
    setPage(1);
    applyParams({ q: clean });
  };

  const handleSelectChip = (
    term: string,
    nextEntityType?: SearchEntityType,
    nextCategoryId?: string,
  ) => {
    addRecentSearch(term);
    setQueryInput(term);
    setSubmittedQuery(term);
    const resolvedType = nextEntityType ?? 'ALL';
    setEntityType(resolvedType);
    if (nextCategoryId) setCategorySelection(nextCategoryId);
    setPage(1);
    setShowSuggest(false);
    applyParams({ q: term, entityType: resolvedType, categoryId: nextCategoryId });
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
            One Super Search
          </h1>
          <Badge variant="secondary">Federated Multi-Domain Discovery</Badge>
        </div>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Search across products, services, doctors, medicines, banking, insurance, stocks, IPOs,
          mutual funds, OTT subscriptions, jobs, properties, travel, and local businesses.
        </p>
      </div>

      {/* Main Search Bar with Autocomplete */}
      <div className="relative z-20">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-orange-500" />
            <Input
              value={queryInput}
              onFocus={() => setShowSuggest(true)}
              onBlur={() => setTimeout(() => setShowSuggest(false), 180)}
              onChange={(e) => {
                setQueryInput(e.target.value);
                setShowSuggest(true);
              }}
              placeholder="Search doctors, paracetamol, NIFTY, IPO, Netflix, React jobs, 2BHK, biryani..."
              className="h-11 rounded-2xl pl-10 pr-9"
            />
            {queryInput && (
              <button
                type="button"
                aria-label="Clear query"
                onClick={() => {
                  setQueryInput('');
                  setSubmittedQuery('');
                  applyParams({ q: '' });
                }}
                className="absolute right-3 top-3 text-stone-400 hover:text-stone-700"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <Button type="submit" className="h-11 rounded-2xl px-5">
            Search
          </Button>
        </form>

        {showSuggest && suggestions.length > 0 && (
          <div className="absolute left-0 right-0 top-full mt-2 overflow-hidden rounded-2xl border border-[#EAE2D6] bg-[#FFFDF9] p-2.5 shadow-elevated dark:border-[#2B252E] dark:bg-[#171419]">
            <div className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-stone-400">
              Autocomplete Suggestions
            </div>
            {suggestions.map((sug) => (
              <button
                key={sug.id}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelectChip(
                    sug.text,
                    sug.entityType !== 'CATEGORY' ? sug.entityType : undefined,
                    sug.categoryId,
                  );
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs hover:bg-[#FAF7F2] dark:hover:bg-[#1E1A22]"
              >
                <span className="font-semibold">{sug.text}</span>
                <Badge variant="outline">{sug.badge ?? sug.kind}</Badge>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Trending + Recent Searches */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Card className="p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-500">
            <TrendingUp className="h-3.5 w-3.5 text-orange-500" /> Trending Across Ecosystems
          </div>
          <div className="flex flex-wrap gap-1.5">
            {trending.map((t) => (
              <button
                key={t.query}
                type="button"
                onClick={() => handleSelectChip(t.query, t.entityType)}
                className="rounded-full border border-[#EAE2D6] bg-[#FAF7F2] px-2.5 py-1 text-xs font-medium hover:border-orange-400 hover:text-orange-600 dark:border-[#2B252E] dark:bg-[#1E1A22]"
              >
                {t.label}
              </button>
            ))}
          </div>
        </Card>

        <Card className="p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-500">
              <History className="h-3.5 w-3.5 text-orange-500" /> Recent Searches
            </span>
            {recentSearches.length > 0 && (
              <button
                type="button"
                onClick={clearRecentSearches}
                className="text-[11px] font-semibold text-stone-400 hover:text-rose-500"
              >
                Clear All
              </button>
            )}
          </div>
          {recentSearches.length === 0 ? (
            <p className="text-xs text-stone-400">Your recent searches appear here.</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {recentSearches.map((term) => (
                <div
                  key={term}
                  className="inline-flex items-center gap-1 rounded-full border border-[#EAE2D6] bg-[#FFFDF9] px-2.5 py-1 text-xs dark:border-[#2B252E] dark:bg-[#171419]"
                >
                  <button
                    type="button"
                    onClick={() => handleSelectChip(term)}
                    className="font-medium hover:text-orange-600"
                  >
                    {term}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${term}`}
                    onClick={() => removeRecentSearch(term)}
                    className="text-stone-400 hover:text-rose-500"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Category, City, Location Toggle & Sort Controls */}
      <Card className="p-4 space-y-3">
        {isDemoFallback && <DemoCategoryNotice />}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-bold text-stone-600 dark:text-stone-300">
            <SlidersHorizontal className="h-3.5 w-3.5 text-orange-500" /> Filters:
          </div>

          <select
            value={selectedRootCategory?.id ?? 'all'}
            aria-label="Filter by category"
            onChange={(e) => {
              const nextCat = e.target.value;
              setCategorySelection(nextCat);
              setPage(1);
              applyParams({ categoryId: nextCat === 'all' ? '' : nextCat });
            }}
            className="h-9 w-full sm:w-auto max-w-full rounded-xl border border-[#EAE2D6] bg-[#FFFDF9] px-3 text-xs font-semibold dark:border-[#2B252E] dark:bg-[#171419]"
          >
            <option value="all">All Categories ({rootCategories.length})</option>
            {rootCategories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={city}
            aria-label="Select location city"
            onChange={(e) => {
              setCity(e.target.value);
              setPage(1);
              applyParams({ city: e.target.value });
            }}
            className="h-9 w-full sm:w-auto max-w-full rounded-xl border border-[#EAE2D6] bg-[#FFFDF9] px-3 text-xs font-semibold dark:border-[#2B252E] dark:bg-[#171419]"
          >
            {SUPPORTED_LOCATIONS.map((loc) => (
              <option key={loc.id} value={loc.city}>
                {loc.city} ({loc.area})
              </option>
            ))}
          </select>

          <div className="flex w-full sm:w-auto items-center justify-between gap-2 rounded-xl border border-[#EAE2D6] px-3 py-1.5 text-xs dark:border-[#2B252E]">
            <span className="flex items-center gap-2 font-semibold">
              <MapPin className="h-3.5 w-3.5 text-orange-500" />
              Local-Only ({city})
            </span>
            <Switch
              checked={locationOnly}
              onCheckedChange={(checked) => {
                setLocationOnly(checked);
                setPage(1);
                applyParams({ locationOnly: checked });
              }}
              aria-label="Filter to selected city only"
            />
          </div>

          <select
            value={sortBy}
            aria-label="Sort results"
            onChange={(e) => {
              const nextSort = e.target.value as SearchSortBy;
              setSortBy(nextSort);
              setPage(1);
              applyParams({ sort: nextSort });
            }}
            className="h-9 w-full sm:ml-auto sm:w-auto rounded-xl border border-[#EAE2D6] bg-[#FFFDF9] px-3 text-xs font-semibold dark:border-[#2B252E] dark:bg-[#171419]"
          >
            <option value="relevance">Sort: Best Relevance</option>
            <option value="rating">Sort: Highest Rated</option>
            <option value="popularity">Sort: Most Popular</option>
            <option value="price_asc">Sort: Price Low → High</option>
            <option value="price_desc">Sort: Price High → Low</option>
          </select>
        </div>

        {/* Entity-Type Facet Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
          {ENTITY_FILTER_OPTIONS.map((opt) => {
            const facetCount = searchPayload?.facets.entityTypes.find(
              (f) => f.key === opt.key,
            )?.count;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setEntityType(opt.key);
                  setPage(1);
                  applyParams({ entityType: opt.key });
                }}
                className={`shrink-0 rounded-full border px-3 py-1 text-xs font-bold transition ${
                  entityType === opt.key
                    ? 'border-orange-500 bg-orange-50 text-orange-700 dark:border-orange-500/50 dark:bg-orange-500/15 dark:text-orange-300'
                    : 'border-[#EAE2D6] bg-[#FAF7F2] text-stone-700 hover:border-orange-300 dark:border-[#2B252E] dark:bg-[#1E1A22] dark:text-stone-300'
                }`}
              >
                {opt.label}
                {typeof facetCount === 'number' && opt.key !== 'ALL' ? ` (${facetCount})` : ''}
              </button>
            );
          })}
        </div>
      </Card>

      <NoticeBanner
        title="Partner Authorization & Privacy Notice"
        description="Regulated financial (RBI/SEBI), insurance (IRDAI), OTT, and Rx pharmacy entries display discovery metadata and official partner disclosures only—never unauthorized direct access or private customer PII."
      />

      {isSearchError && (
        <NoticeBanner
          tone="warning"
          title="Search unavailable"
          description="The database search service could not return results. Check the API and database connection, then try again."
        />
      )}

      {/* Matching Hierarchical Categories */}
      {matchingCategories.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            Matching Categories &amp; Subdomains ({matchingCategories.length})
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {matchingCategories.slice(0, 8).map((cat) => (
              <Link key={cat.id} to={`/categories/${cat.slug}`}>
                <Card className="flex items-center gap-3 p-3.5 hover:border-orange-300 dark:hover:border-orange-500/40">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
                    <CategoryIcon name={cat.iconName} className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-stone-800 dark:text-stone-100">
                      {cat.name}
                    </div>
                    {cat.parentSlug && (
                      <div className="truncate text-[10px] text-stone-400">
                        in {cat.parentSlug.replace(/-/g, ' ')}
                      </div>
                    )}
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Ranked Domain Results */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            Unified Results ({searchPayload?.total ?? results.length})
            {isFetching ? ' • Updating...' : ''}
          </h2>
          {searchPayload?.providersUsed && (
            <span className="text-[11px] text-stone-400">
              Providers: {searchPayload.providersUsed.join(', ')} ({searchPayload.source})
            </span>
          )}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : results.length === 0 ? (
          <Card className="p-8 text-center space-y-2">
            <div className="font-display text-base font-bold">No matching results</div>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Try resetting entity filters or searching &quot;Paracetamol&quot;, &quot;NIFTY&quot;,
              &quot;Netflix&quot;, &quot;Cardiologist&quot;, or &quot;React&quot;.
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setEntityType('ALL');
                setCategorySelection('all');
                setLocationOnly(false);
                setQueryInput('');
                setSubmittedQuery('');
                applyParams({ q: '', categoryId: '', entityType: 'ALL', locationOnly: false });
              }}
            >
              Reset All Filters
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {results.map((item) => (
              <Card
                key={item.id}
                className="flex flex-col justify-between p-5 transition hover:border-orange-300 dark:hover:border-orange-500/40"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <Badge>{item.badge}</Badge>
                    <div className="flex items-center gap-2 text-[11px] text-stone-500">
                      {item.rating && (
                        <span className="inline-flex items-center gap-0.5 font-bold text-emerald-700 dark:text-emerald-400">
                          {item.rating} <Star className="h-3 w-3 fill-emerald-600" />
                        </span>
                      )}
                      {item.isLocationRelevant && (
                        <span className="inline-flex items-center gap-0.5">
                          <MapPin className="h-3 w-3 text-orange-500" />
                          {item.city}
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-display text-base font-bold text-stone-900 dark:text-stone-50">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-orange-600 dark:text-orange-400">
                      {item.subtitle}
                    </p>
                  </div>

                  <p className="text-xs leading-relaxed text-stone-500 dark:text-stone-400">
                    {item.description}
                  </p>

                  {item.complianceNote && (
                    <div className="flex items-start gap-1.5 rounded-xl bg-amber-50/70 p-2.5 text-[11px] text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
                      <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{item.complianceNote}</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
                  <span className="font-display text-sm font-extrabold">
                    {item.priceLabel ?? item.authorizationMode.replace(/_/g, ' ')}
                  </span>
                  <Link to={item.targetRoute}>
                    <Button size="sm" variant="outline">
                      {item.actionLabel} <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Pagination */}
        {searchPayload && searchPayload.totalPages > 1 && (
          <div className="flex items-center justify-between pt-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </Button>
            <span className="text-xs font-semibold text-stone-500">
              Page {searchPayload.page} of {searchPayload.totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= searchPayload.totalPages}
              onClick={() => setPage((p) => Math.min(searchPayload.totalPages, p + 1))}
            >
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
