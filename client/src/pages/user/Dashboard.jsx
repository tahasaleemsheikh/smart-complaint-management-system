import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import useComplaints from '../../hooks/useComplaints';
import useFetch from '../../hooks/useFetch';

import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import ComplaintTable from '../../components/ComplaintTable';
import EmptyState from '../../components/EmptyState';
import Spinner from '../../components/Spinner';
import { formatDuration, formatNumber } from '../../lib/format';

/** First name only — "Welcome back, Taha" reads better than the full name. */
const firstName = (name = '') => name.trim().split(/\s+/)[0];

export default function UserDashboard() {
  const { user } = useAuth();
  const { updateSignal } = useSocket();

  // Analytics are role-scoped server-side, so this is already "my numbers".
  const { data: summary, loading: sumLoading } = useFetch('/analytics/summary', {
    deps: [updateSignal],
  });

  const { items: recent, loading: listLoading } = useComplaints({
    limit: 5,
    sort: '-createdAt',
  });

  // Complaints resolved and waiting on the reporter to confirm — the one thing
  // on this page that needs the resident to act.
  const { items: awaiting } = useComplaints({ status: 'resolved', limit: 5 });

  return (
    <>
      <PageHeader
        title={`Welcome back, ${firstName(user.name)}`}
        subtitle={
          user.room ? `Room ${user.room}` : 'Report a problem and follow it to the repair.'
        }
      >
        <Link to="/complaints/new" className="btn btn-primary btn-sm">
          Report a problem
        </Link>
      </PageHeader>

      {/* A row of KPI tiles rather than a chart — six totals is a reading task. */}
      {sumLoading ? (
        <div className="flex justify-center py-10">
          <Spinner label="Loading your figures" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="Reported"
            value={formatNumber(summary?.total ?? 0)}
            hint="All time"
            to="/my-complaints"
            emphasis
          />
          <StatCard
            label="Still open"
            value={formatNumber(summary?.open ?? 0)}
            hint="Being handled"
            tone={summary?.open ? 'warning' : undefined}
            to="/my-complaints"
          />
          <StatCard
            label="Resolved"
            value={formatNumber((summary?.resolved ?? 0) + (summary?.closed ?? 0))}
            hint={
              summary?.resolutionRate != null
                ? `${summary.resolutionRate}% of everything you filed`
                : undefined
            }
            tone="good"
            to="/my-complaints"
          />
          <StatCard
            label="Typical fix time"
            value={
              summary?.avgResolutionHours
                ? formatDuration(summary.avgResolutionHours)
                : '—'
            }
            hint={summary?.avgResolutionHours ? 'Average, start to fixed' : 'Nothing fixed yet'}
          />
        </div>
      )}

      {/* Waiting-on-you strip. Only rendered when there is something to do. */}
      {awaiting.length > 0 && (
        <section
          className="card mt-4 overflow-hidden"
          style={{ borderColor: 'color-mix(in srgb, var(--status-good) 35%, transparent)' }}
        >
          <div
            className="px-4 py-3"
            style={{ background: 'color-mix(in srgb, var(--status-good) 8%, var(--surface-1))' }}
          >
            <h2 className="text-sm font-semibold">
              {awaiting.length === 1
                ? 'One complaint is fixed — please confirm'
                : `${awaiting.length} complaints are fixed — please confirm`}
            </h2>
            <p className="mt-0.5 text-xs text-[color:var(--text-muted)]">
              Open it and either close it or say it's still broken.
            </p>
          </div>

          <ul className="divide-y divide-[color:var(--hairline)]">
            {awaiting.map((c) => (
              <li key={c._id}>
                <Link
                  to={`/complaints/${c._id}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-[color:var(--surface-sunken)]"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">
                      #{c.ticketNo} — {c.title}
                    </span>
                    <span className="block truncate text-xs text-[color:var(--text-muted)]">
                      Fixed by {c.assignedTo?.name ?? 'staff'} · {c.location}
                    </span>
                  </span>
                  <span className="btn btn-primary btn-sm flex-none">Review</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card mt-4 overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-[color:var(--hairline)] px-4 py-3">
          <h2 className="text-sm font-semibold">Recent complaints</h2>
          <Link to="/my-complaints" className="text-xs text-[color:var(--accent)] hover:underline">
            See all
          </Link>
        </div>

        {listLoading && recent.length === 0 ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : recent.length === 0 ? (
          <EmptyState
            title="Nothing reported yet"
            message="Broken AC, dead Wi-Fi, a leaking tap — report it and it gets a ticket number, an owner and a deadline."
            actionLabel="Report your first problem"
            actionTo="/complaints/new"
          />
        ) : (
          <ComplaintTable complaints={recent} />
        )}
      </section>
    </>
  );
}
