import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { AuthProvider, useAuth } from './AuthContext.jsx';

// AuthContext calls GET /auth/me on mount to validate any stored token —
// mock the shared axios instance so tests control that response directly.
vi.mock('../api/client.js', () => ({
  default: { get: vi.fn() },
}));
import api from '../api/client.js';

function Probe() {
  const { user, isAuthed, ready, login, logout } = useAuth();
  return (
    <div>
      <span data-testid="ready">{String(ready)}</span>
      <span data-testid="authed">{String(isAuthed)}</span>
      <span data-testid="user">{user?.name || 'none'}</span>
      <button onClick={() => login('tok-123', { name: 'Rajesh' })}>login</button>
      <button onClick={() => login('tok-456', { name: 'Sunita', language: 'pa' })}>login-pa</button>
      <button onClick={logout}>logout</button>
    </div>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('starts unauthenticated with no stored token', async () => {
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(screen.getByTestId('ready').textContent).toBe('true'));
    expect(screen.getByTestId('authed').textContent).toBe('false');
    expect(api.get).not.toHaveBeenCalled();
  });

  it('login persists token and user to localStorage and updates state', async () => {
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(screen.getByTestId('ready').textContent).toBe('true'));

    fireEvent.click(screen.getByText('login'));

    expect(screen.getByTestId('authed').textContent).toBe('true');
    expect(screen.getByTestId('user').textContent).toBe('Rajesh');
    expect(localStorage.getItem('kisansathi.token')).toBe('tok-123');
    expect(JSON.parse(localStorage.getItem('kisansathi.user')).name).toBe('Rajesh');
  });

  it('logout clears state and localStorage', async () => {
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(screen.getByTestId('ready').textContent).toBe('true'));

    fireEvent.click(screen.getByText('login'));
    expect(screen.getByTestId('authed').textContent).toBe('true');

    fireEvent.click(screen.getByText('logout'));
    expect(screen.getByTestId('authed').textContent).toBe('false');
    expect(localStorage.getItem('kisansathi.token')).toBeNull();
  });

  it('login applies the user saved language and logout leaves it alone', async () => {
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(screen.getByTestId('ready').textContent).toBe('true'));

    fireEvent.click(screen.getByText('login-pa'));
    await waitFor(() => expect(localStorage.getItem('kisansathi.lang')).toBe('pa'));

    fireEvent.click(screen.getByText('logout'));
    expect(screen.getByTestId('authed').textContent).toBe('false');
    expect(localStorage.getItem('kisansathi.lang')).toBe('pa');
  });

  it('validates a stored token against /auth/me on mount', async () => {
    localStorage.setItem('kisansathi.token', 'stored-tok');
    localStorage.setItem('kisansathi.user', JSON.stringify({ name: 'Old Name' }));
    api.get.mockResolvedValueOnce({ data: { user: { name: 'Fresh Name' } } });

    render(<AuthProvider><Probe /></AuthProvider>);

    await waitFor(() => expect(screen.getByTestId('user').textContent).toBe('Fresh Name'));
    expect(api.get).toHaveBeenCalledWith('/auth/me');
  });

  it('clears the session if the stored token is rejected', async () => {
    localStorage.setItem('kisansathi.token', 'stale-tok');
    localStorage.setItem('kisansathi.user', JSON.stringify({ name: 'Old Name' }));
    api.get.mockRejectedValueOnce(new Error('401'));

    render(<AuthProvider><Probe /></AuthProvider>);

    await waitFor(() => expect(screen.getByTestId('authed').textContent).toBe('false'));
    expect(localStorage.getItem('kisansathi.token')).toBeNull();
  });
});
