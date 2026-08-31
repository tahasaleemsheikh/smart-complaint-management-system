import { useState } from 'react';

/**
 * 1–5 rating. Interactive by default; pass `readOnly` to display a stored value.
 * The number is always shown as text beside the stars, so the rating is never
 * carried by the glyphs alone.
 */
export default function StarRating({ value = 0, onChange, readOnly = false, size = 22 }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;

  const Star = ({ filled }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"
      fill={filled ? 'var(--status-warning)' : 'none'}
      stroke={filled ? 'var(--status-warning)' : 'var(--text-muted)'}
      strokeWidth="1.5">
      <path
        d="M12 3.5l2.6 5.3 5.9.9-4.2 4.1 1 5.8-5.3-2.8-5.3 2.8 1-5.8-4.2-4.1 5.9-.9z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );

  if (readOnly) {
    return (
      <span className="flex items-center gap-1.5">
        <span className="flex" role="img" aria-label={`${value} out of 5`}>
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} filled={n <= value} />
          ))}
        </span>
        <span className="text-sm tabular-nums text-[color:var(--text-secondary)]">
          {value}/5
        </span>
      </span>
    );
  }

  return (
    <span className="flex items-center gap-2" onMouseLeave={() => setHover(0)}>
      <span className="flex">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            onMouseEnter={() => setHover(n)}
            aria-label={`${n} star${n === 1 ? '' : 's'}`}
            aria-pressed={value === n}
            className="rounded p-0.5 leading-none"
          >
            <Star filled={n <= shown} />
          </button>
        ))}
      </span>
      <span className="text-sm text-[color:var(--text-muted)]">
        {value ? `${value}/5` : 'Tap to rate'}
      </span>
    </span>
  );
}
