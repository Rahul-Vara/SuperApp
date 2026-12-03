import { useState } from 'react';
import { VendorStatus } from '@superapp/types';
import { Badge, Button, Card } from '@superapp/ui';
import { useAdminVendorsQuery, useUpdateAdminVendorStatusMutation } from '@/hooks/useAdminQueries';

export function VendorsPage() {
  const { data: vendorsRes, isLoading, isError, error } = useAdminVendorsQuery();
  const updateVendorStatus = useUpdateAdminVendorStatusMutation();
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  const vendors = Array.isArray(vendorsRes?.data) ? vendorsRes.data : [];

  const handleStatusChange = async (id: string, name: string, status: VendorStatus) => {
    setFeedback(null);
    try {
      await updateVendorStatus.mutateAsync({ id, status });
      setFeedback({
        type: 'success',
        text: `Vendor "${name}" updated to ${status}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update vendor status.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          Vendor Management
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Approve or suspend partner merchants directly against PostgreSQL (/api/v1/vendors).
        </p>
      </div>

      {(feedback || isError) && (
        <div
          role={isError || feedback?.type === 'error' ? 'alert' : 'status'}
          className={`rounded-2xl border px-4 py-3 text-xs font-semibold ${
            isError || feedback?.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
          }`}
        >
          {feedback?.text ?? (error instanceof Error ? error.message : 'Failed to load vendors.')}
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#EAE2D6] bg-[#FAF7F2] text-xs font-semibold uppercase text-stone-500 dark:border-[#2B252E] dark:bg-[#1E1A22] dark:text-stone-400">
              <tr>
                <th className="px-5 py-3">Business</th>
                <th className="px-5 py-3">City</th>
                <th className="px-5 py-3">Category</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE2D6] dark:divide-[#2B252E]">
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-stone-500">
                    Loading vendors...
                  </td>
                </tr>
              ) : vendors.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-stone-500">
                    No vendors registered yet.
                  </td>
                </tr>
              ) : (
                vendors.map((vnd) => (
                  <tr key={vnd.id} className="hover:bg-stone-50/70 dark:hover:bg-[#1E1A22]/70">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-stone-900 dark:text-stone-50">
                        {vnd.businessName}
                      </div>
                      <div className="text-xs text-stone-500 dark:text-stone-400">
                        {vnd.ownerName} • {vnd.email}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-stone-600 dark:text-stone-300">{vnd.city}</td>
                    <td className="px-5 py-3.5 font-mono text-xs text-orange-600 dark:text-orange-400">
                      {vnd.categorySlug}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        variant={
                          vnd.status === VendorStatus.APPROVED
                            ? 'success'
                            : vnd.status === VendorStatus.PENDING
                              ? 'warning'
                              : 'danger'
                        }
                      >
                        {vnd.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex gap-2">
                        {vnd.status !== VendorStatus.APPROVED && (
                          <Button
                            size="sm"
                            disabled={updateVendorStatus.isPending}
                            onClick={() =>
                              void handleStatusChange(
                                vnd.id,
                                vnd.businessName,
                                VendorStatus.APPROVED,
                              )
                            }
                          >
                            Approve
                          </Button>
                        )}
                        {vnd.status !== VendorStatus.SUSPENDED && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={updateVendorStatus.isPending}
                            onClick={() =>
                              void handleStatusChange(
                                vnd.id,
                                vnd.businessName,
                                VendorStatus.SUSPENDED,
                              )
                            }
                          >
                            Suspend
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
