import { Link } from 'react-router-dom';

const TONE_COLOR = {
  good: 'var(--status-good)',
  warning: 'var(--status-warning)',
  serious: 'var(--status-serious)',
  critical: 'var(--status-critical)',
};

/**
 * A KPI tile. The dashboard's headline numbers are a row of these rather than a
 * chart — a handful of totals is a reading task, not a comparison task, and
 * charting six status counts would spend six hues to say very little.
 *
 * The number is the loudest thing in the tile; the label sits above it small and
 * quiet, and any context sits below it quieter still.
 */
export default function StatCard({ label, value, hint, tone, to, emphasis = false }) {
  const body = (
    <>
      <p className="text-xs font-medium uppercase tracking-wide text-[color:var(--text-muted)]">
        {label}
      </p>
      <p
        className="mt-1.5 leading-none"
        style={{
          fontSize: emphasis ? '2.25rem' : '1.75rem',
          fontWeight: 600,
          // A standalone hero number reads better with proportional figures.
          fontVariantNumeric: 'proportional-nums',
          color: TONE_COLOR[tone] ?? 'var(--text-primary)',
        }}
      >
        {value}
      </p>
      {hint ? (
        <p className="mt-1.5 text-xs text-[color:var(--text-muted)]">{hint}</p>
      ) : null}
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        className="card card-pad block transition-colors hover:bg-[color:var(--surface-sunken)]"
      >
        {body}
      </Link>
    );
  }

  return <div className="card card-pad">{body}</div>;
}
