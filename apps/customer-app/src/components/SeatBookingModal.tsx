import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Calendar, CheckCircle2, MapPin, Ticket, X } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button } from '@superapp/ui';
import type { EntertainmentEventItem } from '@/data/homeFeed';
import { useCustomerStore } from '@/store/useCustomerStore';

const ROWS = [
  { row: 'A', tier: 'Platinum', price: 380 },
  { row: 'B', tier: 'Platinum', price: 380 },
  { row: 'C', tier: 'Gold', price: 260 },
  { row: 'D', tier: 'Gold', price: 260 },
  { row: 'E', tier: 'Silver', price: 180 },
] as const;

const COLS = [1, 2, 3, 4, 5, 6, 7, 8];
const OCCUPIED_SEATS = new Set(['A4', 'A5', 'B3', 'C6', 'C7', 'D4']);

export function SeatBookingModal({
  eventItem,
  onClose,
}: {
  eventItem: EntertainmentEventItem | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { addBooking } = useCustomerStore();
  const [selectedDate, setSelectedDate] = useState('Today');
  const [selectedTime, setSelectedTime] = useState(eventItem?.showtimes[0] ?? '06:30 PM');
  const [selectedSeats, setSelectedSeats] = useState<string[]>(['C4', 'C5']);
  const [confirmedRef, setConfirmedRef] = useState<string | null>(null);

  if (!eventItem) return null;

  const toggleSeat = (seatId: string) => {
    if (OCCUPIED_SEATS.has(seatId)) return;
    setSelectedSeats((prev) =>
      prev.includes(seatId) ? prev.filter((s) => s !== seatId) : [...prev, seatId],
    );
  };

  const seatPrice = (seatId: string) => {
    const row = ROWS.find((r) => r.row === seatId[0]);
    return row ? row.price : eventItem.priceFrom;
  };

  const totalPrice = selectedSeats.reduce((sum, s) => sum + seatPrice(s), 0);

  const handleConfirm = () => {
    if (selectedSeats.length === 0) return;
    const created = addBooking({
      title: `${eventItem.title} (${selectedSeats.join(', ')})`,
      category: 'Entertainment & Events',
      vendor: eventItem.venue,
      scheduledFor: `${selectedDate} • ${selectedTime}`,
      status: 'Demo Tickets Reserved',
      amount: totalPrice,
    });
    setConfirmedRef(created.code);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-[#EAE2D6] bg-[#FFFDF9] text-stone-900 shadow-2xl dark:border-[#2B252E] dark:bg-[#171419] dark:text-stone-100"
      >
        <div className="flex items-start justify-between border-b border-[#EAE2D6] p-5 dark:border-[#2B252E]">
          <div>
            <div className="flex items-center gap-2">
              <Badge>{eventItem.type}</Badge>
              <span className="text-xs font-medium text-stone-500 dark:text-stone-400">
                {eventItem.format}
              </span>
            </div>
            <h2 className="mt-1.5 font-display text-lg font-extrabold">{eventItem.title}</h2>
            <p className="flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400">
              <MapPin className="h-3.5 w-3.5 text-rose-500" /> {eventItem.venue}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close seat selector"
            className="rounded-xl p-1.5 text-stone-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-[#241F29]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {confirmedRef ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 text-center space-y-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600 dark:text-emerald-400" />
              <div className="font-display text-lg font-bold">Demo Seats Reserved!</div>
              <p className="text-xs text-stone-600 dark:text-stone-300">
                Tickets for seats <strong>{selectedSeats.join(', ')}</strong> ({selectedDate},{' '}
                {selectedTime}) saved under ref{' '}
                <span className="font-mono font-bold">{confirmedRef}</span>.
              </p>
              <div className="flex justify-center gap-2 pt-2">
                <Button
                  size="sm"
                  onClick={() => {
                    onClose();
                    navigate('/bookings');
                  }}
                >
                  Open Bookings
                </Button>
                <Button size="sm" variant="outline" onClick={onClose}>
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-stone-700 dark:text-stone-200">
                  <Calendar className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" /> Date
                  &amp; Showtime
                </div>
                <div className="flex flex-wrap gap-2">
                  {['Today', 'Tomorrow', 'Weekend'].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setSelectedDate(d)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        selectedDate === d
                          ? 'border-orange-600 bg-orange-600 text-white'
                          : 'border-[#EAE2D6] bg-[#FAF7F2] text-stone-700 hover:border-orange-300 dark:border-[#2B252E] dark:bg-[#1F1B24] dark:text-stone-200'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  {eventItem.showtimes.map((time) => (
                    <button
                      key={time}
                      type="button"
                      onClick={() => setSelectedTime(time)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                        selectedTime === time
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : 'border-[#EAE2D6] bg-[#FAF7F2] text-stone-700 hover:border-emerald-300 dark:border-[#2B252E] dark:bg-[#1F1B24] dark:text-stone-200'
                      }`}
                    >
                      {time}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-[#EAE2D6] bg-[#FAF7F2] p-4 dark:border-[#2B252E] dark:bg-[#110E14]">
                <div className="mx-auto mb-4 w-3/4 rounded-b-full border-t-4 border-orange-500 pt-1.5 text-center text-[10px] font-bold uppercase tracking-widest text-stone-400">
                  Screen / Stage This Way
                </div>

                <div className="space-y-2">
                  {ROWS.map(({ row, tier, price }) => (
                    <div key={row} className="flex items-center justify-between gap-2">
                      <span className="w-16 text-[10px] font-semibold text-stone-500 dark:text-stone-400">
                        {row} • {tier}
                      </span>
                      <div className="flex flex-1 justify-center gap-1.5">
                        {COLS.map((col) => {
                          const seatId = `${row}${col}`;
                          const occupied = OCCUPIED_SEATS.has(seatId);
                          const selected = selectedSeats.includes(seatId);
                          return (
                            <button
                              key={seatId}
                              type="button"
                              disabled={occupied}
                              onClick={() => toggleSeat(seatId)}
                              title={`${seatId} • ${formatCurrency(price)}`}
                              className={`h-7 w-7 rounded-lg text-[10px] font-bold transition ${
                                occupied
                                  ? 'cursor-not-allowed bg-stone-200 text-stone-400 dark:bg-[#241F29] dark:text-stone-600'
                                  : selected
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'border border-emerald-400/70 bg-[#FFFDF9] text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500/40 dark:bg-[#1E1A22] dark:text-emerald-300'
                              }`}
                            >
                              {col}
                            </button>
                          );
                        })}
                      </div>
                      <span className="w-12 text-right text-[10px] font-semibold text-stone-600 dark:text-stone-300">
                        {formatCurrency(price)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex justify-center gap-4 text-[11px] text-stone-500 dark:text-stone-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded border border-emerald-500 bg-[#FFFDF9] dark:bg-[#1E1A22]" />{' '}
                    Available
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded bg-emerald-600" /> Selected
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded bg-stone-200 dark:bg-[#241F29]" /> Filled
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
                <div>
                  <div className="text-xs text-stone-500 dark:text-stone-400">
                    {selectedSeats.length > 0
                      ? `Seats: ${selectedSeats.join(', ')}`
                      : 'Select at least 1 seat'}
                  </div>
                  <div className="font-display text-lg font-extrabold">
                    {formatCurrency(totalPrice)}
                  </div>
                </div>
                <Button disabled={selectedSeats.length === 0} onClick={handleConfirm}>
                  <Ticket className="h-4 w-4" /> Reserve Demo Seats
                </Button>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
