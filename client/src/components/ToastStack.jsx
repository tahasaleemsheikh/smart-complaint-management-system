import { useSocket } from '../context/SocketContext';

/** Keys match the `type` values emitted by the server's notify() calls. */
const TONE_COLOR = {
  new_complaint: 'var(--status-warning)',
  assigned: 'var(--accent)',
  status: 'var(--accent)',
  resolved: 'var(--status-good)',
  closed: 'var(--status-good)',
  info: 'var(--text-muted)',
};

/**
 * Live toasts for socket pushes. These are additive — the same events are also
 * persisted as notifications, so nothing is lost if a toast is missed.
 */
export default function ToastStack() {
  const { toasts, dismissToast } = useSocket();

  if (!toasts.length) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="card animate-in pointer-events-auto flex items-start gap-3 p-3 shadow-lg"
          style={{ borderLeft: `3px solid ${TONE_COLOR[t.type] ?? 'var(--accent)'}` }}
        >
          <p className="min-w-0 flex-1 text-sm">{t.message}</p>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="flex-none rounded p-0.5 text-[color:var(--text-muted)] hover:text-[color:var(--text-primary)]"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}
