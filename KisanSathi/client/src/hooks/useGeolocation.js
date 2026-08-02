import { useEffect, useState, useCallback, useRef } from 'react';

// Returns the browser geolocation, falling back to a sensible Indian default
// (New Delhi) so weather/recommendation screens still work without a GPS fix.
// `status`/`coords.source` let callers show the farmer whether this is their
// REAL location or a fallback — silently showing Delhi weather when GPS
// failed (permission denied, insecure origin, slow fix) is what causes the
// "app weather doesn't match my phone weather" confusion.
//
// Pass `{ live: true }` to keep tracking position continuously
// (watchPosition) instead of a one-off fix — used by the Maps page so the
// farmer's live location marker keeps updating for as long as they're on
// the page, rather than freezing at whatever position was first read.
export function useGeolocation({ live = false } = {}) {
  const [coords, setCoords] = useState({ lat: 28.6139, lon: 77.209, source: 'default' });
  const [status, setStatus] = useState('idle');
  const watchIdRef = useRef(null);

  const locate = useCallback(() => {
    if (!navigator.geolocation) { setStatus('unsupported'); return; }
    setStatus('locating');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude, source: 'gps' });
        setStatus('done');
      },
      (err) => {
        // A tight 8s + high-accuracy request often times out on the first
        // try (GPS chip still acquiring a fix). Retry once with a longer
        // timeout and lower accuracy before giving up and falling back.
        if (err.code === err.TIMEOUT) {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              setCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude, source: 'gps' });
              setStatus('done');
            },
            () => setStatus('denied'),
            { timeout: 15000, enableHighAccuracy: false, maximumAge: 60000 },
          );
        } else {
          setStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'error');
        }
      },
      { timeout: 8000, enableHighAccuracy: true },
    );
  }, []);

  useEffect(() => {
    if (!live) { locate(); return; }
    if (!navigator.geolocation) { setStatus('unsupported'); return; }
    setStatus('locating');
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lon: pos.coords.longitude, source: 'gps' });
        setStatus('done');
      },
      (err) => setStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'error'),
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 },
    );
    return () => {
      if (watchIdRef.current != null) navigator.geolocation.clearWatch(watchIdRef.current);
    };
  }, [live, locate]);

  return { coords, status, retry: locate };
}
