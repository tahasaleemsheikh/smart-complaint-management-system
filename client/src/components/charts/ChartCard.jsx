import { useState } from 'react';

/**
 * Frame for every chart on the analytics page: a title, an optional legend row,
 * and a chart / table toggle.
 *
 * The table view is not optional polish — it is how the numbers stay reachable
 * for anyone the colour encoding doesn't serve, and it makes exact values
 * available without hunting for a tooltip.
 */
export default function ChartCard({ title, subtitle, legend, table, empty, children }) {
  const [view, setView] = useState('chart');

  return (
    <section className="card overflow-hidden">
      <header className="flex flex-wrap items-start justify-between gap-3 px-4 pb-3 pt-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">{title}</h2>
          {subtitle ? (
            <p className="mt-0.5 text-xs text-[color:var(--text-muted)]">{subtitle}</p>
          ) : null}
        </div>

        {table ? (
          <div
            className="flex flex-none rounded-lg p-0.5"
            style={{ background: 'var(--surface-sunken)' }}
            role="group"
            aria-label={`${title} view`}
          >
            {['chart', 'table'].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                aria-pressed={view === v}
                className="rounded-md px-2 py-1 text-xs font-medium capitalize transition-colors"
                style={{
                  background: view === v ? 'var(--surface-1)' : 'transparent',
                  color: view === v ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                {v}
              </button>
            ))}
          </div>
        ) : null}
      </header>

      {/* Legend lives above the plot, so identity is established before reading. */}
      {legend && view === 'chart' ? <div className="px-4 pb-2">{legend}</div> : null}

      <div className="px-2 pb-3">
        {empty ? (
          <p className="px-2 py-10 text-center text-sm text-[color:var(--text-muted)]">
            {empty}
          </p>
        ) : view === 'chart' ? (
          children
        ) : (
          <div className="scroll-x px-2">{table}</div>
        )}
      </div>
    </section>
  );
}

/**
 * Legend swatches. The label text stays in an ink token; the mark beside it
 * carries the colour.
 */
export function ChartLegend({ items }) {
  return (
    <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
      {items.map((it) => (
        <li key={it.label} className="flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-block flex-none rounded-sm"
            style={{ width: 10, height: 10, background: it.color }}
          />
          <span className="text-xs text-[color:var(--text-secondary)]">{it.label}</span>
        </li>
      ))}
    </ul>
  );
}
