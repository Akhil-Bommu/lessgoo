import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { apiFetch } from './api';
import type { NotificationItem } from './types';
import { Button, Card, EmptyState, formatTimeOnlyIST } from './ui';

export default function NotificationsView({
  onOpenTrip,
  onUnreadChange,
}: {
  onOpenTrip: (tripId: string) => void;
  onUnreadChange: (count: number) => void;
}) {
  const [items, setItems] = useState<NotificationItem[]>([]);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ results: NotificationItem[]; unreadCount: number }>('/notifications');
      setItems(res.results);
      onUnreadChange(res.unreadCount);
    } catch {
      // ignore
    }
  }, [onUnreadChange]);

  useEffect(() => {
    load();
  }, [load]);

  const markRead = async (item: NotificationItem) => {
    if (!item.readAt) {
      await apiFetch(`/notifications/${item.id}/read`, { method: 'POST' });
      load();
    }
    if (item.tripId) onOpenTrip(item.tripId);
  };

  const markAllRead = async () => {
    await apiFetch('/notifications/read-all', { method: 'POST' });
    load();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#111111] sm:text-3xl">Notifications</h1>
          <p className="text-sm text-[#4A4842]">Seat requests, match alerts, fare changes, and cancellations.</p>
        </div>
        {items.some((i) => !i.readAt) && (
          <Button variant="secondary" size="sm" onClick={markAllRead}>
            <CheckCheck className="h-4 w-4" /> Mark all read
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <EmptyState title="All caught up" message="New ride alerts and seat updates will show up here." />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <Card
              key={n.id}
              color={n.readAt ? '#FFFFFF' : '#FFF2C6'}
              onClick={() => markRead(n)}
              className="flex items-start gap-3 p-4"
            >
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-[#111111] bg-[#FFC83D]">
                <Bell className="h-4 w-4 text-[#111111]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="truncate font-display text-sm font-extrabold text-[#111111]">{n.title}</div>
                  <span className="shrink-0 font-mono text-[10px] font-bold text-[#4A4842]">
                    {formatTimeOnlyIST(n.createdAt)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[#4A4842]">{n.body}</p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
