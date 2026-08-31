import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth, homeFor } from '../context/AuthContext';
import Spinner from './Spinner';

/**
 * Route guard. With no `allowedRoles` it only requires a session; with roles it
 * also checks membership and bounces the wrong role to its own landing page
 * rather than showing a dead end.
 *
 * This is convenience, not security — every endpoint re-checks server-side.
 */
export default function ProtectedRoute({ allowedRoles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Spinner full label="Checking your session" />;

  if (!user) {
    // Remember where they were headed so login can send them back.
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={homeFor(user.role)} replace />;
  }

  return <Outlet />;
}
