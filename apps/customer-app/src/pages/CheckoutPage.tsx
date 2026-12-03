import { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Clock, CreditCard, MapPin, ShieldCheck, Wallet } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import {
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  NoticeBanner,
} from '@superapp/ui';
import {
  useAddressesQuery,
  useCancelPaymentIntentMutation,
  useCartActions,
  useCreateOrderMutation,
  useCreatePaymentIntentMutation,
} from '@/hooks/useSuperAppQueries';
import { useCustomerStore } from '@/store/useCustomerStore';

const PAYMENT_RAILS = [
  { id: 'UPI', label: 'UPI Collect / QR Intent', subtitle: 'GPay, PhonePe, BHIM (PENDING_GATEWAY)' },
  { id: 'CARD', label: 'Credit / Debit Card', subtitle: 'Gateway settlement via tokenized card' },
  {
    id: 'WALLET',
    label: 'External Wallet Gateway',
    subtitle: 'Wallet gateway intent (PENDING_GATEWAY — does not debit in-app wallet)',
  },
  { id: 'COD', label: 'Cash on Delivery (COD)', subtitle: 'Direct order placement; pay carrier on delivery' },
] as const;

type PaymentMethodId = (typeof PAYMENT_RAILS)[number]['id'];

interface CreatedCheckoutResult {
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  totalAmount: number;
  paymentMethod: PaymentMethodId;
  paymentId?: string;
  paymentStatus?: string;
  gatewayOrderId?: string;
  transactionReference?: string | null;
  expiresAt?: string | null;
  notice?: string;
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const routeState = useLocation().state as { couponCode?: string; discount?: number } | null;
  const { cart, addresses, currentUser } = useCustomerStore();
  const { isRealUser, removeItem } = useCartActions();
  const { data: savedAddrRes } = useAddressesQuery(isRealUser);

  const createOrder = useCreateOrderMutation();
  const createPaymentIntent = useCreatePaymentIntentMutation();
  const cancelPaymentIntent = useCancelPaymentIntentMutation();

  const apiAddresses = Array.isArray(savedAddrRes?.data)
    ? (savedAddrRes.data as Array<{
        id: string;
        label: string;
        line1: string;
        area: string;
        city: string;
        pincode: string;
        isDefault: boolean;
      }>)
    : [];
  const addressOptions = apiAddresses.length > 0 ? apiAddresses : addresses;
  const defaultAddr = addressOptions.find((a) => a.isDefault) ?? addressOptions[0];

  const [selectedAddressId, setSelectedAddressId] = useState(defaultAddr?.id ?? '');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>('UPI');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [checkoutResult, setCheckoutResult] = useState<CreatedCheckoutResult | null>(null);
  const [switchMethod, setSwitchMethod] = useState<Exclude<PaymentMethodId, 'COD'>>('CARD');

  const vendorGroups = useMemo(() => {
    const groups = new Map<string, { vendorName: string; items: typeof cart }>();
    for (const item of cart) {
      const key = item.vendorId ?? '';
      const existing = groups.get(key) ?? {
        vendorName: item.vendorName ?? 'Partner Store',
        items: [],
      };
      existing.items.push(item);
      groups.set(key, existing);
    }
    return groups;
  }, [cart]);

  const vendorKeys = Array.from(vendorGroups.keys());
  const [selectedVendorKey, setSelectedVendorKey] = useState<string>('');
  const activeVendorKey =
    selectedVendorKey && vendorGroups.has(selectedVendorKey)
      ? selectedVendorKey
      : (vendorKeys[0] ?? '');
  const activeItems = vendorGroups.get(activeVendorKey)?.items ?? [];

  const itemsTotal = activeItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryFee = activeItems.length > 0 ? 15 : 0;
  const couponDiscount = routeState?.discount ?? 0;
  const totalAmount = Math.max(0, itemsTotal + deliveryFee - couponDiscount);

  const hasNonCatalogItems = activeItems.some((item) => !item.vendorId);

  const clearCheckedOutVendorItems = async () => {
    for (const item of activeItems) {
      await removeItem(item.id).catch(() => undefined);
    }
  };

  const handleConfirmCheckout = async () => {
    if (activeItems.length === 0) return;
    setErrorMsg(null);

    if (!isRealUser) {
      setErrorMsg('Please sign in with your verified customer account before placing an order.');
      return;
    }
    if (hasNonCatalogItems || !activeVendorKey) {
      setErrorMsg(
        'One or more items in this vendor basket are offline preview entries without a real vendor ID. Clear them and add products from /products.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const orderRes = await createOrder.mutateAsync({
        vendorId: activeVendorKey,
        items: activeItems.map((item) => ({
          productId: item.productId ?? item.id,
          quantity: item.quantity,
        })),
        couponCode: routeState?.couponCode,
        paymentMethod,
      });

      const createdOrder = orderRes.data as {
        id: string;
        orderNumber: string;
        status: string;
        totalAmount: number;
      };

      if (paymentMethod === 'COD') {
        await clearCheckedOutVendorItems();
        setCheckoutResult({
          orderId: createdOrder.id,
          orderNumber: createdOrder.orderNumber,
          orderStatus: createdOrder.status,
          totalAmount: createdOrder.totalAmount,
          paymentMethod: 'COD',
          notice: 'Cash on Delivery selected — no payment gateway intent created. Collect on delivery.',
        });
        return;
      }

      const paymentRes = await createPaymentIntent.mutateAsync({
        orderId: createdOrder.id,
        method: paymentMethod,
      });
      const intent = paymentRes.data as {
        id: string;
        status: string;
        gatewayOrderId?: string;
        transactionReference?: string | null;
        expiresAt?: string | null;
        notice?: string;
      };

      await clearCheckedOutVendorItems();
      setCheckoutResult({
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        orderStatus: createdOrder.status,
        totalAmount: createdOrder.totalAmount,
        paymentMethod,
        paymentId: intent.id,
        paymentStatus: intent.status,
        gatewayOrderId: intent.gatewayOrderId,
        transactionReference: intent.transactionReference,
        expiresAt: intent.expiresAt,
        notice: intent.notice,
      });
      setSwitchMethod(paymentMethod === 'UPI' ? 'CARD' : 'UPI');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Checkout failed. No confirmation recorded.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelAndSwitchMethod = async () => {
    if (!checkoutResult?.paymentId) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await cancelPaymentIntent.mutateAsync(checkoutResult.paymentId);
      const retryRes = await createPaymentIntent.mutateAsync({
        orderId: checkoutResult.orderId,
        method: switchMethod,
      });
      const nextIntent = retryRes.data as {
        id: string;
        status: string;
        gatewayOrderId?: string;
        transactionReference?: string | null;
        expiresAt?: string | null;
        notice?: string;
      };
      setCheckoutResult({
        ...checkoutResult,
        paymentMethod: switchMethod,
        paymentId: nextIntent.id,
        paymentStatus: nextIntent.status,
        gatewayOrderId: nextIntent.gatewayOrderId,
        transactionReference: nextIntent.transactionReference,
        expiresAt: nextIntent.expiresAt,
        notice: nextIntent.notice,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to switch payment method for this order.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          Checkout &amp; Payment
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Select delivery address, create your database order, and initiate a gateway intent or COD.
        </p>
      </div>

      <NoticeBanner
        title="Payment Settlement Status"
        description="Online methods (UPI, Card, Wallet) create a PENDING_GATEWAY intent linked to your order and await verified gateway webhook confirmation. COD places the order directly without creating a gateway intent."
      />

      {!isRealUser && (
        <Card className="flex flex-col gap-3 border-amber-300 bg-amber-50/70 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-amber-500/30 dark:bg-amber-500/10">
          <div className="text-xs font-medium text-amber-800 dark:text-amber-300">
            {currentUser
              ? 'Preview mode accounts cannot create verified database orders.'
              : 'Sign in with your customer credentials to create verified database orders.'}
          </div>
          <Button size="sm" onClick={() => navigate('/login')}>
            Sign In Now
          </Button>
        </Card>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {cart.length === 0 && !checkoutResult ? (
        <Card className="p-8 text-center space-y-3">
          <div className="font-display text-lg font-bold">Nothing in your checkout basket</div>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Browse verified products to add items with live stock validation.
          </p>
          <div className="flex justify-center gap-2">
            <Button onClick={() => navigate('/products')}>Browse Products</Button>
            <Button variant="outline" onClick={() => navigate('/cart')}>
              Go to Cart
            </Button>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-5 lg:col-span-2">
            {vendorKeys.length > 1 && (
              <Card className="p-4 space-y-2 border-orange-300 bg-orange-50/60 dark:border-orange-500/30 dark:bg-orange-500/10">
                <div className="text-xs font-bold text-orange-800 dark:text-orange-300">
                  Multi-Vendor Basket ({vendorKeys.length} storefronts) — Checkout one vendor at a
                  time so coupons and payment intents stay matched to a single order:
                </div>
                <div className="flex flex-wrap gap-2">
                  {vendorKeys.map((vk) => {
                    const grp = vendorGroups.get(vk);
                    return (
                      <button
                        key={vk}
                        type="button"
                        onClick={() => setSelectedVendorKey(vk)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                          activeVendorKey === vk
                            ? 'border-orange-600 bg-orange-600 text-white'
                            : 'border-[#EAE2D6] bg-[#FFFDF9] text-stone-700 dark:border-[#2B252E] dark:bg-[#171419] dark:text-stone-200'
                        }`}
                      >
                        {grp?.vendorName} ({grp?.items.length ?? 0})
                      </button>
                    );
                  })}
                </div>
              </Card>
            )}

            <Card className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-display text-base font-bold">
                  <MapPin className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                  Delivery Address
                </div>
                <Link
                  to="/addresses"
                  className="text-xs font-bold text-orange-600 hover:underline dark:text-orange-400"
                >
                  Manage Addresses →
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {addressOptions.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => setSelectedAddressId(addr.id)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      (selectedAddressId || defaultAddr?.id) === addr.id
                        ? 'border-orange-500 bg-orange-50/70 dark:border-orange-500/50 dark:bg-orange-500/10'
                        : 'border-[#EAE2D6] hover:border-orange-300 dark:border-[#2B252E]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-bold">{addr.label}</span>
                      {addr.isDefault && <Badge variant="success">Default</Badge>}
                    </div>
                    <p className="mt-1 text-xs text-stone-600 dark:text-stone-300">{addr.line1}</p>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      {addr.area}, {addr.city} - {addr.pincode}
                    </p>
                  </button>
                ))}
              </div>
            </Card>

            <Card className="p-5 space-y-4">
              <div className="flex items-center gap-2 font-display text-base font-bold">
                <CreditCard className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                Payment Method
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {PAYMENT_RAILS.map((rail) => (
                  <button
                    key={rail.id}
                    type="button"
                    onClick={() => setPaymentMethod(rail.id)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      paymentMethod === rail.id
                        ? 'border-orange-500 bg-orange-50/70 dark:border-orange-500/50 dark:bg-orange-500/10'
                        : 'border-[#EAE2D6] hover:border-orange-300 dark:border-[#2B252E]'
                    }`}
                  >
                    <div className="font-display text-sm font-bold">{rail.label}</div>
                    <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
                      {rail.subtitle}
                    </p>
                  </button>
                ))}
              </div>
            </Card>
          </div>

          <Card className="h-fit p-5 space-y-4">
            <div className="flex items-center gap-2 font-display text-base font-bold">
              <Wallet className="h-4 w-4 text-emerald-600" /> Order Summary
            </div>
            <div className="space-y-2 text-xs">
              {activeItems.map((item) => (
                <div key={item.id} className="flex justify-between">
                  <span className="truncate pr-2 text-stone-600 dark:text-stone-300">
                    {item.quantity}x {item.title}
                  </span>
                  <span className="font-semibold">{formatCurrency(item.price * item.quantity)}</span>
                </div>
              ))}
              <div className="border-t border-[#EAE2D6] pt-2 dark:border-[#2B252E]">
                <div className="flex justify-between text-stone-600 dark:text-stone-300">
                  <span>Partner Delivery Fee</span>
                  <span>{formatCurrency(deliveryFee)}</span>
                </div>
                {couponDiscount > 0 && (
                  <div className="flex justify-between font-semibold text-emerald-600">
                    <span>Coupon ({routeState?.couponCode})</span>
                    <span>-{formatCurrency(couponDiscount)}</span>
                  </div>
                )}
                <div className="mt-2 flex justify-between text-base font-extrabold">
                  <span>Estimated Total</span>
                  <span>{formatCurrency(totalAmount)}</span>
                </div>
              </div>
            </div>

            <Button
              onClick={() => void handleConfirmCheckout()}
              disabled={submitting || cart.length === 0 || !isRealUser || hasNonCatalogItems}
              className="w-full h-11"
            >
              <ShieldCheck className="h-4 w-4" />
              {submitting
                ? 'Submitting Order...'
                : paymentMethod === 'COD'
                  ? `Place COD Order • ${formatCurrency(totalAmount)}`
                  : `Create Order & Payment Intent • ${formatCurrency(totalAmount)}`}
            </Button>
          </Card>
        </div>
      )}

      <Dialog
        open={Boolean(checkoutResult)}
        onOpenChange={(open) => {
          if (!open) setCheckoutResult(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <div
              className={`mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full ${
                checkoutResult?.paymentMethod === 'COD'
                  ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20'
                  : 'bg-amber-100 text-amber-600 dark:bg-amber-500/20'
              }`}
            >
              {checkoutResult?.paymentMethod === 'COD' ? (
                <CheckCircle2 className="h-6 w-6" />
              ) : (
                <Clock className="h-6 w-6" />
              )}
            </div>
            <DialogTitle className="text-center">
              {checkoutResult?.paymentMethod === 'COD'
                ? 'Cash on Delivery Order Placed'
                : 'Order Created — Payment Pending Gateway'}
            </DialogTitle>
            <DialogDescription className="text-center">
              Order{' '}
              <span className="font-mono font-bold text-stone-900 dark:text-white">
                {checkoutResult?.orderNumber}
              </span>{' '}
              • {checkoutResult ? formatCurrency(checkoutResult.totalAmount) : ''}
              {checkoutResult?.paymentStatus ? ` • ${checkoutResult.paymentStatus}` : ''}
            </DialogDescription>
          </DialogHeader>

          {checkoutResult?.gatewayOrderId && (
            <div className="rounded-xl border border-[#EAE2D6] p-3 text-xs space-y-1 dark:border-[#2B252E]">
              <div>
                Gateway Intent: <strong className="font-mono">{checkoutResult.gatewayOrderId}</strong>
              </div>
              {checkoutResult.transactionReference && (
                <div>
                  Tx Reference: <strong className="font-mono">{checkoutResult.transactionReference}</strong>
                </div>
              )}
              {checkoutResult.expiresAt && (
                <div>
                  Expires At: <strong>{new Date(checkoutResult.expiresAt).toLocaleTimeString()}</strong>
                </div>
              )}
            </div>
          )}

          {checkoutResult?.notice && (
            <p className="rounded-xl bg-stone-100 p-3 text-xs text-stone-600 dark:bg-[#241E29] dark:text-stone-300">
              {checkoutResult.notice}
            </p>
          )}

          {checkoutResult?.paymentId && checkoutResult.paymentStatus === 'PENDING_GATEWAY' && (
            <div className="rounded-xl border border-[#EAE2D6] p-3 space-y-2 dark:border-[#2B252E]">
              <div className="text-xs font-bold">Need a different payment method?</div>
              <div className="flex items-center gap-2">
                <select
                  value={switchMethod}
                  onChange={(e) => setSwitchMethod(e.target.value as Exclude<PaymentMethodId, 'COD'>)}
                  aria-label="Switch payment method"
                  className="h-9 flex-1 rounded-xl border border-[#EAE2D6] bg-[#FFFDF9] px-2.5 text-xs dark:border-[#2B252E] dark:bg-[#171419]"
                >
                  <option value="UPI">UPI</option>
                  <option value="CARD">Card</option>
                  <option value="WALLET">Wallet</option>
                </select>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => void handleCancelAndSwitchMethod()}
                >
                  Cancel &amp; Retry
                </Button>
              </div>
            </div>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              className="flex-1"
              onClick={() =>
                navigate(`/tracking/${encodeURIComponent(checkoutResult?.orderNumber ?? '')}`)
              }
            >
              Track Order Status
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => navigate('/orders')}>
              View Orders
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
