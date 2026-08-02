import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

// Guards farmer-only routes. Waits for the auth bootstrap (/me check) before
// deciding, so a logged-in user isn't bounced to /login on a hard refresh.
export default function ProtectedRoute() {
  const { isAuthed, ready } = useAuth();
  const location = useLocation();

  if (!ready) {
    return <div className="flex h-64 items-center justify-center text-stone-500">Loading…</div>;
  }
  if (!isAuthed) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return <Outlet />;
}
