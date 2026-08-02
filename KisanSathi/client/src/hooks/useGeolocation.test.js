import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act, waitFor, cleanup } from '@testing-library/react';
import { useGeolocation } from './useGeolocation.js';

const DELHI = { lat: 28.6139, lon: 77.209, source: 'default' };
const POSITION = { coords: { latitude: 26.8467, longitude: 80.9462 } };

const originalGeolocation = navigator.geolocation;

function setGeolocation(impl) {
  Object.defineProperty(navigator, 'geolocation', { value: impl, configurable: true });
}

beforeEach(() => {
  setGeolocation({
    getCurrentPosition: vi.fn(),
    watchPosition: vi.fn(),
    clearWatch: vi.fn(),
  });
});

afterEach(() => {
  // Unmount before restoring, so watch cleanup still sees the stub.
  cleanup();
  Object.defineProperty(navigator, 'geolocation', { value: originalGeolocation, configurable: true });
});

describe('useGeolocation', () => {
  it('reports unsupported and keeps the Delhi fallback when there is no geolocation API', () => {
    setGeolocation(undefined);
    const { result } = renderHook(() => useGeolocation());
    expect(result.current.status).toBe('unsupported');
    expect(result.current.coords).toEqual(DELHI);
  });

  it('uses the GPS fix once resolved', async () => {
    navigator.geolocation.getCurrentPosition.mockImplementation((ok) => ok(POSITION));
    const { result } = renderHook(() => useGeolocation());

    await waitFor(() => expect(result.current.status).toBe('done'));
    expect(result.current.coords).toEqual({ lat: 26.8467, lon: 80.9462, source: 'gps' });
  });

  it('reports denied and keeps the fallback coords when permission is refused', async () => {
    navigator.geolocation.getCurrentPosition.mockImplementation((ok, fail) =>
      fail({ code: 1, PERMISSION_DENIED: 1, TIMEOUT: 3 }));

    const { result } = renderHook(() => useGeolocation());

    await waitFor(() => expect(result.current.status).toBe('denied'));
    expect(result.current.coords).toEqual(DELHI);
  });

  it('reports a generic error for non-permission failures', async () => {
    navigator.geolocation.getCurrentPosition.mockImplementation((ok, fail) =>
      fail({ code: 2, PERMISSION_DENIED: 1, TIMEOUT: 3 }));

    const { result } = renderHook(() => useGeolocation());

    await waitFor(() => expect(result.current.status).toBe('error'));
  });

  it('retries with a longer, lower-accuracy request after a timeout', async () => {
    const getCurrentPosition = vi.fn()
      .mockImplementationOnce((ok, fail) => fail({ code: 3, PERMISSION_DENIED: 1, TIMEOUT: 3 }))
      .mockImplementationOnce((ok) => ok(POSITION));
    navigator.geolocation.getCurrentPosition = getCurrentPosition;

    const { result } = renderHook(() => useGeolocation());

    await waitFor(() => expect(result.current.status).toBe('done'));
    expect(getCurrentPosition).toHaveBeenCalledTimes(2);
    expect(getCurrentPosition.mock.calls[0][2]).toMatchObject({ timeout: 8000, enableHighAccuracy: true });
    expect(getCurrentPosition.mock.calls[1][2]).toMatchObject({ timeout: 15000, enableHighAccuracy: false });
    expect(result.current.coords.source).toBe('gps');
  });

  it('gives up after the retry also fails', async () => {
    navigator.geolocation.getCurrentPosition = vi.fn()
      .mockImplementationOnce((ok, fail) => fail({ code: 3, PERMISSION_DENIED: 1, TIMEOUT: 3 }))
      .mockImplementationOnce((ok, fail) => fail({ code: 3, PERMISSION_DENIED: 1, TIMEOUT: 3 }));

    const { result } = renderHook(() => useGeolocation());

    await waitFor(() => expect(result.current.status).toBe('denied'));
  });

  it('retry() re-requests the position', async () => {
    navigator.geolocation.getCurrentPosition.mockImplementation((ok) => ok(POSITION));
    const { result } = renderHook(() => useGeolocation());
    await waitFor(() => expect(result.current.status).toBe('done'));

    act(() => result.current.retry());

    expect(navigator.geolocation.getCurrentPosition).toHaveBeenCalledTimes(2);
  });

  it('live mode watches the position and clears the watch on unmount', async () => {
    navigator.geolocation.watchPosition.mockImplementation((ok) => { ok(POSITION); return 42; });

    const { result, unmount } = renderHook(() => useGeolocation({ live: true }));

    await waitFor(() => expect(result.current.status).toBe('done'));
    expect(navigator.geolocation.getCurrentPosition).not.toHaveBeenCalled();
    expect(result.current.coords.source).toBe('gps');

    unmount();
    expect(navigator.geolocation.clearWatch).toHaveBeenCalledWith(42);
  });

  it('live mode surfaces a denied watch', async () => {
    navigator.geolocation.watchPosition.mockImplementation((ok, fail) => {
      fail({ code: 1, PERMISSION_DENIED: 1 });
      return 7;
    });

    const { result } = renderHook(() => useGeolocation({ live: true }));

    await waitFor(() => expect(result.current.status).toBe('denied'));
  });
});
