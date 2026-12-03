import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, Plus, Search, ShoppingBag, Store } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button, Card, Input, Skeleton } from '@superapp/ui';
import {
  useCartActions,
  useCategoriesQuery,
  useProductsQuery,
} from '@/hooks/useSuperAppQueries';
import { useCustomerStore } from '@/store/useCustomerStore';

interface ProductCatalogItem {
  id: string;
  sku: string;
  name: string;
  description?: string | null;
  price: number;
  mrp?: number | null;
  unit: string;
  stock: number;
  vendorId?: string;
  category?: { slug?: string; name?: string } | null;
  vendor?: { id: string; businessName: string; city?: string } | null;
}

export function ProductsPage() {
  const { setCartOpen } = useCustomerStore();
  const { data: categoriesRes } = useCategoriesQuery({ includeSubcategories: false });
  const [selectedCategory, setSelectedCategory] = useState('');
  const [searchText, setSearchText] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  const { data: productsRes, isLoading, isError, error } = useProductsQuery(
    selectedCategory || undefined,
  );
  const { isRealUser, addProduct, isPending } = useCartActions();

  const categories = Array.isArray(categoriesRes?.data) ? categoriesRes.data : [];
  const rawProducts = Array.isArray(productsRes?.data)
    ? (productsRes.data as ProductCatalogItem[])
    : [];

  const filteredProducts = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return rawProducts;
    return rawProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.vendor?.businessName ?? '').toLowerCase().includes(q) ||
        (p.category?.name ?? '').toLowerCase().includes(q),
    );
  }, [rawProducts, searchText]);

  const handleAdd = async (item: ProductCatalogItem) => {
    setFeedback(null);
    if (!item.vendorId) {
      setFeedback({
        type: 'error',
        text: 'Preview catalog items require a live database connection before adding to cart.',
      });
      return;
    }

    try {
      await addProduct({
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
      });
      setFeedback({
        type: 'success',
        text: `Added "${item.name}" to your ${isRealUser ? 'synced' : 'session'} cart.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to add item to cart.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
            Marketplace Products
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Live products from approved partners with real-time stock verification.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {!isRealUser && (
            <Link to="/login">
              <Button variant="outline" size="sm">
                Sign In to Sync Cart
              </Button>
            </Link>
          )}
          <Button size="sm" onClick={() => setCartOpen(true)}>
            <ShoppingBag className="h-4 w-4" /> Open Cart
          </Button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`rounded-2xl border px-4 py-3 text-xs font-semibold ${
            feedback.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
          <Input
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search products, SKU, vendor, or category..."
            className="pl-9"
          />
        </div>
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          aria-label="Filter by category"
          className="h-10 rounded-xl border border-[#EAE2D6] bg-[#FFFDF9] px-3 text-xs font-medium text-stone-800 focus:outline-none focus:ring-2 focus:ring-orange-500/30 dark:border-[#2B252E] dark:bg-[#171419] dark:text-stone-100"
        >
          <option value="">All Categories</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.slug}>
              {cat.name}
            </option>
          ))}
        </select>
      </Card>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton key={idx} className="h-52 rounded-2xl" />
          ))}
        </div>
      ) : isError ? (
        <Card className="p-8 text-center text-sm text-rose-600 dark:text-rose-400">
          {error instanceof Error ? error.message : 'Failed to load products.'}
        </Card>
      ) : filteredProducts.length === 0 ? (
        <Card className="p-10 text-center space-y-2">
          <Package className="mx-auto h-9 w-9 text-stone-400" />
          <div className="font-display text-base font-bold">No matching approved products</div>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Try clearing your category filter or search query.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((item) => (
            <Card key={item.id} className="flex flex-col justify-between p-5 space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="secondary">{item.category?.name ?? 'Marketplace'}</Badge>
                  <Badge variant={item.stock > 0 ? 'success' : 'danger'}>
                    {item.stock > 0 ? `Stock: ${item.stock}` : 'Out of Stock'}
                  </Badge>
                </div>
                <h2 className="font-display text-base font-bold text-stone-900 dark:text-stone-50">
                  {item.name}
                </h2>
                {item.description && (
                  <p className="line-clamp-2 text-xs text-stone-500 dark:text-stone-400">
                    {item.description}
                  </p>
                )}
                <div className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                  <Store className="h-3.5 w-3.5 text-orange-500" />
                  <span>
                    {item.vendor?.businessName ?? 'Approved Partner'}
                    {item.vendor?.city ? ` • ${item.vendor.city}` : ''}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-lg font-extrabold">
                      {formatCurrency(item.price)}
                    </span>
                    {item.mrp && item.mrp > item.price && (
                      <span className="text-xs text-stone-400 line-through">
                        {formatCurrency(item.mrp)}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-stone-500 dark:text-stone-400">
                    {item.unit} • {item.sku}
                  </div>
                </div>
                <Button
                  size="sm"
                  disabled={item.stock <= 0 || isPending}
                  onClick={() => void handleAdd(item)}
                >
                  <Plus className="h-4 w-4" /> Add to Cart
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

