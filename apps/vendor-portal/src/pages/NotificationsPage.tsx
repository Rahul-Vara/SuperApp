import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { Badge, Button, Card } from '@superapp/ui';
import { vendorApi } from '@/lib/api';

interface VendorNotificationItem {
  id: string;
  title: string;
  body: string;
  channel: string;
  isRead: boolean;
  createdAt: string;
}

export function NotificationsPage() {
  const qc = useQueryClient();
  const notifQuery = useQuery({
    queryKey: ['vendor', 'notifications'],
    queryFn: () => vendorApi.notifications.listMine(),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => vendorApi.notifications.markRead(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['vendor', 'notifications'] }),
  });

  const markAllRead = useMutation({
    mutationFn: () => vendorApi.notifications.markAllRead(),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['vendor', 'notifications'] }),
  });

  const items = Array.isArray(notifQuery.data?.data)
    ? (notifQuery.data.data as VendorNotificationItem[])
    : [];
  const unreadCount = items.filter((n) => !n.isRead).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
            Vendor Notifications ({unreadCount} unread)
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Real-time booking requests, customer cancellations, and platform updates.
          </p>
        </div>
        {unreadCount > 0 && (
          <Button
            size="sm"
            variant="outline"
            disabled={markAllRead.isPending}
            onClick={() => markAllRead.mutate()}
          >
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </Button>
        )}
      </div>

      {notifQuery.isLoading ? (
        <Card className="p-8 text-center text-sm text-stone-500">Loading notifications...</Card>
      ) : notifQuery.isError ? (
        <Card className="p-8 text-center text-sm text-rose-600">
          {notifQuery.error instanceof Error ? notifQuery.error.message : 'Failed to load notifications.'}
        </Card>
      ) : items.length === 0 ? (
        <Card className="p-10 text-center space-y-2">
          <Bell className="mx-auto h-8 w-8 text-stone-400" />
          <div className="font-display text-base font-bold">No notifications yet</div>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            New customer bookings and status updates will appear here automatically.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card key={n.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm font-bold text-stone-900 dark:text-stone-50">
                    {n.title}
                  </span>
                  {!n.isRead && <Badge variant="warning">Unread</Badge>}
                </div>
                <p className="text-xs text-stone-600 dark:text-stone-300">{n.body}</p>
                <div className="text-[11px] text-stone-400">
                  {new Date(n.createdAt).toLocaleString()}
                </div>
              </div>
              {!n.isRead && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={markRead.isPending}
                  onClick={() => markRead.mutate(n.id)}
                >
                  Mark Read
                </Button>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
