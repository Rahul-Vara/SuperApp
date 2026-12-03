import { ServiceStatus } from '@superapp/types';
import { Badge, Card } from '@superapp/ui';
import { useAdminServiceRegistryQuery } from '@/hooks/useAdminQueries';

export function ServicesPage() {
  const { data: registryRes, isLoading, isError, error } = useAdminServiceRegistryQuery();
  const services = Array.isArray(registryRes?.data) ? registryRes.data : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
          Service Registry Management
        </h1>
        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
          Live modular service registry fetched from /api/v1/service-registry.
        </p>
      </div>

      {isError && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300"
        >
          {error instanceof Error ? error.message : 'Unable to load service registry.'}
        </div>
      )}

      {isLoading ? (
        <Card className="p-8 text-center text-sm text-stone-500">Loading service registry...</Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {services.map((srv) => (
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
              <p className="mt-1.5 text-xs text-stone-500 dark:text-stone-400">{srv.description}</p>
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
    </div>
  );
}
