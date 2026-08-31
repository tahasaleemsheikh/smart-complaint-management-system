import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import useComplaints from '../../hooks/useComplaints';
import useFetch from '../../hooks/useFetch';

import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import ComplaintFilters from '../../components/ComplaintFilters';
import ComplaintTable from '../../components/ComplaintTable';
import Pagination from '../../components/Pagination';
import EmptyState from '../../components/EmptyState';
import Spinner from '../../components/Spinner';
import { departmentLabel } from '../../lib/constants';
import { formatDuration, formatNumber } from '../../lib/format';

/**
 * Staff work in stages, so the queue leads with tabs rather than a status
 * dropdown — "what's new for me" and "what am I mid-way through" are different
 * jobs, and a staff member switches between them constantly.
 */
const TABS = [
  { key: 'assigned', label: 'New for you', status: 'assigned' },
  { key: 'in_progress', label: 'In progress', status: 'in_progress' },
  { key: 'resolved', label: 'Awaiting confirmation', status: 'resolved' },
  { key: 'all', label: 'Everything', status: '' },
];

export default function StaffDashboard() {
  const { user } = useAuth();
  const { updateSignal } = useSocket();

  const [tab, setTab] = useState('assigned');
  const [filters, setFilters] = useState({
    q: '',
    priority: '',
    category: '',
    page: 1,
    limit: 10,
    sort: '-createdAt',
  });

  const { data: categories } = useFetch('/categories');
  const { data: summary, loading: sumLoading } = useFetch('/analytics/summary', {
    deps: [updateSignal],
  });

  const activeTab = TABS.find((t) => t.key === tab) ?? TABS[0];

  // The server scopes every complaint query to this staff member's assignments,
  // so the tab only has to supply a status.
  const { items, meta, loading, error } = useComplaints({
    ...filters,
    status: activeTab.status,
  });

  const patch = (next) => setFilters((f) => ({ ...f, ...next }));

  // Tab counts, cheap because the summary endpoint is already role-scoped.
  const countFor = (key) =>
    ({
      assigned: summary?.assigned,
      in_progress: summary?.inProgress,
      resolved: summary?.resolved,
      all: summary?.total,
    })[key];

  return (
    <>
      <PageHeader
        title="Your work queue"
        subtitle={`${departmentLabel(user.department)} · assigned to you by an admin`}
      />

      {sumLoading ? (
        <div className="flex justify-center py-10">
          <Spinner label="Loading your figures" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="Open with you"
            value={formatNumber(summary?.open ?? 0)}
            hint="Not finished yet"
            tone={summary?.open ? 'warning' : undefined}
            emphasis
          />
          <StatCard
            label="In progress"
            value={formatNumber(summary?.inProgress ?? 0)}
            hint="You have started these"
          />
          <StatCard
            label="Finished"
            value={formatNumber((summary?.resolved ?? 0) + (summary?.closed ?? 0))}
            hint={
              summary?.resolutionRate != null
                ? `${summary.resolutionRate}% of everything assigned to you`
                : undefined
            }
            tone="good"
          />
          <StatCard
            label="Your average"
            value={
              summary?.avgResolutionHours ? formatDuration(summary.avgResolutionHours) : '—'
            }
            hint={
              summary?.avgResolutionHours ? 'Assignment to resolved' : 'Nothing resolved yet'
            }
          />
        </div>
      )}

      {/* Tabs */}
      <div
        className="scroll-x mt-5 flex gap-1 border-b"
        style={{ borderColor: 'var(--hairline)' }}
        role="tablist"
      >
        {TABS.map((t) => {
          const active = t.key === tab;
          const n = countFor(t.key);

          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(t.key);
                patch({ page: 1 });
              }}
              className="-mb-px whitespace-nowrap px-3 py-2 text-sm font-medium"
              style={{
                color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                borderBottom: `2px solid ${active ? 'var(--accent)' : 'transparent'}`,
              }}
            >
              {t.label}
              {n != null && n > 0 ? (
                <span className="ml-1.5 text-xs tabular-nums text-[color:var(--text-muted)]">
                  {n}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="mt-3">
        <ComplaintFilters
          value={filters}
          onChange={patch}
          categories={categories ?? []}
          total={meta.total}
          loading={loading}
        />
      </div>

      <div className="card overflow-hidden">
        {loading && items.length === 0 ? (
          <div className="flex justify-center py-14">
            <Spinner label="Loading your queue" />
          </div>
        ) : error ? (
          <p className="px-4 py-10 text-center text-sm text-[color:var(--status-critical)]">
            {error}
          </p>
        ) : items.length === 0 ? (
          <EmptyState
            title={
              tab === 'assigned'
                ? 'Nothing new for you'
                : tab === 'in_progress'
                  ? 'Nothing in progress'
                  : tab === 'resolved'
                    ? 'Nothing awaiting confirmation'
                    : 'Nothing assigned to you yet'
            }
            message={
              tab === 'assigned'
                ? 'When an admin assigns you a complaint it appears here, and you get a notification.'
                : tab === 'in_progress'
                  ? 'Open a complaint from “New for you” and start work on it.'
                  : 'Complaints you have marked resolved sit here until the reporter confirms.'
            }
          />
        ) : (
          <>
            {/* Reporter shown, assignee hidden — on this page it is always you. */}
            <ComplaintTable complaints={items} showReporter showAssignee={false} />
            <Pagination
              page={meta.page}
              pages={meta.pages}
              total={meta.total}
              limit={meta.limit}
              onChange={(page) => patch({ page })}
            />
          </>
        )}
      </div>
    </>
  );
}
