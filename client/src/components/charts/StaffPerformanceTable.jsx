import useChartTheme from '../../hooks/useChartTheme';
import { departmentLabel } from '../../lib/constants';
import { formatDuration } from '../../lib/format';

/**
 * Staff throughput.
 *
 * A table rather than a chart, on purpose: there are five measures per person
 * (assigned, open, resolved, completion rate, speed, rating) on completely
 * different scales. Plotting them together would mean either a dual axis or six
 * charts; a table with one inline bar for the rate reads faster than both.
 */
export default function StaffPerformanceTable({ data = [], loading }) {
  const c = useChartTheme();

  if (loading) {
    return (
      <div className="card card-pad">
        <p className="text-sm text-[color:var(--text-muted)]">Loading…</p>
      </div>
    );
  }

  if (!data.length) {
    return (
      <div className="card card-pad">
        <h2 className="text-sm font-semibold">Staff performance</h2>
        <p className="mt-2 text-sm text-[color:var(--text-muted)]">
          Nothing to show yet — assign a complaint to a staff member first.
        </p>
      </div>
    );
  }

  return (
    <section className="card overflow-hidden">
      <header className="px-4 pb-3 pt-4">
        <h2 className="text-sm font-semibold">Staff performance</h2>
        <p className="mt-0.5 text-xs text-[color:var(--text-muted)]">
          Five measures on different scales, so this is a table rather than a chart
        </p>
      </header>

      <div className="scroll-x">
        <table className="table">
          <thead>
            <tr>
              <th>Staff</th>
              <th className="num">Assigned</th>
              <th className="num">Open</th>
              <th className="num">Finished</th>
              <th style={{ minWidth: '9rem' }}>Completion</th>
              <th className="num">Avg time</th>
              <th className="num">Rating</th>
            </tr>
          </thead>
          <tbody>
            {data.map((s) => (
              <tr key={s.staffId}>
                <td>
                  <span className="block font-medium">{s.name}</span>
                  <span className="text-xs text-[color:var(--text-muted)]">
                    {departmentLabel(s.department)}
                  </span>
                </td>
                <td className="num">{s.assigned}</td>
                <td className="num">{s.open}</td>
                <td className="num">{s.resolved}</td>

                <td>
                  <div className="flex items-center gap-2">
                    {/* Inline bar: a length is quicker to compare down a column
                        than a column of percentages. */}
                    <div
                      className="h-1.5 flex-1 overflow-hidden rounded-full"
                      style={{ background: c.surfaceSunken, minWidth: '3.5rem' }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${s.resolutionRate}%`,
                          background: c.series1,
                        }}
                      />
                    </div>
                    <span className="w-9 flex-none text-right text-xs tabular-nums text-[color:var(--text-secondary)]">
                      {s.resolutionRate}%
                    </span>
                  </div>
                </td>

                <td className="num text-[color:var(--text-secondary)]">
                  {formatDuration(s.avgResolutionHours)}
                </td>

                <td className="num">
                  {s.avgRating == null ? (
                    <span className="text-[color:var(--text-muted)]">—</span>
                  ) : (
                    <span title={`${s.ratingCount} rating${s.ratingCount === 1 ? '' : 's'}`}>
                      {s.avgRating.toFixed(1)}
                      <span className="text-[color:var(--text-muted)]"> / 5</span>
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
