import { useState } from 'react';
import useComplaints from '../../hooks/useComplaints';
import useFetch from '../../hooks/useFetch';
import { useSocket } from '../../context/SocketContext';

import PageHeader from '../../components/PageHeader';
import ComplaintFilters from '../../components/ComplaintFilters';
import ComplaintTable from '../../components/ComplaintTable';
import AssignModal from '../../components/AssignModal';
import BulkOperationsModal from '../../components/BulkOperationsModal';
import ExportModal from '../../components/ExportModal';
import Pagination from '../../components/Pagination';
import EmptyState from '../../components/EmptyState';
import Spinner from '../../components/Spinner';
import { STATUS_ORDER, statusLabel } from '../../lib/constants';

const INITIAL = {
  q: '',
  status: '',
  priority: '',
  category: '',
  assignedTo: '',
  page: 1,
  limit: 15,
  sort: '-createdAt',
};

/** Saved views for the two jobs an admin does most. */
const QUICK = [
  { label: 'Needs assigning', patch: { status: 'pending', assignedTo: '', priority: '' } },
  { label: 'Urgent & open', patch: { status: 'pending,assigned,in_progress', priority: 'urgent' } },
];

export default function AllComplaints() {
  const { updateSignal } = useSocket();
  const [filters, setFilters] = useState(INITIAL);
  const [assigning, setAssigning] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  const { data: categories } = useFetch('/categories');
  const { data: staff } = useFetch('/users/staff', { deps: [updateSignal] });
  const { items, meta, loading, error, reload } = useComplaints(filters);

  const patch = (next) => {
    setSelectedIds([]);
    setFilters((f) => ({ ...f, ...next }));
  };
  const dirty = JSON.stringify(filters) !== JSON.stringify(INITIAL);

  const toggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (items.every((c) => selectedIds.includes(c._id))) {
      setSelectedIds([]);
    } else {
      setSelectedIds(items.map((c) => c._id));
    }
  };

  const selectedComplaints = items.filter((c) => selectedIds.includes(c._id));

  return (
    <>
      <PageHeader
        title="All complaints"
        subtitle="Every complaint in the system, newest first."
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setExportModalOpen(true)}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Export data
          </button>

          <select
            className="select w-auto"
            value={filters.sort}
            onChange={(e) => patch({ sort: e.target.value, page: 1 })}
            aria-label="Sort order"
          >
            <option value="-createdAt">Newest first</option>
            <option value="createdAt">Oldest first</option>
            <option value="-priority">Priority</option>
            <option value="-updatedAt">Recently updated</option>
            <option value="ticketNo">Ticket number</option>
          </select>
        </div>
      </PageHeader>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        {QUICK.map((v) => (
          <button
            key={v.label}
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => patch(v.patch)}
          >
            {v.label}
          </button>
        ))}
        {dirty && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => patch(INITIAL)}
          >
            Reset view
          </button>
        )}
      </div>

      <ComplaintFilters
        value={filters}
        onChange={patch}
        categories={categories ?? []}
        staff={staff ?? []}
        total={meta.total}
        loading={loading}
      />

      {/* Floating/Sticky Bulk Operations Toolbar */}
      {selectedIds.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[color:var(--accent-wash)] bg-[color:var(--surface-1)] p-3 shadow-md animate-in">
          <div className="flex items-center gap-2 text-sm font-medium">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[color:var(--accent)] text-xs text-white">
              {selectedIds.length}
            </span>
            <span>complaints selected</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setBulkModalOpen(true)}
            >
              Bulk actions
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setSelectedIds([])}
            >
              Clear selection
            </button>
          </div>
        </div>
      )}

      <div className="card overflow-hidden">
        {loading && items.length === 0 ? (
          <div className="flex justify-center py-14">
            <Spinner label="Loading complaints" />
          </div>
        ) : error ? (
          <p className="px-4 py-10 text-center text-sm text-[color:var(--status-critical)]">
            {error}
          </p>
        ) : items.length === 0 ? (
          <EmptyState
            title="Nothing matches this view"
            message={
              filters.status
                ? `No complaints are currently ${statusLabel(filters.status).toLowerCase()}.`
                : 'Try clearing a filter or widening the search.'
            }
            actionLabel="Reset view"
            onAction={() => patch(INITIAL)}
          />
        ) : (
          <>
            <ComplaintTable
              complaints={items}
              showReporter
              showSla
              selectable
              selectedIds={selectedIds}
              onToggleSelect={toggleSelect}
              onToggleSelectAll={toggleSelectAll}
              onAssign={setAssigning}
            />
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

      {/* Status legend, so the badge colours are explained once on the page. */}
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
        {STATUS_ORDER.map((s) => (
          <span key={s} className="text-xs text-[color:var(--text-muted)]">
            <strong className="font-medium text-[color:var(--text-secondary)]">
              {statusLabel(s)}
            </strong>
            {' — '}
            {
              {
                pending: 'not assigned yet',
                assigned: 'has an owner, not started',
                in_progress: 'being worked on',
                resolved: 'fixed, awaiting the reporter',
                closed: 'confirmed by the reporter',
                rejected: 'declined',
              }[s]
            }
          </span>
        ))}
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

      <BulkOperationsModal
        isOpen={bulkModalOpen}
        complaints={selectedComplaints}
        onClose={() => setBulkModalOpen(false)}
        onSuccess={() => {
          setSelectedIds([]);
          reload();
        }}
      />

      <ExportModal
        isOpen={exportModalOpen}
        filters={filters}
        onClose={() => setExportModalOpen(false)}
      />
    </>
  );
}
