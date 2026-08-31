import { STATUS_META } from '../lib/constants';
import { formatDateTime, timeAgo } from '../lib/format';

const TONE_COLOR = {
  good: 'var(--status-good)',
  warning: 'var(--status-warning)',
  serious: 'var(--status-serious)',
  critical: 'var(--status-critical)',
  info: 'var(--accent)',
  neutral: 'var(--text-muted)',
};

/**
 * The complaint's audit trail, straight from the embedded `timeline` array.
 * Each entry shows what changed, who changed it, and when — the answer to
 * "who dropped this?", which was the whole point of the system.
 */
export default function StatusTimeline({ timeline = [] }) {
  if (!timeline.length) {
    return (
      <p className="text-sm text-[color:var(--text-muted)]">No history recorded yet.</p>
    );
  }

  return (
    <ol className="relative ml-1">
      {timeline.map((entry, i) => {
        const meta = STATUS_META[entry.status] ?? { label: entry.status, tone: 'neutral' };
        const color = TONE_COLOR[meta.tone] ?? TONE_COLOR.neutral;
        const last = i === timeline.length - 1;
        const actor = entry.changedBy?.name ?? 'System';
        const actorRole = entry.changedBy?.role;

        return (
          <li key={`${entry.status}-${entry.at}-${i}`} className="relative flex gap-3 pb-5 last:pb-0">
            {/* Connector, drawn behind the marker and stopped at the last item. */}
            {!last && (
              <span
                aria-hidden="true"
                className="absolute left-[5px] top-[14px] bottom-0 w-px"
                style={{ background: 'var(--hairline)' }}
              />
            )}

            <span
              aria-hidden="true"
              className="relative z-10 mt-[5px] h-[11px] w-[11px] flex-none rounded-full"
              style={{
                background: color,
                // 2px surface ring so the marker never touches the connector.
                boxShadow: '0 0 0 2px var(--surface-1)',
              }}
            />

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-sm font-medium">{meta.label}</span>
                <span className="text-xs text-[color:var(--text-muted)]">
                  by {actor}
                  {actorRole && actorRole !== 'user' ? ` (${actorRole})` : ''}
                </span>
              </div>

              <p className="text-xs text-[color:var(--text-muted)]" title={formatDateTime(entry.at)}>
                {timeAgo(entry.at)}
              </p>

              {entry.remark ? (
                <p
                  className="mt-1.5 rounded-lg px-3 py-2 text-sm text-[color:var(--text-secondary)]"
                  style={{ background: 'var(--surface-sunken)' }}
                >
                  {entry.remark}
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
