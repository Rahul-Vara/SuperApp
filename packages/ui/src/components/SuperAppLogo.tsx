import { cn } from '../lib/utils';

interface SuperAppLogoProps {
  className?: string;
  subtitle?: string;
  compact?: boolean;
  hideSubtitleOnMobile?: boolean;
}

export function SuperAppLogo({
  className,
  subtitle,
  compact = false,
  hideSubtitleOnMobile = false,
}: SuperAppLogoProps) {
  return (
    <div
      className={cn(
        'inline-flex items-center select-none',
        hideSubtitleOnMobile ? 'gap-1.5 sm:gap-2.5' : 'gap-2 sm:gap-2.5',
        className,
      )}
    >
      <div
        className={cn(
          'relative flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 via-rose-600 to-fuchsia-700 text-white shadow-sm',
          hideSubtitleOnMobile ? 'h-7 w-7 sm:h-9 sm:w-9' : 'h-9 w-9',
        )}
      >
        <svg
          viewBox="0 0 24 24"
          className={cn(hideSubtitleOnMobile ? 'h-4 w-4 sm:h-5 sm:w-5' : 'h-5 w-5')}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="8" height="8" rx="2" />
          <rect x="13" y="3" width="8" height="8" rx="4" />
          <rect x="3" y="13" width="8" height="8" rx="4" />
          <path d="M13 17h8M17 13v8" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div
            className={cn(
              'font-display font-extrabold tracking-tight text-stone-900 dark:text-stone-50',
              hideSubtitleOnMobile ? 'text-[15px] sm:text-lg' : 'text-lg',
            )}
          >
            Super<span className="text-orange-600 dark:text-orange-400">App</span>
          </div>
          {subtitle && (
            <div
              className={cn(
                'text-[11px] font-medium tracking-wide text-stone-500 dark:text-stone-400 whitespace-nowrap',
                hideSubtitleOnMobile && 'hidden sm:block',
              )}
            >
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
