import { useState } from 'react';
import useFetch from '../../hooks/useFetch';
import PageHeader from '../../components/PageHeader';
import Modal from '../../components/Modal';
import Pagination from '../../components/Pagination';
import EmptyState from '../../components/EmptyState';
import Spinner from '../../components/Spinner';
import { formatDate, formatDateTime, initials } from '../../lib/format';

const ACTION_LABELS = {
  complaint_created: 'Complaint Created',
  complaint_updated: 'Complaint Updated',
  complaint_assigned: 'Complaint Assigned',
  complaint_status_changed: 'Status Changed',
  complaint_deleted: 'Complaint Deleted',
  user_created: 'User Created',
  user_updated: 'User Updated',
  user_deleted: 'User Deleted',
  category_created: 'Category Created',
  category_updated: 'Category Updated',
  category_deleted: 'Category Deleted',
  bulk_assign: 'Bulk Assigned',
  bulk_status_update: 'Bulk Status Updated',
  bulk_priority_update: 'Bulk Priority Updated',
};

const ACTION_TONES = {
  complaint_created: 'info',
  complaint_assigned: 'good',
  complaint_status_changed: 'good',
  complaint_deleted: 'danger',
  user_created: 'info',
  user_updated: 'warning',
  user_deleted: 'danger',
  category_created: 'info',
  category_updated: 'warning',
  category_deleted: 'danger',
  bulk_assign: 'good',
  bulk_status_update: 'good',
  bulk_priority_update: 'warning',
};

export default function ManageAuditLogs() {
  const [query, setQuery] = useState({
    action: '',
    resourceType: '',
    limit: 25,
    skip: 0,
  });
  const [page, setPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState(null);

  const { data: logs, meta, loading, error } = useFetch('/audit-logs', {
    params: {
      ...query,
      limit: query.limit,
      skip: (page - 1) * query.limit,
    },
  });

  const rows = logs || [];
  const total = meta?.total || 0;
  const pages = Math.ceil(total / query.limit) || 1;

  const patch = (next) => {
    setPage(1);
    setQuery((q) => ({ ...q, ...next }));
  };

  return (
    <>
      <PageHeader
        title="Audit Logs"
        subtitle="Immutable audit trail of all security, administration, and lifecycle actions."
      />

      {/* Filter Controls */}
      <div className="card card-pad mb-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label" htmlFor="filter-action">
              Action type
            </label>
            <select
              id="filter-action"
              className="select w-full"
              value={query.action}
              onChange={(e) => patch({ action: e.target.value })}
            >
              <option value="">All actions</option>
              {Object.entries(ACTION_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label" htmlFor="filter-resource">
              Resource
            </label>
            <select
              id="filter-resource"
              className="select w-full"
              value={query.resourceType}
              onChange={(e) => patch({ resourceType: e.target.value })}
            >
              <option value="">All resources</option>
              <option value="Complaint">Complaints</option>
              <option value="User">Users / Staff</option>
              <option value="Category">Categories</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              className="btn btn-ghost w-full"
              onClick={() => patch({ action: '', resourceType: '' })}
            >
              Reset filters
            </button>
          </div>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="card overflow-hidden">
        {loading && rows.length === 0 ? (
          <div className="flex justify-center py-14">
            <Spinner label="Loading audit trail" />
          </div>
        ) : error ? (
          <p className="px-4 py-10 text-center text-sm text-[color:var(--status-critical)]">
            {error}
          </p>
        ) : rows.length === 0 ? (
          <EmptyState
            title="No audit events found"
            message="No system actions match the current filter selection."
            actionLabel="Clear filters"
            onAction={() => patch({ action: '', resourceType: '' })}
          />
        ) : (
          <>
            <div className="scroll-x">
              <table className="table">
                <thead>
                  <tr>
                    <th style={{ width: '11rem' }}>Timestamp</th>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Resource</th>
                    <th>Changes</th>
                    <th style={{ width: '6rem' }}>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((log) => {
                    const tone = ACTION_TONES[log.action] || 'neutral';
                    return (
                      <tr key={log._id}>
                        <td className="whitespace-nowrap text-xs text-[color:var(--text-muted)]">
                          {formatDateTime(log.createdAt)}
                        </td>

                        <td className="whitespace-nowrap">
                          {log.actor ? (
                            <div className="flex items-center gap-2">
                              <span
                                className="flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs font-semibold"
                                style={{
                                  background: 'var(--accent-wash)',
                                  color: 'var(--accent)',
                                }}
                              >
                                {initials(log.actor.name || 'System')}
                              </span>
                              <div>
                                <span className="block text-xs font-medium">
                                  {log.actor.name}
                                </span>
                                <span className="block text-[11px] text-[color:var(--text-muted)]">
                                  {log.actor.role}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-[color:var(--text-muted)]">
                              System / Automated
                            </span>
                          )}
                        </td>

                        <td className="whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-md px-2 py-0.5 text-xs font-medium ${
                              tone === 'good'
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                                : tone === 'danger'
                                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                                  : tone === 'warning'
                                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
                                    : 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                            }`}
                          >
                            {ACTION_LABELS[log.action] || log.action}
                          </span>
                        </td>

                        <td className="whitespace-nowrap text-xs">
                          <span className="font-medium text-[color:var(--text-secondary)]">
                            {log.resourceType}
                          </span>
                        </td>

                        <td className="max-w-xs truncate text-xs text-[color:var(--text-muted)]">
                          {log.changes ? JSON.stringify(log.changes) : '—'}
                        </td>

                        <td>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setSelectedLog(log)}
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <Pagination
              page={page}
              pages={pages}
              total={total}
              limit={query.limit}
              onChange={setPage}
            />
          </>
        )}
      </div>

      {/* Inspect Modal */}
      <Modal
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="Audit Event Details"
        description={
          selectedLog
            ? `${ACTION_LABELS[selectedLog.action] || selectedLog.action} on ${selectedLog.resourceType}`
            : ''
        }
        footer={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setSelectedLog(null)}
          >
            Close
          </button>
        }
      >
        {selectedLog && (
          <div className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-[color:var(--text-muted)]">Timestamp:</span>
                <p className="font-medium">{formatDateTime(selectedLog.createdAt)}</p>
              </div>
              <div>
                <span className="text-[color:var(--text-muted)]">Actor:</span>
                <p className="font-medium">
                  {selectedLog.actor?.name || 'System'} ({selectedLog.actor?.email || 'N/A'})
                </p>
              </div>
              <div>
                <span className="text-[color:var(--text-muted)]">Resource Type:</span>
                <p className="font-medium">{selectedLog.resourceType}</p>
              </div>
              <div>
                <span className="text-[color:var(--text-muted)]">Resource ID:</span>
                <p className="font-mono text-[11px] truncate">{String(selectedLog.resourceId)}</p>
              </div>
              {selectedLog.ipAddress && (
                <div>
                  <span className="text-[color:var(--text-muted)]">IP Address:</span>
                  <p className="font-mono">{selectedLog.ipAddress}</p>
                </div>
              )}
            </div>

            <div>
              <span className="text-xs font-semibold text-[color:var(--text-muted)]">
                Recorded Changes & Payload:
              </span>
              <pre className="mt-1 max-h-60 overflow-y-auto rounded-lg bg-[color:var(--surface-sunken)] p-3 font-mono text-xs text-[color:var(--text-secondary)]">
                {JSON.stringify(selectedLog.changes, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
