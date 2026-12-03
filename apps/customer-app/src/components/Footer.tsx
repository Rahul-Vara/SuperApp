import { Link } from 'react-router-dom';
import { PhoneCall, ShieldCheck } from 'lucide-react';
import { SuperAppLogo } from '@superapp/ui';

export function Footer() {
  return (
    <footer className="mt-14 border-t border-[#EAE2D6] bg-[#FFFDF9] dark:border-[#2B252E] dark:bg-[#141117]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <SuperAppLogo subtitle="Modular Hybrid Super Platform" />
            <p className="text-xs leading-relaxed text-stone-500 dark:text-stone-400">
              Uniting mobility, quick commerce, dining, entertainment, healthcare, education,
              travel, automotive, agriculture, and smart personal tools in one architecture.
            </p>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-display text-sm font-bold text-stone-900 dark:text-stone-50">
              Ecosystems
            </div>
            <ul className="space-y-1.5 text-stone-600 dark:text-stone-400">
              <li>
                <Link to="/categories/healthcare" className="hover:text-orange-600 dark:hover:text-orange-400">
                  Healthcare &amp; 108/112 Priority
                </Link>
              </li>
              <li>
                <Link to="/categories/education" className="hover:text-orange-600 dark:hover:text-orange-400">
                  Education &amp; Job Training
                </Link>
              </li>
              <li>
                <Link to="/categories/travel" className="hover:text-orange-600 dark:hover:text-orange-400">
                  Travel, Stays &amp; Tours
                </Link>
              </li>
              <li>
                <Link to="/categories/automotive" className="hover:text-orange-600 dark:hover:text-orange-400">
                  Automotive &amp; Roadside Help
                </Link>
              </li>
              <li>
                <Link to="/categories/agriculture" className="hover:text-orange-600 dark:hover:text-orange-400">
                  Agriculture &amp; Farm Hub
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="font-display text-sm font-bold text-stone-900 dark:text-stone-50">
              Customer Hub &amp; Portals
            </div>
            <ul className="space-y-1.5 text-stone-600 dark:text-stone-400">
              <li>
                <Link to="/wallet" className="hover:text-orange-600 dark:hover:text-orange-400">
                  Wallet UPI, Expense &amp; Ledger
                </Link>
              </li>
              <li>
                <Link to="/membership" className="hover:text-orange-600 dark:hover:text-orange-400">
                  SuperApp Plus Membership
                </Link>
              </li>
              <li>
                <Link to="/orders" className="hover:text-orange-600 dark:hover:text-orange-400">
                  Orders &amp; Service Bookings
                </Link>
              </li>
              <li>
                <Link to="/tracking" className="hover:text-orange-600 dark:hover:text-orange-400">
                  Live Dispatch Tracking
                </Link>
              </li>
              <li>
                <Link to="/social" className="hover:text-orange-600 dark:hover:text-orange-400">
                  Community Social Feed
                </Link>
              </li>
              <li>
                <Link to="/chat" className="hover:text-orange-600 dark:hover:text-orange-400">
                  AI &amp; Care Concierge
                </Link>
              </li>
              <li>
                <Link to="/settings" className="hover:text-orange-600 dark:hover:text-orange-400">
                  Settings, Wishlist &amp; Addresses
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 text-xs">
            <div className="font-display text-sm font-bold text-stone-900 dark:text-stone-50">
              Safety &amp; Transparency
            </div>
            <div className="rounded-2xl border border-rose-200/80 bg-rose-50/70 p-3 text-rose-900 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
              <div className="flex items-center gap-1.5 font-bold">
                <PhoneCall className="h-3.5 w-3.5" /> Free Official Helplines
              </div>
              <p className="mt-1 text-[11px]">
                Dial <strong>112</strong> (Emergency) or <strong>108</strong> (Free Govt Ambulance)
                for immediate medical assistance.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Interactive Foundation Preview • No real payments charged.
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-2 border-t border-[#EAE2D6] pt-6 text-[11px] text-stone-500 dark:border-[#2B252E] dark:text-stone-400 sm:flex-row">
          <span>© 2026 SuperApp Modular Hybrid Platform</span>
          <span>Original UI Design • Built with React, TypeScript &amp; Tailwind CSS</span>
        </div>
      </div>
    </footer>
  );
}

