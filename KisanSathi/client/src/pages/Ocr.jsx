import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ScanText, Upload, Copy, Languages, MessageCircle } from 'lucide-react';
import { useLang } from '../context/LangContext.jsx';
import { translateText } from '../api/ai.js';

// Client-side OCR via tesseract.js (WASM) — no server round-trip needed, and
// the recognition language follows whatever the app's language switcher is
// set to, so a Hindi/Punjabi label or scheme notice can be read directly.
const TESSERACT_LANG = { en: 'eng', hi: 'hin', pa: 'pan' };

export default function Ocr() {
  const { t } = useTranslation();
  const { language } = useLang();
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [progress, setProgress] = useState(0);
  const [running, setRunning] = useState(false);
  const [text, setText] = useState('');
  const [translated, setTranslated] = useState('');
  const [translating, setTranslating] = useState(false);
  const [error, setError] = useState('');
  const workerRef = useRef(null);

  const onFile = (f) => {
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : null);
    setText('');
    setTranslated('');
    setError('');
  };

  const runOcr = async () => {
    if (!file) return;
    setRunning(true);
    setError('');
    setProgress(0);
    try {
      // Loaded lazily: tesseract.js's WASM + language traineddata are a few
      // MB and only needed on this page.
      const Tesseract = await import('tesseract.js');
      const langCode = TESSERACT_LANG[language] || 'eng';
      const { data } = await Tesseract.recognize(file, langCode, {
        logger: (m) => {
          if (m.status === 'recognizing text') setProgress(Math.round(m.progress * 100));
        },
      });
      setText(data.text.trim());
    } catch (err) {
      setError(t('ocrPage.errorGeneric'));
    } finally {
      setRunning(false);
    }
  };

  const translateToEnglish = async () => {
    if (!text || language === 'en') return;
    setTranslating(true);
    try {
      const out = await translateText(text, 'en');
      setTranslated(out);
    } catch {
      setError(t('ocrPage.errorTranslate'));
    } finally {
      setTranslating(false);
    }
  };

  const copyText = () => {
    navigator.clipboard?.writeText(text);
  };

  const askAboutIt = () => {
    navigate('/chat', { state: { prefill: text } });
  };

  return (
    <div className="space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="font-display text-3xl font-bold text-slate-900">{t('ocrPage.title')}</h1>
        <p className="mt-2 text-slate-600">{t('ocrPage.subtitle')}</p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="rounded-3xl bg-white/80 backdrop-blur-xl p-8 shadow-xl border border-white/50 space-y-6"
      >
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-3">{t('ocrPage.photoLabel')}</label>
          <motion.label
            whileHover={{ scale: 1.01 }}
            className="flex cursor-pointer flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center transition-all hover:border-emerald-400 hover:bg-emerald-50"
          >
            {preview ? (
              <img src={preview} alt="preview" className="h-56 rounded-2xl object-contain shadow-lg" />
            ) : (
              <>
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-emerald-100 to-emerald-200 text-emerald-600">
                  <ScanText size={28} />
                </div>
                <span className="text-sm font-semibold text-slate-700">{t('ocrPage.uploadCta') || 'Document/label ki photo daalein'}</span>
              </>
            )}
            <input type="file" accept="image/*" capture="environment" onChange={(e) => onFile(e.target.files?.[0] || null)} className="hidden" />
          </motion.label>
        </div>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          type="button" 
          onClick={runOcr} 
          className="w-full rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-6 py-3.5 font-semibold text-white shadow-lg shadow-emerald-500/30 transition-all hover:from-emerald-700 hover:to-emerald-600 hover:shadow-xl hover:shadow-emerald-500/40 flex items-center justify-center gap-2" 
          disabled={!file || running}
        >
          <ScanText size={18} />
          {running ? t('ocrPage.extracting', { progress }) : t('ocrPage.extractBtn')}
        </motion.button>
        {running && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <motion.div 
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-600" 
                style={{ width: `${progress}%` }} 
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.3 }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-500 text-center">{progress}% complete</p>
          </motion.div>
        )}

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-2 text-sm font-semibold text-red-600 bg-red-50 p-4 rounded-2xl border border-red-200"
          >
            <span>{error}</span>
          </motion.div>
        )}
      </motion.div>

      {text && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="rounded-3xl bg-white/80 backdrop-blur-xl p-8 shadow-xl border border-white/50 space-y-6"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-xl text-slate-900">{t('ocrPage.resultTitle')}</h2>
            <div className="flex gap-2">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={copyText} 
                className="rounded-xl border-2 border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-all flex items-center gap-1"
              >
                <Copy size={14} /> {t('ocrPage.copy')}
              </motion.button>
              {language !== 'en' && (
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={translateToEnglish} 
                  className="rounded-xl border-2 border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-all flex items-center gap-1" 
                  disabled={translating}
                >
                  <Languages size={14} /> {translating ? t('common.loading') : t('ocrPage.translateBtn')}
                </motion.button>
              )}
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={askAboutIt} 
                className="rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-lg flex items-center gap-1"
              >
                <MessageCircle size={14} /> {t('ocrPage.askBtn')}
              </motion.button>
            </div>
          </div>
          <textarea className="w-full rounded-2xl border border-slate-300 px-5 py-4 text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" rows={6} value={text} onChange={(e) => setText(e.target.value)} />
          {translated && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <h3 className="text-sm font-bold text-slate-900 mb-2">{t('ocrPage.translatedTitle')}</h3>
              <p className="rounded-2xl bg-gradient-to-r from-slate-50 to-slate-100 p-4 text-sm text-slate-700 border border-slate-200">{translated}</p>
            </motion.div>
          )}
        </motion.div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="rounded-2xl bg-gradient-to-r from-slate-50 to-slate-100 px-4 py-3 text-xs text-slate-600 border border-slate-200 flex items-center gap-2"
      >
        <Upload size={14} className="text-slate-500" /> {t('ocrPage.hint')}
      </motion.div>
    </div>
  );
}
