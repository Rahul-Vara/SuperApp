import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Card } from '@superapp/ui';
import { useCustomerStore } from '@/store/useCustomerStore';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
  const { currentUser, authChecked } = useCustomerStore();

  if (!authChecked) {
    return (
      <Card className="mx-auto max-w-md p-8 text-center text-sm text-stone-500 dark:text-stone-400">
        Verifying your session...
      </Card>
    );
  }

  if (!currentUser) {
    const next = encodeURIComponent(`${pathname}${search}`);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  return <>{children}</>;
}

