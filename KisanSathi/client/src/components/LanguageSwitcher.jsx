import { useEffect } from 'react';
import { useLang } from '../context/LangContext.jsx';
import { isRTL } from '../i18n.js';

// Full UI translation coverage today: en/hi/pa/bn are fully translated;
// ta/te/mr/gu/kn/ml/or/ur/as have core navigation + common actions
// translated (crop names, disease/scheme content, etc. still fall back to
// English there until a full translation pass is done — see project docs).
// The remaining Eighth-Schedule languages (sa/kok/mni/ne/sd/ks) aren't
// listed here yet since they'd show an almost entirely English UI, which
// would be confusing rather than helpful.
const OPTIONS = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'pa', label: 'ਪੰਜਾਬੀ' },
  { code: 'bn', label: 'বাংলা' },
  { code: 'ta', label: 'தமிழ்' },
  { code: 'te', label: 'తెలుగు' },
  { code: 'mr', label: 'मराठी' },
  { code: 'gu', label: 'ગુજરાતી' },
  { code: 'kn', label: 'ಕನ್ನಡ' },
  { code: 'ml', label: 'മലയാളം' },
  { code: 'or', label: 'ଓଡ଼ିଆ' },
  { code: 'as', label: 'অসমীয়া' },
  { code: 'ur', label: 'اردو' },
];

export default function LanguageSwitcher({ className = '' }) {
  const { language, setLanguage } = useLang();

  useEffect(() => {
    document.documentElement.dir = isRTL(language) ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  return (
    <select
      value={language}
      onChange={(e) => setLanguage(e.target.value)}
      className={`rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-sm ${className}`}
      aria-label="Select language"
    >
      {OPTIONS.map((o) => (
        <option key={o.code} value={o.code}>{o.label}</option>
      ))}
    </select>
  );
}
