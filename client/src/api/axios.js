import axios from 'axios';

/**
 * One axios instance for the whole app.
 * In dev, Vite proxies /api to the Express server, so no host is hard-coded.
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
});

// Attach the JWT to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/**
 * Normalise errors so components can just read `err.message`, and drop the
 * session if the server says the token is no longer good.
 */
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const message =
      err.response?.data?.message || err.message || 'Something went wrong';

    if (status === 401 && localStorage.getItem('token')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (!window.location.pathname.startsWith('/login')) {
        window.location.assign('/login?expired=1');
      }
    }

    const normalised = new Error(message);
    normalised.status = status;
    return Promise.reject(normalised);
  }
);

export default api;
