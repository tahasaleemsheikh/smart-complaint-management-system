import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import useFetch from '../../hooks/useFetch';
import PageHeader from '../../components/PageHeader';
import Spinner from '../../components/Spinner';
import { analyzeComplaintText } from '../../lib/smartDetector';
import { PRIORITY_ORDER, PRIORITY_META, priorityLabel } from '../../lib/constants';

/** Mirrors the server's multer config, so an oversized file fails before upload. */
const MAX_BYTES = 5 * 1024 * 1024;
const OK_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];

export default function CreateComplaint() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const qrLocation = searchParams.get('location');

  const fileRef = useRef(null);

  const { data: categories, loading: catsLoading } = useFetch('/categories');

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: '',
    location: qrLocation || (user.room ? `Room ${user.room}` : ''),
    priority: '',
  });
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dismissedSuggestion, setDismissedSuggestion] = useState(false);

  const set = (k) => (e) => {
    setDismissedSuggestion(false);
    setForm({ ...form, [k]: e.target.value });
  };

  // Smart Real-Time Keyword & Hazard Analysis
  const suggestion = useMemo(() => {
    if (dismissedSuggestion) return null;
    return analyzeComplaintText(form.title, form.description, categories ?? []);
  }, [form.title, form.description, categories, dismissedSuggestion]);

  const applySuggestion = () => {
    if (!suggestion) return;
    const updates = {};
    if (suggestion.category) updates.category = suggestion.category._id;
    if (suggestion.suggestedPriority) updates.priority = suggestion.suggestedPriority;
    setForm((f) => ({ ...f, ...updates }));
    setDismissedSuggestion(true);
  };

  const chosenCategory = useMemo(
    () => (categories ?? []).find((c) => c._id === form.category),
    [categories, form.category]
  );

  // The category carries a sensible default priority; the resident may override it.
  const effectivePriority = form.priority || chosenCategory?.defaultPriority || 'medium';

  // Object URLs have to be released explicitly or the blob leaks for the session.
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pickFile = (e) => {
    const next = e.target.files?.[0];
    if (!next) return;

    if (!OK_TYPES.includes(next.type)) {
      setError('Please choose a JPEG, PNG, WebP or GIF image.');
      e.target.value = '';
      return;
    }
    if (next.size > MAX_BYTES) {
      setError('That image is over 5 MB — please pick a smaller one.');
      e.target.value = '';
      return;
    }

    setError(null);
    setFile(next);
  };

  const clearFile = () => {
    setFile(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  const submit = async (e) => {
    e.preventDefault();

    if (!form.category) {
      setError('Please choose a category.');
      return;
    }

    setBusy(true);
    setError(null);

    // multipart because of the optional photo — axios sets the boundary itself,
    // so Content-Type must not be set by hand here.
    const body = new FormData();
    body.append('title', form.title.trim());
    body.append('description', form.description.trim());
    body.append('category', form.category);
    body.append('location', form.location.trim());
    body.append('priority', effectivePriority);
    if (file) body.append('image', file);

    try {
      const { data } = await api.post('/complaints', body);
      navigate(`/complaints/${data.data._id}`, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Report a problem"
        subtitle="An admin sees it immediately and assigns it to the right person."
      />

      <form onSubmit={submit} className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {/* QR Code pre-filled badge */}
          {qrLocation && (
            <div className="flex items-center gap-2 rounded-lg border border-[color:var(--accent-wash)] bg-[color:var(--accent-wash)] px-3 py-2 text-xs font-medium text-[color:var(--accent)]">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="7" height="7" />
                <rect x="14" y="3" width="7" height="7" />
                <rect x="14" y="14" width="7" height="7" />
                <rect x="3" y="14" width="7" height="7" />
              </svg>
              <span>Location automatically locked from scanned QR Code: <strong>{qrLocation}</strong></span>
            </div>
          )}

          {/* Smart Suggestion Banner */}
          {suggestion && (suggestion.category || suggestion.suggestedPriority) && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 shadow-sm dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200 animate-in">
              <div className="flex items-center gap-2">
                <span className="text-base">✨</span>
                <div>
                  <span className="font-semibold">Smart Assistant:</span>{' '}
                  {suggestion.category && (
                    <span>
                      Suggested category: <strong>{suggestion.category.name}</strong>
                    </span>
                  )}
                  {suggestion.suggestedPriority && (
                    <span>
                      {suggestion.category ? ' • ' : ''}Detected urgency:{' '}
                      <strong className="uppercase text-rose-600 dark:text-rose-400">
                        {suggestion.suggestedPriority}
                      </strong>
                    </span>
                  )}
                  {suggestion.reason && (
                    <span className="block text-[11px] opacity-80">{suggestion.reason}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={applySuggestion}
                >
                  Apply suggestion
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => setDismissedSuggestion(true)}
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          <section className="card card-pad">
            <div className="space-y-3">
              <div>
                <label className="label" htmlFor="c-title">What's wrong?</label>
                <input
                  id="c-title"
                  className="input"
                  required
                  maxLength={120}
                  placeholder="AC not cooling in Room 204, or sparking electric socket"
                  value={form.title}
                  onChange={set('title')}
                />
              </div>

              <div>
                <label className="label" htmlFor="c-category">Category</label>
                <select
                  id="c-category"
                  className="select"
                  required
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value, priority: '' })}
                  disabled={catsLoading}
                >
                  <option value="">
                    {catsLoading ? 'Loading categories…' : 'Choose one'}
                  </option>
                  {(categories ?? []).map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.icon} {c.name}
                    </option>
                  ))}
                </select>
                {chosenCategory?.description ? (
                  <p className="mt-1 text-xs text-[color:var(--text-muted)]">
                    {chosenCategory.description}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="label" htmlFor="c-location">Where is it?</label>
                <input
                  id="c-location"
                  className="input"
                  required
                  maxLength={120}
                  placeholder="Room 204, Block B"
                  value={form.location}
                  onChange={set('location')}
                />
              </div>

              <div>
                <label className="label" htmlFor="c-description">Describe it</label>
                <textarea
                  id="c-description"
                  className="textarea"
                  required
                  maxLength={2000}
                  style={{ minHeight: '8rem' }}
                  placeholder="Since when? What have you already tried? Anything that helps whoever comes to fix it."
                  value={form.description}
                  onChange={set('description')}
                />
                <p className="mt-1 text-right text-xs text-[color:var(--text-muted)]">
                  {form.description.length}/2000
                </p>
              </div>
            </div>
          </section>

          <section className="card card-pad">
            <h2 className="text-sm font-semibold">
              Photo{' '}
              <span className="font-normal text-[color:var(--text-muted)]">(optional)</span>
            </h2>
            <p className="mt-0.5 text-xs text-[color:var(--text-muted)]">
              A photo saves a trip — up to 5 MB.
            </p>

            {preview ? (
              <div className="mt-3">
                <img
                  src={preview}
                  alt="The photo you selected"
                  className="max-h-56 w-full rounded-lg border border-[color:var(--hairline)] object-cover"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="truncate text-xs text-[color:var(--text-muted)]">
                    {file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB
                  </p>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={clearFile}>
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <label
                className="mt-3 flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-8 text-center"
                style={{ borderColor: 'var(--baseline)' }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none"
                  stroke="var(--text-muted)" strokeWidth="1.75" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <circle cx="9" cy="10" r="2" />
                  <path d="M3 17l5-4 4 3 3-2 6 5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="mt-2 text-sm font-medium">Add a photo</span>
                <span className="mt-0.5 text-xs text-[color:var(--text-muted)]">
                  JPEG, PNG, WebP or GIF
                </span>
                <input
                  ref={fileRef}
                  type="file"
                  accept={OK_TYPES.join(',')}
                  className="hidden"
                  onChange={pickFile}
                />
              </label>
            )}
          </section>
        </div>

        {/* Priority + submit stay visible beside the form on wide screens. */}
        <div className="space-y-4">
          <section className="card card-pad">
            <h2 className="text-sm font-semibold">How urgent?</h2>
            <p className="mt-0.5 text-xs text-[color:var(--text-muted)]">
              {chosenCategory
                ? `${chosenCategory.name} defaults to ${priorityLabel(chosenCategory.defaultPriority)}.`
                : 'Set once you have picked a category.'}
            </p>

            <div className="mt-3 space-y-1.5">
              {PRIORITY_ORDER.map((p) => {
                const active = effectivePriority === p;
                return (
                  <label
                    key={p}
                    className="flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2"
                    style={{
                      borderColor: active ? 'var(--accent)' : 'var(--hairline)',
                      background: active ? 'var(--accent-wash)' : 'transparent',
                    }}
                  >
                    <input
                      type="radio"
                      name="priority"
                      value={p}
                      checked={active}
                      onChange={() => setForm({ ...form, priority: p })}
                      style={{ accentColor: 'var(--accent)' }}
                    />
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 flex-none rounded-full"
                      style={{ background: `var(--ordinal-${PRIORITY_META[p].ordinal})` }}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">{PRIORITY_META[p].label}</span>
                      <span className="block text-xs text-[color:var(--text-muted)]">
                        {PRIORITY_META[p].hint}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          <section className="card card-pad">
            {error ? <p className="field-error mb-3">{error}</p> : null}

            <button type="submit" className="btn btn-primary w-full" disabled={busy}>
              {busy ? <Spinner size={14} /> : null}
              Submit complaint
            </button>
            <button
              type="button"
              className="btn btn-ghost mt-2 w-full"
              onClick={() => navigate(-1)}
              disabled={busy}
            >
              Cancel
            </button>

            <p className="mt-3 text-xs text-[color:var(--text-muted)]">
              You'll get a ticket number and a notification each time it moves.
            </p>
          </section>
        </div>
      </form>
    </>
  );
}
