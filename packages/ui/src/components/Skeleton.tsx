import * as React from 'react';
import { cn } from '../lib/utils';

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-2xl bg-stone-200/75 dark:bg-[#241E29]',
        className,
      )}
      {...props}
    />
  );
}

