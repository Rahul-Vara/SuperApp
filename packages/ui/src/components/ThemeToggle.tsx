import { Moon, Sun } from 'lucide-react';
import { cn } from '../lib/utils';
import { useTheme } from '../lib/theme';

interface ThemeToggleProps {
  className?: string;
  compact?: boolean;
}

export function ThemeToggle({ className, compact = false }: ThemeToggleProps) {
  const { theme, setTheme, toggleTheme } = useTheme();

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
        className={cn(
          'inline-flex h-9 w-9 items-center justify-center rounded-xl border border-stone-200/80 bg-[#FFFDF9] text-stone-700 transition hover:border-orange-300 hover:bg-orange-50/70 dark:border-[#2B252E] dark:bg-[#1E1A21] dark:text-amber-300 dark:hover:border-orange-500/40 dark:hover:bg-[#28222C]',
          className,
        )}
      >
        {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Theme mode"
      className={cn(
        'inline-flex items-center rounded-xl border border-stone-200/90 bg-stone-100/80 p-0.5 dark:border-[#2B252E] dark:bg-[#171419]',
        className,
      )}
    >
      <button
        type="button"
        onClick={() => setTheme('light')}
        aria-pressed={theme === 'light'}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition',
          theme === 'light'
            ? 'bg-[#FFFDF9] text-stone-900 shadow-sm'
            : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200',
        )}
      >
        <Sun className="h-3.5 w-3.5 text-amber-500" />
        <span className="hidden sm:inline">Light</span>
      </button>
      <button
        type="button"
        onClick={() => setTheme('dark')}
        aria-pressed={theme === 'dark'}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition',
          theme === 'dark'
            ? 'bg-[#28222C] text-amber-300 shadow-sm'
            : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200',
        )}
      >
        <Moon className="h-3.5 w-3.5 text-orange-400" />
        <span className="hidden sm:inline">Dark</span>
      </button>
    </div>
  );
}

