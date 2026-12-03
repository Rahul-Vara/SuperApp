import * as React from 'react';
import { cn } from '../lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        'flex h-10 w-full rounded-xl border border-stone-200 bg-[#FFFDF9] px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500/20 focus-visible:border-orange-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#322B37] dark:bg-[#1E1A22] dark:text-stone-100 dark:placeholder:text-stone-500 dark:focus-visible:border-orange-400',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';
