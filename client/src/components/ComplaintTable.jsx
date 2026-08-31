import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge';
import PriorityBadge from './PriorityBadge';
import SlaBadge from './SlaBadge';
import { formatDate, timeAgo } from '../lib/format';
import { departmentLabel } from '../lib/constants';

/**
 * The shared complaint list. A table on wide screens, stacked cards on narrow
 * ones — the same data either way.
 */
export default function ComplaintTable({
  complaints,
  showReporter = false,
  showAssignee = true,
  showSla = true,
  selectable = false,
  selectedIds = [],
  onToggleSelect,
  onToggleSelectAll,
  onAssign,
}) {
  const allSelected =
    complaints.length > 0 && complaints.every((c) => selectedIds.includes(c._id));
  const someSelected =
    complaints.some((c) => selectedIds.includes(c._id)) && !allSelected;

  return (
    <>
      {/* ---------- wide: table ---------- */}
      <div className="scroll-x hidden md:block">
        <table className="table">
          <thead>
            <tr>
              {selectable && (
                <th style={{ width: '2.5rem' }}>
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm"
                    checked={allSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someSelected;
                    }}
                    onChange={onToggleSelectAll}
                    aria-label="Select all complaints on this page"
                  />
                </th>
              )}
              <th style={{ width: '5.5rem' }}>Ticket</th>
              <th>Complaint</th>
              {showReporter && <th>Reported by</th>}
              {showAssignee && <th>Assigned to</th>}
              <th style={{ width: '7rem' }}>Priority</th>
              <th style={{ width: '8rem' }}>Status</th>
              {showSla && <th style={{ width: '8rem' }}>SLA Target</th>}
              <th style={{ width: '7rem' }}>Filed</th>
              {onAssign && <th style={{ width: '5rem' }} />}
            </tr>
          </thead>
          <tbody>
            {complaints.map((c) => {
              const isSelected = selectedIds.includes(c._id);
              return (
                <tr
                  key={c._id}
                  className={isSelected ? 'bg-[color:var(--accent-wash)]/40' : undefined}
                >
                  {selectable && (
                    <td>
                      <input
                        type="checkbox"
                        className="checkbox checkbox-sm"
                        checked={isSelected}
                        onChange={() => onToggleSelect?.(c._id)}
                        aria-label={`Select ticket #${c.ticketNo}`}
                      />
                    </td>
                  )}
                  <td className="whitespace-nowrap font-medium tabular-nums">
                    <Link to={`/complaints/${c._id}`} className="hover:text-[color:var(--accent)]">
                      #{c.ticketNo}
                    </Link>
                  </td>

                  <td className="max-w-md">
                    <Link to={`/complaints/${c._id}`} className="group block">
                      <span className="block truncate font-medium group-hover:text-[color:var(--accent)]">
                        {c.title}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-xs text-[color:var(--text-muted)]">
                        {c.category?.icon ? <span aria-hidden="true">{c.category.icon}</span> : null}
                        <span className="truncate">
                          {c.category?.name} · {c.location}
                        </span>
                      </span>
                    </Link>
                  </td>

                  {showReporter && (
                    <td className="whitespace-nowrap">
                      <span className="block text-sm">{c.createdBy?.name ?? '—'}</span>
                      {c.createdBy?.room ? (
                        <span className="text-xs text-[color:var(--text-muted)]">
                          Room {c.createdBy.room}
                        </span>
                      ) : null}
                    </td>
                  )}

                  {showAssignee && (
                    <td className="whitespace-nowrap">
                      {c.assignedTo ? (
                        <>
                          <span className="block text-sm">{c.assignedTo.name}</span>
                          <span className="text-xs text-[color:var(--text-muted)]">
                            {departmentLabel(c.assignedTo.department)}
                          </span>
                        </>
                      ) : (
                        <span className="text-sm text-[color:var(--text-muted)]">Unassigned</span>
                      )}
                    </td>
                  )}

                  <td>
                    <PriorityBadge priority={c.priority} />
                  </td>
                  <td>
                    <StatusBadge status={c.status} />
                  </td>
                  {showSla && (
                    <td>
                      <SlaBadge complaint={c} />
                    </td>
                  )}
                  <td
                    className="whitespace-nowrap text-xs text-[color:var(--text-muted)]"
                    title={formatDate(c.createdAt)}
                  >
                    {timeAgo(c.createdAt)}
                  </td>

                  {onAssign && (
                    <td>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => onAssign(c)}
                      >
                        {c.assignedTo ? 'Reassign' : 'Assign'}
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ---------- narrow: cards ---------- */}
      <div className="divide-y divide-[color:var(--hairline)] md:hidden">
        {complaints.map((c) => {
          const isSelected = selectedIds.includes(c._id);
          return (
            <div
              key={c._id}
              className={`p-4 ${isSelected ? 'bg-[color:var(--accent-wash)]/40' : ''}`}
            >
              <div className="flex items-start justify-between gap-3">
                {selectable && (
                  <input
                    type="checkbox"
                    className="checkbox checkbox-sm mt-1 flex-none"
                    checked={isSelected}
                    onChange={() => onToggleSelect?.(c._id)}
                    aria-label={`Select ticket #${c.ticketNo}`}
                  />
                )}
                <Link to={`/complaints/${c._id}`} className="min-w-0 flex-1">
                  <span className="text-xs tabular-nums text-[color:var(--text-muted)]">
                    #{c.ticketNo}
                  </span>
                  <span className="block font-medium leading-snug">{c.title}</span>
                  <span className="mt-0.5 block text-xs text-[color:var(--text-muted)]">
                    {c.category?.icon} {c.category?.name} · {c.location}
                  </span>
                </Link>
                <div className="flex flex-col items-end gap-1">
                  <StatusBadge status={c.status} />
                  {showSla && <SlaBadge complaint={c} size="xs" />}
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-[color:var(--text-muted)]">
                <PriorityBadge priority={c.priority} />
                <span>{timeAgo(c.createdAt)}</span>
                {showAssignee ? (
                  <span>· {c.assignedTo ? c.assignedTo.name : 'Unassigned'}</span>
                ) : null}
                {showReporter && c.createdBy ? <span>· by {c.createdBy.name}</span> : null}
              </div>

              {onAssign && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm mt-3 w-full"
                  onClick={() => onAssign(c)}
                >
                  {c.assignedTo ? 'Reassign' : 'Assign staff'}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
