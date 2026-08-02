import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import i18n, { SUPPORTED_LANGS } from '../i18n.js';

const LangContext = createContext({ language: 'en', setLanguage: () => {} });

export function LangProvider({ children }) {
  const [language, setLanguageState] = useState(i18n.language || 'en');

  const setLanguage = (lang) => {
    if (!SUPPORTED_LANGS.includes(lang)) return;
    setLanguageState(lang);
    i18n.changeLanguage(lang);
    try { localStorage.setItem('kisansathi.lang', lang); } catch { /* ignore */ }
  };

  useEffect(() => {
    const onChange = (lng) => setLanguageState(lng);
    i18n.on('languageChanged', onChange);
    return () => i18n.off('languageChanged', onChange);
  }, []);

  const value = useMemo(() => ({ language, setLanguage }), [language]);
  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export const useLang = () => useContext(LangContext);

// BCP-47 code helper for Web Speech API (voice input/output). Falls back to
// the language's own code (e.g. 'ta-IN') for anything not explicitly
// listed — most Indian language codes follow this pattern, though actual
// browser/OS speech-engine support for the less common ones (Sanskrit,
// Konkani, Manipuri, Sindhi) varies.
const BCP47 = {
  en: 'en-IN', hi: 'hi-IN', pa: 'pa-IN', bn: 'bn-IN', ta: 'ta-IN', te: 'te-IN',
  mr: 'mr-IN', gu: 'gu-IN', kn: 'kn-IN', ml: 'ml-IN', or: 'or-IN', as: 'as-IN',
  ur: 'ur-IN', ne: 'ne-IN', sd: 'sd-IN', sa: 'sa-IN', kok: 'kok-IN', ks: 'ks-IN', mni: 'mni-IN',
};
export function toBcp47(lang) {
  return BCP47[lang] || 'en-IN';
}
