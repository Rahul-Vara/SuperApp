import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Clock,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button } from '@superapp/ui';
import { useCartActions } from '@/hooks/useSuperAppQueries';
import { useCustomerStore } from '@/store/useCustomerStore';
import { SmartImage } from './SmartImage';

export function CartDrawer() {
  const navigate = useNavigate();
  const { cart, cartOpen, setCartOpen, selectedLocation } = useCustomerStore();
  const { isRealUser, isPending, changeQty, removeItem } = useCartActions();
  const [cartError, setCartError] = useState<string | null>(null);

  if (!cartOpen) return null;

  const itemCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const itemsTotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const mrpTotal = cart.reduce(
    (acc, item) => acc + (item.mrp ?? item.price) * item.quantity,
    0,
  );
  const handlingFee = itemsTotal > 0 ? 15 : 0;
  const grandTotal = Math.max(0, itemsTotal + handlingFee);

  const handleQty = async (id: string, delta: number) => {
    setCartError(null);
    try {
      await changeQty(id, delta);
    } catch (err) {
      setCartError(err instanceof Error ? err.message : 'Unable to update item quantity.');
    }
  };

  const handleRemove = async (id: string) => {
    setCartError(null);
    try {
      await removeItem(id);
    } catch (err) {
      setCartError(err instanceof Error ? err.message : 'Unable to remove item from cart.');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-[2px]"
    >
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        transition={{ type: 'spring', damping: 28, stiffness: 280 }}
        className="flex h-full w-full max-w-md flex-col bg-[#FFFDF9] text-stone-900 shadow-2xl dark:bg-[#141117] dark:text-stone-100"
      >
        <div className="flex items-center justify-between border-b border-[#EAE2D6] px-5 py-4 dark:border-[#2B252E]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
              <ShoppingBag className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold">
                Your Express Cart ({itemCount})
              </h2>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                {isRealUser ? 'Synced with PostgreSQL cart' : 'Sign in to sync & checkout'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close cart"
            className="rounded-xl p-1.5 text-stone-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-[#241F29]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {cartError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
            >
              {cartError}
            </div>
          )}

          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-stone-100 text-stone-400 dark:bg-[#241F29]">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <h3 className="mt-4 font-display text-base font-bold">Your cart is empty</h3>
              <p className="mt-1 max-w-xs text-xs text-stone-500 dark:text-stone-400">
                Browse verified marketplace products to add items with live stock checks.
              </p>
              <Button
                className="mt-5"
                size="sm"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/products');
                }}
              >
                Browse Products
              </Button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between rounded-2xl border border-emerald-200/80 bg-emerald-50/60 px-4 py-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                <div className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <div>
                    <div className="text-xs font-bold">Express Dispatch Available</div>
                    <div className="flex items-center gap-1 text-[11px] text-stone-600 dark:text-stone-300">
                      <MapPin className="h-3 w-3" /> {selectedLocation.area},{' '}
                      {selectedLocation.city}
                    </div>
                  </div>
                </div>
                <Badge variant="success">Live</Badge>
              </div>

              <div className="space-y-3">
                {cart.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 rounded-2xl border border-[#EAE2D6] bg-[#FAF7F2] p-3 dark:border-[#2B252E] dark:bg-[#1C1821]"
                  >
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-stone-200 dark:bg-[#241F29]">
                      <SmartImage src={item.image} alt={item.title} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold">{item.title}</div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400">
                        {item.unit}
                        {item.vendorName ? ` • ${item.vendorName}` : ''}
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <span className="text-xs font-bold">
                          {formatCurrency(item.price * item.quantity)}
                        </span>
                        {item.mrp && item.mrp > item.price && (
                          <span className="text-[11px] text-stone-400 line-through">
                            {formatCurrency(item.mrp * item.quantity)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5">
                      <div className="inline-flex items-center rounded-xl bg-emerald-600 text-white">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => void handleQty(item.id, -1)}
                          aria-label={`Decrease ${item.title}`}
                          className="p-1.5 hover:bg-emerald-700 rounded-l-xl"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-2 text-xs font-bold">{item.quantity}</span>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => void handleQty(item.id, 1)}
                          aria-label={`Increase ${item.title}`}
                          className="p-1.5 hover:bg-emerald-700 rounded-r-xl"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => void handleRemove(item.id)}
                        className="inline-flex items-center gap-1 text-[10px] text-stone-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-3 w-3" /> Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-2xl border border-[#EAE2D6] bg-[#FAF7F2] p-4 space-y-2 text-xs dark:border-[#2B252E] dark:bg-[#1C1821]">
                <div className="font-bold">Bill Summary</div>
                <div className="flex justify-between text-stone-600 dark:text-stone-300">
                  <span>Items Total</span>
                  <span>
                    {mrpTotal > itemsTotal && (
                      <span className="mr-1.5 text-stone-400 line-through">
                        {formatCurrency(mrpTotal)}
                      </span>
                    )}
                    <strong className="text-stone-900 dark:text-white">
                      {formatCurrency(itemsTotal)}
                    </strong>
                  </span>
                </div>
                <div className="flex justify-between text-stone-600 dark:text-stone-300">
                  <span>Partner Delivery Fee</span>
                  <span>{formatCurrency(handlingFee)}</span>
                </div>
                <div className="flex justify-between border-t border-[#EAE2D6] pt-2 text-sm font-extrabold dark:border-[#2B252E]">
                  <span>Subtotal + Delivery</span>
                  <span>{formatCurrency(grandTotal)}</span>
                </div>
              </div>
            </>
          )}
        </div>

        {cart.length > 0 && (
          <div className="grid grid-cols-2 gap-2 border-t border-[#EAE2D6] bg-[#FFFDF9] p-4 dark:border-[#2B252E] dark:bg-[#171419]">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setCartOpen(false);
                navigate('/cart');
              }}
            >
              Open Cart &amp; Coupons
            </Button>
            <Button
              type="button"
              onClick={() => {
                setCartOpen(false);
                navigate('/checkout');
              }}
            >
              Proceed to Checkout
            </Button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
