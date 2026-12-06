import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Clock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../lib/api';
import { AppNotification } from '../types';

export const NotificationsPage: React.FC = () => {
  const { hasPermission } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ notifications: AppNotification[]; unreadCount: number }>(
        '/notifications?limit=100'
      );
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markRead = async (id: string) => {
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
    await loadNotifications();
  };

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'PATCH' });
    await loadNotifications();
  };

  const triggerPendingReminders = async () => {
    const res = await apiRequest<{ remindedCount: number }>('/notifications/send-pending-reminders', {
      method: 'POST',
    });
    alert(
      res.remindedCount > 0
        ? `Sent pending reminder for ${res.remindedCount} overdue order request(s).`
        : 'No overdue pending orders found.'
    );
    await loadNotifications();
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#C9A449]">Alert Centre</p>
          <h1 className="font-display text-3xl font-semibold text-[#FAF7F0] mt-1">
            Notifications ({unreadCount} Unread)
          </h1>
        </div>
        <div className="flex gap-2.5">
          {hasPermission('manage_orders') && (
            <button
              onClick={triggerPendingReminders}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#322D21] bg-[#16161B] px-3.5 py-2 text-xs text-[#E8D28E] hover:border-[#D4AF37] cursor-pointer"
            >
              <Clock className="h-3.5 w-3.5" />
              Check Pending Order Reminders
            </button>
          )}
          <button
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3.5 py-2 text-xs font-semibold text-[#0B0B0D] hover:bg-[#E5C65C] cursor-pointer"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark All Read
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-48 rounded-2xl bg-[#131317] border border-[#26231B] animate-pulse" />
      ) : notifications.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#2C281E] bg-[#121216] p-12 text-center">
          <Bell className="mx-auto h-10 w-10 text-[#6F685B]" />
          <p className="mt-3 text-sm text-[#B8B1A4]">No notifications yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => !n.isRead && markRead(n.id)}
              className={`rounded-xl border p-4 transition ${
                n.isRead
                  ? 'border-[#232018] bg-[#121216] text-[#9E9689]'
                  : 'border-[#D4AF37]/50 bg-[#1B1811] text-[#FAF7F0] cursor-pointer'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    {!n.isRead && <span className="h-2 w-2 rounded-full bg-[#D4AF37]" />}
                    <p className="text-sm font-semibold">{n.title}</p>
                  </div>
                  <p className="mt-1 text-xs text-[#B8B1A4]">{n.body}</p>
                </div>
                <span className="shrink-0 text-[11px] text-[#7D7669]">
                  {new Date(n.createdAt).toLocaleString()}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

