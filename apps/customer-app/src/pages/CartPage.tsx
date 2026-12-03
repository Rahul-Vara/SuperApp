import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Sparkles, Tag, Trash2 } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button, Card, Input } from '@superapp/ui';
import { SmartImage } from '@/components/SmartImage';
import {
  useCartActions,
  useCouponsQuery,
  useProductsQuery,
  useValidateCouponMutation,
} from '@/hooks/useSuperAppQueries';
import { useCustomerStore } from '@/store/useCustomerStore';

export function CartPage() {
  const navigate = useNavigate();
  const { cart } = useCustomerStore();
  const { isRealUser, isPending, addProduct, changeQty, removeItem, clearBasket } = useCartActions();
  const { data: couponsResponse } = useCouponsQuery();
  const { data: productsResponse } = useProductsQuery();
  const validateCoupon = useValidateCouponMutation();

  const [couponCode, setCouponCode] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<{
    code: string;
    amount: number;
    title?: string;
  } | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [cartError, setCartError] = useState<string | null>(null);

  const itemsTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const mrpTotal = cart.reduce((sum, item) => sum + (item.mrp ?? item.price) * item.quantity, 0);
  const deliveryFee = itemsTotal > 0 ? 15 : 0;
  const discount = appliedDiscount ? Math.min(appliedDiscount.amount, itemsTotal) : 0;
  const grandTotal = Math.max(0, itemsTotal + deliveryFee - discount);

  const couponsList = Array.isArray(couponsResponse?.data) ? couponsResponse.data : [];
  const quickProducts = Array.isArray(productsResponse?.data)
    ? (productsResponse.data as Array<{
        id: string;
        name: string;
        description?: string | null;
        price: number;
        mrp?: number | null;
        unit: string;
        stock: number;
        vendorId?: string;
        vendor?: { businessName?: string } | null;
        category?: { slug?: string } | null;
      }>)
        .filter((p) => Boolean(p.vendorId) && p.stock > 0)
        .slice(0, 3)
    : [];

  const handleQty = async (id: string, delta: number) => {
    setCartError(null);
    try {
      await changeQty(id, delta);
    } catch (err) {
      setCartError(err instanceof Error ? err.message : 'Unable to update cart quantity.');
    }
  };

  const handleRemove = async (id: string) => {
    setCartError(null);
    try {
      await removeItem(id);
    } catch (err) {
      setCartError(err instanceof Error ? err.message : 'Unable to remove item.');
    }
  };

  const handleClear = async () => {
    setCartError(null);
    try {
      await clearBasket();
    } catch (err) {
      setCartError(err instanceof Error ? err.message : 'Unable to clear cart.');
    }
  };

  const handleValidateCoupon = async (codeToCheck: string) => {
    const clean = codeToCheck.trim().toUpperCase();
    if (!clean) return;
    setCouponFeedback(null);

    try {
      const res = await validateCoupon.mutateAsync({ code: clean, subtotal: itemsTotal });
      if (res.data.valid) {
        setAppliedDiscount({
          code: res.data.code,
          amount: res.data.discountAmount,
          title: res.data.title,
        });
        setCouponCode(res.data.code);
        setCouponFeedback({
          ok: true,
          message: `Applied ${res.data.code} (-${formatCurrency(res.data.discountAmount)}).`,
        });
      } else {
        setAppliedDiscount(null);
        setCouponFeedback({
          ok: false,
          message: res.data.reason ?? 'Coupon cannot be applied to this basket.',
        });
      }
    } catch (err) {
      setAppliedDiscount(null);
      setCouponFeedback({
        ok: false,
        message: err instanceof Error ? err.message : 'Unable to validate coupon against API.',
      });
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
            Shopping Basket
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            {isRealUser
              ? 'Synced with /api/v1/orders/cart. Stock caps and coupon rules are enforced live.'
              : 'Sign in to sync your persistent database cart and place verified orders.'}
          </p>
        </div>
        {cart.length > 0 && (
          <Button variant="outline" size="sm" disabled={isPending} onClick={() => void handleClear()}>
            <Trash2 className="h-3.5 w-3.5" /> Clear Cart
          </Button>
        )}
      </div>

      {cartError && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
        >
          {cartError}
        </div>
      )}

      {cart.length === 0 ? (
        <div className="space-y-6">
          <Card className="p-10 text-center space-y-3">
            <ShoppingBag className="mx-auto h-10 w-10 text-stone-400" />
            <h2 className="font-display text-lg font-bold">Your basket is empty</h2>
            <p className="mx-auto max-w-md text-xs text-stone-500 dark:text-stone-400">
              Explore live verified products or add top essentials directly below.
            </p>
            <div className="flex justify-center gap-2 pt-2">
              <Button onClick={() => navigate('/products')}>Browse All Products</Button>
              <Button variant="outline" onClick={() => navigate('/services')}>
                Browse Services
              </Button>
            </div>
          </Card>

          {quickProducts.length > 0 && (
            <div>
              <h3 className="mb-3 font-display text-base font-bold">
                Quick Add Verified Products
              </h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {quickProducts.map((item) => (
                  <Card key={item.id} className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">{item.name}</div>
                      <div className="text-xs text-stone-500 dark:text-stone-400">
                        {item.unit} • {formatCurrency(item.price)} • Stock: {item.stock}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      disabled={isPending}
                      onClick={() => {
                        setCartError(null);
                        void addProduct({
                          id: item.id,
                          name: item.name,
                          description: item.description,
                          price: item.price,
                          mrp: item.mrp,
                          unit: item.unit,
                          stock: item.stock,
                          vendorId: item.vendorId,
                          vendorName: item.vendor?.businessName,
                          categorySlug: item.category?.slug ?? 'marketplace',
                        }).catch((err) => {
                          setCartError(
                            err instanceof Error ? err.message : 'Unable to add item to cart.',
                          );
                        });
                      }}
                    >
                      + Add
                    </Button>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            {cart.map((item) => (
              <Card key={item.id} className="flex items-center gap-4 p-4">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-stone-100 dark:bg-[#241F29]">
                  <SmartImage src={item.image} alt={item.title} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="secondary">{item.categorySlug}</Badge>
                    {item.vendorName && <Badge variant="outline">{item.vendorName}</Badge>}
                  </div>
                  <div className="mt-1 truncate font-display text-sm font-bold">{item.title}</div>
                  <div className="text-xs text-stone-500 dark:text-stone-400">
                    {item.unit}
                    {item.stock !== undefined ? ` • Available stock: ${item.stock}` : ''}
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-sm font-extrabold">
                    <span>{formatCurrency(item.price)}</span>
                    {item.mrp && item.mrp > item.price && (
                      <span className="text-xs font-normal text-stone-400 line-through">
                        {formatCurrency(item.mrp)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center rounded-xl border border-[#EAE2D6] dark:border-[#2B252E]">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => void handleQty(item.id, -1)}
                      aria-label={`Decrease ${item.title}`}
                      className="p-2 hover:bg-stone-100 dark:hover:bg-[#241F29]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-7 text-center text-xs font-bold">{item.quantity}</span>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => void handleQty(item.id, 1)}
                      aria-label={`Increase ${item.title}`}
                      className="p-2 hover:bg-stone-100 dark:hover:bg-[#241F29]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => void handleRemove(item.id)}
                    aria-label={`Remove ${item.title}`}
                    className="rounded-xl p-2 text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </Card>
            ))}
          </div>

          <div className="space-y-4">
            <Card className="p-5 space-y-4">
              <div className="flex items-center gap-2 font-display text-base font-bold">
                <Tag className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                Apply Coupon
              </div>
              <div className="flex gap-2">
                <Input
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="WELCOME15 / FRESH50"
                  className="uppercase"
                />
                <Button
                  variant="outline"
                  onClick={() => void handleValidateCoupon(couponCode)}
                  disabled={validateCoupon.isPending}
                >
                  Apply
                </Button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {couponsList.map((c) => {
                  const code = (c as { code: string }).code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => void handleValidateCoupon(code)}
                      className="rounded-full border border-[#EAE2D6] px-2.5 py-1 text-[11px] font-bold hover:border-orange-400 dark:border-[#2B252E]"
                    >
                      {code}
                    </button>
                  );
                })}
              </div>
              {couponFeedback && (
                <p
                  className={`text-xs font-medium ${
                    couponFeedback.ok
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {couponFeedback.message}
                </p>
              )}
            </Card>

            <Card className="p-5 space-y-3">
              <h2 className="font-display text-base font-bold">Price Breakdown</h2>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between text-stone-600 dark:text-stone-300">
                  <span>MRP Total</span>
                  <span>{formatCurrency(mrpTotal)}</span>
                </div>
                <div className="flex justify-between text-stone-600 dark:text-stone-300">
                  <span>Subtotal</span>
                  <span>{formatCurrency(itemsTotal)}</span>
                </div>
                <div className="flex justify-between text-stone-600 dark:text-stone-300">
                  <span>Express Partner Fee</span>
                  <span>{formatCurrency(deliveryFee)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between font-bold text-emerald-600 dark:text-emerald-400">
                    <span>Coupon ({appliedDiscount?.code})</span>
                    <span>-{formatCurrency(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#EAE2D6] pt-2 text-sm font-extrabold dark:border-[#2B252E]">
                  <span>Total Payable</span>
                  <span>{formatCurrency(grandTotal)}</span>
                </div>
              </div>

              <Link
                to="/checkout"
                state={{ couponCode: appliedDiscount?.code, discount }}
                className="block"
              >
                <Button className="w-full h-11">
                  Continue to Checkout <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link
                to="/membership"
                className="flex items-center justify-center gap-1 text-xs font-semibold text-orange-600 hover:underline dark:text-orange-400"
              >
                <Sparkles className="h-3.5 w-3.5" /> Save partner fees with SuperApp Plus
              </Link>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
