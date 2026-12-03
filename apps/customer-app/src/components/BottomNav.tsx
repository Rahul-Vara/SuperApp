import { NavLink } from 'react-router-dom';
import { CalendarCheck2, Home, LayoutGrid, Search, User } from 'lucide-react';

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/categories', label: 'Categories', icon: LayoutGrid },
  { to: '/search', label: 'Search', icon: Search },
  { to: '/bookings', label: 'Bookings', icon: CalendarCheck2 },
  { to: '/profile', label: 'Profile', icon: User },
];

export function BottomNav() {
  return (
    <nav
      aria-label="Primary mobile navigation"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#EAE2D6] bg-[#FFFDF9]/95 backdrop-blur-md dark:border-[#2B252E] dark:bg-[#171419]/95 lg:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 px-2 py-1.5">
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                isActive
                  ? 'text-orange-600 dark:text-orange-400'
                  : 'text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition ${
                    isActive ? 'bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400' : ''
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
