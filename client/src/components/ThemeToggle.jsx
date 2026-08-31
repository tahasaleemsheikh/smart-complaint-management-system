import { useEffect, useState } from 'react';

const STORAGE_KEY = 'theme';

const readPreference = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) || 'system';
  } catch {
    return 'system';
  }
};

/**
 * Light / dark / follow-the-OS. Writes `data-theme` on <html>, which the token
 * blocks in index.css key off — so nothing else in the app knows about theming.
 */
export default function ThemeToggle() {
  const [pref, setPref] = useState(readPreference);

  useEffect(() => {
    const root = document.documentElement;
    if (pref === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', pref);

    try {
      if (pref === 'system') localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, pref);
    } catch {
      /* private browsing — the choice just won't persist */
    }
  }, [pref]);

  // system → dark → light → system
  const cycle = () =>
    setPref((p) => (p === 'system' ? 'dark' : p === 'dark' ? 'light' : 'system'));

  const label =
    pref === 'system' ? 'Theme: follows your system' : `Theme: ${pref}`;

  return (
    <button
      type="button"
      onClick={cycle}
      className="btn btn-ghost"
      style={{ padding: '0.45rem' }}
      title={label}
      aria-label={`${label}. Click to change.`}
    >
      {pref === 'dark' ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : pref === 'light' ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" strokeLinecap="round" />
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
          <rect x="2" y="4" width="20" height="14" rx="2" />
          <path d="M8 21h8M12 18v3" strokeLinecap="round" />
        </svg>
      )}
    </button>
  );
}
