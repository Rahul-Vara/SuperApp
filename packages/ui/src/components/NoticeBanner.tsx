import { Info } from 'lucide-react';
import { cn } from '../lib/utils';

interface NoticeBannerProps {
  title: string;
  description: string;
  tone?: 'info' | 'warning' | 'success';
  className?: string;
}

export function NoticeBanner({
  title,
  description,
  tone = 'info',
  className,
}: NoticeBannerProps) {
  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm',
        tone === 'warning'
          ? 'border-amber-200 bg-amber-50/80 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100'
          : tone === 'success'
            ? 'border-emerald-200 bg-emerald-50/80 text-emerald-950 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-100'
            : 'border-orange-200/80 bg-orange-50/70 text-stone-800 dark:border-orange-500/25 dark:bg-orange-500/10 dark:text-stone-200',
        className,
      )}
    >
      <Info
        className={cn(
          'mt-0.5 h-4 w-4 shrink-0',
          tone === 'warning'
            ? 'text-amber-600 dark:text-amber-400'
            : tone === 'success'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-orange-600 dark:text-orange-400',
        )}
      />
      <div className="leading-snug">
        <span className="font-semibold">{title}: </span>
        <span className="text-stone-600 dark:text-stone-300">{description}</span>
      </div>
    </div>
  );
}
