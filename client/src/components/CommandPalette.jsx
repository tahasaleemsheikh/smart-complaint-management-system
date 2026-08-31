import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import StatusBadge from './StatusBadge';

export default function CommandPalette({ open, onClose, onOpenQr }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Close on Escape or click backdrop
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) onClose();
        else open = true;
      }
      if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  // Live complaints search
  useEffect(() => {
    if (!open || !query.trim() || query.length < 2) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const { data } = await api.get('/complaints', {
          params: { q: query.trim(), limit: 5 },
        });
        setSearchResults(data.data ?? []);
      } catch {
        setSearchResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query, open]);

  // Navigation commands based on role
  const navCommands = useMemo(() => {
    if (!user) return [];
    const items = [];

    if (user.role === 'admin') {
      items.push(
        { id: 'admin-dash', label: 'Operations Dashboard', icon: '📊', path: '/admin', group: 'Navigation' },
        { id: 'admin-complaints', label: 'Master Complaints Table', icon: '📋', path: '/admin/complaints', group: 'Navigation' },
        { id: 'admin-users', label: 'Manage People & Staff', icon: '👥', path: '/admin/users', group: 'Navigation' },
        { id: 'admin-categories', label: 'Category & SLA Management', icon: '📂', path: '/admin/categories', group: 'Navigation' },
        { id: 'admin-audit', label: 'Security & Audit Logs', icon: '🛡️', path: '/admin/audit-logs', group: 'Navigation' },
        { id: 'admin-security', label: 'Security & Access Control Hub', icon: '🔒', path: '/admin/security', group: 'Navigation' },
        { id: 'admin-analytics', label: 'Analytics & SLA Compliance', icon: '📈', path: '/admin/analytics', group: 'Navigation' }
      );
    } else if (user.role === 'staff') {
      items.push(
        { id: 'staff-queue', label: 'My Assigned Queue', icon: '🛠️', path: '/staff', group: 'Navigation' }
      );
    } else {
      items.push(
        { id: 'user-dash', label: 'Resident Dashboard', icon: '🏠', path: '/dashboard', group: 'Navigation' },
        { id: 'user-complaints', label: 'My Complaints', icon: '📋', path: '/my-complaints', group: 'Navigation' },
        { id: 'user-new', label: 'Report a New Problem', icon: '➕', path: '/complaints/new', group: 'Navigation' }
      );
    }

    items.push({ id: 'profile', label: 'Your Profile & Email Preferences', icon: '⚙️', path: '/profile', group: 'Navigation' });
    return items;
  }, [user]);

  // Action commands
  const actionCommands = useMemo(() => {
    const actions = [];
    if (onOpenQr) {
      actions.push({
        id: 'action-qr',
        label: 'Generate Room QR Placard',
        icon: '📱',
        action: () => {
          onClose();
          onOpenQr();
        },
        group: 'Quick Actions',
      });
    }

    actions.push({
      id: 'action-theme',
      label: 'Toggle Dark / Light Mode',
      icon: '🌓',
      action: () => {
        const root = document.documentElement;
        const current = root.getAttribute('data-theme');
        const next = current === 'dark' ? 'light' : 'dark';
        root.setAttribute('data-theme', next);
        localStorage.setItem('theme', next);
        onClose();
      },
      group: 'Quick Actions',
    });

    actions.push({
      id: 'action-logout',
      label: 'Log Out of Session',
      icon: '🚪',
      action: () => {
        logout();
        onClose();
        navigate('/login');
      },
      group: 'Quick Actions',
    });

    return actions;
  }, [onOpenQr, onClose, logout, navigate]);

  // Filtered items
  const filteredNav = useMemo(() => {
    if (!query) return navCommands;
    return navCommands.filter((c) => c.label.toLowerCase().includes(query.toLowerCase()));
  }, [navCommands, query]);

  const filteredActions = useMemo(() => {
    if (!query) return actionCommands;
    return actionCommands.filter((c) => c.label.toLowerCase().includes(query.toLowerCase()));
  }, [actionCommands, query]);

  const allItems = useMemo(() => {
    const list = [...filteredNav];
    if (searchResults.length > 0) {
      searchResults.forEach((c) => {
        list.push({
          id: `complaint-${c._id}`,
          label: `#${c.ticketNo} — ${c.title}`,
          icon: c.category?.icon || '📝',
          complaint: c,
          path: `/complaints/${c._id}`,
          group: 'Matching Complaints',
        });
      });
    }
    list.push(...filteredActions);
    return list;
  }, [filteredNav, searchResults, filteredActions]);

  // Keyboard selection handling
  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % (allItems.length || 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + allItems.length) % (allItems.length || 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const current = allItems[selectedIndex];
      if (!current) return;
      if (current.path) {
        navigate(current.path);
        onClose();
      } else if (current.action) {
        current.action();
      }
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-16 sm:pt-24 animate-in"
      style={{ background: 'rgba(0, 0, 0, 0.5)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[color:var(--hairline)] bg-[color:var(--surface-1)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search input header */}
        <div className="flex items-center border-b border-[color:var(--hairline)] px-4 py-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-[color:var(--text-muted)] flex-none">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            autoFocus
            type="text"
            className="w-full bg-transparent px-3 text-sm font-medium outline-none placeholder:text-[color:var(--text-muted)]"
            placeholder="Type a command, search #tickets or pages..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
          />
          <kbd className="rounded border border-[color:var(--hairline)] bg-[color:var(--surface-sunken)] px-1.5 py-0.5 text-[10px] font-semibold text-[color:var(--text-muted)]">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2">
          {loading ? (
            <div className="p-4 text-center text-xs text-[color:var(--text-muted)]">
              Searching tickets...
            </div>
          ) : allItems.length === 0 ? (
            <div className="p-6 text-center text-xs text-[color:var(--text-muted)]">
              No matching commands or tickets found.
            </div>
          ) : (
            allItems.map((item, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                    active
                      ? 'bg-[color:var(--accent-wash)] text-[color:var(--accent)]'
                      : 'text-[color:var(--text-secondary)] hover:bg-[color:var(--surface-sunken)] hover:text-[color:var(--text-primary)]'
                  }`}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    if (item.path) {
                      navigate(item.path);
                      onClose();
                    } else if (item.action) {
                      item.action();
                    }
                  }}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <span className="text-sm">{item.icon}</span>
                    <span className="truncate font-medium">{item.label}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    {item.complaint && (
                      <StatusBadge status={item.complaint.status} />
                    )}
                    <span className="text-[10px] text-[color:var(--text-muted)]">
                      {item.group}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Command palette footer helper */}
        <div className="flex items-center justify-between border-t border-[color:var(--hairline)] bg-[color:var(--surface-sunken)] px-4 py-2 text-[11px] text-[color:var(--text-muted)]">
          <div className="flex items-center gap-3">
            <span>↑↓ to navigate</span>
            <span>↵ to select</span>
          </div>
          <span>Antigravity Fast Navigator</span>
        </div>
      </div>
    </div>
  );
}
