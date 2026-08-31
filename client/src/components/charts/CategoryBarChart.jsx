import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import useChartTheme from '../../hooks/useChartTheme';
import ChartCard from './ChartCard';
import ChartTooltip from './ChartTooltip';

/**
 * Which categories generate the most complaints.
 *
 * Horizontal bars because the category names are words — vertical bars would
 * force them to rotate, and rotated labels are slower to read.
 *
 * Every bar is the *same* hue. Categories are nominal: they have no order, so
 * shading them light-to-dark by count would encode the value twice and imply a
 * ranking scale that doesn't exist. Bar length already carries the magnitude.
 */
export default function CategoryBarChart({ data = [], loading }) {
  const c = useChartTheme();

  // Longest first — a ranked read is the point of this chart.
  const rows = [...data].sort((a, b) => b.count - a.count);

  return (
    <ChartCard
      title="Complaints by category"
      subtitle="All bars one hue — length carries the comparison"
      empty={loading ? 'Loading…' : rows.length ? null : 'No complaints filed yet.'}
      table={
        <table className="table">
          <thead>
            <tr>
              <th>Category</th>
              <th className="num">Total</th>
              <th className="num">Finished</th>
              <th className="num">Still open</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <td>
                  <span aria-hidden="true">{r.icon} </span>
                  {r.name}
                </td>
                <td className="num">{r.count}</td>
                <td className="num">{r.resolved}</td>
                <td className="num">{r.count - r.resolved}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer width="100%" height={Math.max(180, rows.length * 38 + 30)}>
        <BarChart
          data={rows}
          layout="vertical"
          margin={{ top: 4, right: 34, bottom: 4, left: 4 }}
          barCategoryGap={8}
        >
          {/* Value-axis rules only; no rule along the category axis. */}
          <CartesianGrid stroke={c.gridline} strokeWidth={1} horizontal={false} />

          <XAxis
            type="number"
            allowDecimals={false}
            tickLine={false}
            axisLine={{ stroke: c.baseline }}
            tick={{ fill: c.textMuted, fontSize: 11 }}
          />
          <YAxis
            type="category"
            dataKey="name"
            tickLine={false}
            axisLine={false}
            tick={{ fill: c.textSecondary, fontSize: 11 }}
            width={104}
          />

          <Tooltip
            content={
              <ChartTooltip
                formatter={(v, row) =>
                  `${v} (${row.payload.resolved} finished)`
                }
              />
            }
            cursor={{ fill: c.surfaceSunken }}
          />

          <Bar
            dataKey="count"
            name="Complaints"
            fill={c.series1}
            // Rounded at the data end, square where it meets the baseline, so
            // the bar still reads as anchored to zero.
            radius={[0, 4, 4, 0]}
            maxBarSize={24}
            isAnimationActive={false}
          >
            <LabelList
              dataKey="count"
              position="right"
              fill={c.textSecondary}
              fontSize={11}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
