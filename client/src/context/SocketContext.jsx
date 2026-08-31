import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { io } from 'socket.io-client';
import api from '../api/axios';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || undefined; // undefined → same origin (Vite proxies it)

export function SocketProvider({ children }) {
  const { token, user } = useAuth();

  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState([]);
  /** Bumped whenever any complaint changes, so open lists can refetch. */
  const [updateSignal, setUpdateSignal] = useState(0);

  const pushToast = useCallback((toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, ...toast }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 6000);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  /** Load the persisted notifications so the bell is correct after a refresh. */
  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      const { data } = await api.get('/notifications', { params: { limit: 30 } });
      setNotifications(data.data);
      setUnreadCount(data.meta.unreadCount);
    } catch {
      /* a failed bell refresh should never break the page */
    }
  }, [token]);

  useEffect(() => {
    if (!token) {
      setNotifications([]);
      setUnreadCount(0);
      return undefined;
    }

    refresh();

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('connect_error', () => setConnected(false));

    socket.on('notification', (payload) => {
      setNotifications((prev) => [payload, ...prev].slice(0, 30));
      setUnreadCount((n) => n + 1);
      pushToast({ message: payload.message, type: payload.type });
    });

    socket.on('complaint:updated', () => {
      setUpdateSignal((n) => n + 1);
    });

    return () => {
      socket.off();
      socket.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [token, refresh, pushToast]);

  const markRead = useCallback(async (id) => {
    // Optimistic — the bell should feel instant.
    setNotifications((prev) =>
      prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((n) => Math.max(0, n - 1));
    try {
      await api.put(`/notifications/${id}/read`);
    } catch {
      /* ignore */
    }
  }, []);

  const markAllRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await api.put('/notifications/read-all');
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo(
    () => ({
      socket: socketRef.current,
      connected,
      notifications,
      unreadCount,
      markRead,
      markAllRead,
      refresh,
      updateSignal,
      toasts,
      pushToast,
      dismissToast,
      currentUserId: user?._id,
    }),
    [
      connected,
      notifications,
      unreadCount,
      markRead,
      markAllRead,
      refresh,
      updateSignal,
      toasts,
      pushToast,
      dismissToast,
      user,
    ]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used inside <SocketProvider>');
  return ctx;
}
