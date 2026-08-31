import { useEffect, useState } from 'react';
import api from '../api/axios';

/**
 * Small wrapper for the read-only GET endpoints (analytics, categories, staff
 * options). `deps` controls refetching; pass a changing value to reload.
 */
export default function useFetch(url, { params, deps = [], enabled = true } = {}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(null);

  const paramKey = JSON.stringify(params ?? {});

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    api
      .get(url, { params: JSON.parse(paramKey) })
      .then((res) => {
        if (!cancelled) setData(res.data.data);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, paramKey, enabled, ...deps]);

  return { data, loading, error };
}
