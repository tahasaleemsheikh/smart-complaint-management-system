import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import useChartTheme, { ordinalRamp } from '../../hooks/useChartTheme';
import ChartCard from './ChartCard';
import ChartTooltip from './ChartTooltip';
import { PRIORITY_META, priorityLabel } from '../../lib/constants';

/**
 * How complaints are distributed across priority levels.
 *
 * Priority *is* ordered (low → urgent), which is what makes a light-to-dark ramp
 * of a single hue correct here rather than the four unrelated hues you'd use for
 * nominal categories. Darker reads as more severe, and the axis order matches.
 *
 * One series, so no legend — the title and the axis name it.
 */
export default function PriorityBarChart({ data = [], loading }) {
  const c = useChartTheme();
  const ramp = ordinalRamp(c);

  const rows = data.map((d) => ({
    ...d,
    label: priorityLabel(d.priority),
    ordinal: PRIORITY_META[d.priority]?.ordinal ?? 1,
  }));

  const total = rows.reduce((sum, r) => sum + r.count, 0);

  return (
    <ChartCard
      title="Complaints by priority"
      subtitle="One hue, light to dark — the scale is ordered"
      empty={loading ? 'Loading…' : total ? null : 'No complaints filed yet.'}
      table={
        <table className="table">
          <thead>
            <tr>
              <th>Priority</th>
              <th className="num">Complaints</th>
              <th className="num">Share</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.priority}>
                <td>{r.label}</td>
                <td className="num">{r.count}</td>
                <td className="num">
                  {total ? `${Math.round((r.count / total) * 100)}%` : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer width="100%" height={230}>
        <BarChart data={rows} margin={{ top: 20, right: 8, bottom: 4, left: 0 }}>
          <CartesianGrid stroke={c.gridline} strokeWidth={1} vertical={false} />

          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={{ stroke: c.baseline }}
            tick={{ fill: c.textSecondary, fontSize: 11 }}
            dy={4}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fill: c.textMuted, fontSize: 11 }}
            width={32}
          />

          <Tooltip content={<ChartTooltip />} cursor={{ fill: c.surfaceSunken }} />

          <Bar
            dataKey="count"
            name="Complaints"
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
            isAnimationActive={false}
          >
            {rows.map((r) => (
              <Cell key={r.priority} fill={ramp[r.ordinal - 1]} />
            ))}
            <LabelList
              dataKey="count"
              position="top"
              fill={c.textSecondary}
              fontSize={11}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
