import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { Leaf, TrendingUp, Droplets, Thermometer, CloudRain, MapPin, Wheat, Sparkles, ArrowRight } from 'lucide-react';
import { recommendCrops, predictYield } from '../api/recommendations.js';
import { useLang } from '../context/LangContext.jsx';
import { ICAR_SOIL_TYPES } from '../lib/icarSoilTypes.js';

const SEASONS = ['kharif', 'rabi', 'zaid'];

export default function CropRecommendation() {
  const { t } = useTranslation();
  const { language } = useLang();
  const [form, setForm] = useState({
    soilType: 'alluvial', district: '', season: 'kharif', tempC: 28, rainfallMm: 800, humidity: 60, water: 'medium',
  });
  const [recs, setRecs] = useState(null);
  const [loading, setLoading] = useState(false);
  const [yieldFor, setYieldFor] = useState(null);
  const [prediction, setPrediction] = useState(null);
  const [error, setError] = useState(null);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setRecs(null);
    setPrediction(null);
    setError(null);
    try {
      const res = await recommendCrops({ ...form, language });
      setRecs(res.recommendations);
    } catch (err) {
      console.error('[cropRec] recommendation failed:', err);
      setError(err?.response?.data?.error?.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  const estimateYield = async (slug) => {
    setYieldFor(slug);
    setPrediction(null);
    setError(null);
    try {
      const res = await predictYield({
        cropSlug: slug,
        areaHectares: 1,
        soilType: form.soilType,
        season: form.season,
        rainfallMm: Number(form.rainfallMm),
        temperatureC: Number(form.tempC),
        humidity: Number(form.humidity),
        waterAvailability: form.water,
        district: form.district,
      });
      setPrediction(res.prediction);
    } catch (err) {
      console.error('[cropRec] yield prediction failed:', err);
      setPrediction(null);
      setError(err?.response?.data?.error?.message || t('common.error'));
    }
  };

  return (
    <div className="space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="font-display text-3xl font-bold text-slate-900">{t('cropRec.title')}</h1>
        {error && (
          <p role="alert" className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</p>
        )}
        <p className="text-slate-600 mt-2">Get personalized crop recommendations based on your soil, climate, and location</p>
      </motion.div>

      <motion.form
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        onSubmit={onSubmit} 
        className="rounded-3xl bg-white/80 backdrop-blur-xl p-8 shadow-xl border border-white/50 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
      >
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <label className="block text-sm font-medium text-slate-700 mb-2">{t('cropRec.soilType')}</label>
          <div className="relative">
            <Droplets className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <select className="w-full rounded-2xl border border-slate-300 pl-12 pr-4 py-3 text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all appearance-none cursor-pointer" value={form.soilType} onChange={set('soilType')}>
              {ICAR_SOIL_TYPES.filter((s) => s.value !== 'unknown').map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <ArrowRight className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 rotate-90 pointer-events-none" />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <label className="block text-sm font-medium text-slate-700 mb-2">{t('cropRec.season')}</label>
          <div className="relative">
            <Wheat className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <select className="w-full rounded-2xl border border-slate-300 pl-12 pr-4 py-3 text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all appearance-none cursor-pointer" value={form.season} onChange={set('season')}>
              {SEASONS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <ArrowRight className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 rotate-90 pointer-events-none" />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
        >
          <label className="block text-sm font-medium text-slate-700 mb-2">{t('cropRec.district')}</label>
          <div className="relative">
            <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <input className="w-full rounded-2xl border border-slate-300 pl-12 pr-4 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" value={form.district} onChange={set('district')} placeholder={t('cropRec.districtOptional')} />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <label className="block text-sm font-medium text-slate-700 mb-2">{t('cropRec.temperature')}</label>
          <div className="relative">
            <Thermometer className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <input className="w-full rounded-2xl border border-slate-300 pl-12 pr-4 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" type="number" value={form.tempC} onChange={set('tempC')} />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
        >
          <label className="block text-sm font-medium text-slate-700 mb-2">{t('cropRec.rainfall')}</label>
          <div className="relative">
            <CloudRain className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <input className="w-full rounded-2xl border border-slate-300 pl-12 pr-4 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" type="number" value={form.rainfallMm} onChange={set('rainfallMm')} />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <label className="block text-sm font-medium text-slate-700 mb-2">{t('cropRec.humidity')}</label>
          <div className="relative">
            <Droplets className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <input className="w-full rounded-2xl border border-slate-300 pl-12 pr-4 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" type="number" value={form.humidity} onChange={set('humidity')} />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.45 }}
        >
          <label className="block text-sm font-medium text-slate-700 mb-2">{t('cropRec.waterAvailability')}</label>
          <div className="relative">
            <Droplets className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <select className="w-full rounded-2xl border border-slate-300 pl-12 pr-4 py-3 text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all appearance-none cursor-pointer" value={form.water} onChange={set('water')}>
              <option value="low">{t('cropRec.waterLow')}</option>
              <option value="medium">{t('cropRec.waterMedium')}</option>
              <option value="high">{t('cropRec.waterHigh')}</option>
            </select>
            <ArrowRight className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 rotate-90 pointer-events-none" />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="flex items-end sm:col-span-2 lg:col-span-3"
        >
          <motion.button
            type="submit"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="group w-full rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-8 py-4 font-semibold text-white shadow-lg shadow-emerald-500/30 transition-all hover:from-emerald-700 hover:to-emerald-600 hover:shadow-xl hover:shadow-emerald-500/40 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            disabled={loading}
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                {t('cropRec.loading')}
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <Sparkles size={18} />
                {t('cropRec.submit')}
              </span>
            )}
          </motion.button>
        </motion.div>
      </motion.form>

      {recs && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {recs.map((r, i) => (
            <motion.div
              key={r.slug}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 + i * 0.1 }}
              whileHover={{ y: -8 }}
              className={`group relative overflow-hidden rounded-3xl bg-white/80 backdrop-blur-xl p-6 shadow-xl border border-white/50 ${i === 0 ? 'ring-2 ring-emerald-400' : ''}`}
            >
              {i === 0 && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="absolute -top-3 left-4 rounded-full bg-gradient-to-r from-emerald-600 to-emerald-500 px-4 py-1.5 text-xs font-semibold text-white shadow-lg"
                >
                  {t('cropRec.topPick') || 'Best Match'}
                </motion.span>
              )}
              <div className="flex items-center justify-between mb-4">
                <h3 className="flex items-center gap-3 font-bold text-lg text-slate-900 capitalize">
                  <motion.div
                    whileHover={{ rotate: [0, -15, 15, -15, 0] }}
                    transition={{ duration: 0.5 }}
                    className="h-12 w-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center text-white shadow-lg"
                  >
                    <Leaf size={24} />
                  </motion.div>
                  {r.name}
                </h3>
                <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-700">
                  {t('cropRec.score', { value: r.score })}
                </span>
              </div>
              <div className="mb-4 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(100, r.score)}%` }}
                  transition={{ delay: 0.4 + i * 0.1, duration: 0.8 }}
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-600"
                />
              </div>
              <p className="mb-3 text-sm text-slate-600 leading-relaxed">{r.reason}</p>
              {r.growthDays && <p className="mb-4 text-xs text-slate-500">{t('cropRec.daysToHarvest', { days: r.growthDays })}</p>}
              <motion.button
                onClick={() => estimateYield(r.slug)}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="w-full rounded-2xl border-2 border-emerald-500 px-4 py-3 font-semibold text-emerald-600 transition-all hover:bg-emerald-50 flex items-center justify-center gap-2"
              >
                <TrendingUp size={18} /> {t('cropRec.estimateYield')}
              </motion.button>
              {yieldFor === r.slug && prediction && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="mt-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-emerald-100 p-4 text-sm border border-emerald-200"
                >
                  <div className="font-semibold text-slate-900 mb-2">{prediction.tonsPerHa} t/ha ≈ {prediction.totalTons} t total</div>
                  <div className="font-bold text-emerald-700">
                    {t('cropRec.incomeEstimate', { amount: prediction.incomeEstimateInr.toLocaleString('en-IN') })}
                  </div>
                </motion.div>
              )}
            </motion.div>
          ))}
        </motion.div>
      )}
    </div>
  );
}
