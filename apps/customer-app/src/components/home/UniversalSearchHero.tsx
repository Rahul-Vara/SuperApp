import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, Clock, History, Search, TrendingUp, X } from 'lucide-react';
import { Button, CategoryIcon } from '@superapp/ui';
import {
  useCategoryCatalog,
  useSearchSuggestQuery,
  useTrendingSearchesQuery,
} from '@/hooks/useSuperAppQueries';
import { useCustomerStore } from '@/store/useCustomerStore';

export function UniversalSearchHero() {
  const navigate = useNavigate();
  const { selectedLocation, setSearchQuery, recentSearches, addRecentSearch, removeRecentSearch } =
    useCustomerStore();

  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);

  const normalized = query.trim().toLowerCase();

  const {
    data: suggestRes,
    isLoading: isSuggestLoading,
    isError: isSuggestError,
  } = useSearchSuggestQuery(query.trim(), selectedLocation.city, focused, {
    lat: selectedLocation.latitude,
    lng: selectedLocation.longitude,
  });
  const { data: trendingRes } = useTrendingSearchesQuery(selectedLocation.city);
  const { categories, isDemoFallback } = useCategoryCatalog();
  const rootCategories = categories.filter((category) => !category.parentId);

  const apiSuggestions = (suggestRes?.data ?? []).filter(
    (suggestion) => normalized.length > 0 || suggestion.kind === 'HISTORY',
  );
  const trendingChips = (trendingRes?.data ?? []).slice(0, 7);

  const triggerSearch = (term: string, extraParams?: string) => {
    const clean = term.trim();
    if (clean) addRecentSearch(clean);
    setFocused(false);
    setSearchQuery(clean);
    navigate(`/search?q=${encodeURIComponent(clean)}${extraParams ?? ''}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    triggerSearch(query);
  };

  const showDropdown = focused;

  return (
    <section className="relative z-30 space-y-3">
      <div className="relative">
        <form onSubmit={handleSubmit}>
          <div className="flex items-center gap-2 rounded-2xl border border-[#EAE2D6] bg-[#FFFDF9] p-2 shadow-card transition focus-within:border-orange-500 focus-within:shadow-elevated focus-within:ring-2 focus-within:ring-orange-500/15 dark:border-[#2B252E] dark:bg-[#171419]">
            <Search className="ml-2.5 h-5 w-5 shrink-0 text-orange-600 dark:text-orange-400" />
            <input
              type="search"
              value={query}
              onFocus={() => setFocused(true)}
              onBlur={() => setTimeout(() => setFocused(false), 180)}
              onChange={(e) => {
                setQuery(e.target.value);
                setFocused(true);
              }}
              placeholder="One Super Search: Medicines, Doctors, Stocks, IPOs, OTT, Jobs, Flights, Food..."
              aria-label="Universal Search"
              className="w-full bg-transparent px-1 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none dark:text-stone-100 dark:placeholder:text-stone-500 sm:text-base"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery('')}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-[#241F29]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <Button type="submit" size="md" className="shrink-0 rounded-xl">
              Search
            </Button>
          </div>
        </form>

        {showDropdown && (
          <div className="absolute left-0 right-0 top-full mt-2 overflow-hidden rounded-2xl border border-[#EAE2D6] bg-[#FFFDF9] p-3.5 shadow-elevated dark:border-[#2B252E] dark:bg-[#171419]">
            {!normalized ? (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  <History className="h-3 w-3" /> Recent Searches
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {recentSearches.map((item) => (
                    <div
                      key={item}
                      className="inline-flex items-center gap-1 rounded-full border border-[#EAE2D6] bg-[#FAF7F2] px-3 py-1 text-xs font-medium dark:border-[#2B252E] dark:bg-[#1E1A22]"
                    >
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          triggerSearch(item);
                        }}
                        className="hover:text-orange-600"
                      >
                        {item}
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${item}`}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          removeRecentSearch(item);
                        }}
                        className="text-stone-400 hover:text-rose-500"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
                {apiSuggestions.length > 0 && (
                  <div className="space-y-1 pt-2">
                    <div className="px-1 text-[10px] font-bold uppercase tracking-wider text-stone-400">
                      Search History
                    </div>
                    {apiSuggestions.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setFocused(false);
                          navigate(item.targetRoute);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-[#FAF7F2] dark:hover:bg-[#1E1A22]"
                      >
                        <span className="font-semibold">{item.text}</span>
                        <span className="text-[10px] font-bold text-stone-400">
                          {item.badge ?? 'Recent'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {apiSuggestions.length > 0 && (
                  <div className="space-y-1">
                    <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-stone-400">
                      Super Search Suggestions
                    </div>
                    {apiSuggestions.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          addRecentSearch(s.text);
                          setFocused(false);
                          navigate(s.targetRoute);
                        }}
                        className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-[#FAF7F2] dark:hover:bg-[#1E1A22]"
                      >
                        <span className="flex items-center gap-2 font-semibold text-stone-800 dark:text-stone-100">
                          <CategoryIcon name="Sparkles" className="h-3.5 w-3.5 text-orange-500" />
                          {s.text}
                        </span>
                        <span className="flex items-center gap-1.5 text-[10px] font-bold text-orange-600 dark:text-orange-400">
                          {s.badge ?? s.entityType}
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {apiSuggestions.length === 0 && (
                  <div className="py-3 text-center text-xs text-stone-500">
                    {isSuggestError
                      ? 'Database suggestions are unavailable.'
                      : isSuggestLoading
                        ? 'Searching the database…'
                        : `No matches yet. Press Search to search across ${rootCategories.length} categories.`}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Trending + Recent Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-stone-400">
          <TrendingUp className="h-3 w-3 text-orange-500" /> Trending:
        </span>
        {trendingChips.map((chip) => (
          <button
            key={chip.query}
            type="button"
            onClick={() =>
              triggerSearch(
                chip.query,
                chip.entityType ? `&entityType=${chip.entityType}` : undefined,
              )
            }
            className="shrink-0 rounded-full border border-[#EAE2D6] bg-[#FFFDF9] px-3 py-1 text-xs font-medium text-stone-700 transition hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700 dark:border-[#2B252E] dark:bg-[#171419] dark:text-stone-300 dark:hover:border-orange-500/40 dark:hover:text-orange-300"
          >
            {chip.label}
          </button>
        ))}
        {recentSearches.length > 0 && (
          <span className="inline-flex shrink-0 items-center gap-1 pl-2 text-[11px] text-stone-400">
            <Clock className="h-3 w-3" /> {recentSearches[0]}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-stone-400">
          {isDemoFallback ? 'Demo categories:' : 'Categories:'}
        </span>
        {rootCategories.slice(0, 6).map((category) => (
          <Link
            key={category.id}
            to={`/categories/${category.slug}`}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#EAE2D6] bg-[#FFFDF9] px-3 py-1 text-xs font-medium text-stone-700 transition hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700 dark:border-[#2B252E] dark:bg-[#171419] dark:text-stone-300 dark:hover:border-orange-500/40 dark:hover:text-orange-300"
          >
            <CategoryIcon name={category.iconName} className="h-3.5 w-3.5 text-orange-500" />
            {category.name}
          </Link>
        ))}
      </div>
    </section>
  );
}
