import { Link } from 'react-router-dom';

/** Shown instead of a bare empty table, with the action that fills it. */
export default function EmptyState({ title, message, actionLabel, actionTo, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <div
        className="mb-3 flex h-11 w-11 items-center justify-center rounded-full"
        style={{ background: 'var(--surface-sunken)' }}
        aria-hidden="true"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1.75">
          <path d="M9 12h6M9 16h4M8 4h8l4 4v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h3z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      <p className="font-medium">{title}</p>
      {message ? (
        <p className="mt-1 max-w-sm text-sm text-[color:var(--text-muted)]">{message}</p>
      ) : null}

      {actionTo ? (
        <Link to={actionTo} className="btn btn-primary mt-4">
          {actionLabel}
        </Link>
      ) : onAction ? (
        <button type="button" onClick={onAction} className="btn btn-ghost mt-4">
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}
