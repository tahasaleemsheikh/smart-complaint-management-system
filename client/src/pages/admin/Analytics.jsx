import { useState } from 'react';
import { useSocket } from '../../context/SocketContext';
import useFetch from '../../hooks/useFetch';

import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import ExportModal from '../../components/ExportModal';
import Spinner from '../../components/Spinner';
import CategoryBarChart from '../../components/charts/CategoryBarChart';
import PriorityBarChart from '../../components/charts/PriorityBarChart';
import MonthlyTrendChart from '../../components/charts/MonthlyTrendChart';
import StaffPerformanceTable from '../../components/charts/StaffPerformanceTable';
import { formatDuration, formatNumber } from '../../lib/format';

const RANGES = [
  { months: 3, label: '3 months' },
  { months: 6, label: '6 months' },
  { months: 12, label: '12 months' },
];

export default function Analytics() {
  const { updateSignal } = useSocket();
  const [months, setMonths] = useState(6);
  const [exportOpen, setExportOpen] = useState(false);

  const { data: summary, loading: sumLoading } = useFetch('/analytics/summary', {
    deps: [updateSignal],
  });
  const { data: byCategory, loading: catLoading } = useFetch('/analytics/by-category', {
    deps: [updateSignal],
  });
  const { data: byPriority, loading: priLoading } = useFetch('/analytics/by-priority', {
    deps: [updateSignal],
  });
  const { data: monthly, loading: monLoading } = useFetch('/analytics/monthly', {
    params: { months },
    deps: [updateSignal],
  });
  const { data: perf, loading: perfLoading } = useFetch('/analytics/staff-performance', {
    deps: [updateSignal],
  });
  const { data: slaData, loading: slaLoading } = useFetch('/analytics/sla', {
    deps: [updateSignal],
  });

  const slaTotal = slaData?.total || 0;
  const slaBreached = slaData?.breached || 0;
  const slaCompliance = slaTotal > 0 ? Math.round(((slaTotal - slaBreached) / slaTotal) * 100) : 100;

  return (
    <>
      <PageHeader
        title="Analytics"
        subtitle="Volume, speed, SLA compliance and who is carrying the load."
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setExportOpen(true)}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Export data
          </button>

          {/* One filter row above the charts — it only drives the trend chart. */}
          <div
            className="flex rounded-lg p-0.5"
            style={{ background: 'var(--surface-sunken)' }}
            role="group"
            aria-label="Trend period"
          >
            {RANGES.map((r) => (
              <button
                key={r.months}
                type="button"
                onClick={() => setMonths(r.months)}
                aria-pressed={months === r.months}
                className="rounded-md px-2.5 py-1 text-xs font-medium transition-colors"
                style={{
                  background: months === r.months ? 'var(--surface-1)' : 'transparent',
                  color: months === r.months ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </PageHeader>

      {sumLoading ? (
        <div className="flex justify-center py-10">
          <Spinner label="Loading figures" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label="Total complaints"
              value={formatNumber(summary?.total ?? 0)}
              hint="All time"
              emphasis
            />
            <StatCard
              label="Still open"
              value={formatNumber(summary?.open ?? 0)}
              hint={`${formatNumber(summary?.pending ?? 0)} not yet assigned`}
              tone={summary?.pending ? 'warning' : undefined}
            />
            <StatCard
              label="Resolution rate"
              value={`${summary?.resolutionRate ?? 0}%`}
              hint="Resolved or closed"
              tone="good"
            />
            <StatCard
              label="High & urgent"
              value={formatNumber(summary?.highPriority ?? 0)}
              hint="All time, any status"
              tone={summary?.highPriority ? 'serious' : undefined}
            />
          </div>

          {/* Resolution speed: three related durations, so one card not three tiles. */}
          <section className="card card-pad mt-4">
            <h2 className="text-sm font-semibold">Resolution speed</h2>
            <p className="mt-0.5 text-xs text-[color:var(--text-muted)]">
              Submission to resolved, across{' '}
              {formatNumber((summary?.resolved ?? 0) + (summary?.closed ?? 0))} finished
              complaints.
            </p>

            <dl className="mt-3 grid grid-cols-3 gap-4">
              {[
                ['Fastest', summary?.fastestResolutionHours, 'good'],
                ['Average', summary?.avgResolutionHours, null],
                ['Slowest', summary?.slowestResolutionHours, 'serious'],
              ].map(([label, value, tone]) => (
                <div key={label}>
                  <dt className="text-xs uppercase tracking-wide text-[color:var(--text-muted)]">
                    {label}
                  </dt>
                  <dd
                    className="mt-1 text-lg font-semibold"
                    style={{
                      color: tone ? `var(--status-${tone})` : 'var(--text-primary)',
                      fontVariantNumeric: 'proportional-nums',
                    }}
                  >
                    {value ? formatDuration(value) : '—'}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          {/* SLA Performance Section */}
          <section className="card card-pad mt-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">SLA Target Compliance</h2>
                <p className="mt-0.5 text-xs text-[color:var(--text-muted)]">
                  Tracking resolution against priority-based SLA targets.
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  slaCompliance >= 90
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : slaCompliance >= 75
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                }`}
              >
                {slaCompliance}% compliant
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-lg bg-[color:var(--surface-sunken)] p-3">
                <span className="block text-xs uppercase tracking-wide text-[color:var(--text-muted)]">
                  Active SLA Tracking
                </span>
                <span className="mt-1 block text-lg font-semibold tabular-nums">
                  {slaTotal}
                </span>
              </div>
              <div className="rounded-lg bg-[color:var(--surface-sunken)] p-3">
                <span className="block text-xs uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                  On Track
                </span>
                <span className="mt-1 block text-lg font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {slaData?.onTrack ?? 0}
                </span>
              </div>
              <div className="rounded-lg bg-[color:var(--surface-sunken)] p-3">
                <span className="block text-xs uppercase tracking-wide text-amber-600 dark:text-amber-400">
                  Warning (&lt; 25% left)
                </span>
                <span className="mt-1 block text-lg font-semibold text-amber-600 dark:text-amber-400 tabular-nums">
                  {slaData?.warning ?? 0}
                </span>
              </div>
              <div className="rounded-lg bg-[color:var(--surface-sunken)] p-3">
                <span className="block text-xs uppercase tracking-wide text-rose-600 dark:text-rose-400">
                  Breached
                </span>
                <span className="mt-1 block text-lg font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                  {slaBreached}
                </span>
              </div>
            </div>
          </section>
        </>
      )}

      <div className="mt-4">
        <MonthlyTrendChart data={monthly ?? []} loading={monLoading} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <CategoryBarChart data={byCategory ?? []} loading={catLoading} />
        <PriorityBarChart data={byPriority ?? []} loading={priLoading} />
      </div>

      <div className="mt-4">
        <StaffPerformanceTable data={perf ?? []} loading={perfLoading} />
      </div>

      <ExportModal
        isOpen={exportOpen}
        filters={{ months }}
        onClose={() => setExportOpen(false)}
      />
    </>
  );
}
