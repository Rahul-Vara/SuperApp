import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Badge, Button, Card } from '@superapp/ui';
import { useAdminUsersQuery, useUpdateAdminUserStatusMutation } from '@/hooks/useAdminQueries';

export function UsersPage() {
  const [page, setPage] = useState(1);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );
  const { data: usersRes, isLoading, isError, error } = useAdminUsersQuery({ page, limit: 15 });
  const updateUserStatus = useUpdateAdminUserStatusMutation();

  const users = Array.isArray(usersRes?.data) ? usersRes.data : [];
  const pagination = usersRes?.pagination;

  const handleToggleActive = async (id: string, email: string, nextActive: boolean) => {
    setFeedback(null);
    try {
      await updateUserStatus.mutateAsync({ id, isActive: nextActive });
      setFeedback({
        type: 'success',
        text: `User ${email} ${nextActive ? 'activated' : 'suspended'}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update user status.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          User Management
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Inspect RBAC roles and activate or suspend user accounts in PostgreSQL (/api/v1/users).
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
          {feedback?.text ?? (error instanceof Error ? error.message : 'Failed to load users.')}
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#EAE2D6] bg-[#FAF7F2] text-xs font-semibold uppercase text-stone-500 dark:border-[#2B252E] dark:bg-[#1E1A22] dark:text-stone-400">
              <tr>
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE2D6] dark:divide-[#2B252E]">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-stone-500">
                    Loading users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-stone-500">
                    No users returned.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-stone-50/70 dark:hover:bg-[#1E1A22]/70">
                    <td className="px-5 py-3.5">
                      <div className="font-semibold text-stone-900 dark:text-stone-50">{u.name}</div>
                      <div className="text-xs text-stone-500 dark:text-stone-400">{u.email}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant="outline">{u.role}</Badge>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={u.isActive ? 'success' : 'danger'}>
                        {u.isActive ? 'Active' : 'Suspended'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={updateUserStatus.isPending}
                        onClick={() => void handleToggleActive(u.id, u.email, !u.isActive)}
                      >
                        {u.isActive ? 'Suspend' : 'Activate'}
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-xs text-stone-500">
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={!pagination.hasPrevious}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" /> Prev
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!pagination.hasNext}
              onClick={() => setPage((p) => p + 1)}
            >
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
