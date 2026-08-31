import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../api/axios';
import { useSocket } from '../context/SocketContext';

/**
 * Fetches a filtered, paginated complaint list.
 *
 * The three list pages (resident, staff queue, admin) all use this — the server
 * already scopes results by role, so the client does not need three variants.
 *
 * Refetches when `updateSignal` changes, which the socket bumps on any complaint
 * change, so an open list stays current without polling.
 */
export default function useComplaints(filters, { enabled = true } = {}) {
  const { updateSignal } = useSocket();

  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState({ page: 1, pages: 1, total: 0, limit: 20 });
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);

  // Compare by value: the caller builds a fresh object each render.
  const key = JSON.stringify(filters);
  const reqId = useRef(0);

  const load = useCallback(async () => {
    if (!enabled) return;

    const id = ++reqId.current;
    setLoading(true);
    setError(null);

    try {
      const params = Object.fromEntries(
        Object.entries(JSON.parse(key)).filter(
          ([, v]) => v !== '' && v !== null && v !== undefined
        )
      );

      const { data } = await api.get('/complaints', { params });

      // Ignore a response that a newer request has already superseded.
      if (id !== reqId.current) return;

      setItems(data.data);
      setMeta(data.meta);
    } catch (err) {
      if (id === reqId.current) setError(err.message);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [key, enabled]);

  useEffect(() => {
    load();
  }, [load, updateSignal]);

  return { items, meta, loading, error, reload: load };
}
