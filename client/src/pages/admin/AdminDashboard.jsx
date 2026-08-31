import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useSocket } from '../../context/SocketContext';
import useComplaints from '../../hooks/useComplaints';
import useFetch from '../../hooks/useFetch';

import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import ComplaintTable from '../../components/ComplaintTable';
import AssignModal from '../../components/AssignModal';
import EmptyState from '../../components/EmptyState';
import Spinner from '../../components/Spinner';
import CategoryBarChart from '../../components/charts/CategoryBarChart';
import MonthlyTrendChart from '../../components/charts/MonthlyTrendChart';
import QrCodeModal from '../../components/QrCodeModal';
import { formatDuration, formatNumber } from '../../lib/format';

export default function AdminDashboard() {
  const { updateSignal } = useSocket();
  const [assigning, setAssigning] = useState(null);
  const [qrOpen, setQrOpen] = useState(false);

  const { data: summary, loading: sumLoading } = useFetch('/analytics/summary', {
    deps: [updateSignal],
  });
  const { data: byCategory, loading: catLoading } = useFetch('/analytics/by-category', {
    deps: [updateSignal],
  });
  const { data: monthly, loading: monLoading } = useFetch('/analytics/monthly', {
    params: { months: 6 },
    deps: [updateSignal],
  });

  // The queue that actually needs an admin: nothing has been assigned yet.
  const { items: unassigned, loading: queueLoading, reload } = useComplaints({
    status: 'pending',
    limit: 8,
    sort: '-createdAt',
  });

  return (
    <>
      <PageHeader
        title="Operations"
        subtitle="Everything reported across the building, and what needs you now."
      >
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setQrOpen(true)}
        >
          📱 Room QR Placards
        </button>
        <Link to="/admin/analytics" className="btn btn-ghost btn-sm">
          Full analytics
        </Link>
        <Link to="/admin/audit-logs" className="btn btn-ghost btn-sm">
          Audit logs
        </Link>
        <Link to="/admin/categories" className="btn btn-ghost btn-sm">
          Categories
        </Link>
        <Link to="/admin/complaints" className="btn btn-primary btn-sm">
          All complaints
        </Link>
      </PageHeader>

      {sumLoading ? (
        <div className="flex justify-center py-10">
          <Spinner label="Loading figures" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <StatCard
            label="Waiting on you"
            value={formatNumber(summary?.pending ?? 0)}
            hint="Unassigned"
            tone={summary?.pending ? 'warning' : undefined}
            to="/admin/complaints"
            emphasis
          />
          <StatCard
            label="Open total"
            value={formatNumber(summary?.open ?? 0)}
            hint="Pending, assigned or in progress"
            to="/admin/complaints"
          />
          <StatCard
            label="In progress"
            value={formatNumber(summary?.inProgress ?? 0)}
            hint="Staff on site"
            to="/admin/complaints"
          />
          <StatCard
            label="Resolution rate"
            value={`${summary?.resolutionRate ?? 0}%`}
            hint={`${formatNumber((summary?.resolved ?? 0) + (summary?.closed ?? 0))} of ${formatNumber(summary?.total ?? 0)} finished`}
            tone="good"
          />
          <StatCard
            label="Average fix time"
            value={
              summary?.avgResolutionHours ? formatDuration(summary.avgResolutionHours) : '—'
            }
            hint={
              summary?.slowestResolutionHours
                ? `Slowest ${formatDuration(summary.slowestResolutionHours)}`
                : undefined
            }
          />
        </div>
      )}

      {/* The one thing this page exists for: get pending work owned. */}
      <section className="card mt-4 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--hairline)] px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold">Unassigned queue</h2>
            <p className="mt-0.5 text-xs text-[color:var(--text-muted)]">
              Nobody owns these yet — assigning one notifies the staff member instantly.
            </p>
          </div>
          <Link
            to="/admin/complaints"
            className="text-xs text-[color:var(--accent)] hover:underline"
          >
            See all
          </Link>
        </div>

        {queueLoading && unassigned.length === 0 ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : unassigned.length === 0 ? (
          <EmptyState
            title="Queue is clear"
            message="Every complaint has an owner. New ones will land here the moment they are filed."
          />
        ) : (
          <ComplaintTable
            complaints={unassigned}
            showReporter
            showAssignee={false}
            onAssign={setAssigning}
          />
        )}
      </section>

      {/* Each chart component supplies its own frame, legend and table view. */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <CategoryBarChart data={byCategory ?? []} loading={catLoading} />
        <MonthlyTrendChart data={monthly ?? []} loading={monLoading} />
      </div>

      <AssignModal
        complaint={assigning}
        open={Boolean(assigning)}
        onClose={() => setAssigning(null)}
        onAssigned={() => {
          setAssigning(null);
          reload();
        }}
      />

      <QrCodeModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
      />
    </>
  );
}
