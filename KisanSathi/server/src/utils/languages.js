// Indian languages supported by KisanSathi.
// `code` is what we persist in the DB; `bcp47` is for Web Speech / TTS engines.

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English',   bcp47: 'en-IN', script: 'Latin' },
  { code: 'hi', label: 'हिन्दी',      bcp47: 'hi-IN', script: 'Devanagari' },
  { code: 'pa', label: 'ਪੰਜਾਬੀ',      bcp47: 'pa-IN', script: 'Gurmukhi' },
  { code: 'bn', label: 'বাংলা',       bcp47: 'bn-IN', script: 'Bengali' },
  { code: 'ta', label: 'தமிழ்',       bcp47: 'ta-IN', script: 'Tamil' },
  { code: 'te', label: 'తెలుగు',     bcp47: 'te-IN', script: 'Telugu' },
  { code: 'mr', label: 'मराठी',      bcp47: 'mr-IN', script: 'Devanagari' },
  { code: 'gu', label: 'ગુજરાતી',   bcp47: 'gu-IN', script: 'Gujarati' },
  { code: 'kn', label: 'ಕನ್ನಡ',      bcp47: 'kn-IN', script: 'Kannada' },
  { code: 'ml', label: 'മലയാളം',     bcp47: 'ml-IN', script: 'Malayalam' },
  { code: 'or', label: 'ଓଡ଼ିଆ',      bcp47: 'or-IN', script: 'Odia' },
  { code: 'as', label: 'অসমীয়া',    bcp47: 'as-IN', script: 'Assamese' },
  { code: 'ur', label: 'اردو',        bcp47: 'ur-IN', script: 'Arabic' },
  { code: 'sa', label: 'संस्कृतम्',  bcp47: 'sa-IN', script: 'Devanagari' },
  { code: 'kok', label: 'कोंकणी',    bcp47: 'kok-IN', script: 'Devanagari' },
  { code: 'mni', label: 'মৈতৈলোন্',  bcp47: 'mni-IN', script: 'Bengali' },
  { code: 'ne', label: 'नेपाली',     bcp47: 'ne-IN', script: 'Devanagari' },
  { code: 'sd', label: 'سنڌي',       bcp47: 'sd-IN', script: 'Arabic' },
  { code: 'mai', label: 'मैथिली',    bcp47: 'mai-IN', script: 'Devanagari' },
  { code: 'bho', label: 'भोजपुरी',   bcp47: 'bho-IN', script: 'Devanagari' },
  { code: 'doi', label: 'डोगरी',     bcp47: 'doi-IN', script: 'Devanagari' },
  { code: 'sat', label: 'ᱥᱟᱱᱛᱟᱲᱤ', bcp47: 'sat-IN', script: 'Ol Chiki' },
];

export const LANG_CODES = SUPPORTED_LANGUAGES.map((l) => l.code);

export function isSupportedLang(code) {
  return LANG_CODES.includes(code);
}

export function toBcp47(code) {
  const l = SUPPORTED_LANGUAGES.find((x) => x.code === code);
  return l ? l.bcp47 : 'en-IN';
}
