import { useState } from 'react';
import { MapPin, Plus } from 'lucide-react';
import { Badge, Button, Card, Input, NoticeBanner } from '@superapp/ui';
import { useAddressesQuery } from '@/hooks/useSuperAppQueries';
import { customerApi } from '@/lib/api';
import { useCustomerStore } from '@/store/useCustomerStore';

interface ApiAddressRecord {
  id: string;
  label: string;
  line1: string;
  landmark?: string | null;
  area: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export function AddressesPage() {
  const { currentUser } = useCustomerStore();
  const { data: apiAddressesResponse, isLoading, refetch } = useAddressesQuery(Boolean(currentUser));

  const [label, setLabel] = useState('Home');
  const [line1, setLine1] = useState('');
  const [area, setArea] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [stateName, setStateName] = useState('Karnataka');
  const [pincode, setPincode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  const apiAddresses = Array.isArray(apiAddressesResponse?.data)
    ? (apiAddressesResponse.data as ApiAddressRecord[])
    : [];

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!line1.trim() || !area.trim() || !pincode.trim()) return;
    setFeedback(null);
    setSubmitting(true);

    try {
      await customerApi.users.addAddress({
        label: label.trim() || 'Home',
        line1: line1.trim(),
        area: area.trim(),
        city: city.trim() || 'Bengaluru',
        state: stateName.trim() || 'Karnataka',
        pincode: pincode.trim(),
        isDefault: apiAddresses.length === 0,
      });
      await refetch();
      setFeedback({ type: 'success', text: 'Address saved to PostgreSQL.' });
      setLine1('');
      setArea('');
      setPincode('');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save address.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          Saved Addresses &amp; Service Locations
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Synced delivery and service locations stored in PostgreSQL (/api/v1/users/me/addresses).
        </p>
      </div>

      {feedback && (
        <NoticeBanner
          title="Address Book"
          description={feedback.text}
          tone={feedback.type === 'error' ? 'warning' : 'success'}
        />
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {isLoading ? (
            <Card className="p-8 text-center text-sm text-stone-500">Loading addresses...</Card>
          ) : apiAddresses.length === 0 ? (
            <Card className="p-8 text-center text-sm text-stone-500">
              No saved addresses yet. Add your primary delivery address on the right.
            </Card>
          ) : (
            apiAddresses.map((addr) => (
              <Card
                key={addr.id}
                className={`flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between ${
                  addr.isDefault ? 'border-orange-400 dark:border-orange-500/50' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600 dark:bg-orange-500/15 dark:text-orange-400">
                    <MapPin className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-base font-bold">{addr.label}</span>
                      {addr.isDefault && <Badge variant="success">Default</Badge>}
                    </div>
                    <p className="mt-0.5 text-sm text-stone-700 dark:text-stone-200">{addr.line1}</p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      {addr.area}, {addr.city}, {addr.state} - {addr.pincode}
                    </p>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>

        <Card className="h-fit p-5 space-y-4">
          <h2 className="font-display text-base font-bold">Add New Address</h2>
          <form onSubmit={handleAdd} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-bold">Label (Home / Work / Parents)</label>
              <Input value={label} onChange={(e) => setLabel(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold">House / Street / Building</label>
              <Input
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                placeholder="42, 12th Main Road"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-bold">Area</label>
                <Input
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="Koramangala"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">Pincode</label>
                <Input
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="560034"
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs font-bold">City</label>
                <Input value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold">State</label>
                <Input value={stateName} onChange={(e) => setStateName(e.target.value)} />
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={submitting}>
              <Plus className="h-4 w-4" /> {submitting ? 'Saving...' : 'Save Address'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
