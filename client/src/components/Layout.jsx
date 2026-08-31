import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS } from '../lib/constants';
import { initials } from '../lib/format';
import NotificationBell from './NotificationBell';
import ThemeToggle from './ThemeToggle';
import CommandPalette from './CommandPalette';
import QrCodeModal from './QrCodeModal';

const NAV_BY_ROLE = {
  user: [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/my-complaints', label: 'My complaints' },
    { to: '/complaints/new', label: 'New complaint' },
  ],
  admin: [
    { to: '/admin', label: 'Dashboard' },
    { to: '/admin/complaints', label: 'Complaints' },
    { to: '/admin/users', label: 'People' },
    { to: '/admin/categories', label: 'Categories' },
    { to: '/admin/audit-logs', label: 'Audit Logs' },
    { to: '/admin/security', label: 'Security' },
    { to: '/admin/analytics', label: 'Analytics' },
  ],
  staff: [{ to: '/staff', label: 'My queue' }],
};

function navClass({ isActive }) {
  return [
    'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors',
    isActive
      ? 'bg-[color:var(--accent-wash)] text-[color:var(--accent)]'
      : 'text-[color:var(--text-secondary)] hover:bg-[color:var(--surface-sunken)] hover:text-[color:var(--text-primary)]',
  ].join(' ');
}

function UserMenu({ onOpenQr }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const signOut = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 hover:bg-[color:var(--surface-sunken)]"
        aria-expanded={open}
        aria-label="Account menu"
      >
        <span
          className="flex h-7 w-7 flex-none items-center justify-center rounded-full text-xs font-semibold"
          style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}
          aria-hidden="true"
        >
          {initials(user.name)}
        </span>
        <span className="hidden text-left sm:block">
          <span className="block text-xs font-medium leading-tight">{user.name}</span>
          <span className="block text-[11px] leading-tight text-[color:var(--text-muted)]">
            {ROLE_LABELS[user.role] ?? user.role}
          </span>
        </span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-[color:var(--text-muted)]">
          <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <div className="card animate-in absolute right-0 z-40 mt-2 w-56 overflow-hidden shadow-xl">
          <div className="border-b border-[color:var(--hairline)] px-3 py-2.5">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <p className="truncate text-xs text-[color:var(--text-muted)]">{user.email}</p>
          </div>
          <Link
            to="/profile"
            onClick={() => setOpen(false)}
            className="block px-3 py-2 text-sm hover:bg-[color:var(--surface-sunken)]"
          >
            Profile & settings
          </Link>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onOpenQr?.();
            }}
            className="block w-full px-3 py-2 text-left text-sm hover:bg-[color:var(--surface-sunken)]"
          >
            📱 Room QR Placard
          </button>
          <button
            type="button"
            onClick={signOut}
            className="block w-full border-t border-[color:var(--hairline)] px-3 py-2 text-left text-sm text-[color:var(--status-critical)] hover:bg-[color:var(--surface-sunken)]"
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export default function Layout() {
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const location = useLocation();

  // Collapse the mobile menu whenever the route changes.
  useEffect(() => setMobileOpen(false), [location.pathname]);

  const links = user ? NAV_BY_ROLE[user.role] ?? [] : [];

  return (
    <div className="min-h-screen">
      <header
        className="sticky top-0 z-30 border-b border-[color:var(--hairline)]"
        style={{ background: 'var(--surface-1)' }}
      >
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4">
          <Link to="/" className="flex flex-none items-center gap-2">
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg"
              style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}
              aria-hidden="true"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9l-3.8 3.8z" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="hidden text-sm font-semibold sm:block">FixIt</span>
          </Link>

          {user && (
            <nav className="ml-2 hidden items-center gap-1 md:flex" aria-label="Main">
              {links.map((l) => (
                <NavLink key={l.to} to={l.to} className={navClass} end={l.to === '/admin'}>
                  {l.label}
                </NavLink>
              ))}
            </nav>
          )}

          <div className="ml-auto flex items-center gap-1.5">
            {user && (
              <button
                type="button"
                onClick={() => setPaletteOpen(true)}
                className="hidden items-center gap-2 rounded-lg border border-[color:var(--hairline)] bg-[color:var(--surface-sunken)] px-2.5 py-1.5 text-xs text-[color:var(--text-muted)] hover:border-[color:var(--baseline)] hover:text-[color:var(--text-primary)] sm:flex transition-colors"
                title="Quick Search (Ctrl+K)"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <span>Search...</span>
                <kbd className="rounded border border-[color:var(--hairline)] bg-[color:var(--surface-1)] px-1 py-0.5 text-[9px] font-semibold">
                  Ctrl K
                </kbd>
              </button>
            )}

            <ThemeToggle />
            {user && <NotificationBell />}
            {user && <UserMenu onOpenQr={() => setQrOpen(true)} />}

            {user && links.length > 1 && (
              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                className="btn btn-ghost md:hidden"
                style={{ padding: '0.45rem' }}
                aria-label="Menu"
                aria-expanded={mobileOpen}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 6h18M3 12h18M3 18h18" strokeLinecap="round" />
                </svg>
              </button>
            )}
          </div>
        </div>

        {mobileOpen && user && (
          <nav
            className="animate-in border-t border-[color:var(--hairline)] px-4 py-2 md:hidden"
            aria-label="Main"
          >
            <div className="flex flex-col gap-1">
              {links.map((l) => (
                <NavLink key={l.to} to={l.to} className={navClass} end={l.to === '/admin'}>
                  {l.label}
                </NavLink>
              ))}
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        <Outlet />
      </main>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onOpenQr={() => setQrOpen(true)}
      />

      <QrCodeModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
      />
    </div>
  );
}

