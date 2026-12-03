import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight, Sparkles } from 'lucide-react';
import { HERO_BANNERS } from '@/data/homeFeed';
import { SmartImage } from './SmartImage';

export function HeroBannerCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % HERO_BANNERS.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [paused]);

  const current = HERO_BANNERS[activeIndex];

  const handlePrev = () =>
    setActiveIndex((prev) => (prev - 1 + HERO_BANNERS.length) % HERO_BANNERS.length);
  const handleNext = () => setActiveIndex((prev) => (prev + 1) % HERO_BANNERS.length);

  return (
    <section
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative overflow-hidden rounded-3xl border border-slate-200/70 bg-slate-900 shadow-elevated"
    >
      <div className="relative h-[260px] sm:h-[320px] lg:h-[360px]">
        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0.35, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0.35 }}
            transition={{ duration: 0.4, ease: 'easeOut' }}
            className="absolute inset-0"
          >
            <SmartImage
              src={current.image}
              alt={current.title}
              className="h-full w-full object-cover"
            />
            <div className={`absolute inset-0 bg-gradient-to-r ${current.gradient}`} />
          </motion.div>
        </AnimatePresence>

        <div className="relative z-10 flex h-full flex-col justify-between p-6 sm:p-10 lg:max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white backdrop-blur-md">
              <Sparkles className="h-3 w-3 text-amber-300" />
              {current.badgeText}
            </span>
            <span className="text-xs font-medium text-white/80">{current.eyebrow}</span>
          </div>

          <motion.div
            key={`${current.id}-copy`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28 }}
            className="space-y-2.5"
          >
            <h1 className="font-display text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
              {current.title}
            </h1>
            <p className="max-w-xl text-xs leading-relaxed text-white/85 sm:text-sm">
              {current.subtitle}
            </p>
          </motion.div>

          <div className="flex items-center justify-between gap-4 pt-2">
            <Link
              to={current.targetPath}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-900 shadow-sm transition hover:bg-blue-50 sm:px-5 sm:text-sm"
            >
              {current.ctaLabel}
              <ArrowRight className="h-4 w-4" />
            </Link>

            <div className="flex items-center gap-1.5">
              {HERO_BANNERS.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`View slide ${idx + 1}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-2 rounded-full transition-all ${
                    idx === activeIndex ? 'w-7 bg-white' : 'w-2 bg-white/40 hover:bg-white/70'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Carousel Arrow Controls */}
        <button
          type="button"
          onClick={handlePrev}
          aria-label="Previous highlight"
          className="absolute right-14 top-5 z-20 hidden h-9 w-9 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-md transition hover:bg-black/50 sm:flex"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleNext}
          aria-label="Next highlight"
          className="absolute right-4 top-5 z-20 hidden h-9 w-9 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-md transition hover:bg-black/50 sm:flex"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}

