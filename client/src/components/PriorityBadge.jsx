import { PRIORITY_META } from '../lib/constants';

/**
 * Priority is an ordered scale, so it gets the ordinal blue ramp rather than
 * four unrelated hues. Urgent additionally gets a heavier weight so it stands
 * out without relying on colour alone.
 */
const ORDINAL_VAR = {
  1: 'var(--ordinal-1)',
  2: 'var(--ordinal-2)',
  3: 'var(--ordinal-3)',
  4: 'var(--ordinal-4)',
};

export default function PriorityBadge({ priority }) {
  const meta = PRIORITY_META[priority];
  if (!meta) return null;

  const color = ORDINAL_VAR[meta.ordinal];

  return (
    <span
      className="badge"
      style={{
        background: `color-mix(in srgb, ${color} 14%, var(--surface-1))`,
        borderColor: `color-mix(in srgb, ${color} 32%, transparent)`,
        color: 'var(--text-primary)',
        fontWeight: meta.ordinal === 4 ? 600 : 500,
      }}
    >
      <span className="badge-dot" style={{ background: color }} aria-hidden="true" />
      {meta.label}
    </span>
  );
}
