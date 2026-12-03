import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Layers } from 'lucide-react';
import type { CategorySummary } from '@superapp/types';
import { CategoryIcon } from '@superapp/ui';

const ACCENT_ICON_BG: Record<string, string> = {
  blue: 'bg-orange-50 text-orange-600 ring-orange-200/70 dark:bg-orange-500/15 dark:text-orange-400 dark:ring-orange-500/30',
  emerald:
    'bg-emerald-50 text-emerald-600 ring-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-400 dark:ring-emerald-500/30',
  orange:
    'bg-amber-50 text-amber-700 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
  indigo:
    'bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-200/70 dark:bg-fuchsia-500/15 dark:text-fuchsia-300 dark:ring-fuchsia-500/30',
  teal: 'bg-teal-50 text-teal-700 ring-teal-200/70 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/30',
  rose: 'bg-rose-50 text-rose-600 ring-rose-200/70 dark:bg-rose-500/15 dark:text-rose-400 dark:ring-rose-500/30',
  purple:
    'bg-purple-50 text-purple-700 ring-purple-200/70 dark:bg-purple-500/15 dark:text-purple-300 dark:ring-purple-500/30',
  sky: 'bg-amber-50 text-orange-700 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
  amber:
    'bg-amber-50 text-amber-700 ring-amber-200/70 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30',
  slate:
    'bg-stone-100 text-stone-700 ring-stone-200 dark:bg-stone-700/30 dark:text-stone-300 dark:ring-stone-600/40',
  cyan: 'bg-teal-50 text-teal-700 ring-teal-200/70 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/30',
  violet:
    'bg-violet-50 text-violet-700 ring-violet-200/70 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/30',
  pink: 'bg-pink-50 text-pink-700 ring-pink-200/70 dark:bg-pink-500/15 dark:text-pink-300 dark:ring-pink-500/30',
};

export function CategoryBentoGrid({
  categories,
  cityName,
}: {
  categories: CategorySummary[];
  cityName: string;
}) {
  const [showAll, setShowAll] = useState(false);
  const rootCategories = categories.filter(
    (c) => c.isActive && c.isVisible !== false && !c.parentId && (c.depth ?? 0) === 0,
  );
  const displayed = showAll ? rootCategories : rootCategories.slice(0, 19);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-extrabold tracking-tight text-stone-900 dark:text-stone-50">
            Explore Everything
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400 sm:text-sm">
            {rootCategories.length} top-level ecosystems across {cityName} — powered by dynamic
            category hierarchy
          </p>
        </div>
        <div className="flex items-center gap-3">
          {rootCategories.length > 19 && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="text-xs font-bold text-stone-700 hover:text-orange-600 dark:text-stone-300 dark:hover:text-orange-400"
            >
              {showAll ? 'Show Compact' : `Expand All (${rootCategories.length})`}
            </button>
          )}
          <Link
            to="/categories"
            className="inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:underline dark:text-orange-400 sm:text-sm"
          >
            Category Tree <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
        {displayed.map((category) => (
          <Link
            key={category.id}
            to={`/categories/${category.slug}`}
            className="group relative flex flex-col items-center rounded-2xl border border-[#EAE2D6] bg-[#FFFDF9] p-3.5 text-center shadow-card transition-all duration-200 hover:-translate-y-1 hover:border-orange-300 hover:shadow-elevated dark:border-[#2B252E] dark:bg-[#171419] dark:hover:border-orange-500/40"
          >
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-2xl ring-1 transition-transform duration-200 group-hover:scale-110 ${
                ACCENT_ICON_BG[category.accentColor] ?? ACCENT_ICON_BG.blue
              }`}
            >
              <CategoryIcon name={category.iconName} className="h-5 w-5" />
            </div>
            <span className="mt-2.5 text-xs font-bold text-stone-800 group-hover:text-orange-600 dark:text-stone-200 dark:group-hover:text-orange-400">
              {category.name}
            </span>
            {category.children && category.children.length > 0 && (
              <span className="mt-1 rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-500 dark:bg-[#241E29] dark:text-stone-400">
                {category.children.length} subdomains
              </span>
            )}
          </Link>
        ))}

        <Link
          to="/categories"
          className="group flex flex-col items-center justify-center rounded-2xl border border-dashed border-orange-300/80 bg-orange-50/40 p-3.5 text-center transition-all duration-200 hover:-translate-y-1 hover:border-orange-500 hover:bg-orange-50 dark:border-orange-500/30 dark:bg-orange-500/5 dark:hover:bg-orange-500/15"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-orange-600 to-rose-600 text-white shadow-sm transition-transform group-hover:scale-110">
            <Layers className="h-5 w-5" />
          </div>
          <span className="mt-2.5 text-xs font-bold text-orange-700 dark:text-orange-300">
            All Categories &amp; Tree →
          </span>
        </Link>
      </div>
    </section>
  );
}
