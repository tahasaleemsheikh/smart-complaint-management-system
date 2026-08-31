import { Link } from 'react-router-dom';
import { useAuth, homeFor } from '../context/AuthContext';

export default function NotFound() {
  const { user } = useAuth();

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="text-4xl font-semibold tracking-tight">404</p>
      <p className="mt-1 text-[color:var(--text-muted)]">
        That page doesn’t exist.
      </p>
      <Link to={user ? homeFor(user.role) : '/login'} className="btn btn-primary mt-5">
        {user ? 'Back to your dashboard' : 'Go to sign in'}
      </Link>
    </div>
  );
}
