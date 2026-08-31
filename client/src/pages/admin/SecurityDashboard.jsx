import { useState } from 'react';
import useFetch from '../../hooks/useFetch';
import { useSocket } from '../../context/SocketContext';
import api from '../../api/axios';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import Spinner from '../../components/Spinner';
import EmptyState from '../../components/EmptyState';
import { Badge } from '../../components/StatusBadge';
import { formatDateTime } from '../../lib/format';

export default function SecurityDashboard() {
  const { updateSignal } = useSocket();
  const [unlocking, setUnlocking] = useState(null);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);

  // Fetch audit logs filtered by security-relevant actions
  const { data: auditData, loading: auditLoading, reload: reloadAudit } = useFetch('/audit-logs', {
    params: { limit: 50 },
    deps: [updateSignal],
  });

  // Fetch users to inspect locked accounts
  const { data: usersData, loading: usersLoading, reload: reloadUsers } = useFetch('/users', {
    params: { limit: 100 },
    deps: [updateSignal],
  });

  const users = usersData?.users || [];
  const lockedUsers = users.filter((u) => u.lockUntil && new Date(u.lockUntil) > new Date());
  const auditLogs = auditData?.logs || [];

  const securityEvents = auditLogs.filter((log) =>
    [
      'login_failed',
      'login_locked_attempt',
      'refresh_token_reuse_detected',
      'account_unlocked_by_admin',
      'login_success',
      'user_registered',
    ].includes(log.action)
  );

  const failedLogins24h = securityEvents.filter(
    (e) => e.action === 'login_failed' && new Date(e.createdAt) > new Date(Date.now() - 24 * 60 * 60 * 1000)
  ).length;

  const handleUnlock = async (userId, userName) => {
    setUnlocking(userId);
    setError(null);
    setMessage(null);
    try {
      await api.post(`/auth/unlock/${userId}`);
      setMessage(`Account for ${userName} has been successfully unlocked.`);
      if (reloadUsers) reloadUsers();
      if (reloadAudit) reloadAudit();
    } catch (err) {
      setError(err.message || 'Failed to unlock account');
    } finally {
      setUnlocking(null);
    }
  };

  const getEventBadgeTone = (action) => {
    switch (action) {
      case 'login_failed':
        return 'warning';
      case 'login_locked_attempt':
      case 'refresh_token_reuse_detected':
        return 'danger';
      case 'account_unlocked_by_admin':
      case 'login_success':
        return 'good';
      default:
        return 'neutral';
    }
  };

  return (
    <>
      <PageHeader
        title="Security & Access Control"
        subtitle="Enterprise authentication security, account lockouts, token rotation, and threat audit."
      />

      {message && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200">
          ✅ {message}
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200">
          ⚠️ {error}
        </div>
      )}

      {/* Security KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Locked Accounts"
          value={lockedUsers.length}
          tone={lockedUsers.length > 0 ? 'critical' : 'good'}
          hint={lockedUsers.length > 0 ? 'Action required: users locked' : 'All accounts in good standing'}
        />
        <StatCard
          label="Failed Logins (24h)"
          value={failedLogins24h}
          tone={failedLogins24h > 10 ? 'warning' : 'neutral'}
          hint="Brute-force attempts tracked"
        />
        <StatCard
          label="Security Events"
          value={securityEvents.length}
          tone="info"
          hint="Monitored in audit log"
        />
        <StatCard
          label="Defense Status"
          value="Active"
          tone="good"
          hint="Helmet • CSP • Lockout • Rotation"
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {/* Left 2 Cols: Locked Accounts & Security Event Trail */}
        <div className="space-y-4 lg:col-span-2">
          {/* Locked Accounts Panel */}
          <section className="card card-pad">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold">Temporarily Locked Accounts</h2>
                <p className="text-xs text-[color:var(--text-muted)]">
                  Users locked after 5 consecutive failed login attempts (15-minute auto-release).
                </p>
              </div>
              <span className="badge badge-sm">{lockedUsers.length}</span>
            </div>

            {usersLoading ? (
              <div className="flex justify-center py-6">
                <Spinner label="Checking accounts" />
              </div>
            ) : lockedUsers.length === 0 ? (
              <div className="mt-3 rounded-lg border border-[color:var(--hairline)] bg-[color:var(--surface-2)] p-4 text-center text-xs text-[color:var(--text-muted)]">
                🛡️ No accounts are currently locked. System defenses are optimal.
              </div>
            ) : (
              <div className="mt-3 divide-y divide-[color:var(--hairline)]">
                {lockedUsers.map((u) => {
                  const minutesLeft = Math.max(
                    1,
                    Math.ceil((new Date(u.lockUntil).getTime() - Date.now()) / (60 * 1000))
                  );
                  return (
                    <div key={u._id} className="flex items-center justify-between py-3">
                      <div>
                        <p className="text-sm font-medium">{u.name}</p>
                        <p className="text-xs text-[color:var(--text-muted)]">
                          {u.email} • Failed attempts: <strong>{u.failedLoginAttempts || 5}</strong>
                        </p>
                        <p className="text-[11px] text-rose-600 dark:text-rose-400">
                          Locked for another ~{minutesLeft} min (until {formatDateTime(u.lockUntil)})
                        </p>
                      </div>

                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={unlocking === u._id}
                        onClick={() => handleUnlock(u._id, u.name)}
                      >
                        {unlocking === u._id ? <Spinner size={12} /> : 'Unlock now'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Security Events Audit Log */}
          <section className="card card-pad">
            <h2 className="text-sm font-semibold">Live Security Audit Log</h2>
            <p className="text-xs text-[color:var(--text-muted)]">
              Authentication events, failed password attempts, token refresh activity, and admin unlocks.
            </p>

            {auditLoading ? (
              <div className="flex justify-center py-6">
                <Spinner label="Loading events" />
              </div>
            ) : securityEvents.length === 0 ? (
              <EmptyState title="No security events recorded" description="Security events will appear here in real time." />
            ) : (
              <div className="mt-3 max-h-96 overflow-y-auto divide-y divide-[color:var(--hairline)] text-xs">
                {securityEvents.slice(0, 20).map((log) => (
                  <div key={log._id} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <Badge tone={getEventBadgeTone(log.action)}>
                          {log.action.replace(/_/g, ' ')}
                        </Badge>
                        <span className="font-medium text-[color:var(--text-primary)]">
                          {log.actor?.name || 'Anonymous User'}
                        </span>
                      </div>
                      <p className="text-[color:var(--text-muted)]">
                        IP: {log.ipAddress || '127.0.0.1'} {log.changes ? `• ${JSON.stringify(log.changes)}` : ''}
                      </p>
                    </div>
                    <span className="whitespace-nowrap text-[11px] text-[color:var(--text-muted)]">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Col: Enterprise Security Defense Checklist */}
        <div className="space-y-4">
          <section className="card card-pad">
            <h2 className="text-sm font-semibold">Production Defenses</h2>
            <p className="mt-0.5 text-xs text-[color:var(--text-muted)]">
              Active security layers safeguarding this campus deployment:
            </p>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5 dark:border-emerald-900/40 dark:bg-emerald-950/20">
                <span className="text-emerald-600 font-bold">✓</span>
                <div>
                  <p className="font-semibold text-emerald-950 dark:text-emerald-200">Helmet Security Headers</p>
                  <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                    HSTS, X-Content-Type-Options (noSniff), X-Frame-Options, X-XSS-Protection active.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5 dark:border-emerald-900/40 dark:bg-emerald-950/20">
                <span className="text-emerald-600 font-bold">✓</span>
                <div>
                  <p className="font-semibold text-emerald-950 dark:text-emerald-200">Refresh-Token Rotation</p>
                  <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                    15m short-lived access tokens with rotating 7-day refresh tokens and token reuse detection.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5 dark:border-emerald-900/40 dark:bg-emerald-950/20">
                <span className="text-emerald-600 font-bold">✓</span>
                <div>
                  <p className="font-semibold text-emerald-950 dark:text-emerald-200">Account Lockout Policy</p>
                  <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                    Automatic 15-min lockout upon 5 consecutive wrong password attempts.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5 dark:border-emerald-900/40 dark:bg-emerald-950/20">
                <span className="text-emerald-600 font-bold">✓</span>
                <div>
                  <p className="font-semibold text-emerald-950 dark:text-emerald-200">Magic-Byte File Validation</p>
                  <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                    Inspects raw file headers (PNG, JPEG, WebP, GIF) to block disguised binary executables.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5 dark:border-emerald-900/40 dark:bg-emerald-950/20">
                <span className="text-emerald-600 font-bold">✓</span>
                <div>
                  <p className="font-semibold text-emerald-950 dark:text-emerald-200">Zod Request Validation</p>
                  <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                    Type-safe input validation and sanitization on all incoming requests.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5 dark:border-emerald-900/40 dark:bg-emerald-950/20">
                <span className="text-emerald-600 font-bold">✓</span>
                <div>
                  <p className="font-semibold text-emerald-950 dark:text-emerald-200">Permission-Based Middleware</p>
                  <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
                    Role and permission matrix enforcing least-privilege API access.
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
