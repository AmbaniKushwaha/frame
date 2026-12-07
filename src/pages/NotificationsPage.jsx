import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest, resolveMediaUrl } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function NotificationsPage() {
  const { setUnreadNotificationCount, showNotice } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyAll, setBusyAll] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest('/api/notifications')
      .then((data) => {
        if (!active) return;
        const list = data.notifications || [];
        setNotifications(list);
        setUnreadNotificationCount(list.filter((item) => !item.read).length);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load notifications.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [setUnreadNotificationCount]);

  const handleMarkRead = async (id) => {
    try {
      const res = await apiRequest(`/api/notifications/${id}/read`, { method: 'POST' });
      setNotifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, read: true } : item))
      );
      if (typeof res.unreadCount === 'number') {
        setUnreadNotificationCount(res.unreadCount);
      }
    } catch (err) {
      showNotice('error', err.message || 'Could not mark notification as read.');
    }
  };

  const handleMarkAllRead = async () => {
    if (busyAll) return;
    setBusyAll(true);
    try {
      await apiRequest('/api/notifications/read-all', { method: 'POST' });
      setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
      setUnreadNotificationCount(0);
    } catch (err) {
      showNotice('error', err.message || 'Could not mark notifications as read.');
    } finally {
      setBusyAll(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-xl">Notifications</h1>
          <p className="text-xs text-[var(--muted)]">Likes, comments, follows, and messages</p>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={busyAll}
            className="px-3.5 py-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] text-xs font-semibold hover:bg-[var(--surface-soft)] disabled:opacity-60"
          >
            Mark all read
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-[18px] border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="rounded-[20px] border border-[var(--line)] bg-[var(--surface)] divide-y divide-[var(--line)] overflow-hidden">
        {loading ? (
          <p className="p-6 text-center text-sm text-[var(--muted)]">Loading notifications...</p>
        ) : notifications.length === 0 ? (
          <p className="p-8 text-center text-sm text-[var(--muted)]">You are all caught up.</p>
        ) : (
          notifications.map((item) => {
            const actionLabel =
              item.type === 'like'
                ? 'liked your post'
                : item.type === 'comment'
                  ? 'commented on your post'
                  : item.type === 'message'
                    ? 'sent you a message'
                    : 'started following you';

            const targetUrl =
              item.targetUrl ||
              (item.type === 'follow'
                ? `/users/${encodeURIComponent(item.actor.username)}`
                : item.type === 'message'
                  ? (item.conversation ? `/messages/${item.conversation}` : '/messages')
                  : item.post?.id
                    ? `/posts/${item.post.id}`
                    : '/');

            return (
              <div
                key={item.id}
                className={`flex items-start gap-3 p-4 transition-colors ${
                  !item.read ? 'bg-[var(--lime)]/5' : ''
                }`}
              >
                <Link
                  to={`/users/${encodeURIComponent(item.actor.username)}`}
                  className="shrink-0"
                >
                  <img
                    src={resolveMediaUrl(item.actor.avatar) || '/images/default-avatar.svg'}
                    alt={item.actor.name}
                    className="w-10 h-10 rounded-full object-cover border border-[var(--line)]"
                  />
                </Link>

                <div className="flex-1 min-w-0">
                  <Link
                    to={targetUrl}
                    onClick={() => {
                      if (!item.read) handleMarkRead(item.id);
                    }}
                    className="block text-sm leading-snug hover:underline"
                  >
                    <span className="font-semibold">@{item.actor.username}</span>{' '}
                    <span>{actionLabel}</span>
                    {item.commentText && (
                      <span className="block mt-1 text-xs text-[var(--muted)] truncate">
                        “{item.commentText}”
                      </span>
                    )}
                  </Link>
                  <span className="text-[11px] text-[var(--muted)]">{item.date}</span>
                </div>

                {!item.read && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(item.id)}
                    className="px-2.5 py-1 rounded-lg border border-[var(--line)] text-[11px] font-semibold text-[var(--ink)] hover:bg-[var(--surface-soft)] shrink-0"
                  >
                    Mark read
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
