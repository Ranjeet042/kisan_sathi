import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api/client.js';

import i18n from '../i18n.js';   // ← YE NAYI LINE ADD KARO
const AuthContext = createContext({ user: null, token: null, login: () => {}, logout: () => {} });

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('kisansathi.token'));
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('kisansathi.user') || 'null'); }
    catch { return null; }
  });
  const [ready, setReady] = useState(false);

  // On mount, if we have a token, try to fetch /me to confirm it's still valid.
  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      if (!token) { setReady(true); return; }
      try {
        const { data } = await api.get('/auth/me');
        if (!cancelled) {
          setUser(data.user);
          // ← Naya code: refresh hone par bhi saved language apply ho
          if (data.user?.language) {
            i18n.changeLanguage(data.user.language);
          }
        }
      } catch {
        if (!cancelled) { setToken(null); setUser(null); localStorage.removeItem('kisansathi.token'); localStorage.removeItem('kisansathi.user'); }
      } finally {
        if (!cancelled) setReady(true);
      }
    }
    bootstrap();
    return () => { cancelled = true; };
  }, [token]);

  const login = (newToken, newUser) => {
    setToken(newToken);
    setUser(newUser);
    localStorage.setItem('kisansathi.token', newToken);
    localStorage.setItem('kisansathi.user', JSON.stringify(newUser));
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('kisansathi.token');
    localStorage.removeItem('kisansathi.user');

    if (newUser?.language) {
      i18n.changeLanguage(newUser.language);
      localStorage.setItem('kisansathi.lang', newUser.language);
    }
  };

  const value = useMemo(() => ({ user, token, ready, login, logout, isAuthed: !!token }), [user, token, ready]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
