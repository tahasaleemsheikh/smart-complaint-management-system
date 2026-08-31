import { useEffect, useState } from 'react';
import api from '../api/axios';
import Modal from './Modal';
import Spinner from './Spinner';
import { departmentLabel } from '../lib/constants';

/**
 * Assignment dialog. Each option shows the staff member's department and how
 * much open work they already hold, so an admin can spread load instead of
 * piling everything onto whoever is first alphabetically.
 *
 * Staff whose department matches the complaint's category are surfaced first.
 */
export default function AssignModal({ complaint, open, onClose, onAssigned }) {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [staffId, setStaffId] = useState('');
  const [remark, setRemark] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open) return;

    setLoading(true);
    setError(null);
    setRemark('');

    api
      .get('/users/staff')
      .then(({ data }) => {
        setStaff(data.data);
        // Default to the current assignee if there is one, else leave it unset
        // so the admin makes a deliberate choice.
        setStaffId(complaint?.assignedTo?._id ?? '');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [open, complaint]);

  const submit = async () => {
    if (!staffId) {
      setError('Choose a staff member first');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const { data } = await api.put(`/complaints/${complaint._id}/assign`, {
        staffId,
        remark: remark.trim() || undefined,
      });
      onAssigned?.(data.data);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // Department that would naturally own this complaint's category.
  const preferred = complaint?.category?.department;
  const sorted = [...staff].sort((a, b) => {
    if (preferred) {
      const aMatch = a.department === preferred ? 0 : 1;
      const bMatch = b.department === preferred ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
    }
    return a.openCount - b.openCount;
  });

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={complaint?.assignedTo ? 'Reassign complaint' : 'Assign complaint'}
      description={complaint ? `#${complaint.ticketNo} — ${complaint.title}` : undefined}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={submit} disabled={saving || loading}>
            {saving ? <Spinner size={14} /> : null}
            {complaint?.assignedTo ? 'Reassign' : 'Assign'}
          </button>
        </>
      }
    >
      {loading ? (
        <div className="flex justify-center py-6">
          <Spinner />
        </div>
      ) : staff.length === 0 ? (
        <p className="text-sm text-[color:var(--text-muted)]">
          There are no active staff accounts yet. Add one under People first.
        </p>
      ) : (
        <div className="space-y-3">
          <fieldset>
            <legend className="label">Staff member</legend>
            <div className="space-y-1.5">
              {sorted.map((s) => {
                const isCurrent = complaint?.assignedTo?._id === s._id;
                const matches = preferred && s.department === preferred;

                return (
                  <label
                    key={s._id}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 transition-colors"
                    style={{
                      borderColor:
                        staffId === s._id ? 'var(--accent)' : 'var(--hairline)',
                      background:
                        staffId === s._id ? 'var(--accent-wash)' : 'transparent',
                    }}
                  >
                    <input
                      type="radio"
                      name="staff"
                      value={s._id}
                      checked={staffId === s._id}
                      onChange={() => setStaffId(s._id)}
                      style={{ accentColor: 'var(--accent)' }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-medium">{s.name}</span>
                        {isCurrent && (
                          <span className="text-[11px] text-[color:var(--text-muted)]">
                            (current)
                          </span>
                        )}
                        {matches && !isCurrent && (
                          <span className="text-[11px] text-[color:var(--accent)]">
                            best match
                          </span>
                        )}
                      </span>
                      <span className="block text-xs text-[color:var(--text-muted)]">
                        {departmentLabel(s.department)} · {s.openCount} open
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label className="label" htmlFor="assign-remark">
              Note <span className="font-normal text-[color:var(--text-muted)]">(optional)</span>
            </label>
            <textarea
              id="assign-remark"
              className="textarea"
              style={{ minHeight: '4rem' }}
              placeholder="Anything the staff member should know before starting"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              maxLength={500}
            />
          </div>

          {error ? <p className="field-error">{error}</p> : null}
        </div>
      )}
    </Modal>
  );
}
