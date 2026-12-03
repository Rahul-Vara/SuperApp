import { useState } from 'react';
import { Pencil, Plus, Send, Trash2, Upload } from 'lucide-react';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button, Card, Input } from '@superapp/ui';
import {
  useCreateVendorServiceMutation,
  useDeleteVendorServiceMutation,
  useSubmitVendorServiceMutation,
  useUpdateVendorServiceMutation,
  useUploadServiceImageMutation,
  useVendorCategoriesQuery,
  useVendorServicesQuery,
} from '@/hooks/useVendorQueries';

const DAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;

interface VendorServiceRecord {
  id: string;
  name: string;
  description?: string | null;
  basePrice: number;
  durationLabel: string;
  imageUrl?: string | null;
  serviceAreas?: string[];
  availabilityDays?: string[];
  slotStartHour?: number;
  slotEndHour?: number;
  isActive: boolean;
  approvalStatus?: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string | null;
  category?: { slug?: string; name?: string } | null;
}

function approvalBadgeVariant(status?: string) {
  if (status === 'APPROVED') return 'success';
  if (status === 'REJECTED') return 'danger';
  if (status === 'PENDING_APPROVAL') return 'warning';
  return 'secondary';
}

export function ServicesPage() {
  const { data: servicesRes, isLoading, isError, error } = useVendorServicesQuery();
  const { data: categoriesRes } = useVendorCategoriesQuery();
  const createService = useCreateVendorServiceMutation();
  const updateService = useUpdateVendorServiceMutation();
  const submitService = useSubmitVendorServiceMutation();
  const deleteService = useDeleteVendorServiceMutation();
  const uploadImage = useUploadServiceImageMutation();

  const categories = Array.isArray(categoriesRes?.data) ? categoriesRes.data : [];
  const services = Array.isArray(servicesRes?.data)
    ? (servicesRes.data as VendorServiceRecord[])
    : [];

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categorySlug, setCategorySlug] = useState('home-services');
  const [basePrice, setBasePrice] = useState('599');
  const [durationLabel, setDurationLabel] = useState('60 mins');
  const [serviceAreasText, setServiceAreasText] = useState('Bengaluru');
  const [availabilityDays, setAvailabilityDays] = useState<string[]>([...DAYS]);
  const [slotStartHour, setSlotStartHour] = useState('6');
  const [slotEndHour, setSlotEndHour] = useState('22');
  const [imageUrl, setImageUrl] = useState('');
  const [submitForApproval, setSubmitForApproval] = useState(true);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editDuration, setEditDuration] = useState('');
  const [editAreasText, setEditAreasText] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  const toggleDay = (day: string) => {
    setAvailabilityDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day],
    );
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedback(null);
    try {
      const res = await uploadImage.mutateAsync(file);
      setImageUrl(res.data.imageUrl);
      setFeedback({ type: 'success', text: 'Service image scanned and uploaded.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to upload service image.',
      });
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!name.trim()) {
      setFeedback({ type: 'error', text: 'Service name is required.' });
      return;
    }

    const startH = Math.max(0, Math.min(23, Number(slotStartHour) || 6));
    const endH = Math.max(1, Math.min(24, Number(slotEndHour) || 22));
    if (startH >= endH) {
      setFeedback({ type: 'error', text: 'Start hour must be earlier than end hour.' });
      return;
    }

    try {
      await createService.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        categorySlug,
        basePrice: Math.max(0, Number(basePrice) || 0),
        durationLabel: durationLabel.trim() || '60 mins',
        imageUrl: imageUrl.trim() || undefined,
        serviceAreas: serviceAreasText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        availabilityDays,
        slotStartHour: startH,
        slotEndHour: endH,
        submitForApproval,
      });
      setName('');
      setDescription('');
      setImageUrl('');
      setFeedback({
        type: 'success',
        text: submitForApproval
          ? 'Service submitted for admin approval.'
          : 'Service saved as draft.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to create service.',
      });
    }
  };

  const startEdit = (srv: VendorServiceRecord) => {
    setEditingId(srv.id);
    setEditName(srv.name);
    setEditDescription(srv.description ?? '');
    setEditPrice(String(srv.basePrice));
    setEditDuration(srv.durationLabel);
    setEditAreasText((srv.serviceAreas ?? []).join(', '));
  };

  const handleSaveEdit = async (id: string) => {
    setFeedback(null);
    try {
      await updateService.mutateAsync({
        id,
        body: {
          name: editName.trim() || undefined,
          description: editDescription.trim(),
          basePrice: Math.max(0, Number(editPrice) || 0),
          durationLabel: editDuration.trim() || '60 mins',
          serviceAreas: editAreasText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        },
      });
      setEditingId(null);
      setFeedback({ type: 'success', text: 'Service details updated.' });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update service details.',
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

  const handleSubmitApproval = async (srv: VendorServiceRecord) => {
    setFeedback(null);
    try {
      await submitService.mutateAsync(srv.id);
      setFeedback({ type: 'success', text: `Submitted "${srv.name}" for admin approval.` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to submit service for approval.',
      });
    }
  };

  const handleDelete = async (srv: VendorServiceRecord) => {
    setFeedback(null);
    try {
      const res = await deleteService.mutateAsync(srv.id);
      setFeedback({
        type: 'success',
        text: res.data.deactivated
          ? `Service "${srv.name}" has existing bookings and was paused.`
          : `Service "${srv.name}" removed.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete service.',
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
          Create bookable services, upload service images, configure coverage areas &amp; availability, and track admin approval.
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

      <Card className="p-5 space-y-4">
        <h2 className="font-display text-sm font-bold">Add New Service Offering</h2>
        <form onSubmit={handleCreate} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Service title..."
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
              min={0}
              value={basePrice}
              onChange={(e) => setBasePrice(e.target.value)}
              placeholder="Price (INR)"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short service description..."
              className="sm:col-span-2"
            />
            <Input
              value={serviceAreasText}
              onChange={(e) => setServiceAreasText(e.target.value)}
              placeholder="Service areas (e.g. Bengaluru, Indiranagar)"
            />
            <Input
              value={durationLabel}
              onChange={(e) => setDurationLabel(e.target.value)}
              placeholder="Duration (e.g. 60 mins)"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">Days:</span>
              {DAYS.map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    availabilityDays.includes(day)
                      ? 'bg-orange-600 text-white'
                      : 'bg-stone-100 text-stone-600 dark:bg-[#241F29] dark:text-stone-300'
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span>Hours:</span>
              <Input
                type="number"
                min={0}
                max={23}
                value={slotStartHour}
                onChange={(e) => setSlotStartHour(e.target.value)}
                className="w-16"
              />
              <span>to</span>
              <Input
                type="number"
                min={1}
                max={24}
                value={slotEndHour}
                onChange={(e) => setSlotEndHour(e.target.value)}
                className="w-16"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#EAE2D6] px-3 py-2 text-xs font-semibold hover:bg-stone-50 dark:border-[#2B252E] dark:hover:bg-[#241F29]">
                <Upload className="h-3.5 w-3.5" />
                {uploadImage.isPending ? 'Uploading...' : imageUrl ? 'Image Uploaded' : 'Upload Service Image'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleImageUpload(e)}
                  className="hidden"
                />
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-xs text-stone-700 dark:text-stone-200">
                <input
                  type="checkbox"
                  checked={submitForApproval}
                  onChange={(e) => setSubmitForApproval(e.target.checked)}
                  className="h-4 w-4 rounded border-stone-300 text-orange-600"
                />
                <span>Submit immediately for admin approval</span>
              </label>
            </div>

            <Button type="submit" disabled={createService.isPending}>
              <Plus className="h-4 w-4" /> Create Service
            </Button>
          </div>
        </form>
      </Card>

      {isLoading ? (
        <Card className="p-8 text-center text-sm text-stone-500">Loading services...</Card>
      ) : isError ? (
        <Card className="p-8 text-center text-sm text-rose-600 dark:text-rose-400">
          {error instanceof Error ? error.message : 'Unable to load services.'}
        </Card>
      ) : services.length === 0 ? (
        <Card className="p-8 text-center text-sm text-stone-500">
          No bookable services configured for this vendor yet.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {services.map((srv) => (
            <Card key={srv.id} className="p-5">
              {editingId === srv.id ? (
                <div className="space-y-3">
                  <Input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="Service name"
                  />
                  <Input
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Service description (optional)"
                  />
                  <Input
                    value={editAreasText}
                    onChange={(e) => setEditAreasText(e.target.value)}
                    placeholder="Service areas (comma-separated)"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      type="number"
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      placeholder="Base Price"
                    />
                    <Input
                      value={editDuration}
                      onChange={(e) => setEditDuration(e.target.value)}
                      placeholder="60 mins"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      disabled={updateService.isPending}
                      onClick={() => void handleSaveEdit(srv.id)}
                    >
                      Save
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  {srv.imageUrl && (
                    <div className="mb-3 h-32 overflow-hidden rounded-xl bg-stone-100 dark:bg-[#241F29]">
                      <img src={srv.imageUrl} alt={srv.name} className="h-full w-full object-cover" />
                    </div>
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant={srv.isActive ? 'success' : 'secondary'}>
                          {srv.isActive ? 'Active' : 'Paused'}
                        </Badge>
                        <Badge variant={approvalBadgeVariant(srv.approvalStatus)}>
                          {srv.approvalStatus ?? 'PENDING_APPROVAL'}
                        </Badge>
                      </div>
                      <h2 className="mt-2 font-display text-base font-bold text-stone-900 dark:text-stone-50">
                        {srv.name}
                      </h2>
                      <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                        {srv.category?.name ?? 'Services'} • Duration: {srv.durationLabel}
                      </p>
                      {srv.serviceAreas && srv.serviceAreas.length > 0 && (
                        <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                          Areas: {srv.serviceAreas.join(', ')}
                        </p>
                      )}
                      {srv.description && (
                        <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                          {srv.description}
                        </p>
                      )}
                      {srv.approvalStatus === 'REJECTED' && srv.rejectionReason && (
                        <p className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
                          Rejection reason: {srv.rejectionReason}
                        </p>
                      )}
                    </div>
                    <div className="font-display text-base font-bold text-stone-900 dark:text-stone-50">
                      {formatCurrency(srv.basePrice)}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
                    {(srv.approvalStatus === 'DRAFT' || srv.approvalStatus === 'REJECTED') && (
                      <Button
                        size="sm"
                        disabled={submitService.isPending}
                        onClick={() => void handleSubmitApproval(srv)}
                      >
                        <Send className="h-3.5 w-3.5" /> Submit for Approval
                      </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={() => startEdit(srv)}>
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </Button>
                    <Button
                      size="sm"
                      variant={srv.isActive ? 'outline' : 'default'}
                      disabled={updateService.isPending}
                      onClick={() => void handleToggleActive(srv)}
                    >
                      {srv.isActive ? 'Pause' : 'Activate'}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={deleteService.isPending}
                      onClick={() => void handleDelete(srv)}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </Button>
                  </div>
                </>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
