import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { ImagePlus, X, Sparkles, ArrowRight, Package, MapPin, IndianRupee } from 'lucide-react';
import { createListing } from '../api/marketplace.js';
import { useGeolocation } from '../hooks/useGeolocation.js';

const MAX_IMAGES = 5;

export default function MarketplaceCreate() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { coords } = useGeolocation();
  const [form, setForm] = useState({
    type: 'crop', title: '', description: '', cropSlug: '', quantityKg: '', unit: 'kg',
    pricePerUnit: '', district: '', state: '', village: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [images, setImages] = useState([]); // [{ file, preview }]

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const addImages = (files) => {
    const room = MAX_IMAGES - images.length;
    const picked = Array.from(files || []).slice(0, room);
    setImages((prev) => [...prev, ...picked.map((file) => ({ file, preview: URL.createObjectURL(file) }))]);
  };
  const removeImage = (i) => setImages((prev) => prev.filter((_, idx) => idx !== i));

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const formData = new FormData();

      formData.append('type', form.type);
      formData.append('title', form.title);
      formData.append('description', form.description);

      if (form.cropSlug) formData.append('cropSlug', form.cropSlug);

      formData.append('quantityKg', form.quantityKg ? Number(form.quantityKg) : 0);
      formData.append('unit', form.unit);
      formData.append('pricePerUnit', Number(form.pricePerUnit));

      formData.append('location', JSON.stringify({
        lat: coords.lat,
        lon: coords.lon,
        district: form.district,
        state: form.state,
        village: form.village,
      }));

      images.forEach((img) => formData.append('images', img.file));

      const item = await createListing(formData);
      navigate(`/marketplace/${item._id}`);
    } catch (err) {
      setError(err?.response?.data?.error?.message || t('marketplace.create.errorGeneric'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="font-display text-3xl font-bold text-slate-900">{t('marketplace.create.title')}</h1>
        <p className="text-slate-600 mt-2">Create a new listing to sell your products on the marketplace</p>
      </motion.div>
      <motion.form
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        onSubmit={submit} 
        className="rounded-3xl bg-white/80 backdrop-blur-xl p-8 shadow-xl border border-white/50 space-y-8"
      >
        {/* Photos — up to 5 */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <label className="block text-sm font-semibold text-slate-700 mb-3">
            {t('marketplace.create.photoLabel') || 'Product Photos'}{' '}
            <span className="text-xs font-normal text-slate-400">({t('common.optional') || 'optional'}, {t('marketplace.create.upTo', { count: MAX_IMAGES }) || `up to ${MAX_IMAGES}`})</span>
          </label>
          <div className="flex flex-wrap gap-4">
            {images.map((img, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl shadow-lg"
              >
                <img src={img.preview} alt="" className="h-full w-full object-cover" />
                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.9 }}
                  type="button"
                  onClick={() => removeImage(i)}
                  className="absolute right-1 top-1 rounded-full bg-black/60 p-1.5 text-white transition-colors hover:bg-red-500"
                  aria-label={t('marketplace.create.removePhoto') || 'Remove'}
                >
                  <X size={14} />
                </motion.button>
              </motion.div>
            ))}
            {images.length < MAX_IMAGES && (
              <motion.label
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className="flex h-24 w-24 shrink-0 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 text-slate-400 transition-all hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-600"
              >
                <ImagePlus size={24} />
                <span className="text-[10px] font-semibold">{t('marketplace.create.addPhoto') || 'Add'}</span>
                <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => addImages(e.target.files)} />
              </motion.label>
            )}
          </div>
        </motion.div>

        {/* Basic details */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="space-y-5"
        >
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('marketplace.create.sectionBasic') || 'Basic Details'}</h2>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">{t('marketplace.create.typeLabel')} <span className="text-red-500">*</span></label>
            <div className="relative">
              <select className="w-full rounded-2xl border border-slate-300 px-5 py-3 text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all appearance-none cursor-pointer" value={form.type} onChange={set('type')}>
                <option value="crop">{t('marketplace.create.typeCropSell')}</option>
                <option value="seed">{t('marketplace.create.typeSeedBuy')}</option>
                <option value="fertilizer">{t('marketplace.create.typeFertilizerBuy')}</option>
                <option value="equipment">{t('marketplace.create.typeEquipment')}</option>
                <option value="other">{t('marketplace.create.typeOther')}</option>
              </select>
              <ArrowRight className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 rotate-90 pointer-events-none" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">{t('marketplace.create.titleLabel')} <span className="text-red-500">*</span></label>
            <input className="w-full rounded-2xl border border-slate-300 px-5 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" required minLength={2} value={form.title} onChange={set('title')} placeholder="e.g., Fresh Wheat - 2026 Harvest" />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">{t('marketplace.create.descriptionLabel')} <span className="text-xs font-normal text-slate-400">({t('common.optional') || 'optional'})</span></label>
            <textarea className="w-full rounded-2xl border border-slate-300 px-5 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" rows={3} value={form.description} onChange={set('description')} placeholder="Describe your product quality, variety, etc." />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">{t('marketplace.create.cropOptional')} <span className="text-xs font-normal text-slate-400">({t('common.optional') || 'optional'})</span></label>
              <input className="w-full rounded-2xl border border-slate-300 px-5 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" value={form.cropSlug} onChange={set('cropSlug')} placeholder="e.g., wheat" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">{t('marketplace.create.quantityLabel')} <span className="text-xs font-normal text-slate-400">({t('common.optional') || 'optional'})</span></label>
              <input className="w-full rounded-2xl border border-slate-300 px-5 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" type="number" value={form.quantityKg} onChange={set('quantityKg')} placeholder="e.g., 500" />
            </div>
          </div>
        </motion.div>

        {/* Pricing */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="space-y-5"
        >
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('marketplace.create.sectionPricing') || 'Pricing'}</h2>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">{t('marketplace.create.priceLabel')} <span className="text-red-500">*</span></label>
            <div className="relative">
              <IndianRupee className="absolute left-5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
              <input className="w-full rounded-2xl border border-slate-300 pl-12 pr-5 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" type="number" required value={form.pricePerUnit} onChange={set('pricePerUnit')} placeholder="e.g., 25" />
            </div>
          </div>
        </motion.div>

        {/* Location */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="space-y-5"
        >
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('marketplace.create.sectionLocation') || 'Location'}</h2>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">{t('marketplace.create.villageLabel')} <span className="text-xs font-normal text-slate-400">({t('common.optional') || 'optional'})</span></label>
              <input className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" value={form.village} onChange={set('village')} placeholder="Village" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">{t('marketplace.create.districtLabel')} <span className="text-xs font-normal text-slate-400">({t('common.optional') || 'optional'})</span></label>
              <input className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" value={form.district} onChange={set('district')} placeholder="District" />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">{t('marketplace.create.stateLabel')} <span className="text-xs font-normal text-slate-400">({t('common.optional') || 'optional'})</span></label>
              <input className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" value={form.state} onChange={set('state')} placeholder="State" />
            </div>
          </div>
        </motion.div>

        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-2 text-sm font-semibold text-red-600 bg-red-50 p-4 rounded-2xl border border-red-200"
          >
            <X size={18} className="flex-shrink-0" />
            <span>{error}</span>
          </motion.div>
        )}
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          type="submit" 
          className="w-full rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-8 py-4 font-semibold text-white shadow-lg shadow-emerald-500/30 transition-all hover:from-emerald-700 hover:to-emerald-600 hover:shadow-xl hover:shadow-emerald-500/40 flex items-center justify-center gap-2" 
          disabled={loading}
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="h-5 w-5 animate-spin" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              {t('marketplace.create.publishing')}
            </span>
          ) : (
            <span className="flex items-center justify-center gap-2">
              <Sparkles size={18} />
              {t('marketplace.create.publish')}
            </span>
          )}
        </motion.button>
      </motion.form>
    </div>
  );
}
