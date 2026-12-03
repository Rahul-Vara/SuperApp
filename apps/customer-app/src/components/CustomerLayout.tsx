import { useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { customerApi } from '@/lib/api';
import { useCurrentUserQuery, useMyCartQuery } from '@/hooks/useSuperAppQueries';
import { useCustomerStore, type CartItem } from '@/store/useCustomerStore';
import { Header } from './Header';
import { Footer } from './Footer';
import { BottomNav } from './BottomNav';
import { AiAssistantDrawer } from './AiAssistantDrawer';
import { CartDrawer } from './CartDrawer';
import { FloatingCartBar } from './FloatingCartBar';

interface ApiCartResponse {
  items?: Array<{
    productId: string;
    quantity: number;
    product: {
      id: string;
      name: string;
      description?: string | null;
      price: number;
      mrp?: number | null;
      unit: string;
      stock: number;
      vendorId: string;
      vendor?: { id: string; businessName: string; status: string; isVerified: boolean } | null;
    };
  }>;
}

export function CustomerLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { data: meResponse, isFetched } = useCurrentUserQuery();
  const { currentUser, setCurrentUser, setAuthChecked, setSessionExpiredMessage, setCart } =
    useCustomerStore();
  const isRealUser = Boolean(currentUser && !currentUser.id.startsWith('preview-'));
  const { data: cartResponse } = useMyCartQuery(isRealUser);

  useEffect(() => {
    customerApi.setOnUnauthorizedHandler(() => {
      setCurrentUser(null);
      setCart([]);
      setAuthChecked(true);
      setSessionExpiredMessage('Your session expired or was revoked. Please sign in again.');
    });
    return () => {
      customerApi.setOnUnauthorizedHandler(undefined);
    };
  }, [setCurrentUser, setCart, setAuthChecked, setSessionExpiredMessage]);

  useEffect(() => {
    if (meResponse?.data) {
      setCurrentUser(meResponse.data);
    }
    if (isFetched) {
      setAuthChecked(true);
    }
  }, [meResponse, isFetched, setCurrentUser, setAuthChecked]);

  useEffect(() => {
    if (!isRealUser || !cartResponse?.data) return;
    const payload = cartResponse.data as ApiCartResponse;
    if (!Array.isArray(payload.items)) return;

    const mapped: CartItem[] = payload.items.map((row) => ({
      id: row.productId,
      productId: row.productId,
      vendorId: row.product.vendorId,
      vendorName: row.product.vendor?.businessName ?? 'Verified Partner',
      stock: row.product.stock,
      title: row.product.name,
      subtitle: row.product.description ?? row.product.vendor?.businessName ?? 'Marketplace item',
      price: row.product.price,
      mrp: row.product.mrp ?? undefined,
      unit: row.product.unit,
      categorySlug: 'marketplace',
      image: '',
      quantity: row.quantity,
    }));
    setCart(mapped);
  }, [isRealUser, cartResponse, setCart]);

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF7F2] text-stone-900 pb-20 transition-colors dark:bg-[#0D0B0E] dark:text-stone-100 lg:pb-0">
      <Header />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        >
          {children}
        </motion.div>
      </main>
      <Footer />
      <BottomNav />
      <FloatingCartBar />
      <AiAssistantDrawer />
      <CartDrawer />
    </div>
  );
}
