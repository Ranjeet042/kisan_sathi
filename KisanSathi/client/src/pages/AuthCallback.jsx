import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();

  useEffect(() => {
    const token = searchParams.get('token');
    const userStr = searchParams.get('user');

    console.log('AuthCallback - Token:', token ? 'present' : 'missing');
    console.log('AuthCallback - UserStr:', userStr ? 'present' : 'missing');

    if (token && userStr) {
      try {
        const user = JSON.parse(decodeURIComponent(userStr));
        console.log('AuthCallback - Parsed user:', user);
        login(token, user);
        console.log('AuthCallback - Login called, navigating to dashboard');
        navigate('/dashboard', { replace: true });
      } catch (error) {
        console.error('Failed to parse user data:', error);
        navigate('/login', { replace: true });
      }
    } else {
      console.log('AuthCallback - Missing token or user, redirecting to login');
      navigate('/login', { replace: true });
    }
  }, [searchParams, login, navigate]);

  return (
    <div className="flex items-center justify-center min-h-screen bg-stone-50">
      <div className="text-center">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-xl animate-pulse mb-4">
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </div>
        <p className="text-slate-500 font-medium">Completing authentication...</p>
      </div>
    </div>
  );
}
