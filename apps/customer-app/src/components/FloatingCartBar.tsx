import { ArrowRight, ShoppingBag } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { useCustomerStore } from '@/store/useCustomerStore';

export function FloatingCartBar() {
  const { cart, setCartOpen } = useCustomerStore();

  if (cart.length === 0) return null;

  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const totalAmount = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div className="fixed bottom-20 left-4 right-20 z-30 lg:bottom-6 lg:left-6 lg:right-auto">
      <button
        type="button"
        onClick={() => setCartOpen(true)}
        className="flex w-full max-w-sm items-center justify-between gap-4 rounded-2xl bg-emerald-600 px-4 py-3 text-white shadow-elevated transition hover:bg-emerald-700 active:scale-[0.99]"
      >
        <div className="flex items-center gap-2.5 text-left">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
            <ShoppingBag className="h-4 w-4" />
          </div>
          <div>
            <div className="text-xs font-bold">
              {totalItems} {totalItems === 1 ? 'item' : 'items'} • {formatCurrency(totalAmount)}
            </div>
            <div className="text-[10px] text-emerald-100">Express cart ready</div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-bold">
          View Cart <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </button>
    </div>
  );
}

