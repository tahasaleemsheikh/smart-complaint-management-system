import { useMemo } from 'react';

/**
 * Formats remaining or overdue hours into a human-friendly label.
 */
function formatSlaTime(hours) {
  if (hours == null || isNaN(hours)) return '';
  const abs = Math.abs(hours);
  if (abs < 1) {
    const mins = Math.max(1, Math.round(abs * 60));
    return `${mins}m`;
  }
  if (abs >= 24) {
    const days = Math.round((abs / 24) * 10) / 10;
    return `${days}d`;
  }
  return `${Math.round(abs * 10) / 10}h`;
}

/**
 * SLA Status Indicator Badge
 * Displays live countdown, warning state (< 25% left), or breach badge.
 */
export default function SlaBadge({ complaint, showLabel = true, size = 'sm' }) {
  if (!complaint) return null;

  const {
    status,
    slaDueAt,
    slaBreached,
    slaHoursRemaining,
    resolvedAt,
    closedAt,
    createdAt,
  } = complaint;

  const state = useMemo(() => {
    if (!slaDueAt) return null;

    const due = new Date(slaDueAt);
    const now = new Date();
    const isFinished = status === 'resolved' || status === 'closed' || Boolean(resolvedAt) || Boolean(closedAt);

    if (isFinished) {
      const end = resolvedAt ? new Date(resolvedAt) : closedAt ? new Date(closedAt) : now;
      const met = end <= due;
      return {
        type: met ? 'met' : 'late',
        label: met ? 'Met SLA' : 'Late resolution',
        hint: `Due ${due.toLocaleDateString()} ${due.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        color: met
          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50'
          : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50',
      };
    }

    const diffHours = (due - now) / 36e5;
    const isBreached = slaBreached || diffHours < 0;

    if (isBreached) {
      const overdue = formatSlaTime(diffHours);
      return {
        type: 'breached',
        label: overdue ? `Breached (+${overdue})` : 'SLA Breached',
        hint: `Target passed at ${due.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} on ${due.toLocaleDateString()}`,
        color:
          'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/50 font-medium animate-pulse',
      };
    }

    // Check if in warning zone (e.g. < 4 hours or < 25% remaining)
    const totalSlaHours = (due - new Date(createdAt || now)) / 36e5;
    const isWarning = diffHours <= 2 || (totalSlaHours > 0 && diffHours / totalSlaHours < 0.25);
    const timeText = formatSlaTime(diffHours);

    if (isWarning) {
      return {
        type: 'warning',
        label: `⚠️ ${timeText} left`,
        hint: `Target due soon: ${due.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        color:
          'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50 font-medium',
      };
    }

    return {
      type: 'on_track',
      label: `⏳ ${timeText} left`,
      hint: `Due ${due.toLocaleDateString()} ${due.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      color:
        'bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-900/60 dark:text-slate-300 dark:border-slate-800',
    };
  }, [slaDueAt, slaBreached, slaHoursRemaining, status, resolvedAt, closedAt, createdAt]);

  if (!state) return null;

  const sizeClass = size === 'xs' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md border ${sizeClass} ${state.color} whitespace-nowrap transition-colors`}
      title={state.hint}
    >
      {state.label}
    </span>
  );
}
