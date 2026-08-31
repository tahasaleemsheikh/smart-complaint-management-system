import { useEffect, useState } from 'react';
import { PRIORITY_ORDER, STATUS_ORDER, priorityLabel, statusLabel } from '../lib/constants';

/**
 * Filter row that sits above the list — one row, controls left, result count
 * right, so scanning down the page never crosses a filter bar mid-content.
 *
 * Search is debounced so typing doesn't fire a request per keystroke.
 */
export default function ComplaintFilters({
  value,
  onChange,
  categories = [],
  staff = null,
  total,
  loading,
}) {
  const [term, setTerm] = useState(value.q ?? '');

  // Keep the box in step when the parent clears filters.
  useEffect(() => setTerm(value.q ?? ''), [value.q]);

  useEffect(() => {
    if (term === (value.q ?? '')) return undefined;
    const t = setTimeout(() => onChange({ q: term, page: 1 }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term]);

  const set = (patch) => onChange({ ...patch, page: 1 });

  const activeCount = [value.status, value.priority, value.category, value.assignedTo, value.q]
    .filter(Boolean).length;

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <div className="relative min-w-[12rem] flex-1 sm:max-w-xs">
        <span
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[color:var(--text-muted)]"
          aria-hidden="true"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
          </svg>
        </span>
        <input
          className="input"
          style={{ paddingLeft: '2rem' }}
          placeholder="Search title, place or #ticket"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          aria-label="Search complaints"
        />
      </div>

      <select
        className="select w-auto"
        value={value.status ?? ''}
        onChange={(e) => set({ status: e.target.value })}
        aria-label="Filter by status"
      >
        <option value="">All statuses</option>
        {STATUS_ORDER.map((s) => (
          <option key={s} value={s}>
            {statusLabel(s)}
          </option>
        ))}
      </select>

      <select
        className="select w-auto"
        value={value.priority ?? ''}
        onChange={(e) => set({ priority: e.target.value })}
        aria-label="Filter by priority"
      >
        <option value="">Any priority</option>
        {PRIORITY_ORDER.map((p) => (
          <option key={p} value={p}>
            {priorityLabel(p)}
          </option>
        ))}
      </select>

      <select
        className="select w-auto"
        value={value.category ?? ''}
        onChange={(e) => set({ category: e.target.value })}
        aria-label="Filter by category"
      >
        <option value="">All categories</option>
        {categories.map((c) => (
          <option key={c._id} value={c._id}>
            {c.name}
          </option>
        ))}
      </select>

      {/* Admin-only: narrow to one staff member, or to nobody. */}
      {staff && (
        <select
          className="select w-auto"
          value={value.assignedTo ?? ''}
          onChange={(e) => set({ assignedTo: e.target.value })}
          aria-label="Filter by assignee"
        >
          <option value="">Anyone</option>
          <option value="unassigned">Unassigned</option>
          {staff.map((s) => (
            <option key={s._id} value={s._id}>
              {s.name}
            </option>
          ))}
        </select>
      )}

      {activeCount > 0 && (
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() =>
            onChange({ q: '', status: '', priority: '', category: '', assignedTo: '', page: 1 })
          }
        >
          Clear
        </button>
      )}

      <p className="ml-auto text-xs text-[color:var(--text-muted)]">
        {loading ? 'Loading…' : `${total} complaint${total === 1 ? '' : 's'}`}
      </p>
    </div>
  );
}
