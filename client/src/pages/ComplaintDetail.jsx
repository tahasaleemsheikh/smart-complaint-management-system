import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

import PageHeader from '../components/PageHeader';
import StatusBadge from '../components/StatusBadge';
import PriorityBadge from '../components/PriorityBadge';
import SlaBadge from '../components/SlaBadge';
import StatusTimeline from '../components/StatusTimeline';
import StarRating from '../components/StarRating';
import ComplaintComments from '../components/ComplaintComments';
import AssignModal from '../components/AssignModal';
import Modal from '../components/Modal';
import Spinner from '../components/Spinner';

import { departmentLabel } from '../lib/constants';
import { formatDateTime, formatDuration, imageUrl } from '../lib/format';

/**
 * What each legal transition is *called*, keyed by `from → to`.
 *
 * The same target status means different things depending on where you are:
 * `resolved → in_progress` is the reporter rejecting a fix, while
 * `assigned → in_progress` is staff starting work. Keying on the pair keeps the
 * button honest.
 */
const ACTIONS = {
  'pending→rejected': {
    label: 'Reject',
    variant: 'btn-danger',
    remark: 'required',
    remarkLabel: 'Why is this being rejected?',
    title: 'Reject this complaint',
  },
  'assigned→in_progress': {
    label: 'Start work',
    variant: 'btn-primary',
    remark: 'optional',
    remarkLabel: 'Anything to note as you start?',
    title: 'Start work on this complaint',
  },
  'assigned→pending': {
    label: 'Unassign',
    variant: 'btn-ghost',
    remark: 'optional',
    remarkLabel: 'Why is this going back to the queue?',
    title: 'Send back to the unassigned queue',
  },
  'in_progress→resolved': {
    label: 'Mark resolved',
    variant: 'btn-primary',
    remark: 'optional',
    remarkLabel: 'What did you do to fix it?',
    title: 'Mark as resolved',
  },
  'resolved→closed': {
    label: 'Confirm fixed',
    variant: 'btn-primary',
    remark: 'optional',
    remarkLabel: 'Any final comment?',
    title: 'Confirm the fix and close',
  },
  'resolved→in_progress': {
    label: 'Not fixed — reopen',
    variant: 'btn-ghost',
    remark: 'required',
    remarkLabel: 'What is still wrong?',
    title: 'Reopen — the problem is not fixed',
  },
};

function Field({ label, children }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-[color:var(--text-muted)]">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm">{children}</dd>
    </div>
  );
}

function makeWhatsAppLink(phone, name, ticketNo, title) {
  if (!phone) return null;
  let cleaned = String(phone).replace(/[^\d+]/g, '');
  if (cleaned.startsWith('03')) cleaned = `92${cleaned.substring(1)}`;
  else if (cleaned.startsWith('+')) cleaned = cleaned.substring(1);
  const text = encodeURIComponent(`Hi ${name || ''}, regarding FixIt Ticket #${ticketNo} ("${title}"):`);
  return `https://wa.me/${cleaned}?text=${text}`;
}

export default function ComplaintDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { updateSignal, pushToast } = useSocket();
  const navigate = useNavigate();

  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [assignOpen, setAssignOpen] = useState(false);
  const [action, setAction] = useState(null); // the pending transition
  const [remark, setRemark] = useState('');
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState(null);

  const [rating, setRating] = useState(0);
  const [ratingComment, setRatingComment] = useState('');
  const [ratingBusy, setRatingBusy] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/complaints/${id}`);
      setComplaint(data.data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load, updateSignal]);

  if (loading) return <Spinner full label="Loading complaint" />;

  if (error) {
    return (
      <div className="card card-pad text-center">
        <p className="font-medium">{error}</p>
        <p className="mt-1 text-sm text-[color:var(--text-muted)]">
          It may have been removed, or it isn’t yours to view.
        </p>
        <button type="button" onClick={() => navigate(-1)} className="btn btn-ghost mt-4">
          Go back
        </button>
      </div>
    );
  }

  const isAdmin = user.role === 'admin';
  const isReporter = complaint.createdBy?._id === user._id;
  const transitions = complaint.allowedTransitions ?? [];

  // Assignment is its own dialog, so it isn't rendered as a status button.
  const statusActions = transitions
    .filter((to) => to !== 'assigned')
    .map((to) => ({ to, ...ACTIONS[`${complaint.status}→${to}`] }))
    .filter((a) => a.label);

  const canAssign = isAdmin && !['closed', 'rejected'].includes(complaint.status);
  const canRate =
    isReporter && ['resolved', 'closed'].includes(complaint.status) && !complaint.feedback;

  const runAction = async () => {
    if (action.remark === 'required' && !remark.trim()) {
      setActionError('Please add a short note — it goes on the record.');
      return;
    }

    setSaving(true);
    setActionError(null);
    try {
      await api.put(`/complaints/${complaint._id}/status`, {
        status: action.to,
        remark: remark.trim() || undefined,
      });
      // Refetch rather than merge the response: only GET /:id returns the
      // recomputed `allowedTransitions`, and stale buttons are worse than a
      // brief spinner.
      await load();
      setAction(null);
      setRemark('');
      pushToast({ message: `#${complaint.ticketNo} — ${action.label.toLowerCase()} done`, type: 'status' });
    } catch (err) {
      setActionError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const submitRating = async () => {
    if (!rating) return;
    setRatingBusy(true);
    try {
      await api.post('/feedback', {
        complaint: complaint._id,
        rating,
        comment: ratingComment.trim() || undefined,
      });
      await load();
      pushToast({ message: 'Thanks — your rating was recorded', type: 'info' });
    } catch (err) {
      pushToast({ message: err.message, type: 'info' });
    } finally {
      setRatingBusy(false);
    }
  };

  const remove = async () => {
    try {
      await api.delete(`/complaints/${complaint._id}`);
      navigate('/admin/complaints', { replace: true });
    } catch (err) {
      setActionError(err.message);
    }
  };

  const img = imageUrl(complaint.imageUrl);

  return (
    <>
      <PageHeader
        title={`#${complaint.ticketNo} — ${complaint.title}`}
        subtitle={`Filed ${formatDateTime(complaint.createdAt)}`}
      >
        <button type="button" onClick={() => navigate(-1)} className="btn btn-ghost btn-sm">
          Back
        </button>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* ---------------- main column ---------------- */}
        <div className="space-y-4 lg:col-span-2">
          <section className="card card-pad">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <StatusBadge status={complaint.status} />
              <PriorityBadge priority={complaint.priority} />
              <SlaBadge complaint={complaint} />
              {complaint.category ? (
                <span className="text-xs text-[color:var(--text-muted)]">
                  <span aria-hidden="true">{complaint.category.icon} </span>
                  {complaint.category.name}
                </span>
              ) : null}
            </div>

            <p className="whitespace-pre-wrap text-sm leading-relaxed text-[color:var(--text-secondary)]">
              {complaint.description}
            </p>

            {img ? (
              <a
                href={img}
                target="_blank"
                rel="noreferrer"
                className="mt-4 block overflow-hidden rounded-lg border border-[color:var(--hairline)]"
              >
                <img
                  src={img}
                  alt={`Photo attached to complaint #${complaint.ticketNo}`}
                  className="max-h-80 w-full object-cover"
                  loading="lazy"
                />
              </a>
            ) : null}

            <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-[color:var(--hairline)] pt-4 sm:grid-cols-3">
              <Field label="Location">{complaint.location}</Field>
              <Field label="Reported by">
                {complaint.createdBy?.name ?? '—'}
                {complaint.createdBy?.room ? (
                  <span className="block text-xs text-[color:var(--text-muted)]">
                    {complaint.createdBy.room}
                  </span>
                ) : null}
              </Field>
              <Field label="Assigned to">
                {complaint.assignedTo ? (
                  <>
                    {complaint.assignedTo.name}
                    <span className="block text-xs text-[color:var(--text-muted)]">
                      {departmentLabel(complaint.assignedTo.department)}
                    </span>
                  </>
                ) : (
                  <span className="text-[color:var(--text-muted)]">Nobody yet</span>
                )}
              </Field>

              {complaint.resolvedAt ? (
                <Field label="Resolved">
                  {formatDateTime(complaint.resolvedAt)}
                  {complaint.resolutionHours != null ? (
                    <span className="block text-xs text-[color:var(--text-muted)]">
                      took {formatDuration(complaint.resolutionHours)}
                    </span>
                  ) : null}
                </Field>
              ) : null}
              {complaint.closedAt ? (
                <Field label="Closed">{formatDateTime(complaint.closedAt)}</Field>
              ) : null}
            </dl>
          </section>

          {/* Existing rating, if the reporter has given one. */}
          {complaint.feedback ? (
            <section className="card card-pad">
              <h2 className="text-sm font-semibold">Reporter’s rating</h2>
              <div className="mt-2">
                <StarRating value={complaint.feedback.rating} readOnly />
              </div>
              {complaint.feedback.comment ? (
                <p className="mt-2 text-sm text-[color:var(--text-secondary)]">
                  “{complaint.feedback.comment}”
                </p>
              ) : null}
            </section>
          ) : null}

          {/* Rating form — reporter only, once the work is done. */}
          {canRate ? (
            <section className="card card-pad">
              <h2 className="text-sm font-semibold">How did it go?</h2>
              <p className="mt-0.5 text-xs text-[color:var(--text-muted)]">
                Your rating feeds the staff performance figures.
              </p>

              <div className="mt-3">
                <StarRating value={rating} onChange={setRating} />
              </div>

              <textarea
                className="textarea mt-3"
                style={{ minHeight: '4.5rem' }}
                placeholder="Anything you'd like to add (optional)"
                value={ratingComment}
                onChange={(e) => setRatingComment(e.target.value)}
                maxLength={500}
              />

              <button
                type="button"
                className="btn btn-primary mt-3"
                onClick={submitRating}
                disabled={!rating || ratingBusy}
              >
                {ratingBusy ? <Spinner size={14} /> : null}
                Submit rating
              </button>
            </section>
          ) : null}

          {/* Comments section */}
          <section className="card card-pad">
            <ComplaintComments
              complaintId={id}
              isReporter={isReporter}
              userRole={user?.role}
              canComment={!['closed', 'rejected'].includes(complaint.status)}
            />
          </section>
        </div>

        {/* ---------------- side column ---------------- */}
        <div className="space-y-4">
          <section className="card card-pad">
            <h2 className="mb-1 text-sm font-semibold">What happens next</h2>

            {statusActions.length === 0 && !canAssign ? (
              <p className="mt-2 text-sm text-[color:var(--text-muted)]">
                {['closed', 'rejected'].includes(complaint.status)
                  ? 'This complaint is finished — nothing left to do.'
                  : 'Nothing for you to do right now. You’ll be notified when it moves.'}
              </p>
            ) : (
              <div className="mt-3 flex flex-col gap-2">
                {canAssign && (
                  <button
                    type="button"
                    className={complaint.assignedTo ? 'btn btn-ghost' : 'btn btn-primary'}
                    onClick={() => setAssignOpen(true)}
                  >
                    {complaint.assignedTo ? 'Reassign staff' : 'Assign staff'}
                  </button>
                )}

                {statusActions.map((a) => (
                  <button
                    key={a.to}
                    type="button"
                    className={`btn ${a.variant}`}
                    title={a.title}
                    onClick={() => {
                      setAction(a);
                      setRemark('');
                      setActionError(null);
                    }}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            )}

            {isAdmin && (
              <button
                type="button"
                className="mt-3 w-full text-xs text-[color:var(--text-muted)] hover:text-[color:var(--status-critical)]"
                onClick={() => setConfirmDelete(true)}
              >
                Delete this complaint
              </button>
            )}
          </section>

          <section className="card card-pad">
            <h2 className="mb-3 text-sm font-semibold">History</h2>
            <StatusTimeline timeline={complaint.timeline} />
          </section>
        </div>
      </div>

      {/* ---------------- dialogs ---------------- */}

      <AssignModal
        complaint={complaint}
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        onAssigned={() => load()}
      />

      <Modal
        open={Boolean(action)}
        onClose={() => setAction(null)}
        title={action?.title ?? ''}
        description={complaint ? `#${complaint.ticketNo} — ${complaint.title}` : undefined}
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setAction(null)} disabled={saving}>
              Cancel
            </button>
            <button
              type="button"
              className={`btn ${action?.variant === 'btn-danger' ? 'btn-danger' : 'btn-primary'}`}
              onClick={runAction}
              disabled={saving}
            >
              {saving ? <Spinner size={14} /> : null}
              {action?.label}
            </button>
          </>
        }
      >
        <label className="label" htmlFor="action-remark">
          {action?.remarkLabel}
          {action?.remark === 'optional' ? (
            <span className="font-normal text-[color:var(--text-muted)]"> (optional)</span>
          ) : null}
        </label>
        <textarea
          id="action-remark"
          className="textarea"
          value={remark}
          onChange={(e) => setRemark(e.target.value)}
          maxLength={500}
          placeholder="This is saved to the complaint’s history."
        />
        {actionError ? <p className="field-error">{actionError}</p> : null}
      </Modal>

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this complaint?"
        description="This removes the complaint, its photo and its rating. It cannot be undone."
        footer={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirmDelete(false)}>
              Cancel
            </button>
            <button type="button" className="btn btn-danger" onClick={remove}>
              Delete permanently
            </button>
          </>
        }
      >
        <p className="text-sm text-[color:var(--text-secondary)]">
          Prefer <strong>Reject</strong> over deleting if you want to keep the record of
          the request — deleting also removes it from the analytics.
        </p>
        {actionError ? <p className="field-error">{actionError}</p> : null}
      </Modal>
    </>
  );
}
