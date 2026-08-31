import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { homeFor, useAuth } from '../context/AuthContext';
import Spinner from '../components/Spinner';
import ThemeToggle from '../components/ThemeToggle';

/** Seeded accounts, offered as one-click fills so the demo isn't a typing test.
 *  These match the first admin / staff / student created by server/src/seed.js. */
const DEMO = [
  { label: 'Admin', email: 'admin@campus.edu', password: 'admin123' },
  { label: 'Staff', email: 'ahmed@campus.edu', password: 'staff123' },
  { label: 'Resident', email: 'taha@campus.edu', password: 'user123' },
];

export default function Login() {
  const { login, user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const expired = params.get('expired') === '1';

  // Already signed in (or just restored a session) → go straight through.
  useEffect(() => {
    if (!loading && user) {
      navigate(location.state?.from ?? homeFor(user.role), { replace: true });
    }
  }, [user, loading, navigate, location.state]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const signedIn = await login(form.email.trim(), form.password);
      navigate(location.state?.from ?? homeFor(signedIn.role), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Spinner full label="Restoring your session" />;

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}
              aria-hidden="true"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9l-3.8 3.8z" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="text-base font-semibold">FixIt</span>
          </div>
          <ThemeToggle />
        </div>

        <div className="card card-pad">
          <h1 className="text-lg font-semibold tracking-tight">Sign in</h1>
          <p className="mt-0.5 text-sm text-[color:var(--text-muted)]">
            Track maintenance complaints from report to repair.
          </p>

          {expired && (
            <p
              className="mt-3 rounded-lg px-3 py-2 text-sm"
              style={{
                background: 'color-mix(in srgb, var(--status-warning) 12%, var(--surface-1))',
                color: 'var(--text-secondary)',
              }}
            >
              Your session expired. Please sign in again.
            </p>
          )}

          <form onSubmit={submit} className="mt-4 space-y-3">
            <div>
              <label className="label" htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                className="input"
                autoComplete="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>

            <div>
              <label className="label" htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                className="input"
                autoComplete="current-password"
                required
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>

            {error ? <p className="field-error">{error}</p> : null}

            <button type="submit" className="btn btn-primary w-full" disabled={busy}>
              {busy ? <Spinner size={14} /> : null}
              Sign in
            </button>
          </form>

          <p className="mt-4 text-center text-sm text-[color:var(--text-muted)]">
            No account?{' '}
            <Link to="/register" className="text-[color:var(--accent)] hover:underline">
              Register as a resident
            </Link>
          </p>
        </div>

        <div className="card mt-3 p-3">
          <p className="mb-2 text-xs font-medium text-[color:var(--text-muted)]">
            Seeded demo accounts
          </p>
          <div className="flex gap-2">
            {DEMO.map((d) => (
              <button
                key={d.label}
                type="button"
                className="btn btn-ghost btn-sm flex-1"
                onClick={() => {
                  setForm({ email: d.email, password: d.password });
                  setError(null);
                }}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
