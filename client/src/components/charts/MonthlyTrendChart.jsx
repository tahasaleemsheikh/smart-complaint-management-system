import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import useChartTheme from '../../hooks/useChartTheme';
import ChartCard, { ChartLegend } from './ChartCard';
import ChartTooltip from './ChartTooltip';

/**
 * Complaints raised vs. finished, by month.
 *
 * Two measures on the *same* scale (both are counts of complaints), so they
 * share one axis. This is deliberately not a dual-axis chart — a second y-scale
 * would let the two lines cross wherever the scaling happened to put them and
 * imply a relationship that isn't in the data.
 *
 * Reading it: the lines tracking together means the team is keeping up; a
 * widening gap means the backlog is growing.
 */
export default function MonthlyTrendChart({ data = [], loading }) {
  const c = useChartTheme();

  const series = [
    { key: 'created', name: 'Raised', color: c.series1 },
    { key: 'resolved', name: 'Resolved', color: c.series2 },
  ];

  const hasData = data.some((d) => d.created > 0 || d.resolved > 0);

  /** Series name at the final point, so identity doesn't depend on the legend. */
  const endLabel = (name) => (props) => {
    const { x, y, index } = props;
    if (index !== data.length - 1) return null;
    return (
      <text x={x + 9} y={y} dy={4} fontSize={11} fill={c.textSecondary}>
        {name}
      </text>
    );
  };

  return (
    <ChartCard
      title="Raised vs resolved"
      subtitle="Both lines count complaints, so they share one axis"
      legend={<ChartLegend items={series} />}
      empty={loading ? 'Loading…' : hasData ? null : 'No complaints in this period yet.'}
      table={
        <table className="table">
          <thead>
            <tr>
              <th>Month</th>
              <th className="num">Raised</th>
              <th className="num">Resolved</th>
              <th className="num">Net</th>
            </tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.month}>
                <td>{d.month}</td>
                <td className="num">{d.created}</td>
                <td className="num">{d.resolved}</td>
                <td className="num">{d.resolved - d.created}</td>
              </tr>
            ))}
          </tbody>
        </table>
      }
    >
      <ResponsiveContainer width="100%" height={250}>
        <LineChart data={data} margin={{ top: 8, right: 62, bottom: 4, left: 0 }}>
          {/* Horizontal rules only, hairline and solid — they support reading
              values without competing with the lines. */}
          <CartesianGrid stroke={c.gridline} strokeWidth={1} vertical={false} />

          <XAxis
            dataKey="month"
            tickLine={false}
            axisLine={{ stroke: c.baseline }}
            tick={{ fill: c.textMuted, fontSize: 11 }}
            dy={4}
          />
          <YAxis
            allowDecimals={false}
            tickLine={false}
            axisLine={false}
            tick={{ fill: c.textMuted, fontSize: 11 }}
            width={32}
          />

          <Tooltip
            content={<ChartTooltip />}
            cursor={{ stroke: c.gridline, strokeWidth: 1 }}
          />

          {series.map((s) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.name}
              stroke={s.color}
              strokeWidth={2}
              // 8px marker with a 2px surface ring, so overlapping points stay
              // countable where the two lines meet.
              dot={{ r: 4, fill: s.color, stroke: c.surface1, strokeWidth: 2 }}
              activeDot={{ r: 5.5, fill: s.color, stroke: c.surface1, strokeWidth: 2 }}
              label={endLabel(s.name)}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
