import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bike,
  Car,
  CheckSquare,
  PhoneCall,
  ShieldAlert,
  Square,
  Wallet,
} from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button, Card } from '@superapp/ui';
import { useCustomerStore } from '@/store/useCustomerStore';

const RIDE_OPTIONS = [
  { id: 'bike', label: 'Bike', eta: '3 min', price: 49, icon: Bike },
  { id: 'auto', label: 'Auto', eta: '4 min', price: 85, icon: Car },
  { id: 'cab', label: 'Cab AC', eta: '5 min', price: 159, icon: Car },
] as const;

export function QuickUtilitiesBar() {
  const { expenses, todos, toggleTodo, selectedLocation, addBooking } = useCustomerStore();
  const [rideTier, setRideTier] = useState<(typeof RIDE_OPTIONS)[number]['id']>('cab');
  const [dropSpot, setDropSpot] = useState('MG Road Metro');
  const [rideBookedRef, setRideBookedRef] = useState<string | null>(null);

  const totalSpend = expenses.reduce((sum, e) => sum + e.amount, 0);
  const openTodos = todos.filter((t) => !t.completed);
  const selectedRide = RIDE_OPTIONS.find((r) => r.id === rideTier) ?? RIDE_OPTIONS[2];

  const handleBookQuickRide = () => {
    const created = addBooking({
      title: `${selectedRide.label} Ride: ${selectedLocation.area} → ${dropSpot}`,
      category: 'Mobility',
      vendor: 'City Fleet Partner (Preview)',
      scheduledFor: 'Instant Pickup (Demo)',
      status: 'Demo Ride Requested',
      amount: selectedRide.price,
    });
    setRideBookedRef(created.code);
    setTimeout(() => setRideBookedRef(null), 3500);
  };

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* 1. Express Ride Estimator Widget */}
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
              <Car className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold">Quick Ride Estimate</h3>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                From {selectedLocation.area}
              </p>
            </div>
          </div>
          <Link
            to="/categories/mobility"
            className="text-[11px] font-bold text-orange-600 hover:underline dark:text-orange-400"
          >
            More →
          </Link>
        </div>

        <div className="flex gap-1.5">
          {['MG Road Metro', 'Airport T1', 'ITPL Tech Park'].map((dest) => (
            <button
              key={dest}
              type="button"
              onClick={() => setDropSpot(dest)}
              className={`flex-1 truncate rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                dropSpot === dest
                  ? 'border-orange-500 bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300'
                  : 'border-[#EAE2D6] text-stone-600 dark:border-[#2B252E] dark:text-stone-300'
              }`}
            >
              {dest}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {RIDE_OPTIONS.map(({ id, label, price, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setRideTier(id)}
              className={`rounded-xl border p-2 text-center transition ${
                rideTier === id
                  ? 'border-orange-600 bg-orange-50/80 dark:border-orange-500 dark:bg-orange-500/15'
                  : 'border-[#EAE2D6] bg-[#FAF7F2] dark:border-[#2B252E] dark:bg-[#1E1A22]'
              }`}
            >
              <Icon className="mx-auto h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />
              <div className="mt-1 text-[11px] font-bold">{label}</div>
              <div className="text-xs font-extrabold text-stone-900 dark:text-stone-50">
                {formatCurrency(price)}
              </div>
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between pt-1">
          {rideBookedRef ? (
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Demo Ride {rideBookedRef} saved in Bookings!
            </span>
          ) : (
            <span className="text-[11px] text-stone-500 dark:text-stone-400">
              Sample fare to {dropSpot}
            </span>
          )}
          <Button size="sm" onClick={handleBookQuickRide}>
            Book {selectedRide.label}
          </Button>
        </div>
      </Card>

      {/* 2. Wallet, Expense & To-Do Live Snapshot */}
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
              <Wallet className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold">Expense &amp; Daily To-Do</h3>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                Spend: {formatCurrency(totalSpend)} • {openTodos.length} tasks left
              </p>
            </div>
          </div>
          <Link
            to="/categories/finance-tools"
            className="inline-flex items-center gap-0.5 text-[11px] font-bold text-orange-600 hover:underline dark:text-orange-400"
          >
            Open Hub <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        <div className="space-y-1.5">
          {todos.slice(0, 3).map((todo) => (
            <button
              key={todo.id}
              type="button"
              onClick={() => toggleTodo(todo.id)}
              className="flex w-full items-center justify-between rounded-xl border border-[#EAE2D6] bg-[#FAF7F2] px-3 py-1.5 text-left text-xs transition hover:border-orange-300 dark:border-[#2B252E] dark:bg-[#1E1A22]"
            >
              <span className="flex min-w-0 items-center gap-2">
                {todo.completed ? (
                  <CheckSquare className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Square className="h-3.5 w-3.5 shrink-0 text-stone-400" />
                )}
                <span className={`truncate ${todo.completed ? 'text-stone-400 line-through' : ''}`}>
                  {todo.text}
                </span>
              </span>
              <Badge variant="secondary">{todo.tag}</Badge>
            </button>
          ))}
        </div>
      </Card>

      {/* 3. Official Free Healthcare & Emergency Priority Card */}
      <Card className="flex flex-col justify-between border-rose-200/80 bg-gradient-to-br from-rose-50/90 via-[#FFFDF9] to-orange-50/50 p-4 dark:border-rose-500/30 dark:from-rose-950/35 dark:via-[#171419] dark:to-[#1E1418]">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white">
              <ShieldAlert className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-rose-950 dark:text-rose-100">
                Free Emergency Medical Aid
              </h3>
              <p className="mt-0.5 text-[11px] leading-snug text-rose-800 dark:text-rose-200/80">
                Official Government of India 24x7 emergency numbers — zero cost, direct call.
              </p>
            </div>
          </div>
          <Badge variant="danger">Priority</Badge>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <a href="tel:112">
              <Button variant="destructive" size="sm">
                <PhoneCall className="h-3.5 w-3.5" /> 112
              </Button>
            </a>
            <a href="tel:108">
              <Button variant="destructive" size="sm">
                <PhoneCall className="h-3.5 w-3.5" /> 108 Ambulance
              </Button>
            </a>
          </div>
          <Link
            to="/categories/healthcare"
            className="text-[11px] font-bold text-rose-700 hover:underline dark:text-rose-300"
          >
            Clinics &amp; Labs →
          </Link>
        </div>
      </Card>
    </section>
  );
}

