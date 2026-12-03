import { Bell, Check, CheckCheck } from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@superapp/ui';
import { useNotificationsQuery } from '@/hooks/useSuperAppQueries';
import { customerApi } from '@/lib/api';
import { useCustomerStore } from '@/store/useCustomerStore';

export function NotificationsPage() {
  const { notifications, markNotificationRead, markAllNotificationsRead, currentUser } =
    useCustomerStore();
  const { data: apiNotifsResponse, refetch } = useNotificationsQuery(Boolean(currentUser));

  const apiNotifs = Array.isArray(apiNotifsResponse?.data)
    ? apiNotifsResponse.data.map((raw) => {
        const n = raw as {
          id: string;
          title: string;
          body: string;
          isRead: boolean;
          createdAt: string;
          channel?: string;
        };
        return {
          id: n.id,
          title: n.title,
          body: n.body,
          timeAgo: new Date(n.createdAt).toLocaleDateString('en-IN'),
          read: n.isRead,
          fromApi: true,
        };
      })
    : [];

  const merged = [
    ...apiNotifs,
    ...notifications.map((n) => ({ ...n, fromApi: false })),
  ];

  const handleMarkSingle = async (item: (typeof merged)[number]) => {
    if (item.fromApi) {
      try {
        await customerApi.notifications.markRead(item.id);
        void refetch();
      } catch {
        // Ignore transient network errors
      }
    } else {
      markNotificationRead(item.id);
    }
  };

  const renderItems = (list: typeof merged) =>
    list.length === 0 ? (
      <Card className="p-8 text-center text-sm text-stone-500 dark:text-stone-400">
        You are all caught up. No notifications in this view.
      </Card>
    ) : (
      <div className="space-y-3">
        {list.map((item) => (
          <Card
            key={item.id}
            className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between ${
              item.read
                ? 'opacity-85'
                : 'border-orange-300 bg-orange-50/40 dark:border-orange-500/35 dark:bg-orange-500/10'
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-orange-600 dark:bg-orange-500/20 dark:text-orange-300">
                <Bell className="h-4 w-4" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-sm font-bold">{item.title}</span>
                  {!item.read && <Badge>Unread</Badge>}
                </div>
                <p className="mt-1 text-xs text-stone-600 dark:text-stone-300">{item.body}</p>
                <div className="mt-1 text-[11px] text-stone-400">{item.timeAgo}</div>
              </div>
            </div>
            {!item.read && (
              <Button size="sm" variant="outline" onClick={() => void handleMarkSingle(item)}>
                <Check className="h-3.5 w-3.5" /> Mark Read
              </Button>
            )}
          </Card>
        ))}
      </div>
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-stone-900 dark:text-stone-50">
            Notifications Center
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Stay updated on order dispatches, healthcare safety notices, and service bookings.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={markAllNotificationsRead}>
          <CheckCheck className="h-4 w-4" /> Mark All Read
        </Button>
      </div>

      <Tabs defaultValue="all">
        <TabsList>
          <TabsTrigger value="all">All ({merged.length})</TabsTrigger>
          <TabsTrigger value="unread">
            Unread ({merged.filter((m) => !m.read).length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="all">{renderItems(merged)}</TabsContent>
        <TabsContent value="unread">{renderItems(merged.filter((m) => !m.read))}</TabsContent>
      </Tabs>
    </div>
  );
}

