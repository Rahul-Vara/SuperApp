import { useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  Briefcase,
  CalendarCheck2,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import { Avatar, Badge, Button, SuperAppLogo, ThemeToggle } from '@superapp/ui';
import { vendorApi } from '@/lib/api';
import { useVendorStore } from '@/store/useVendorStore';

const LINKS = [
  { to: '/', label: 'Business Overview', icon: LayoutDashboard },
  { to: '/orders', label: 'Orders Overview', icon: ShoppingCart },
  { to: '/bookings', label: 'Bookings Overview', icon: CalendarCheck2 },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/products', label: 'Product Management', icon: Package },
  { to: '/services', label: 'Service Management', icon: Briefcase },
  { to: '/customers', label: 'Customer Management', icon: Users },
  { to: '/earnings', label: 'Earnings Overview', icon: IndianRupee },
  { to: '/settings', label: 'Profile & Settings', icon: Settings },
];

export function VendorLayout({ children }: { children: ReactNode }) {
  const { vendor, logout } = useVendorStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const notifQuery = useQuery({
    queryKey: ['vendor', 'notifications'],
    queryFn: () => vendorApi.notifications.listMine(),
    retry: false,
  });
  const unreadNotifs = Array.isArray(notifQuery.data?.data)
    ? (notifQuery.data.data as Array<{ isRead?: boolean }>).filter((n) => !n.isRead).length
    : 0;

  const navContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <div className="mb-6 flex items-center justify-between px-2">
          <SuperAppLogo subtitle="Vendor Portal" />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-stone-500 dark:text-stone-400 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="space-y-1">
          {LINKS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-gradient-to-r from-orange-600 to-rose-600 text-white shadow-sm'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-300 dark:hover:bg-[#241F29] dark:hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="flex-1">{label}</span>
              {to === '/notifications' && unreadNotifs > 0 && (
                <Badge variant="warning">{unreadNotifs}</Badge>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-[#EAE2D6] pt-4 dark:border-[#2B252E]">
        <div className="mb-3 flex items-center gap-2.5 px-2">
          <Avatar name={vendor.ownerName} size="sm" />
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-stone-900 dark:text-stone-50">
              {vendor.businessName}
            </div>
            <div className="truncate text-[11px] text-stone-500 dark:text-stone-400">
              {vendor.city}
            </div>
          </div>
        </div>
        <Button variant="outline" size="sm" className="w-full justify-start" onClick={logout}>
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-stone-900 transition-colors dark:bg-[#0D0B0E] dark:text-stone-100 lg:flex">
      <aside className="hidden w-64 shrink-0 border-r border-[#EAE2D6] bg-[#FFFDF9] dark:border-[#2B252E] dark:bg-[#171419] lg:block">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-72 border-r border-[#EAE2D6] bg-[#FFFDF9] dark:border-[#2B252E] dark:bg-[#171419]">
            {navContent}
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#EAE2D6] bg-[#FAF7F2]/95 px-4 backdrop-blur-md dark:border-[#2B252E] dark:bg-[#0D0B0E]/95 sm:px-6">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 lg:hidden"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="truncate text-sm font-bold text-stone-900 dark:text-stone-50">
              {vendor.businessName}
            </div>
            <Badge variant="success" className="hidden shrink-0 sm:inline-flex">
              Verified Merchant Preview
            </Badge>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <span className="hidden sm:inline text-xs font-medium text-stone-500 dark:text-stone-400">
              Sample Foundation Dashboard
            </span>
          </div>
        </header>

        <main className="mx-auto max-w-6xl p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
