import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import ProtectedRoute from './ProtectedRoute.jsx';
import AdminRoute from './AdminRoute.jsx';

const mockUseAuth = vi.fn();
vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => mockUseAuth(),
}));

function renderGuarded(Guard, { initialEntry = '/dashboard' } = {}) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/login" element={<div>Login page</div>} />
        <Route element={<Guard />}>
          <Route path="/dashboard" element={<div>Dashboard content</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe('ProtectedRoute', () => {
  it('shows a loading state before the auth bootstrap resolves', () => {
    mockUseAuth.mockReturnValue({ isAuthed: false, ready: false });
    renderGuarded(ProtectedRoute);
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  it('redirects to /login when not authenticated', () => {
    mockUseAuth.mockReturnValue({ isAuthed: false, ready: true });
    renderGuarded(ProtectedRoute);
    expect(screen.getByText('Login page')).toBeInTheDocument();
  });

  it('renders the protected content when authenticated', () => {
    mockUseAuth.mockReturnValue({ isAuthed: true, ready: true });
    renderGuarded(ProtectedRoute);
    expect(screen.getByText('Dashboard content')).toBeInTheDocument();
  });
});

describe('AdminRoute', () => {
  function renderAdmin(initialEntry = '/dashboard') {
    return render(
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/dashboard" element={<div>Not admin, bounced here</div>} />
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<div>Admin content</div>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
  }

  it('bounces non-admin users to /dashboard', () => {
    mockUseAuth.mockReturnValue({ user: { role: 'farmer' }, ready: true });
    renderAdmin('/admin');
    expect(screen.getByText('Not admin, bounced here')).toBeInTheDocument();
  });

  it('bounces logged-out users to /dashboard', () => {
    mockUseAuth.mockReturnValue({ user: null, ready: true });
    renderAdmin('/admin');
    expect(screen.getByText('Not admin, bounced here')).toBeInTheDocument();
  });

  it('renders admin content for admin users', () => {
    mockUseAuth.mockReturnValue({ user: { role: 'admin' }, ready: true });
    renderAdmin('/admin');
    expect(screen.getByText('Admin content')).toBeInTheDocument();
  });
});
