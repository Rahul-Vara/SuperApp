import { useMemo, useState } from 'react';
import { Clock, Minus, Plus, Zap } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Card } from '@superapp/ui';
import { QUICK_GROCERY_ITEMS } from '@/data/homeFeed';
import { useCustomerStore } from '@/store/useCustomerStore';
import { SmartImage } from '@/components/SmartImage';

export function QuickCommerceGrid() {
  const { cart, addToCart, updateCartQty } = useCustomerStore();
  const [productFilter, setProductFilter] = useState<
    'All' | 'Groceries' | 'Electronics' | 'Under ₹300'
  >('All');

  const filteredProducts = useMemo(() => {
    return QUICK_GROCERY_ITEMS.filter((item) => {
      if (productFilter === 'Groceries') return item.categorySlug === 'grocery';
      if (productFilter === 'Electronics') return item.categorySlug === 'shopping';
      if (productFilter === 'Under ₹300') return item.price < 300;
      return true;
    });
  }, [productFilter]);

  const getCartQty = (id: string) => cart.find((c) => c.id === id)?.quantity ?? 0;

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
            <Zap className="h-3.5 w-3.5 fill-emerald-500 text-emerald-600" />
            10–30 MIN QUICK COMMERCE &amp; TRENDING PRODUCTS
          </div>
          <h2 className="mt-1 font-display text-xl font-extrabold tracking-tight text-stone-900 dark:text-stone-50">
            Fresh Essentials &amp; Trending Tech
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {(['All', 'Groceries', 'Electronics', 'Under ₹300'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setProductFilter(tab)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                productFilter === tab
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                  : 'border-[#EAE2D6] bg-[#FFFDF9] text-stone-700 hover:border-emerald-300 dark:border-[#2B252E] dark:bg-[#171419] dark:text-stone-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {filteredProducts.map((product) => {
          const qty = getCartQty(product.id);
          return (
            <Card
              key={product.id}
              className="group flex flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-elevated dark:hover:border-emerald-500/40"
            >
              <div
                className={`relative aspect-square overflow-hidden bg-gradient-to-br ${product.accentBg}`}
              >
                <SmartImage
                  src={product.image}
                  alt={product.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <span className="absolute left-2.5 top-2.5 rounded-lg bg-gradient-to-r from-orange-600 to-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white shadow-sm">
                  {product.discountPercent}% OFF
                </span>
                <span className="absolute bottom-2 left-2.5 inline-flex items-center gap-1 rounded-full bg-[#FFFDF9]/95 px-2 py-0.5 text-[10px] font-bold text-stone-800 backdrop-blur-sm dark:bg-[#171419]/90 dark:text-stone-100">
                  <Clock className="h-2.5 w-2.5 text-emerald-600 dark:text-emerald-400" />{' '}
                  {product.etaMins} mins
                </span>
              </div>

              <div className="flex flex-1 flex-col justify-between p-3.5">
                <div>
                  <div className="text-[11px] font-semibold text-stone-400">{product.unit}</div>
                  <h3 className="mt-0.5 line-clamp-2 text-sm font-bold leading-snug text-stone-900 dark:text-stone-50">
                    {product.title}
                  </h3>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#EAE2D6] pt-2 dark:border-[#2B252E]">
                  <div>
                    <div className="text-sm font-extrabold text-stone-900 dark:text-stone-50">
                      {formatCurrency(product.price)}
                    </div>
                    <div className="text-[11px] text-stone-400 line-through">
                      {formatCurrency(product.mrp)}
                    </div>
                  </div>

                  {qty === 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        addToCart({
                          id: product.id,
                          title: product.title,
                          subtitle: product.subtitle,
                          price: product.price,
                          mrp: product.mrp,
                          unit: product.unit,
                          categorySlug: product.categorySlug,
                          image: product.image,
                        })
                      }
                      className="rounded-xl border border-emerald-600 bg-emerald-50 px-3.5 py-1.5 text-xs font-extrabold text-emerald-700 transition hover:bg-emerald-600 hover:text-white active:scale-95 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-600 dark:hover:text-white"
                    >
                      ADD
                    </button>
                  ) : (
                    <div className="inline-flex items-center rounded-xl bg-emerald-600 text-white shadow-sm">
                      <button
                        type="button"
                        onClick={() => updateCartQty(product.id, -1)}
                        aria-label={`Remove one ${product.title}`}
                        className="p-1.5 hover:bg-emerald-700 rounded-l-xl"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="px-2 text-xs font-bold">{qty}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(product.id, 1)}
                        aria-label={`Add one ${product.title}`}
                        className="p-1.5 hover:bg-emerald-700 rounded-r-xl"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}

