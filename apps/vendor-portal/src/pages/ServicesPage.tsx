import { useState } from 'react';
import { Plus } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button, Card, Input } from '@superapp/ui';
import {
  useCreateVendorServiceMutation,
  useUpdateVendorServiceMutation,
  useVendorCategoriesQuery,
  useVendorServicesQuery,
} from '@/hooks/useVendorQueries';

interface VendorServiceRecord {
  id: string;
  name: string;
  description?: string | null;
  basePrice: number;
  durationLabel: string;
  isActive: boolean;
  category?: { slug?: string; name?: string } | null;
}

export function ServicesPage() {
  const { data: servicesRes, isLoading } = useVendorServicesQuery();
  const { data: categoriesRes } = useVendorCategoriesQuery();
  const createService = useCreateVendorServiceMutation();
  const updateService = useUpdateVendorServiceMutation();

  const categories = Array.isArray(categoriesRes?.data) ? categoriesRes.data : [];
  const services = Array.isArray(servicesRes?.data)
    ? (servicesRes.data as VendorServiceRecord[])
    : [];

  const [name, setName] = useState('');
  const [categorySlug, setCategorySlug] = useState('home-services');
  const [basePrice, setBasePrice] = useState('599');
  const [durationLabel, setDurationLabel] = useState('60 mins');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!name.trim()) {
      setFeedback({ type: 'error', text: 'Service name is required.' });
      return;
    }

    try {
      await createService.mutateAsync({
        name: name.trim(),
        categorySlug,
        basePrice: Math.max(0, Number(basePrice) || 0),
        durationLabel: durationLabel.trim() || '60 mins',
      });
      setName('');
      setFeedback({ type: 'success', text: 'Service offering added to PostgreSQL.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to create service.',
      });
    }
  };

  const handleToggleActive = async (srv: VendorServiceRecord) => {
    setFeedback(null);
    try {
      await updateService.mutateAsync({ id: srv.id, body: { isActive: !srv.isActive } });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to toggle service status.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          Service Management
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Create and manage live bookable services, pricing, and availability in PostgreSQL.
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
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 sm:grid-cols-5">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New service title..."
            className="sm:col-span-2"
          />
          <select
            value={categorySlug}
            onChange={(e) => setCategorySlug(e.target.value)}
            aria-label="Service category"
            className="h-10 rounded-xl border border-[#EAE2D6] bg-[#FFFDF9] px-3 text-xs dark:border-[#2B252E] dark:bg-[#171419]"
          >
            {categories.length > 0 ? (
              categories.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))
            ) : (
              <option value="home-services">Home Services</option>
            )}
          </select>
          <Input
            type="number"
            value={basePrice}
            onChange={(e) => setBasePrice(e.target.value)}
            placeholder="Base Price"
          />
          <div className="flex gap-2">
            <Input
              value={durationLabel}
              onChange={(e) => setDurationLabel(e.target.value)}
              placeholder="60 mins"
            />
            <Button type="submit" className="shrink-0" disabled={createService.isPending}>
              <Plus className="h-4 w-4" /> Add
            </Button>
          </div>
        </form>
      </Card>

      {isLoading ? (
        <Card className="p-8 text-center text-sm text-stone-500">Loading services...</Card>
      ) : services.length === 0 ? (
        <Card className="p-8 text-center text-sm text-stone-500">
          No bookable services configured for this vendor yet.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {services.map((srv) => (
            <Card key={srv.id} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Badge variant={srv.isActive ? 'success' : 'secondary'}>
                    {srv.isActive ? 'Active' : 'Paused'}
                  </Badge>
                  <h2 className="mt-2 font-display text-base font-bold text-stone-900 dark:text-stone-50">
                    {srv.name}
                  </h2>
                  <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                    {srv.category?.name ?? 'Services'} • Duration: {srv.durationLabel}
                  </p>
                </div>
                <div className="font-display text-base font-bold text-stone-900 dark:text-stone-50">
                  {formatCurrency(srv.basePrice)}
                </div>
              </div>

              <div className="mt-4 flex justify-end border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
                <Button
                  size="sm"
                  variant={srv.isActive ? 'outline' : 'default'}
                  disabled={updateService.isPending}
                  onClick={() => void handleToggleActive(srv)}
                >
                  {srv.isActive ? 'Pause Service' : 'Activate Service'}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
