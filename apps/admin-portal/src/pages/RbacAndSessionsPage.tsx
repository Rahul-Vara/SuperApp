import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, LogOut, ShieldCheck, Trash2, UserCheck } from 'lucide-react';
import { UserRole } from '@superapp/types';
import { Badge, Button, Card, Input, NoticeBanner } from '@superapp/ui';
import { adminApi } from '@/lib/api';
import { useAdminUsersQuery } from '@/hooks/useAdminQueries';
import { useAdminStore } from '@/store/useAdminStore';

interface RbacRoleRecord {
  id: string;
  code: string;
  name: string;
  description?: string | null;
  permissions: Array<{ permission: { code: string; description?: string | null } }>;
}

const ASSIGNABLE_ROLES = Object.values(UserRole);

export function RbacAndSessionsPage() {
  const { adminUser, logout } = useAdminStore();
  const qc = useQueryClient();

  const [targetUserId, setTargetUserId] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>(UserRole.ADMIN);
  const [isPrimary, setIsPrimary] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isSuperAdmin =
    adminUser?.role === UserRole.SUPER_ADMIN ||
    (adminUser?.roles ?? []).includes(UserRole.SUPER_ADMIN);

  const rolesQuery = useQuery({
    queryKey: ['admin', 'rbac', 'roles'],
    queryFn: () => adminApi.admin.roles(),
    retry: false,
  });

  const usersQuery = useAdminUsersQuery({ page: 1, limit: 50 });

  const sessionsQuery = useQuery({
    queryKey: ['admin', 'auth', 'sessions'],
    queryFn: () => adminApi.auth.sessions(),
    retry: false,
  });

  const assignMutation = useMutation({
    mutationFn: () =>
      adminApi.admin.assignRole({
        userId: targetUserId,
        role: selectedRole,
        isPrimary,
      }),
    onSuccess: async () => {
      setErrorMsg(null);
      setFeedback(`Assigned role ${selectedRole} successfully.`);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['admin', 'users'] }),
        qc.invalidateQueries({ queryKey: ['admin', 'rbac', 'roles'] }),
      ]);
    },
    onError: (err) => {
      setFeedback(null);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to assign role.');
    },
  });

  const revokeRoleMutation = useMutation({
    mutationFn: () =>
      adminApi.admin.revokeRole({
        userId: targetUserId,
        role: selectedRole,
      }),
    onSuccess: async () => {
      setErrorMsg(null);
      setFeedback(`Revoked role ${selectedRole} successfully.`);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['admin', 'users'] }),
        qc.invalidateQueries({ queryKey: ['admin', 'rbac', 'roles'] }),
      ]);
    },
    onError: (err) => {
      setFeedback(null);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to revoke role.');
    },
  });

  const revokeSessionMutation = useMutation({
    mutationFn: (sessionId: string) => adminApi.auth.revokeSession(sessionId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['admin', 'auth', 'sessions'] });
    },
  });

  const logoutAllMutation = useMutation({
    mutationFn: () => adminApi.auth.logoutAll(),
    onSuccess: () => logout(),
  });

  const roles = (rolesQuery.data?.data ?? []) as RbacRoleRecord[];
  const users = Array.isArray(usersQuery.data?.data) ? usersQuery.data.data : [];
  const sessions = sessionsQuery.data?.data ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          Admin Profile, RBAC & Sessions
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Inspect effective admin permissions, manage multi-role RBAC assignments, and revoke active refresh sessions.
        </p>
      </div>

      {/* Admin Profile Card */}
      <Card className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-orange-100 p-2.5 text-orange-600 dark:bg-orange-500/20 dark:text-orange-400">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-stone-900 dark:text-stone-50">
                {adminUser?.name ?? 'Authenticated Admin'}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">{adminUser?.email}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge variant="warning">Primary: {adminUser?.role ?? 'ADMIN'}</Badge>
                {(adminUser?.roles ?? []).map((r) => (
                  <Badge key={r} variant="outline">
                    {r}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => logoutAllMutation.mutate()}
            disabled={logoutAllMutation.isPending}
          >
            <LogOut className="h-4 w-4" />
            {logoutAllMutation.isPending ? 'Revoking...' : 'Logout All Devices'}
          </Button>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 text-xs font-semibold text-stone-700 dark:text-stone-200">
            Effective Permissions ({adminUser?.permissions?.length ?? 0})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(adminUser?.permissions ?? []).map((perm) => (
              <span
                key={perm}
                className="rounded-lg border border-stone-200 bg-stone-50 px-2 py-0.5 font-mono text-[11px] text-stone-700 dark:border-[#2B252E] dark:bg-[#1E1A22] dark:text-stone-300"
              >
                {perm}
              </span>
            ))}
          </div>
        </div>
      </Card>

      {/* Super Admin Role Assignment */}
      <Card className="p-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-orange-600 dark:text-orange-400" />
          <h2 className="font-display text-lg font-bold text-stone-900 dark:text-stone-50">
            Permission & Role Assignment (RBAC)
          </h2>
        </div>

        {!isSuperAdmin ? (
          <NoticeBanner
            className="mt-4"
            title="Super Admin Required for Role Mutations"
            description="Only SUPER_ADMIN accounts can assign or revoke user roles via /api/v1/admin/rbac/assign and /revoke."
          />
        ) : (
          <div className="mt-4 space-y-4">
            {feedback && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                {feedback}
              </div>
            )}
            {errorMsg && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300">
                {errorMsg}
              </div>
            )}

            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700 dark:text-stone-200">
                  Target User
                </label>
                {users.length > 0 ? (
                  <select
                    value={targetUserId}
                    onChange={(e) => setTargetUserId(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#EAE2D6] bg-white px-3 text-sm text-stone-900 dark:border-[#2B252E] dark:bg-[#141117] dark:text-stone-100"
                  >
                    <option value="">Select user...</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.email}) — {u.role}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    placeholder="User UUID"
                    value={targetUserId}
                    onChange={(e) => setTargetUserId(e.target.value)}
                  />
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-700 dark:text-stone-200">
                  Role
                </label>
                <select
                  value={selectedRole}
                  onChange={(e) => setSelectedRole(e.target.value as UserRole)}
                  className="h-10 w-full rounded-xl border border-[#EAE2D6] bg-white px-3 text-sm text-stone-900 dark:border-[#2B252E] dark:bg-[#141117] dark:text-stone-100"
                >
                  {ASSIGNABLE_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-end gap-2">
                <label className="flex h-10 cursor-pointer items-center gap-2 text-xs text-stone-700 dark:text-stone-200">
                  <input
                    type="checkbox"
                    checked={isPrimary}
                    onChange={(e) => setIsPrimary(e.target.checked)}
                    className="h-4 w-4 rounded border-stone-300 text-orange-600"
                  />
                  Set Primary
                </label>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={!targetUserId || assignMutation.isPending}
                onClick={() => assignMutation.mutate()}
              >
                {assignMutation.isPending ? 'Assigning...' : 'Assign Role'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={!targetUserId || revokeRoleMutation.isPending}
                onClick={() => revokeRoleMutation.mutate()}
              >
                {revokeRoleMutation.isPending ? 'Revoking...' : 'Revoke Role'}
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Role & Permission Matrix */}
      <Card className="p-6">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-orange-600 dark:text-orange-400" />
          <h2 className="font-display text-lg font-bold text-stone-900 dark:text-stone-50">
            Role & Permission Matrix
          </h2>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {roles.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-[#EAE2D6] p-4 dark:border-[#2B252E]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-stone-900 dark:text-stone-50">
                  {r.name}
                </span>
                <Badge variant="warning">{r.code}</Badge>
              </div>
              {r.description && (
                <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">{r.description}</p>
              )}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {r.permissions.map((entry) => (
                  <span
                    key={entry.permission.code}
                    className="rounded-md bg-stone-100 px-2 py-0.5 font-mono text-[11px] text-stone-700 dark:bg-[#241F29] dark:text-stone-300"
                  >
                    {entry.permission.code}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Active Refresh Sessions */}
      <Card className="p-6">
        <h2 className="font-display text-lg font-bold text-stone-900 dark:text-stone-50">
          Active Admin Sessions ({sessions.length})
        </h2>
        <div className="mt-4 space-y-2.5">
          {sessions.length === 0 ? (
            <p className="text-xs text-stone-500 dark:text-stone-400">No active sessions found.</p>
          ) : (
            sessions.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EAE2D6] px-4 py-3 text-xs dark:border-[#2B252E]"
              >
                <div>
                  <div className="font-semibold text-stone-900 dark:text-stone-100">
                    {s.userAgent || 'Browser / API Client'}
                  </div>
                  <div className="text-stone-500 dark:text-stone-400">
                    IP: {s.ipAddress || 'unknown'} · Expires{' '}
                    {new Date(s.expiresAt).toLocaleString()}
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={revokeSessionMutation.isPending}
                  onClick={() => revokeSessionMutation.mutate(s.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" /> Revoke
                </Button>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}

