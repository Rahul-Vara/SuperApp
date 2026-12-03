import { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Star, Ticket } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Button } from '@superapp/ui';
import { ENTERTAINMENT_SHOWS, type EntertainmentEventItem } from '@/data/homeFeed';
import { SmartImage } from '@/components/SmartImage';

export function EntertainmentCarousel({
  onSelectShow,
}: {
  onSelectShow: (show: EntertainmentEventItem) => void;
}) {
  const carouselRef = useRef<HTMLDivElement>(null);
  const [showFilter, setShowFilter] = useState<
    'All' | 'Movies' | 'Concerts' | 'Comedy' | 'Sports'
  >('All');

  const filteredShows = useMemo(() => {
    return ENTERTAINMENT_SHOWS.filter((show) => showFilter === 'All' || show.type === showFilter);
  }, [showFilter]);

  const scrollCarousel = (dir: -1 | 1) => {
    carouselRef.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  return (
    <section className="rounded-3xl bg-gradient-to-br from-[#1C121D] via-[#15111B] to-[#261419] p-6 text-white sm:p-8 space-y-5 shadow-elevated">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
            <Ticket className="h-3.5 w-3.5" /> Entertainment &amp; Live Experiences
          </div>
          <h2 className="mt-1 font-display text-xl font-extrabold sm:text-2xl">
            Movies, Concerts &amp; Weekend Arenas
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(['All', 'Movies', 'Concerts', 'Comedy', 'Sports'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setShowFilter(tab)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  showFilter === tab
                    ? 'bg-gradient-to-r from-orange-500 to-rose-600 text-white'
                    : 'bg-white/10 text-stone-300 hover:bg-white/20'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
          <div className="hidden md:flex items-center gap-1.5 pl-2">
            <button
              type="button"
              onClick={() => scrollCarousel(-1)}
              aria-label="Scroll shows left"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollCarousel(1)}
              aria-label="Scroll shows right"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={carouselRef}
        className="flex gap-4 overflow-x-auto no-scrollbar scroll-smooth pb-2"
      >
        {filteredShows.map((show) => (
          <div
            key={show.id}
            className="group w-64 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-[#1B1620] transition hover:-translate-y-1 hover:border-orange-400/50"
          >
            <div
              className={`relative aspect-[4/3] overflow-hidden bg-gradient-to-br ${show.accentGradient}`}
            >
              <SmartImage
                src={show.image}
                alt={show.title}
                className="h-full w-full object-cover opacity-85 transition-transform duration-500 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1B1620] via-transparent to-transparent" />
              <span className="absolute left-3 top-3 rounded-lg bg-gradient-to-r from-orange-500 to-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                {show.type}
              </span>
              <span className="absolute bottom-2.5 left-3 inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
                <Star className="h-3 w-3 fill-emerald-400 text-emerald-400" />
                {show.likesLabel}
              </span>
            </div>

            <div className="p-4 space-y-2">
              <h3 className="truncate font-display text-base font-bold text-white">
                {show.title}
              </h3>
              <p className="truncate text-xs text-stone-400">{show.format}</p>
              <p className="truncate text-[11px] text-stone-400">{show.venue}</p>
              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <div>
                  <div className="text-[10px] text-stone-400">{show.dateLabel}</div>
                  <div className="text-sm font-extrabold text-white">
                    From {formatCurrency(show.priceFrom)}
                  </div>
                </div>
                <Button size="sm" onClick={() => onSelectShow(show)} className="rounded-xl">
                  Book Seats
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

