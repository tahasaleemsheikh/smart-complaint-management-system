import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSocket } from '../context/SocketContext';
import { timeAgo } from '../lib/format';

/** Keys match the `type` values emitted by the server's notify() calls. */
const TONE_COLOR = {
  new_complaint: 'var(--status-warning)',
  assigned: 'var(--accent)',
  status: 'var(--accent)',
  resolved: 'var(--status-good)',
  closed: 'var(--status-good)',
  info: 'var(--text-muted)',
};

export default function NotificationBell() {
  const { notifications, unreadCount, markRead, markAllRead, connected } = useSocket();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const navigate = useNavigate();

  // Close on outside click and on Escape.
  useEffect(() => {
    if (!open) return undefined;

    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const openNotification = (n) => {
    if (!n.isRead) markRead(n._id);
    setOpen(false);
    const id = n.complaint?._id ?? n.complaint;
    if (id) navigate(`/complaints/${id}`);
  };

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="btn btn-ghost relative"
        style={{ padding: '0.45rem' }}
        aria-label={
          unreadCount ? `Notifications, ${unreadCount} unread` : 'Notifications'
        }
        aria-expanded={open}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path
            d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8M13.7 21a2 2 0 0 1-3.4 0"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {unreadCount > 0 && (
          <span
            className="absolute -right-0.5 -top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full px-1 text-[10px] font-semibold leading-none"
            style={{
              background: 'var(--status-critical)',
              color: '#fff',
              boxShadow: '0 0 0 2px var(--surface-1)',
            }}
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="card animate-in absolute right-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden shadow-xl"
          role="dialog"
          aria-label="Notifications"
        >
          <div className="flex items-center justify-between border-b border-[color:var(--hairline)] px-3 py-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium">Notifications</span>
              <span
                title={connected ? 'Live updates connected' : 'Reconnecting…'}
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  background: connected ? 'var(--status-good)' : 'var(--text-muted)',
                }}
              />
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="text-xs text-[color:var(--accent)] hover:underline"
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-[min(24rem,60vh)] overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="px-3 py-8 text-center text-sm text-[color:var(--text-muted)]">
                Nothing yet. Updates on your complaints will appear here.
              </p>
            ) : (
              notifications.map((n) => (
                <button
                  key={n._id}
                  type="button"
                  onClick={() => openNotification(n)}
                  className="flex w-full items-start gap-2.5 border-b border-[color:var(--hairline)] px-3 py-2.5 text-left last:border-b-0 hover:bg-[color:var(--surface-sunken)]"
                  style={{
                    background: n.isRead ? undefined : 'var(--accent-wash)',
                  }}
                >
                  <span
                    className="mt-1.5 h-1.5 w-1.5 flex-none rounded-full"
                    style={{ background: TONE_COLOR[n.type] ?? 'var(--accent)' }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm leading-snug">{n.message}</span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-xs text-[color:var(--text-muted)]">
                      {n.complaint?.ticketNo ? <span>#{n.complaint.ticketNo}</span> : null}
                      <span>{timeAgo(n.createdAt)}</span>
                    </span>
                  </span>
                  {!n.isRead && (
                    <span className="sr-only">Unread</span>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
