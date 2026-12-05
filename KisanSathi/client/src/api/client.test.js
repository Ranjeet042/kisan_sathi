import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import api from './client.js';

// The interceptors are the only logic in client.js, so they're exercised
// directly through the axios handler chain rather than over the network.
const requestInterceptor = api.interceptors.request.handlers[0].fulfilled;
const responseError = api.interceptors.response.handlers[0].rejected;

const originalLocation = window.location;

function stubLocation(pathname) {
  delete window.location;
  window.location = { pathname, href: `http://localhost${pathname}` };
}

beforeEach(() => {
  localStorage.clear();
  stubLocation('/dashboard');
});

afterEach(() => {
  window.location = originalLocation;
});

describe('api client', () => {
  it('is configured against the API base with a timeout', () => {
    expect(api.defaults.baseURL).toBe('/api');
    expect(api.defaults.timeout).toBe(30000);
  });

  it('attaches the stored bearer token to outgoing requests', () => {
    localStorage.setItem('kisansathi.token', 'tok-123');
    const config = requestInterceptor({ headers: {} });
    expect(config.headers.Authorization).toBe('Bearer tok-123');
  });

  it('leaves the Authorization header off when there is no token', () => {
    const config = requestInterceptor({ headers: {} });
    expect(config.headers.Authorization).toBeUndefined();
  });

  it('clears the session and redirects to /login on a 401', async () => {
    localStorage.setItem('kisansathi.token', 'tok-123');
    localStorage.setItem('kisansathi.user', JSON.stringify({ name: 'Rajesh' }));

    await expect(responseError({ response: { status: 401 } })).rejects.toBeTruthy();

    expect(localStorage.getItem('kisansathi.token')).toBeNull();
    expect(localStorage.getItem('kisansathi.user')).toBeNull();
    expect(window.location.href).toBe('/login');
  });

  it('does not redirect when the 401 happened on the login page itself', async () => {
    stubLocation('/login');
    await expect(responseError({ response: { status: 401 } })).rejects.toBeTruthy();
    expect(window.location.href).toBe('http://localhost/login');
  });

  it('passes other errors through untouched', async () => {
    localStorage.setItem('kisansathi.token', 'tok-123');
    const err = { response: { status: 500 } };

    await expect(responseError(err)).rejects.toBe(err);

    expect(localStorage.getItem('kisansathi.token')).toBe('tok-123');
    expect(window.location.href).toBe('http://localhost/dashboard');
  });

  it('passes network errors (no response) through untouched', async () => {
    const err = new Error('Network Error');
    await expect(responseError(err)).rejects.toBe(err);
  });
});
