import { useState } from 'react';
import { CheckCircle2, Search, XCircle } from 'lucide-react';
import { ServiceStatus } from '@superapp/types';
import { formatCurrency } from '@superapp/utils';
import { Badge, Button, Card, Input } from '@superapp/ui';
import {
  useAdminServiceRegistryQuery,
  useAdminVendorServicesQuery,
  useReviewAdminVendorServiceMutation,
  useSetAdminVendorServiceStatusMutation,
} from '@/hooks/useAdminQueries';

interface AdminVendorServiceItem {
  id: string;
  name: string;
  description?: string | null;
  basePrice: number;
  durationLabel: string;
  serviceAreas?: string[];
  isActive: boolean;
  approvalStatus: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string | null;
  category?: { name?: string; slug?: string } | null;
  vendor?: { businessName?: string; city?: string; status?: string } | null;
}

export function ServicesPage() {
  const [tab, setTab] = useState<'submitted' | 'registry'>('submitted');
  const [approvalFilter, setApprovalFilter] = useState('PENDING_APPROVAL');
  const [searchText, setSearchText] = useState('');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  const vendorServicesQuery = useAdminVendorServicesQuery({
    approvalStatus: approvalFilter || undefined,
    q: searchText.trim() || undefined,
    page: 1,
    limit: 30,
  });
  const reviewMutation = useReviewAdminVendorServiceMutation();
  const statusMutation = useSetAdminVendorServiceStatusMutation();

  const { data: registryRes, isLoading, isError, error } = useAdminServiceRegistryQuery();
  const registryServices = Array.isArray(registryRes?.data) ? registryRes.data : [];
  const submittedServices = Array.isArray(vendorServicesQuery.data?.data)
    ? (vendorServicesQuery.data.data as AdminVendorServiceItem[])
    : [];

  const handleApprove = async (srv: AdminVendorServiceItem) => {
    setFeedback(null);
    try {
      await reviewMutation.mutateAsync({ id: srv.id, status: 'APPROVED' });
      setFeedback({ type: 'success', text: `Approved "${srv.name}" for public discovery.` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to approve service.',
      });
    }
  };

  const handleReject = async (srv: AdminVendorServiceItem) => {
    setFeedback(null);
    if (!rejectionReason.trim()) {
      setFeedback({ type: 'error', text: 'Please enter a rejection reason.' });
      return;
    }
    try {
      await reviewMutation.mutateAsync({
        id: srv.id,
        status: 'REJECTED',
        rejectionReason: rejectionReason.trim(),
      });
      setRejectingId(null);
      setRejectionReason('');
      setFeedback({ type: 'success', text: `Rejected "${srv.name}" with feedback.` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to reject service.',
      });
    }
  };

  const handleToggleActive = async (srv: AdminVendorServiceItem) => {
    setFeedback(null);
    try {
      await statusMutation.mutateAsync({ id: srv.id, isActive: !srv.isActive });
      setFeedback({
        type: 'success',
        text: `${srv.isActive ? 'Deactivated' : 'Activated'} "${srv.name}".`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update service status.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
            Service Approval &amp; Registry
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Review submitted vendor services, approve or reject with reasons, and inspect platform service modules.
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            size="sm"
            variant={tab === 'submitted' ? 'default' : 'outline'}
            onClick={() => setTab('submitted')}
          >
            Vendor Services
          </Button>
          <Button
            size="sm"
            variant={tab === 'registry' ? 'default' : 'outline'}
            onClick={() => setTab('registry')}
          >
            Service Registry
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

      {tab === 'submitted' ? (
        <div className="space-y-4">
          <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
              <Input
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search service title or vendor name..."
                className="pl-9"
              />
            </div>
            <select
              value={approvalFilter}
              onChange={(e) => setApprovalFilter(e.target.value)}
              aria-label="Filter by approval status"
              className="h-10 rounded-xl border border-[#EAE2D6] bg-[#FFFDF9] px-3 text-xs dark:border-[#2B252E] dark:bg-[#171419]"
            >
              <option value="">All Statuses</option>
              <option value="PENDING_APPROVAL">Pending Approval</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="DRAFT">Draft</option>
            </select>
          </Card>

          {vendorServicesQuery.isLoading ? (
            <Card className="p-8 text-center text-sm text-stone-500">
              Loading vendor services...
            </Card>
          ) : vendorServicesQuery.isError ? (
            <Card className="p-8 text-center text-sm text-rose-600">
              {vendorServicesQuery.error instanceof Error
                ? vendorServicesQuery.error.message
                : 'Unable to load vendor services.'}
            </Card>
          ) : submittedServices.length === 0 ? (
            <Card className="p-8 text-center text-sm text-stone-500">
              No vendor services match the current filter.
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {submittedServices.map((srv) => (
                <Card key={srv.id} className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge
                          variant={
                            srv.approvalStatus === 'APPROVED'
                              ? 'success'
                              : srv.approvalStatus === 'REJECTED'
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {srv.approvalStatus}
                        </Badge>
                        <Badge variant={srv.isActive ? 'success' : 'secondary'}>
                          {srv.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                      <h2 className="mt-2 font-display text-base font-bold">{srv.name}</h2>
                      <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                        {srv.vendor?.businessName ?? 'Vendor'} ({srv.vendor?.city ?? 'City'}) •{' '}
                        {srv.category?.name ?? 'Category'} • {srv.durationLabel}
                      </p>
                      {srv.description && (
                        <p className="mt-1 text-xs text-stone-600 dark:text-stone-300">
                          {srv.description}
                        </p>
                      )}
                      {srv.rejectionReason && (
                        <p className="mt-1 text-[11px] font-medium text-rose-600 dark:text-rose-400">
                          Rejection reason: {srv.rejectionReason}
                        </p>
                      )}
                    </div>
                    <div className="font-display text-base font-bold">
                      {formatCurrency(srv.basePrice)}
                    </div>
                  </div>

                  {rejectingId === srv.id ? (
                    <div className="space-y-2 border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
                      <Input
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="Provide rejection reason for vendor..."
                      />
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setRejectingId(null);
                            setRejectionReason('');
                          }}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          disabled={reviewMutation.isPending}
                          onClick={() => void handleReject(srv)}
                        >
                          Confirm Reject
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap justify-end gap-2 border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
                      <Button
                        size="sm"
                        disabled={reviewMutation.isPending}
                        onClick={() => void handleApprove(srv)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setRejectingId(srv.id);
                          setRejectionReason(srv.rejectionReason ?? '');
                        }}
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={statusMutation.isPending}
                        onClick={() => void handleToggleActive(srv)}
                      >
                        {srv.isActive ? 'Deactivate' : 'Activate'}
                      </Button>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      ) : (
        <>
          {isError && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
            >
              {error instanceof Error ? error.message : 'Unable to load service registry.'}
            </div>
          )}

          {isLoading ? (
            <Card className="p-8 text-center text-sm text-stone-500">
              Loading service registry...
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {registryServices.map((srv) => (
                <Card key={srv.id} className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-orange-600 dark:text-orange-400">
                          {srv.key}
                        </span>
                        <Badge variant="outline">{srv.integrationType}</Badge>
                      </div>
                      <h2 className="mt-2 font-display text-base font-bold text-stone-900 dark:text-stone-50">
                        {srv.name}
                      </h2>
                    </div>
                    <Badge variant={srv.status === ServiceStatus.ACTIVE ? 'success' : 'secondary'}>
                      {srv.status}
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">
                    {srv.description}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {srv.capabilities.map((cap) => (
                      <Badge key={cap} variant="secondary">
                        {cap}
                      </Badge>
                    ))}
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-[#EAE2D6] pt-3 dark:border-[#2B252E]">
                    <code className="text-[11px] text-stone-500 dark:text-stone-400">
                      {srv.apiPrefix}
                    </code>
                    <span className="text-[11px] font-medium text-stone-400">
                      Managed via backend config
                    </span>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
