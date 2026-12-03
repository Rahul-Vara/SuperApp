import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { CalendarClock, CheckCircle2, MapPin, X } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button, Input } from '@superapp/ui';
import type { HomePreviewItem } from '@/data/homeFeed';
import { useCustomerStore } from '@/store/useCustomerStore';

export function QuickBookingModal({
  item,
  onClose,
}: {
  item: HomePreviewItem | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { selectedLocation, addBooking } = useCustomerStore();
  const [slot, setSlot] = useState('Today • 04:00 PM');
  const [address, setAddress] = useState(`${selectedLocation.area}, ${selectedLocation.city}`);
  const [confirmedCode, setConfirmedCode] = useState<string | null>(null);

  if (!item) return null;

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const created = addBooking({
      title: item.title,
      category: item.badge,
      vendor: item.locationLabel ?? 'SuperApp Verified Partner (Preview)',
      scheduledFor: slot,
      status: 'Demo Booking Scheduled',
      amount: item.price,
    });
    setConfirmedCode(created.code);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className="w-full max-w-md overflow-hidden rounded-3xl border border-[#EAE2D6] bg-[#FFFDF9] text-stone-900 shadow-2xl dark:border-[#2B252E] dark:bg-[#171419] dark:text-stone-100"
      >
        <div className="flex items-start justify-between border-b border-[#EAE2D6] p-5 dark:border-[#2B252E]">
          <div>
            <Badge>{item.badge}</Badge>
            <h2 className="mt-1.5 font-display text-lg font-extrabold">{item.title}</h2>
            <p className="text-xs text-stone-500 dark:text-stone-400">{item.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking modal"
            className="rounded-xl p-1.5 text-stone-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-[#241F29]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5">
          {confirmedCode ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 text-center space-y-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
              <div className="font-display text-base font-bold">Demo Booking Scheduled</div>
              <p className="text-xs text-stone-600 dark:text-stone-300">
                Reference <span className="font-mono font-bold">{confirmedCode}</span> for{' '}
                <strong>{slot}</strong>. No real charge was processed.
              </p>
              <div className="flex justify-center gap-2 pt-2">
                <Button
                  size="sm"
                  onClick={() => {
                    onClose();
                    navigate('/bookings');
                  }}
                >
                  View Bookings
                </Button>
                <Button size="sm" variant="outline" onClick={onClose}>
                  Close
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleConfirm} className="space-y-4">
              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-700 dark:text-stone-200">
                  <CalendarClock className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" />{' '}
                  Select Time Slot
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    'Instant / Next Available',
                    'Today • 04:00 PM',
                    'Tomorrow • 10:30 AM',
                    'Weekend • 11:00 AM',
                  ].map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setSlot(option)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                        slot === option
                          ? 'border-orange-600 bg-orange-50 text-orange-700 dark:border-orange-500/50 dark:bg-orange-500/15 dark:text-orange-300'
                          : 'border-[#EAE2D6] text-stone-700 hover:border-orange-300 dark:border-[#2B252E] dark:text-stone-200'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-700 dark:text-stone-200">
                  <MapPin className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" /> Service
                  Address
                </label>
                <Input value={address} onChange={(e) => setAddress(e.target.value)} />
              </div>

              <div className="flex items-center justify-between rounded-2xl bg-[#FAF7F2] px-4 py-3 text-xs dark:bg-[#1F1B24]">
                <span className="text-stone-600 dark:text-stone-300">Preview Estimate</span>
                <span className="font-display text-base font-extrabold">
                  {formatCurrency(item.price)}
                </span>
              </div>

              <Button type="submit" className="w-full h-11 rounded-2xl">
                Confirm Demo Booking
              </Button>
            </form>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
