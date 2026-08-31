import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';
import Spinner from '../components/Spinner';
import { Badge } from '../components/StatusBadge';
import { departmentLabel, ROLE_LABELS } from '../lib/constants';
import { formatDate, initials } from '../lib/format';

export default function Profile() {
  const { user, updateProfile, logout } = useAuth();

  const [form, setForm] = useState({
    name: user.name ?? '',
    phone: user.phone ?? '',
    room: user.room ?? '',
    emailNotificationsEnabled: user.emailNotificationsEnabled !== false,
  });
  const [pw, setPw] = useState({ password: '', confirm: '' });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(null);

  const set = (k) => (e) => {
    setForm({ ...form, [k]: e.target.value });
    setSaved(null);
  };

  const saveDetails = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await updateProfile({
        name: form.name.trim(),
        phone: form.phone.trim(),
        room: form.room.trim(),
        emailNotificationsEnabled: form.emailNotificationsEnabled,
      });
      setSaved('Details updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();

    if (pw.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (pw.password !== pw.confirm) {
      setError('The two passwords do not match');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await updateProfile({ password: pw.password });
      setPw({ password: '', confirm: '' });
      setSaved('Password changed.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Your profile" subtitle="Contact details and password." />

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Identity card — the parts you can't edit yourself. */}
        <section className="card card-pad lg:col-span-1">
          <div className="flex items-center gap-3">
            <span
              className="flex h-12 w-12 flex-none items-center justify-center rounded-full text-base font-semibold"
              style={{ background: 'var(--accent-wash)', color: 'var(--accent)' }}
              aria-hidden="true"
            >
              {initials(user.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate font-semibold">{user.name}</p>
              <p className="truncate text-sm text-[color:var(--text-muted)]">{user.email}</p>
            </div>
          </div>

          <dl className="mt-4 space-y-3 border-t border-[color:var(--hairline)] pt-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[color:var(--text-muted)]">Role</dt>
              <dd>
                <Badge tone={user.role === 'admin' ? 'info' : 'neutral'}>
                  {ROLE_LABELS[user.role] ?? user.role}
                </Badge>
              </dd>
            </div>

            {user.role === 'staff' ? (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[color:var(--text-muted)]">Department</dt>
                <dd>{departmentLabel(user.department)}</dd>
              </div>
            ) : null}

            {user.createdAt ? (
              <div className="flex items-center justify-between gap-2">
                <dt className="text-[color:var(--text-muted)]">Member since</dt>
                <dd>{formatDate(user.createdAt)}</dd>
              </div>
            ) : null}
          </dl>

          <p className="mt-4 text-xs text-[color:var(--text-muted)]">
            Your email and role are managed by an administrator.
          </p>

          <button type="button" className="btn btn-ghost mt-4 w-full" onClick={logout}>
            Sign out
          </button>
        </section>

        <div className="space-y-4 lg:col-span-2">
          {/* One status line for both forms — they never submit at once. */}
          {saved ? (
            <p
              className="rounded-lg px-3 py-2 text-sm"
              style={{
                background: 'color-mix(in srgb, var(--status-good) 12%, var(--surface-1))',
                color: 'var(--success-text)',
              }}
              role="status"
            >
              {saved}
            </p>
          ) : null}
          {error ? <p className="field-error">{error}</p> : null}

          <form onSubmit={saveDetails} className="card card-pad">
            <h2 className="text-sm font-semibold">Details</h2>

            <div className="mt-3 space-y-3">
              <div>
                <label className="label" htmlFor="p-name">Full name</label>
                <input id="p-name" className="input" required value={form.name} onChange={set('name')} />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="p-room">
                    Room / office{' '}
                    <span className="font-normal text-[color:var(--text-muted)]">(optional)</span>
                  </label>
                  <input
                    id="p-room"
                    className="input"
                    placeholder="204"
                    value={form.room}
                    onChange={set('room')}
                  />
                </div>
                <div>
                  <label className="label" htmlFor="p-phone">
                    Phone{' '}
                    <span className="font-normal text-[color:var(--text-muted)]">(optional)</span>
                  </label>
                  <input id="p-phone" className="input" value={form.phone} onChange={set('phone')} />
                </div>
              </div>
            </div>

            <p className="mt-2 text-xs text-[color:var(--text-muted)]">
              Room and phone are pre-filled on complaints so staff can find you.
            </p>

            <div className="mt-4 border-t border-[color:var(--hairline)] pt-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.emailNotificationsEnabled}
                  onChange={(e) => {
                    setForm({ ...form, emailNotificationsEnabled: e.target.checked });
                    setSaved(null);
                  }}
                  className="checkbox checkbox-sm"
                />
                <span className="text-sm">Receive email notifications about your complaints</span>
              </label>
              <p className="mt-2 text-xs text-[color:var(--text-muted)]">
                You'll be notified via email when complaints are assigned, updated, or resolved.
              </p>
            </div>

            <button type="submit" className="btn btn-primary mt-4" disabled={busy}>
              {busy ? <Spinner size={14} /> : null}
              Save details
            </button>
          </form>

          <form onSubmit={savePassword} className="card card-pad">
            <h2 className="text-sm font-semibold">Change password</h2>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="p-pass">New password</label>
                <input
                  id="p-pass"
                  type="password"
                  className="input"
                  autoComplete="new-password"
                  minLength={6}
                  value={pw.password}
                  onChange={(e) => {
                    setPw({ ...pw, password: e.target.value });
                    setSaved(null);
                  }}
                />
              </div>
              <div>
                <label className="label" htmlFor="p-confirm">Confirm</label>
                <input
                  id="p-confirm"
                  type="password"
                  className="input"
                  autoComplete="new-password"
                  value={pw.confirm}
                  onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary mt-4"
              disabled={busy || !pw.password}
            >
              {busy ? <Spinner size={14} /> : null}
              Change password
            </button>
          </form>
        </div>
      </div>
    </>
  );
}
