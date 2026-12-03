import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0D0B0E] disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]',
  {
    variants: {
      variant: {
        default:
          'bg-gradient-to-r from-orange-600 to-rose-600 text-white shadow-sm hover:from-orange-700 hover:to-rose-700 dark:from-orange-500 dark:to-rose-500 dark:hover:from-orange-600 dark:hover:to-rose-600',
        secondary:
          'bg-stone-100 text-stone-900 hover:bg-stone-200 dark:bg-[#241F29] dark:text-stone-100 dark:hover:bg-[#2F2836]',
        outline:
          'border border-stone-200 bg-[#FFFDF9] text-stone-800 hover:border-orange-300 hover:bg-orange-50/60 dark:border-[#2F2836] dark:bg-[#1A161D] dark:text-stone-100 dark:hover:border-orange-500/40 dark:hover:bg-[#241E29]',
        ghost:
          'text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-[#241F29] dark:hover:text-white',
        destructive:
          'bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-600',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-10 px-4',
        lg: 'h-11 px-5 text-base',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  ),
);
Button.displayName = 'Button';
