import type { ReactNode } from 'react';
import { Card } from './Card';
import { cn } from '../lib/utils';

interface StatCardProps {
  label: string;
  value: string;
  changeLabel?: string;
  icon: ReactNode;
  tone?: 'blue' | 'emerald' | 'amber' | 'violet';
}

const TONE_MAP = {
  blue: 'bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400',
  emerald: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400',
  amber: 'bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
  violet: 'bg-fuchsia-50 text-fuchsia-600 dark:bg-fuchsia-500/15 dark:text-fuchsia-400',
};

export function StatCard({
  label,
  value,
  changeLabel,
  icon,
  tone = 'blue',
}: StatCardProps) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            {label}
          </p>
          <p className="mt-2 font-display text-2xl font-bold text-stone-900 dark:text-stone-50">
            {value}
          </p>
          {changeLabel && (
            <p className="mt-1 text-xs font-medium text-stone-500 dark:text-stone-400">
              {changeLabel}
            </p>
          )}
        </div>
        <div className={cn('flex h-11 w-11 items-center justify-center rounded-xl', TONE_MAP[tone])}>
          {icon}
        </div>
      </div>
    </Card>
  );
}
