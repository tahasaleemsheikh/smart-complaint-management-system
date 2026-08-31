import { useState } from 'react';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import useFetch from '../../hooks/useFetch';

import PageHeader from '../../components/PageHeader';
import Modal from '../../components/Modal';
import Pagination from '../../components/Pagination';
import EmptyState from '../../components/EmptyState';
import Spinner from '../../components/Spinner';
import { Badge } from '../../components/StatusBadge';
import {
  DEPARTMENTS,
  DEPARTMENT_LABELS,
  ROLE_LABELS,
  departmentLabel,
} from '../../lib/constants';
import { formatDate, initials } from '../../lib/format';

const ROLE_TONE = { admin: 'info', staff: 'good', user: 'neutral' };
const BLANK = {
  name: '',
  email: '',
  password: '',
  role: 'staff',
  department: 'general',
  phone: '',
  room: '',
};

export default function ManageUsers() {
  const { user: me } = useAuth();

  const [query, setQuery] = useState({ q: '', role: '', page: 1, limit: 15 });
  const [version, setVersion] = useState(0);

  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const { data: users, loading } = useFetch('/users', {
    params: query,
    deps: [version],
  });

  // useFetch unwraps `data`, so `meta` isn't available — page from what we asked
  // for and let the row count tell us whether another page exists.
  const rows = users ?? [];
  const patch = (next) => setQuery((q) => ({ ...q, page: 1, ...next }));
  const refresh = () => setVersion((v) => v + 1);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const create = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.post('/users', {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
        department: form.role === 'staff' ? form.department : undefined,
        phone: form.phone.trim() || undefined,
        room: form.room.trim() || undefined,
      });
      setCreating(false);
      setForm(BLANK);
      setNotice(`${form.name.trim()} can now sign in.`);
      refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.put(`/users/${editing._id}`, {
        name: editing.name.trim(),
        role: editing.role,
        department: editing.role === 'staff' ? editing.department || 'general' : undefined,
        phone: editing.phone ?? '',
        room: editing.room ?? '',
        isActive: editing.isActive,
      });
      setEditing(null);
      setNotice('Account updated.');
      refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const confirmRemove = async () => {
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.delete(`/users/${removing._id}`);
      setRemoving(null);
      // The server deactivates instead of deleting when history is linked, and
      // says so in `message` — pass that through rather than claiming a delete.
      setNotice(data.message ?? 'Account removed.');
      refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="People" subtitle="Residents, staff and administrators.">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => {
            setForm(BLANK);
            setError(null);
            setCreating(true);
          }}
        >
          Add account
        </button>
      </PageHeader>

      {notice ? (
        <p
          className="mb-3 rounded-lg px-3 py-2 text-sm"
          style={{
            background: 'color-mix(in srgb, var(--status-good) 12%, var(--surface-1))',
            color: 'var(--success-text)',
          }}
          role="status"
        >
          {notice}
        </p>
      ) : null}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input
          className="input min-w-[12rem] flex-1 sm:max-w-xs"
          placeholder="Search name, email or room"
          value={query.q}
          onChange={(e) => patch({ q: e.target.value })}
          aria-label="Search people"
        />

        <select
          className="select w-auto"
          value={query.role}
          onChange={(e) => patch({ role: e.target.value })}
          aria-label="Filter by role"
        >
          <option value="">All roles</option>
          <option value="user">Residents</option>
          <option value="staff">Staff</option>
          <option value="admin">Admins</option>
        </select>

        <p className="ml-auto text-xs text-[color:var(--text-muted)]">
          {loading ? 'Loading…' : `${rows.length} shown`}
        </p>
      </div>

      <div className="card overflow-hidden">
        {loading && rows.length === 0 ? (
          <div className="flex justify-center py-14">
            <Spinner label="Loading people" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="Nobody matches that"
            message="Try a different search or clear the role filter."
          />
        ) : (
          <>
            <div className="scroll-x">
              <table className="table">
                <thead>
                  <tr>
                    <th>Person</th>
                    <th style={{ width: '7rem' }}>Role</th>
                    <th style={{ width: '10rem' }}>Department</th>
                    <th style={{ width: '8rem' }}>Room / phone</th>
                    <th style={{ width: '7rem' }}>Joined</th>
                    <th style={{ width: '9rem' }} />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((u) => {
                    const isMe = u._id === me._id;

                    return (
                      <tr key={u._id} style={{ opacity: u.isActive ? 1 : 0.55 }}>
                        <td>
                          <div className="flex items-center gap-2.5">
                            <span
                              className="flex h-8 w-8 flex-none items-center justify-center rounded-full text-xs font-semibold"
                              style={{
                                background: 'var(--surface-sunken)',
                                color: 'var(--text-secondary)',
                              }}
                              aria-hidden="true"
                            >
                              {initials(u.name)}
                            </span>
                            <span className="min-w-0">
                              <span className="flex items-center gap-1.5">
                                <span className="truncate font-medium">{u.name}</span>
                                {isMe && (
                                  <span className="text-[11px] text-[color:var(--text-muted)]">
                                    (you)
                                  </span>
                                )}
                                {!u.isActive && (
                                  <span className="text-[11px] text-[color:var(--status-critical)]">
                                    deactivated
                                  </span>
                                )}
                              </span>
                              <span className="block truncate text-xs text-[color:var(--text-muted)]">
                                {u.email}
                              </span>
                            </span>
                          </div>
                        </td>

                        <td>
                          <Badge tone={ROLE_TONE[u.role]}>{ROLE_LABELS[u.role] ?? u.role}</Badge>
                        </td>

                        <td className="text-sm">
                          {u.role === 'staff' ? (
                            departmentLabel(u.department)
                          ) : (
                            <span className="text-[color:var(--text-muted)]">—</span>
                          )}
                        </td>

                        <td className="text-sm">
                          {u.room || u.phone ? (
                            <>
                              {u.room ? <span className="block">{u.room}</span> : null}
                              {u.phone ? (
                                <span className="block text-xs text-[color:var(--text-muted)]">
                                  {u.phone}
                                </span>
                              ) : null}
                            </>
                          ) : (
                            <span className="text-[color:var(--text-muted)]">—</span>
                          )}
                        </td>

                        <td className="whitespace-nowrap text-xs text-[color:var(--text-muted)]">
                          {u.createdAt ? formatDate(u.createdAt) : '—'}
                        </td>

                        <td>
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => {
                                setError(null);
                                setEditing({ ...u });
                              }}
                            >
                              Edit
                            </button>
                            {/* Self-removal is blocked server-side too; hiding
                                the button just avoids offering a dead action. */}
                            {!isMe && (
                              <button
                                type="button"
                                className="btn btn-ghost btn-sm"
                                onClick={() => {
                                  setError(null);
                                  setRemoving(u);
                                }}
                              >
                                Remove
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Only meaningful once a full page comes back. */}
            {(query.page > 1 || rows.length === query.limit) && (
              <div className="flex items-center justify-between gap-3 border-t border-[color:var(--hairline)] px-4 py-3">
                <p className="text-xs text-[color:var(--text-muted)]">Page {query.page}</p>
                <div className="flex gap-1">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={query.page <= 1}
                    onClick={() => setQuery((q) => ({ ...q, page: q.page - 1 }))}
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={rows.length < query.limit}
                    onClick={() => setQuery((q) => ({ ...q, page: q.page + 1 }))}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ---------------- create ---------------- */}
      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="Add an account"
        description="Staff and admin accounts can only be created here — public registration always makes a resident."
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setCreating(false)} disabled={busy}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={create} disabled={busy}>
              {busy ? <Spinner size={14} /> : null}
              Create account
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div>
            <label className="label" htmlFor="n-name">Full name</label>
            <input id="n-name" className="input" value={form.name} onChange={set('name')} />
          </div>
          <div>
            <label className="label" htmlFor="n-email">Email</label>
            <input id="n-email" type="email" className="input" value={form.email} onChange={set('email')} />
          </div>
          <div>
            <label className="label" htmlFor="n-pass">Temporary password</label>
            <input
              id="n-pass"
              className="input"
              value={form.password}
              onChange={set('password')}
              placeholder="At least 6 characters"
            />
            <p className="mt-1 text-xs text-[color:var(--text-muted)]">
              They can change it from their own profile after signing in.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="n-role">Role</label>
              <select id="n-role" className="select" value={form.role} onChange={set('role')}>
                <option value="user">Resident</option>
                <option value="staff">Staff</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            {form.role === 'staff' && (
              <div>
                <label className="label" htmlFor="n-dept">Department</label>
                <select id="n-dept" className="select" value={form.department} onChange={set('department')}>
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>{DEPARTMENT_LABELS[d]}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="n-room">
                Room <span className="font-normal text-[color:var(--text-muted)]">(optional)</span>
              </label>
              <input id="n-room" className="input" value={form.room} onChange={set('room')} />
            </div>
            <div>
              <label className="label" htmlFor="n-phone">
                Phone <span className="font-normal text-[color:var(--text-muted)]">(optional)</span>
              </label>
              <input id="n-phone" className="input" value={form.phone} onChange={set('phone')} />
            </div>
          </div>

          {error ? <p className="field-error">{error}</p> : null}
        </div>
      </Modal>

      {/* ---------------- edit ---------------- */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit account"
        description={editing?.email}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(null)} disabled={busy}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" onClick={saveEdit} disabled={busy}>
              {busy ? <Spinner size={14} /> : null}
              Save changes
            </button>
          </>
        }
      >
        {editing ? (
          <div className="space-y-3">
            <div>
              <label className="label" htmlFor="e-name">Full name</label>
              <input
                id="e-name"
                className="input"
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="e-role">Role</label>
                <select
                  id="e-role"
                  className="select"
                  value={editing.role}
                  onChange={(e) => setEditing({ ...editing, role: e.target.value })}
                  disabled={editing._id === me._id}
                >
                  <option value="user">Resident</option>
                  <option value="staff">Staff</option>
                  <option value="admin">Admin</option>
                </select>
                {editing._id === me._id ? (
                  <p className="mt-1 text-xs text-[color:var(--text-muted)]">
                    You can't change your own role.
                  </p>
                ) : null}
              </div>

              {editing.role === 'staff' && (
                <div>
                  <label className="label" htmlFor="e-dept">Department</label>
                  <select
                    id="e-dept"
                    className="select"
                    value={editing.department ?? 'general'}
                    onChange={(e) => setEditing({ ...editing, department: e.target.value })}
                  >
                    {DEPARTMENTS.map((d) => (
                      <option key={d} value={d}>{DEPARTMENT_LABELS[d]}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label" htmlFor="e-room">Room</label>
                <input
                  id="e-room"
                  className="input"
                  value={editing.room ?? ''}
                  onChange={(e) => setEditing({ ...editing, room: e.target.value })}
                />
              </div>
              <div>
                <label className="label" htmlFor="e-phone">Phone</label>
                <input
                  id="e-phone"
                  className="input"
                  value={editing.phone ?? ''}
                  onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 rounded-lg border border-[color:var(--hairline)] px-3 py-2">
              <input
                type="checkbox"
                checked={editing.isActive}
                onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })}
                disabled={editing._id === me._id}
                style={{ accentColor: 'var(--accent)' }}
              />
              <span>
                <span className="block text-sm font-medium">Account is active</span>
                <span className="block text-xs text-[color:var(--text-muted)]">
                  Deactivated people can't sign in, but their complaint history stays intact.
                </span>
              </span>
            </label>

            {error ? <p className="field-error">{error}</p> : null}
          </div>
        ) : null}
      </Modal>

      {/* ---------------- remove ---------------- */}
      <Modal
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        title={`Remove ${removing?.name ?? ''}?`}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setRemoving(null)} disabled={busy}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger" onClick={confirmRemove} disabled={busy}>
              {busy ? <Spinner size={14} /> : null}
              Remove
            </button>
          </>
        }
      >
        <p className="text-sm text-[color:var(--text-secondary)]">
          If this person has filed or been assigned any complaint, the account is
          <strong> deactivated instead of deleted</strong> — otherwise those complaints
          would lose their reporter or owner. Only an account with no history is
          removed outright.
        </p>
        {error ? <p className="field-error">{error}</p> : null}
      </Modal>
    </>
  );
}
