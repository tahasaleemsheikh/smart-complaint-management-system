/**
 * Shared tooltip. Recharts' default is an unstyled white box, which ignores the
 * theme entirely — this one uses the surface tokens and keeps all text in ink,
 * with a colour swatch carrying series identity.
 */
export default function ChartTooltip({ active, payload, label, formatter }) {
  if (!active || !payload?.length) return null;

  return (
    <div
      className="rounded-lg px-2.5 py-2 shadow-lg"
      style={{
        background: 'var(--surface-1)',
        border: '1px solid var(--hairline)',
        // Never let the tooltip sit under the cursor's own hit target.
        pointerEvents: 'none',
      }}
    >
      {label != null && (
        <p className="mb-1 text-xs font-medium text-[color:var(--text-primary)]">{label}</p>
      )}

      <ul className="space-y-0.5">
        {payload.map((row) => (
          <li key={row.dataKey ?? row.name} className="flex items-center gap-2 text-xs">
            <span
              aria-hidden="true"
              className="inline-block flex-none rounded-sm"
              style={{ width: 8, height: 8, background: row.color ?? row.fill }}
            />
            <span className="text-[color:var(--text-secondary)]">{row.name}</span>
            <span className="ml-auto font-medium tabular-nums text-[color:var(--text-primary)]">
              {formatter ? formatter(row.value, row) : row.value}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
