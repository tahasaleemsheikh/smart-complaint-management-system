import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

const readStored = () => {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readStored);
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  // Only "loading" when there is a stored token still to be revalidated.
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('token')));

  const persist = useCallback((nextUser, nextToken, nextRefreshToken) => {
    setUser(nextUser);
    if (nextToken !== undefined) setToken(nextToken);

    if (nextUser) localStorage.setItem('user', JSON.stringify(nextUser));
    else localStorage.removeItem('user');

    if (nextToken) localStorage.setItem('token', nextToken);
    else if (nextToken === null) localStorage.removeItem('token');

    if (nextRefreshToken) localStorage.setItem('refreshToken', nextRefreshToken);
    else if (nextRefreshToken === null) localStorage.removeItem('refreshToken');
  }, []);

  const logout = useCallback(async () => {
    const refreshToken = localStorage.getItem('refreshToken');
    if (refreshToken) {
      api.post('/auth/logout', { refreshToken }).catch(() => {});
    }
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    setUser(null);
    setToken(null);
  }, []);

  /**
   * Revalidate a stored token once on boot. A cached user object is not proof
   * of a live session — the role or the account may have changed server-side.
   */
  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }

    let cancelled = false;

    api
      .get('/auth/me')
      .then(({ data }) => {
        if (cancelled) return;
        setUser(data.data);
        localStorage.setItem('user', JSON.stringify(data.data));
      })
      .catch(() => {
        if (!cancelled) logout();
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // Boot-time check only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = useCallback(
    async (email, password) => {
      const { data } = await api.post('/auth/login', { email, password });
      persist(data.data.user, data.data.token, data.data.refreshToken);
      return data.data.user;
    },
    [persist]
  );

  const register = useCallback(
    async (payload) => {
      const { data } = await api.post('/auth/register', payload);
      persist(data.data.user, data.data.token, data.data.refreshToken);
      return data.data.user;
    },
    [persist]
  );

  const updateProfile = useCallback(
    async (payload) => {
      const { data } = await api.put('/auth/me', payload);
      persist(data.data);
      return data.data;
    },
    [persist]
  );

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      login,
      register,
      logout,
      updateProfile,
      isAdmin: user?.role === 'admin',
      isStaff: user?.role === 'staff',
      isUser: user?.role === 'user',
    }),
    [user, token, loading, login, register, logout, updateProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** Where each role lands after signing in. */
export const homeFor = (role) =>
  role === 'admin' ? '/admin' : role === 'staff' ? '/staff' : '/dashboard';
