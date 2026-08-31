import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Spinner from '../components/Spinner';
import ThemeToggle from '../components/ThemeToggle';

/**
 * Public registration. Always creates a plain resident account — the server
 * ignores any `role` in the body, so staff and admin accounts can only be made
 * by an existing admin.
 */
export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirm: '',
    room: '',
    phone: '',
  });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();

    if (form.password !== form.confirm) {
      setError('The two passwords do not match');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        room: form.room.trim() || undefined,
        phone: form.phone.trim() || undefined,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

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
          <h1 className="text-lg font-semibold tracking-tight">Create an account</h1>
          <p className="mt-0.5 text-sm text-[color:var(--text-muted)]">
            For residents reporting maintenance issues.
          </p>

          <form onSubmit={submit} className="mt-4 space-y-3">
            <div>
              <label className="label" htmlFor="name">Full name</label>
              <input id="name" className="input" required value={form.name} onChange={set('name')} />
            </div>

            <div>
              <label className="label" htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                className="input"
                autoComplete="email"
                required
                value={form.email}
                onChange={set('email')}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="room">
                  Room <span className="font-normal text-[color:var(--text-muted)]">(optional)</span>
                </label>
                <input id="room" className="input" placeholder="204" value={form.room} onChange={set('room')} />
              </div>
              <div>
                <label className="label" htmlFor="phone">
                  Phone <span className="font-normal text-[color:var(--text-muted)]">(optional)</span>
                </label>
                <input id="phone" className="input" value={form.phone} onChange={set('phone')} />
              </div>
            </div>

            <div>
              <label className="label" htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                className="input"
                autoComplete="new-password"
                required
                minLength={6}
                value={form.password}
                onChange={set('password')}
              />
            </div>

            <div>
              <label className="label" htmlFor="confirm">Confirm password</label>
              <input
                id="confirm"
                type="password"
                className="input"
                autoComplete="new-password"
                required
                value={form.confirm}
                onChange={set('confirm')}
              />
            </div>

            {error ? <p className="field-error">{error}</p> : null}

            <button type="submit" className="btn btn-primary w-full" disabled={busy}>
              {busy ? <Spinner size={14} /> : null}
              Create account
            </button>
          </form>

          <p className="mt-4 text-center text-sm text-[color:var(--text-muted)]">
            Already registered?{' '}
            <Link to="/login" className="text-[color:var(--accent)] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
