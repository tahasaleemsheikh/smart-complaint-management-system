/** Inline spinner, or a full-height centred one with `full`. */
export default function Spinner({ full = false, label = 'Loading', size = 20 }) {
  const ring = (
    <span
      className="spin"
      role="status"
      aria-label={label}
      style={{
        width: size,
        height: size,
        borderWidth: Math.max(2, Math.round(size / 10)),
      }}
    />
  );

  if (!full) return ring;

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
      {ring}
      <p className="text-sm text-[color:var(--text-muted)]">{label}…</p>
    </div>
  );
}
