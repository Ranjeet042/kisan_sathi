import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { User, Mail, Sparkles, ArrowRight, Save } from 'lucide-react';
import { updateProfile } from '../api/auth.js';
import { useAuth } from '../context/AuthContext.jsx';
import { ICAR_SOIL_TYPES } from '../lib/icarSoilTypes.js';
import { getErrorMessage } from '../lib/apiError.js';

export default function Profile() {
  const { t } = useTranslation();
  const { user, login, token } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    district: user?.farm?.district || '',
    state: user?.farm?.state || '',
    village: user?.farm?.village || '',
    soilType: user?.farm?.soilType || 'unknown',
    areaHectares: user?.farm?.areaHectares || '',
  });
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSaved(false);
    setError('');
    try {
      const { user: updated } = await updateProfile({
        name: form.name,
        email: form.email || undefined,
        farm: {
          district: form.district,
          state: form.state,
          village: form.village,
          soilType: form.soilType,
          areaHectares: form.areaHectares ? Number(form.areaHectares) : undefined,
        },
      });
      login(token, updated);
      setSaved(true);
    } catch (err) {
      setError(getErrorMessage(err, t('profilePage.errorGeneric')));
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center gap-4 rounded-3xl bg-gradient-to-br from-emerald-600 to-emerald-700 p-6 text-white shadow-xl shadow-emerald-500/30"
      >
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/20 text-2xl font-bold shadow-lg">
          {(user?.name || '?').charAt(0).toUpperCase()}
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold">{user?.name || t('profilePage.title')}</h1>
          <p className="text-sm text-emerald-100">{user?.phone}</p>
          {user?.email && <p className="text-xs text-emerald-200 mt-1">{user.email}</p>}
        </div>
      </motion.div>
      <motion.form
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        onSubmit={submit} 
        className="rounded-3xl bg-white/80 backdrop-blur-xl p-8 shadow-xl border border-white/50 space-y-6"
      >
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">{t('profilePage.nameLabel')}</label>
          <div className="relative">
            <User className="absolute left-5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <input className="w-full rounded-2xl border border-slate-300 pl-12 pr-5 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" value={form.name} onChange={set('name')} />
          </div>
        </div>
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-2">{t('profilePage.emailLabel')}</label>
          <div className="relative">
            <Mail className="absolute left-5 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
            <input className="w-full rounded-2xl border border-slate-300 pl-12 pr-5 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" type="email" value={form.email} onChange={set('email')} placeholder={t('profilePage.emailPlaceholder')} />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {t('profilePage.emailHint')}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">{t('profilePage.villageLabel')}</label>
            <input className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" value={form.village} onChange={set('village')} placeholder={t('profilePage.villagePlaceholder')} />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">{t('profilePage.districtLabel')}</label>
            <input className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" value={form.district} onChange={set('district')} placeholder={t('profilePage.districtPlaceholder')} />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">{t('profilePage.stateLabel')}</label>
            <input className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" value={form.state} onChange={set('state')} placeholder={t('profilePage.statePlaceholder')} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">{t('profilePage.soilTypeLabel')}</label>
            <div className="relative">
              <select className="w-full rounded-2xl border border-slate-300 px-5 py-3 text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all appearance-none cursor-pointer" value={form.soilType} onChange={set('soilType')}>
                {ICAR_SOIL_TYPES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>
              <ArrowRight className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 rotate-90 pointer-events-none" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">{t('profilePage.farmSizeLabel')}</label>
            <input className="w-full rounded-2xl border border-slate-300 px-5 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" type="number" step="0.1" value={form.areaHectares} onChange={set('areaHectares')} placeholder={t('profilePage.farmSizePlaceholder')} />
          </div>
        </div>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-2 text-sm font-semibold text-red-600 bg-red-50 p-4 rounded-2xl border border-red-200"
          >
            <span>{error}</span>
          </motion.div>
        )}
        {saved && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center gap-2 text-sm font-semibold text-emerald-700 bg-emerald-50 p-4 rounded-2xl border border-emerald-200"
          >
            <Sparkles size={18} /> {t('profilePage.saved')}
          </motion.div>
        )}
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          type="submit" 
          className="w-full rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-6 py-3.5 font-semibold text-white shadow-lg shadow-emerald-500/30 transition-all hover:from-emerald-700 hover:to-emerald-600 hover:shadow-xl hover:shadow-emerald-500/40 flex items-center justify-center gap-2"
        >
          <Save size={18} /> {t('profilePage.saveChanges')}
        </motion.button>
      </motion.form>
    </div>
  );
}
