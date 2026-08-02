import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function AdminRoute() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="flex h-64 items-center justify-center text-stone-500">Loading…</div>;
  if (!user || user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
