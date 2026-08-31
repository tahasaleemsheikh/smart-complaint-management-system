import { STATUS_META } from '../lib/constants';

/**
 * Tone → colour. The dot carries the colour; the text stays in an ink token.
 * Every badge is labelled, so colour is never the only signal.
 */
const TONE_COLOR = {
  good: 'var(--status-good)',
  warning: 'var(--status-warning)',
  serious: 'var(--status-serious)',
  critical: 'var(--status-critical)',
  info: 'var(--accent)',
  neutral: 'var(--text-muted)',
};

export function Badge({ tone = 'neutral', children, title }) {
  const color = TONE_COLOR[tone] ?? TONE_COLOR.neutral;

  return (
    <span
      className="badge"
      title={title}
      style={{
        // A wash of the tone against the surface, so the chip reads as tinted
        // rather than saturated.
        background: `color-mix(in srgb, ${color} 12%, var(--surface-1))`,
        borderColor: `color-mix(in srgb, ${color} 28%, transparent)`,
        color: 'var(--text-primary)',
      }}
    >
      <span className="badge-dot" style={{ background: color }} aria-hidden="true" />
      {children}
    </span>
  );
}

export default function StatusBadge({ status }) {
  const meta = STATUS_META[status] ?? { label: status, tone: 'neutral' };
  return (
    <Badge tone={meta.tone} title={meta.hint}>
      {meta.label}
    </Badge>
  );
}
