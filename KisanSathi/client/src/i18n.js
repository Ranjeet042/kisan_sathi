import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
// Bundled from src (not /public) so Vite/Rollup can resolve these at build
// time — importing straight from the public folder only works in dev.
import en from './locales/en.json';
import hi from './locales/hi.json';
import pa from './locales/pa.json';
import bn from './locales/bn.json';
import ta from './locales/ta.json';
import te from './locales/te.json';
import mr from './locales/mr.json';
import gu from './locales/gu.json';
import kn from './locales/kn.json';
import ml from './locales/ml.json';
import or_ from './locales/or.json';
import as_ from './locales/as.json';
import ur from './locales/ur.json';
import sa from './locales/sa.json';
import kok from './locales/kok.json';
import mni from './locales/mni.json';
import ne from './locales/ne.json';
import sd from './locales/sd.json';
import ks from './locales/ks.json';

// India's Eighth Schedule (18-language, 1992 list) plus English. Every code
// has a real locale file so the switcher never breaks; languages not yet
// fully hand-translated fall back to English string-by-string via
// fallbackLng, so nothing shows blank — it just reads English until that
// language's translation pass is done.
export const SUPPORTED_LANGS = ['en', 'hi', 'pa', 'bn', 'ta', 'te', 'mr', 'gu', 'kn', 'ml', 'or', 'as', 'ur', 'sa', 'kok', 'mni', 'ne', 'sd', 'ks'];

// RTL languages (Urdu is the only RTL language in the list)
// Temporarily disabled to prevent layout issues until proper RTL CSS support is added
const RTL_LANGS = []; // ['ur'];

const stored = typeof window !== 'undefined' ? localStorage.getItem('kisansathi.lang') : null;
const initial = (stored && SUPPORTED_LANGS.includes(stored)) ? stored : (import.meta.env.VITE_DEFAULT_LANG || 'en');

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      hi: { translation: hi },
      pa: { translation: pa },
      bn: { translation: bn },
      ta: { translation: ta },
      te: { translation: te },
      mr: { translation: mr },
      gu: { translation: gu },
      kn: { translation: kn },
      ml: { translation: ml },
      or: { translation: or_ },
      as: { translation: as_ },
      ur: { translation: ur },
      sa: { translation: sa },
      kok: { translation: kok },
      mni: { translation: mni },
      ne: { translation: ne },
      sd: { translation: sd },
      ks: { translation: ks },
    },
    lng: initial,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
  });

// Function to check if current language is RTL
export const isRTL = (lang) => RTL_LANGS.includes(lang);

// Set document direction based on language
const setDocumentDirection = (lang) => {
  if (typeof document !== 'undefined') {
    document.documentElement.dir = isRTL(lang) ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }
};

// Set initial direction
setDocumentDirection(initial);

// Listen for language changes
i18n.on('languageChanged', (lng) => {
  setDocumentDirection(lng);
});

export default i18n;
