import { useState } from 'react';
import { Plus } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button, Card, Input } from '@superapp/ui';
import {
  useCreateVendorProductMutation,
  useUpdateVendorProductMutation,
  useVendorCategoriesQuery,
  useVendorProductsQuery,
} from '@/hooks/useVendorQueries';

interface VendorProductRecord {
  id: string;
  sku: string;
  name: string;
  price: number;
  stock: number;
  unit: string;
  isActive: boolean;
  category?: { slug?: string; name?: string } | null;
}

export function ProductsPage() {
  const { data: productsRes, isLoading } = useVendorProductsQuery();
  const { data: categoriesRes } = useVendorCategoriesQuery();
  const createProduct = useCreateVendorProductMutation();
  const updateProduct = useUpdateVendorProductMutation();

  const categories = Array.isArray(categoriesRes?.data) ? categoriesRes.data : [];
  const products = Array.isArray(productsRes?.data)
    ? (productsRes.data as VendorProductRecord[])
    : [];

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [categorySlug, setCategorySlug] = useState('grocery');
  const [price, setPrice] = useState('249');
  const [stock, setStock] = useState('25');
  const [unit, setUnit] = useState('1 Unit');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!name.trim()) {
      setFeedback({ type: 'error', text: 'Product name is required.' });
      return;
    }

    const cleanSku =
      sku.trim().toUpperCase() || `SKU-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

    try {
      await createProduct.mutateAsync({
        categorySlug,
        sku: cleanSku,
        name: name.trim(),
        price: Math.max(0, Number(price) || 0),
        stock: Math.max(0, Math.floor(Number(stock) || 0)),
        unit: unit.trim() || '1 Unit',
      });
      setName('');
      setSku('');
      setFeedback({ type: 'success', text: 'Product saved to PostgreSQL catalog.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to create product.',
      });
    }
  };

  const handleStockBump = async (item: VendorProductRecord, delta: number) => {
    setFeedback(null);
    const nextStock = Math.max(0, item.stock + delta);
    try {
      await updateProduct.mutateAsync({ id: item.id, body: { stock: nextStock } });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update product stock.',
      });
    }
  };

  const handleToggleActive = async (item: VendorProductRecord) => {
    setFeedback(null);
    try {
      await updateProduct.mutateAsync({ id: item.id, body: { isActive: !item.isActive } });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update product status.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          Product Management
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Create and manage live store SKUs, stock quantities, and listing visibility in
          PostgreSQL.
        </p>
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

      <Card className="p-5">
        <form onSubmit={handleAdd} className="grid grid-cols-1 gap-3 sm:grid-cols-6">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New product name..."
            className="sm:col-span-2"
          />
          <Input
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            placeholder="SKU (optional)"
          />
          <select
            value={categorySlug}
            onChange={(e) => setCategorySlug(e.target.value)}
            aria-label="Category"
            className="h-10 rounded-xl border border-[#EAE2D6] bg-[#FFFDF9] px-3 text-xs dark:border-[#2B252E] dark:bg-[#171419]"
          >
            {categories.length > 0 ? (
              categories.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))
            ) : (
              <option value="grocery">Grocery</option>
            )}
          </select>
          <Input
            type="number"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Price (INR)"
          />
          <div className="flex gap-2">
            <Input
              type="number"
              value={stock}
              onChange={(e) => setStock(e.target.value)}
              placeholder="Stock"
            />
            <Input
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="Unit"
              className="hidden xl:block"
            />
            <Button type="submit" className="shrink-0" disabled={createProduct.isPending}>
              <Plus className="h-4 w-4" /> Add
            </Button>
          </div>
        </form>
      </Card>

      {isLoading ? (
        <Card className="p-8 text-center text-sm text-stone-500">Loading catalog...</Card>
      ) : products.length === 0 ? (
        <Card className="p-8 text-center text-sm text-stone-500">
          No products created for this vendor yet.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {products.map((item) => {
            const stockBadge =
              item.stock > 10 ? 'IN_STOCK' : item.stock > 0 ? 'LOW_STOCK' : 'OUT_OF_STOCK';
            return (
              <Card key={item.id} className="p-5 flex flex-col justify-between space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-stone-400">{item.sku}</span>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={item.isActive ? 'success' : 'secondary'}>
                        {item.isActive ? 'Active' : 'Paused'}
                      </Badge>
                      <Badge variant={item.stock > 0 ? 'success' : 'danger'}>{stockBadge}</Badge>
                    </div>
                  </div>
                  <h2 className="mt-2 font-display text-base font-bold text-stone-900 dark:text-stone-50">
                    {item.name}
                  </h2>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {item.category?.name ?? 'Catalog'} • {item.unit}
                  </p>
                </div>

                <div className="space-y-3 border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-stone-900 dark:text-stone-50">
                      {formatCurrency(item.price)}
                    </span>
                    <span className="text-xs font-medium text-stone-600 dark:text-stone-300">
                      Stock: {item.stock}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={updateProduct.isPending || item.stock <= 0}
                        onClick={() => void handleStockBump(item, -1)}
                      >
                        -1 Stock
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={updateProduct.isPending}
                        onClick={() => void handleStockBump(item, 5)}
                      >
                        +5 Stock
                      </Button>
                    </div>
                    <Button
                      size="sm"
                      variant={item.isActive ? 'outline' : 'default'}
                      disabled={updateProduct.isPending}
                      onClick={() => void handleToggleActive(item)}
                    >
                      {item.isActive ? 'Pause' : 'Activate'}
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
