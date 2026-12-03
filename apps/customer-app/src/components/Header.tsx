import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  Clock,
  MapPin,
  Search,
  ShoppingBag,
} from 'lucide-react';
import { SUPPORTED_LOCATIONS } from '@superapp/config';
import { Avatar, Button, SuperAppLogo, ThemeToggle } from '@superapp/ui';
import { useCustomerStore } from '@/store/useCustomerStore';

export function Header() {
  const navigate = useNavigate();
  const {
    currentUser,
    selectedLocation,
    setLocation,
    notifications,
    markAllNotificationsRead,
    cart,
    setCartOpen,
  } = useCustomerStore();

  const [locOpen, setLocOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [headerQuery, setHeaderQuery] = useState('');

  const unreadCount = notifications.filter((n) => !n.read).length;
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleHeaderSearch = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`/search?q=${encodeURIComponent(headerQuery)}`);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#EAE2D6] bg-[#FAF7F2]/95 backdrop-blur-md dark:border-[#2B252E] dark:bg-[#0D0B0E]/95">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-1 px-2 sm:gap-3 sm:px-6">
        <div className="flex shrink-0 items-center gap-1 sm:gap-3">
          <Link to="/" className="shrink-0">
            <SuperAppLogo subtitle="Everything in One Place" hideSubtitleOnMobile />
          </Link>

          {/* Location Selector */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                setLocOpen((prev) => !prev);
                setNotifOpen(false);
              }}
              className="flex shrink-0 items-center gap-1 overflow-hidden rounded-xl sm:rounded-2xl border border-[#EAE2D6] bg-[#FFFDF9] px-1.5 py-1 text-left transition hover:border-orange-300 dark:border-[#2B252E] dark:bg-[#171419] dark:hover:border-orange-500/40 sm:gap-2 sm:px-3 sm:py-1.5"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0 text-orange-600 dark:text-orange-400 sm:h-4 sm:w-4" />
              <div className="hidden sm:block shrink-0 leading-tight">
                <div className="flex items-center gap-1 whitespace-nowrap text-[11px] font-extrabold text-emerald-700 dark:text-emerald-400">
                  <Clock className="h-3 w-3 shrink-0" /> Express 12 mins
                </div>
                <div className="max-w-[140px] truncate whitespace-nowrap text-xs font-bold text-stone-900 dark:text-stone-100">
                  {selectedLocation.area}, {selectedLocation.city}
                </div>
              </div>
              <span className="max-w-[50px] truncate whitespace-nowrap text-[11px] font-bold text-stone-800 dark:text-stone-100 sm:hidden">
                {selectedLocation.city}
              </span>
              <ChevronDown className="h-3 w-3 shrink-0 text-stone-400 sm:h-3.5 sm:w-3.5" />
            </button>

            {locOpen && (
              <div className="fixed left-4 right-4 top-16 max-h-80 overflow-y-auto rounded-2xl border border-[#EAE2D6] bg-[#FFFDF9] p-2 shadow-elevated z-50 dark:border-[#2B252E] dark:bg-[#171419] sm:absolute sm:left-0 sm:right-auto sm:top-auto sm:mt-2 sm:w-72">
                <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                  Choose Delivery &amp; Service City
                </div>
                {SUPPORTED_LOCATIONS.map((loc) => (
                  <button
                    key={loc.id}
                    type="button"
                    onClick={() => {
                      setLocation(loc.id);
                      setLocOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${
                      selectedLocation.id === loc.id
                        ? 'bg-orange-50 font-semibold text-orange-700 dark:bg-orange-500/15 dark:text-orange-300'
                        : 'text-stone-700 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-[#241F29]'
                    }`}
                  >
                    <div>
                      <div className="font-semibold">{loc.city}</div>
                      <div className="text-xs text-stone-500 dark:text-stone-400">{loc.area}</div>
                    </div>
                    <span className="text-[11px] text-stone-400">{loc.state}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Inline Search */}
        <form
          onSubmit={handleHeaderSearch}
          className="hidden lg:flex flex-1 min-w-[160px] max-w-xs 2xl:max-w-md items-center gap-2 rounded-2xl border border-[#EAE2D6] bg-[#FFFDF9] px-3 py-1.5 transition focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/15 dark:border-[#2B252E] dark:bg-[#171419]"
        >
          <Search className="h-4 w-4 shrink-0 text-orange-500" />
          <input
            type="search"
            value={headerQuery}
            onChange={(e) => setHeaderQuery(e.target.value)}
            placeholder="Search anything: Taxi, Food, Healthcare..."
            aria-label="Header Search"
            className="w-full min-w-0 bg-transparent text-xs text-stone-900 placeholder:text-stone-400 focus:outline-none dark:text-stone-100 dark:placeholder:text-stone-500"
          />
        </form>

        {/* Desktop Nav Links */}
        <nav className="hidden xl:flex shrink-0 items-center gap-0.5 text-[13px] font-medium text-stone-600 dark:text-stone-300">
          <Link
            to="/"
            className="rounded-xl px-2 py-1.5 hover:bg-stone-200/60 hover:text-stone-900 dark:hover:bg-[#241F29] dark:hover:text-white"
          >
            Home
          </Link>
          <Link
            to="/products"
            className="rounded-xl px-2 py-1.5 hover:bg-stone-200/60 hover:text-stone-900 dark:hover:bg-[#241F29] dark:hover:text-white"
          >
            Products
          </Link>
          <Link
            to="/services"
            className="rounded-xl px-2 py-1.5 hover:bg-stone-200/60 hover:text-stone-900 dark:hover:bg-[#241F29] dark:hover:text-white"
          >
            Services
          </Link>
          <Link
            to="/categories"
            className="rounded-xl px-2 py-1.5 hover:bg-stone-200/60 hover:text-stone-900 dark:hover:bg-[#241F29] dark:hover:text-white"
          >
            Categories
          </Link>
          <Link
            to="/orders"
            className="rounded-xl px-2 py-1.5 hover:bg-stone-200/60 hover:text-stone-900 dark:hover:bg-[#241F29] dark:hover:text-white"
          >
            Orders
          </Link>
          <Link
            to="/bookings"
            className="rounded-xl px-2 py-1.5 hover:bg-stone-200/60 hover:text-stone-900 dark:hover:bg-[#241F29] dark:hover:text-white"
          >
            Bookings
          </Link>
          <Link
            to="/wallet"
            className="rounded-xl px-2 py-1.5 hover:bg-stone-200/60 hover:text-stone-900 dark:hover:bg-[#241F29] dark:hover:text-white"
          >
            Wallet
          </Link>
          <Link
            to="/membership"
            className="rounded-xl px-2 py-1.5 font-semibold text-orange-600 hover:bg-orange-50 dark:text-orange-400 dark:hover:bg-orange-500/10"
          >
            Plus
          </Link>
        </nav>

        {/* Right Actions: ThemeToggle, Search tablet, Cart, Notifications, Profile */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <ThemeToggle compact className="h-8 w-8 sm:h-9 sm:w-9 2xl:hidden" />
          <ThemeToggle className="hidden 2xl:inline-flex" />

          <Button
            variant="outline"
            size="icon"
            aria-label="Open Universal Search"
            onClick={() => navigate('/search')}
            className="hidden rounded-xl sm:inline-flex lg:hidden"
          >
            <Search className="h-4 w-4" />
          </Button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label="Open Cart"
            className={`relative inline-flex h-8 min-w-8 sm:h-9 items-center justify-center gap-1.5 rounded-xl border px-1.5 sm:px-3 text-xs font-bold transition ${
              cartCount > 0
                ? 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                : 'border-[#EAE2D6] bg-[#FFFDF9] text-stone-700 hover:border-orange-300 dark:border-[#2B252E] dark:bg-[#171419] dark:text-stone-200'
            }`}
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">Cart</span>
            {cartCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white/20 px-1 text-[11px] font-extrabold">
                {cartCount}
              </span>
            )}
          </button>

          <div className="relative">
            <Button
              variant="outline"
              size="icon"
              aria-label="Notifications"
              onClick={() => {
                setNotifOpen((prev) => !prev);
                setLocOpen(false);
              }}
              className="relative h-8 w-8 rounded-xl sm:h-9 sm:w-9"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </Button>

            {notifOpen && (
              <div className="fixed left-4 right-4 top-16 max-h-[75vh] overflow-y-auto rounded-2xl border border-[#EAE2D6] bg-[#FFFDF9] p-3 shadow-elevated z-50 dark:border-[#2B252E] dark:bg-[#171419] sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80">
                <div className="mb-2 flex items-center justify-between px-1">
                  <span className="text-sm font-bold text-stone-900 dark:text-stone-50">
                    Notifications
                  </span>
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-xs font-semibold text-orange-600 hover:underline dark:text-orange-400"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="space-y-2">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`rounded-xl border p-2.5 text-xs ${
                        n.read
                          ? 'border-stone-200/60 bg-stone-50 text-stone-600 dark:border-[#2B252E] dark:bg-[#1E1A22] dark:text-stone-300'
                          : 'border-orange-200 bg-orange-50/70 text-stone-800 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-stone-100'
                      }`}
                    >
                      <div className="flex items-center justify-between font-semibold">
                        <span>{n.title}</span>
                        <span className="text-[10px] text-stone-400">{n.timeAgo}</span>
                      </div>
                      <p className="mt-1 text-stone-600 dark:text-stone-300">{n.body}</p>
                    </div>
                  ))}
                </div>
                <Link
                  to="/notifications"
                  onClick={() => setNotifOpen(false)}
                  className="mt-3 block rounded-xl bg-stone-100 py-2 text-center text-xs font-bold text-stone-700 hover:bg-orange-50 hover:text-orange-700 dark:bg-[#241E29] dark:text-stone-200"
                >
                  Open Notifications Center →
                </Link>
              </div>
            )}
          </div>

          <Link
            to="/profile"
            className="flex items-center gap-2 rounded-xl border border-[#EAE2D6] bg-[#FFFDF9] p-0.5 sm:p-1 sm:pr-2.5 transition hover:border-orange-300 dark:border-[#2B252E] dark:bg-[#171419] dark:hover:border-orange-500/40"
            aria-label="User Profile"
          >
            <Avatar
              name={currentUser?.name ?? 'Aarav Sharma'}
              size="sm"
              className="h-7 w-7 text-[11px] sm:h-8 sm:w-8 sm:text-xs"
            />
            <span className="hidden sm:inline text-xs font-semibold text-stone-800 dark:text-stone-100">
              {currentUser?.name.split(' ')[0] ?? 'Aarav'}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}
