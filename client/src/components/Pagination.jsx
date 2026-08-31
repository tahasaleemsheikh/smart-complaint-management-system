/** Page controls. Hidden entirely when everything fits on one page. */
export default function Pagination({ page, pages, total, limit, onChange }) {
  if (!pages || pages <= 1) return null;

  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  // A short window around the current page, so 40 pages don't render 40 buttons.
  const window = [];
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  const end = Math.min(pages, start + 4);
  for (let i = start; i <= end; i += 1) window.push(i);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[color:var(--hairline)] px-4 py-3">
      <p className="text-xs text-[color:var(--text-muted)]">
        Showing <span className="font-medium text-[color:var(--text-secondary)]">{from}–{to}</span> of{' '}
        <span className="font-medium text-[color:var(--text-secondary)]">{total}</span>
      </p>

      <nav className="flex items-center gap-1" aria-label="Pagination">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onChange(page - 1)}
          disabled={page <= 1}
        >
          Prev
        </button>

        {start > 1 && <span className="px-1 text-xs text-[color:var(--text-muted)]">…</span>}

        {window.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            aria-current={p === page ? 'page' : undefined}
            className={p === page ? 'btn btn-primary btn-sm' : 'btn btn-ghost btn-sm'}
            style={{ minWidth: '2rem' }}
          >
            {p}
          </button>
        ))}

        {end < pages && <span className="px-1 text-xs text-[color:var(--text-muted)]">…</span>}

        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => onChange(page + 1)}
          disabled={page >= pages}
        >
          Next
        </button>
      </nav>
    </div>
  );
}
