import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { Camera, Upload, Bug, Volume2, ShieldCheck, AlertTriangle, Leaf, FlaskConical, Sparkles, ArrowRight } from 'lucide-react';
import { diagnoseBySymptoms, diagnoseByImage } from '../api/disease.js';
import { listCrops } from '../api/crops.js';
import { useLang } from '../context/LangContext.jsx';
import VoiceInput from '../components/VoiceInput.jsx';
import VoiceOutput from '../components/VoiceOutput.jsx';

export default function DiseaseDetection() {
  const { t } = useTranslation();
  const { language } = useLang();
  const [mode, setMode] = useState('image');
  const [crops, setCrops] = useState([]);
  const [cropSlug, setCropSlug] = useState('');
  const [customCrop, setCustomCrop] = useState('');
  const [symptoms, setSymptoms] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    listCrops({ limit: 200, lang: language }).then(setCrops).catch(() => setCrops([]));
  }, [language]);

  const onFile = (f) => {
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : null);
  };

  // Basic agriculture keywords check to prevent spam/unwanted inputs
  const isValidAgriInput = (text) => {
    const cleaned = text.trim().toLowerCase();
    if (cleaned.length < 2) return false;

    const invalidTerms = ['car', 'bike', 'laptop', 'phone', 'shoes', 'shirt', 'game', 'movie', 'test', 'xyz', '123'];
    if (invalidTerms.some((term) => cleaned === term)) return false;

    return true;
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);

    const finalCrop = cropSlug === 'other' ? customCrop.trim() : cropSlug;

    if (!finalCrop) { 
      setError('Please select or enter a plant/crop name.'); 
      return; 
    }

    if (cropSlug === 'other' && !isValidAgriInput(customCrop)) {
      setError('Kripya sirf kheti, paudhe, fal, phool ya beej se sambandhit naam hi darj karein.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'image') {
        if (!file) { setError(t('disease.errorNoImage') || 'Please upload a photo/video'); return; }
        const fd = new FormData();
        fd.append('image', file);
        fd.append('cropSlug', finalCrop);
        fd.append('language', language);
        if (symptoms) fd.append('symptoms', symptoms);
        
        const res = await diagnoseByImage(fd);
        console.log('Full diagnosis response:', res);
        console.log('Response has result?', !!res.result);
        console.log('Result data:', res.result);
        
        let resultData = res.result || res;
        
        // Handle case where JSON parsing failed and data is in _raw field
        if (resultData._raw && typeof resultData._raw === 'string') {
          try {
            console.log('Parsing _raw field...');
            const parsed = JSON.parse(resultData._raw);
            resultData = { ...resultData, ...parsed };
            console.log('Parsed result:', resultData);
          } catch (parseErr) {
            console.error('Failed to parse _raw field:', parseErr);
          }
        }
        
        console.log('Setting result to:', resultData);
        setResult(resultData);
      } else {
        const res = await diagnoseBySymptoms({ cropSlug: finalCrop, symptoms, language });
        console.log('Symptoms diagnosis response:', res);
        const resultData = res.result || res;
        console.log('Setting result to:', resultData);
        setResult(resultData);
      }
      // A high-confidence diagnosis may have auto-registered a brand-new
      // crop (e.g. "Papaya") server-side — refresh the dropdown so it's
      // there for the very next selection, no page reload needed.
      listCrops({ limit: 200, lang: language }).then(setCrops).catch(() => {});
    } catch (err) {
      console.error('Diagnosis error:', err);
      console.error('Error response:', err?.response?.data);
      
      // Handle invalid image error specifically
      if (err?.response?.status === 422 && err?.response?.data?.error === 'Invalid image') {
        setError(err?.response?.data?.message || 'Invalid image uploaded. Please upload a clear photo of a plant, leaf, fruit, or vegetable.');
      } else {
        setError(err?.response?.data?.error?.message || err?.response?.数据?.detail || t('disease.errorGeneric'));
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="font-display text-3xl font-bold text-slate-900">{t('disease.title') || 'Crop Disease Diagnosis'}</h1>
        <p className="text-slate-600 mt-2">AI-powered disease detection for your crops using images or symptom descriptions</p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="inline-flex gap-2 rounded-2xl bg-slate-100 p-1.5"
      >
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all ${mode === 'image' ? 'bg-white text-emerald-700 shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
          onClick={() => setMode('image')}
        >
          <Camera size={18} /> {t('disease.photoTab') || 'Photo/Video Upload'}
        </motion.button>
        <motion.button
          type="button"
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className={`flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all ${mode === 'text' ? 'bg-white text-emerald-700 shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
          onClick={() => setMode('text')}
        >
          <Bug size={18} /> {t('disease.symptomsTab') || 'Symptoms Description'}
        </motion.button>
      </motion.div>

      <motion.form
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        onSubmit={submit} 
        className="rounded-3xl bg-white/80 backdrop-blur-xl p-8 shadow-xl border border-white/50 space-y-6"
      >
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="space-y-3"
        >
          <label className="block text-sm font-semibold text-slate-700">{t('disease.cropLabel') || 'Select Plant / Crop'}</label>
          <div className="relative">
            <select 
              className="w-full rounded-2xl border border-slate-300 px-5 py-3 text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all appearance-none cursor-pointer" 
              required 
              value={cropSlug} 
              onChange={(e) => {
                setCropSlug(e.target.value);
                if (e.target.value !== 'other') setCustomCrop('');
              }}
            >
              <option value="">{t('disease.cropPlaceholder') || 'Select Crop'}</option>
              {crops.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
              <option value="other">➕ Other Plant / Fruit / Flower / Seed</option>
            </select>
            <ArrowRight className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 rotate-90 pointer-events-none" />
          </div>

          {cropSlug === 'other' && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <input
                type="text"
                className="mt-2 w-full rounded-2xl border border-slate-300 px-5 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                placeholder="Enter plant, fruit, flower, or crop name (e.g., Papaya, Baingan, Rose)"
                value={customCrop}
                onChange={(e) => setCustomCrop(e.target.value)}
                required
              />
              <p className="mt-2 text-xs text-slate-500">
                * Kheti, paudho, phoolon aur phalon ke naam hindi/english mein likhein.
              </p>
            </motion.div>
          )}
        </motion.div>

        {mode === 'image' ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
          >
            <label className="block text-sm font-semibold text-slate-700 mb-3">{t('disease.photoLabel') || 'Upload Clear Photo or Video'}</label>
            <motion.label 
              whileHover={{ scale: 1.01 }}
              className="flex cursor-pointer flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition-all hover:border-emerald-400 hover:bg-emerald-50/60"
            >
              {preview ? (
                file?.type?.startsWith('video') ? (
                  <video src={preview} controls className="h-52 rounded-2xl object-cover shadow-lg" />
                ) : (
                  <img src={preview} alt="preview" className="h-52 rounded-2xl object-cover shadow-lg" />
                )
              ) : (
                <>
                  <motion.div
                    whileHover={{ scale: 1.1 }}
                    className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-lg"
                  >
                    <Camera size={28} />
                  </motion.div>
                  <span className="text-sm font-semibold text-slate-700">{t('disease.uploadCta') || 'Photo/video upload karein ya khichein'}</span>
                </>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,video/mp4,video/avi,video/x-msvideo,video/quicktime"
                capture="environment"
                onChange={(e) => onFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </motion.label>
            <p className="mt-2 text-xs text-slate-500">{t('disease.photoOrVideoHint') || 'Photo or a short video clip (.mp4/.avi) both work.'}</p>
            <div className="mt-4 flex gap-3">
              <textarea
                className="flex-1 rounded-2xl border border-slate-300 px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                rows={2}
                placeholder={t('disease.symptomsOptionalPlaceholder') || 'Describe symptoms if any (optional)'}
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
              />
              <VoiceInput onResult={(text) => setSymptoms((v) => (v ? `${v} ${text}` : text))} />
            </div>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
          >
            <label className="block text-sm font-semibold text-slate-700 mb-3">{t('disease.symptomsLabel') || 'Describe Symptoms'}</label>
            <div className="flex gap-3">
              <textarea
                className="flex-1 rounded-2xl border border-slate-300 px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all"
                rows={4}
                required
                minLength={3}
                placeholder={t('disease.symptomsPlaceholder') || 'Explain leaf spots, color changes, wilting details...'}
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
              />
              <VoiceInput onResult={(text) => setSymptoms((v) => (v ? `${v} ${text}` : text))} />
            </div>
          </motion.div>
        )}

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-2 text-sm font-semibold text-red-600 bg-red-50 p-4 rounded-2xl border border-red-200"
          >
            <AlertTriangle size={18} className="flex-shrink-0" />
            <span>{error}</span>
          </motion.div>
        )}
        <motion.button 
          type="submit" 
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-8 py-4 font-semibold text-white shadow-lg shadow-emerald-500/30 transition-all hover:from-emerald-700 hover:to-emerald-600 hover:shadow-xl hover:shadow-emerald-500/40 disabled:opacity-50 disabled:cursor-not-allowed" 
          disabled={loading}
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              {t('disease.diagnosing') || 'Analyzing...'}
            </span>
          ) : (
            <span className="flex items-center justify-center gap-2">
              <Sparkles size={18} />
              {t('disease.diagnoseBtn') || 'Diagnose Disease'}
            </span>
          )}
        </motion.button>
      </motion.form>

      {/* Structured Farmer Friendly Diagnosis Result Card */}
      {result && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="rounded-3xl bg-white/80 backdrop-blur-xl p-8 shadow-xl border border-white/50 space-y-6"
        >
          {/* Header section with Crop Name, Disease Name & Confidence */}
          <div className="border-b border-slate-200 pb-5 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <motion.span
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="inline-block text-xs font-bold uppercase tracking-wider text-emerald-800 bg-gradient-to-r from-emerald-100 to-emerald-50 px-4 py-1.5 rounded-2xl mb-2 border border-emerald-200"
              >
                🌱 Crop: {result.cropName || result.detectedCropName || customCrop || cropSlug || "Plant"}
              </motion.span>
              <h2 className="text-2xl font-bold text-slate-900 capitalize">
                {result.disease?.replace(/_/g, ' ') || t('disease.title')}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {result.confidence && (
                <span className="rounded-full bg-emerald-50 border border-emerald-200 px-4 py-2 text-sm font-bold text-emerald-800">
                  {Math.round(result.confidence * 100)}% Accuracy
                </span>
              )}
            </div>
          </div>

          {/* Current Health Status */}
          {result.healthVerdict && (
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-3 p-4 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl text-amber-900 text-sm font-bold"
            >
              <AlertTriangle size={20} className="text-amber-600 shrink-0" />
              <span>Current Status: {result.healthVerdict}</span>
            </motion.div>
          )}

          {/* About / Description - What is this disease and how it happened */}
          {result.about && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-slate-700 text-sm leading-relaxed bg-slate-50 p-5 rounded-2xl border border-slate-200"
            >
              <h3 className="font-bold text-slate-900 mb-2">About This Disease</h3>
              <p>{result.about}</p>
            </motion.div>
          )}

          {/* Visible Symptoms */}
          {result.signals && result.signals.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-slate-700 text-sm leading-relaxed bg-red-50 p-5 rounded-2xl border border-red-200"
            >
              <h3 className="font-bold text-red-900 mb-2">Visible Symptoms</h3>
              <ul className="list-disc list-inside space-y-1">
                {result.signals.map((signal, idx) => (
                  <li key={idx}>{signal}</li>
                ))}
              </ul>
            </motion.div>
          )}

          {/* Parts Examined */}
          {result.partsExamined && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-slate-700 text-sm leading-relaxed bg-purple-50 p-5 rounded-2xl border border-purple-200"
            >
              <h3 className="font-bold text-purple-900 mb-2">Parts Affected</h3>
              <div className="grid grid-cols-3 gap-2">
                {result.partsExamined.leaf && (
                  <div className="bg-white p-2 rounded-lg text-center">
                    <span className="text-purple-700 font-semibold">Leaf</span>
                    <p className="text-xs text-slate-600">{result.partsExamined.leaf}</p>
                  </div>
                )}
                {result.partsExamined.fruit && (
                  <div className="bg-white p-2 rounded-lg text-center">
                    <span className="text-purple-700 font-semibold">Fruit</span>
                    <p className="text-xs text-slate-600">{result.partsExamined.fruit}</p>
                  </div>
                )}
                {result.partsExamined.flower && (
                  <div className="bg-white p-2 rounded-lg text-center">
                    <span className="text-purple-700 font-semibold">Flower</span>
                    <p className="text-xs text-slate-600">{result.partsExamined.flower}</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* Outlook if Untreated - What happens if not treated */}
          {result.outlookIfUntreated && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-slate-700 text-sm leading-relaxed bg-red-50 p-5 rounded-2xl border border-red-200"
            >
              <h3 className="font-bold text-red-900 mb-2 flex items-center gap-2">
                <AlertTriangle size={18} className="text-red-600" />
                If Not Treated
              </h3>
              <p>{result.outlookIfUntreated}</p>
            </motion.div>
          )}

          {/* Show message if treatment details are not available */}
          {(!result.chemical || result.chemical.length === 0) && 
           (!result.organic || result.organic.length === 0) && 
           (!result.prevention || result.prevention.length === 0) && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-slate-600 text-sm bg-blue-50 p-5 rounded-2xl border border-blue-200"
            >
              <p className="font-semibold text-blue-900 mb-2">Diagnosis Complete</p>
              <p>Disease: {result.disease?.replace(/_/g, ' ') || 'Unknown'}</p>
              <p>Confidence: {Math.round((result.confidence || 0) * 100)}%</p>
              <p className="mt-2 text-xs text-slate-500">Detailed treatment recommendations will be available shortly. Please contact local agricultural extension for immediate guidance.</p>
            </motion.div>
          )}

          {/* Detailed Treatments Grid */}
          <div className="grid md:grid-cols-2 gap-6">
            {/* Chemical Treatments */}
            {result.chemical?.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="p-5 rounded-2xl bg-gradient-to-br from-blue-50 to-blue-100/80 border border-blue-200 space-y-3"
              >
                <h3 className="text-sm font-bold text-blue-900 flex items-center gap-2">
                  <FlaskConical size={18} className="text-blue-700" />
                  Chemical Treatment & Dosage (कीटनाशक और मात्रा)
                </h3>
                <ul className="list-disc list-inside text-xs text-blue-900 space-y-2 leading-normal font-medium">
                  {result.chemical.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </motion.div>
            )}

            {/* Organic Treatments */}
            {result.organic?.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50 to-emerald-100/80 border border-emerald-200 space-y-3"
              >
                <h3 className="text-sm font-bold text-emerald-900 flex items-center gap-2">
                  <Leaf size={18} className="text-emerald-700" />
                  Organic Treatment (जैविक उपचार)
                </h3>
                <ul className="list-disc list-inside text-xs text-emerald-900 space-y-2 leading-normal font-medium">
                  {result.organic.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </motion.div>
            )}
          </div>

          {/* Prevention Measures - How to prevent */}
          {result.prevention?.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="p-5 rounded-2xl bg-gradient-to-br from-purple-50 to-purple-100/80 border border-purple-200 space-y-3"
            >
              <h3 className="text-sm font-bold text-purple-900 flex items-center gap-2">
                <ShieldCheck size={18} className="text-purple-700" />
                Prevention Measures (बचाव के उपाय)
              </h3>
              <ul className="list-disc list-inside text-xs text-purple-900 space-y-2 leading-normal">
                {result.prevention.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </motion.div>
          )}

          {/* Can Be Prevented Status */}
          {result.canBePrevented !== undefined && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-4 rounded-2xl text-sm font-bold ${result.canBePrevented ? 'bg-green-50 text-green-900 border border-green-200' : 'bg-orange-50 text-orange-900 border border-orange-200'}`}
            >
              {result.canBePrevented ? '✓ This disease can be prevented with proper care' : '⚠ This disease requires immediate attention'}
            </motion.div>
          )}

          {/* Audio Advisory Playback */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="mt-4 pt-5 border-t border-slate-200 flex items-center justify-between"
          >
            <div className="flex items-center gap-3 text-sm font-bold text-slate-700">
              <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center text-white shadow-lg">
                <Volume2 size={20} />
              </div>
              <span>Audio Advisory (आवाज़ में सुनें)</span>
            </div>
            
            {result.audio_url ? (
              <audio controls src={result.audio_url} className="h-10 max-w-xs">
                Your browser does not support the audio element.
              </audio>
            ) : (
              <VoiceOutput text={`${result.disease?.replace(/_/g, ' ') || 'Disease detected'}. ${result.about || ''}. ${result.outlookIfUntreated || 'Please treat immediately to prevent crop loss.'}`} />
            )}
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}