import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { Landmark, Search, CheckCircle2, ChevronDown, ChevronUp, ExternalLink, Sparkles, ArrowRight, Filter } from 'lucide-react';
import { listSchemes, checkEligibility } from '../api/schemes.js';

// Indian states + UTs for the eligibility form. Empty value = "All India / not sure".
const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab',
  'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh',
  'Uttarakhand', 'West Bengal', 'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Puducherry',
  'Chandigarh', 'Andaman and Nicobar Islands', 'Dadra and Nagar Haveli and Daman and Diu',
  'Lakshadweep',
];

export default function Schemes() {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [elig, setElig] = useState({ state: '', landHa: '', farmerType: 'small' });
  const [matched, setMatched] = useState(null);
  const [openSlug, setOpenSlug] = useState(null);

  useEffect(() => {
    setLoading(true);
    listSchemes({ q }).then((d) => setItems(d.items)).finally(() => setLoading(false));
  }, [q]);

  const checkNow = async (e) => {
    e.preventDefault();
    const res = await checkEligibility({
      state: elig.state || undefined,
      landHa: elig.landHa ? Number(elig.landHa) : undefined,
      farmerType: elig.farmerType,
    });
    setMatched(res.schemes);
  };

  return (
    <div className="space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="font-display text-3xl font-bold text-slate-900">{t('schemesPage.title')}</h1>
        <p className="text-slate-600 mt-2">Find government schemes and subsidies for farmers</p>
      </motion.div>

      <motion.form
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        onSubmit={checkNow} 
        className="rounded-3xl bg-white/80 backdrop-blur-xl p-8 shadow-xl border border-white/50 space-y-6"
      >
        <h2 className="flex items-center gap-3 font-bold text-xl text-slate-900">
          <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center text-white shadow-lg">
            <CheckCircle2 className="text-white" size={20} />
          </div>
          {t('schemesPage.eligibilityTitle')}
        </h2>
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="relative">
            <select className="w-full rounded-2xl border border-slate-300 px-5 py-3 text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all appearance-none cursor-pointer" value={elig.state} onChange={(e) => setElig((f) => ({ ...f, state: e.target.value }))}>
              <option value="">{t('schemesPage.stateLabel')} — All India</option>
              {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <ArrowRight className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 rotate-90 pointer-events-none" />
          </div>
          <input className="w-full rounded-2xl border border-slate-300 px-5 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" type="number" placeholder={t('schemesPage.landLabel')} value={elig.landHa} onChange={(e) => setElig((f) => ({ ...f, landHa: e.target.value }))} />
          <div className="relative">
            <select className="w-full rounded-2xl border border-slate-300 px-5 py-3 text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all appearance-none cursor-pointer" value={elig.farmerType} onChange={(e) => setElig((f) => ({ ...f, farmerType: e.target.value }))}>
              <option value="small">{t('schemesPage.farmerSmall')}</option>
              <option value="marginal">{t('schemesPage.farmerMarginal')}</option>
              <option value="tenant">{t('schemesPage.farmerTenant')}</option>
              <option value="large">{t('schemesPage.farmerLarge')}</option>
              <option value="other">{t('schemesPage.farmerOther')}</option>
            </select>
            <ArrowRight className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 rotate-90 pointer-events-none" />
          </div>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            type="submit" 
            className="rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-6 py-3 font-semibold text-white shadow-lg shadow-emerald-500/30 transition-all hover:from-emerald-700 hover:to-emerald-600 hover:shadow-xl hover:shadow-emerald-500/40 flex items-center justify-center gap-2"
          >
            <Filter size={18} /> {t('schemesPage.checkBtn')}
          </motion.button>
        </div>
        {matched && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl bg-gradient-to-r from-emerald-50 to-emerald-100 p-5 border border-emerald-200"
          >
            <p className="text-sm font-bold text-emerald-800">{t('schemesPage.matchCount', { count: matched.length })}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {matched.map((s) => (
                <motion.span
                  key={s.slug}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs font-bold text-emerald-700 shadow-sm border border-emerald-200"
                >
                  <CheckCircle2 size={14} /> {s.name}
                </motion.span>
              ))}
            </div>
          </motion.div>
        )}
      </motion.form>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="relative"
      >
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
        <input className="w-full rounded-2xl border border-slate-300 pl-12 pr-5 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" placeholder={t('schemesPage.searchPlaceholder')} value={q} onChange={(e) => setQ(e.target.value)} />
      </motion.div>

      {loading ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-center py-12 text-slate-500"
        >
          {t('schemesPage.loading')}
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="grid gap-6 sm:grid-cols-2"
        >
          {items.map((s, i) => {
            const open = openSlug === s.slug;
            const isMatched = matched?.some((m) => m.slug === s.slug);
            return (
              <motion.div
                key={s.slug}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 + i * 0.05 }}
                whileHover={{ y: -8 }}
                className={`group rounded-3xl bg-white/80 backdrop-blur-xl shadow-xl border border-white/50 cursor-pointer transition-all hover:shadow-2xl ${isMatched ? 'ring-2 ring-emerald-400' : ''}`} 
                onClick={() => setOpenSlug(open ? null : s.slug)}
              >
                <div className="p-6">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="flex items-center gap-2 font-bold text-lg text-slate-900">
                      <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center text-white shadow-lg">
                        <Landmark className="text-white" size={16} />
                      </div>
                      {t(`govSchemes.${s.slug}.name`, s.name)}
                    </h3>
                    <motion.div whileHover={{ scale: 1.1 }}>
                      {open ? <ChevronUp size={20} className="mt-1 shrink-0 text-slate-400" /> : <ChevronDown size={20} className="mt-1 shrink-0 text-slate-400" />}
                    </motion.div>
                  </div>
                  <p className="mt-3 text-sm text-slate-600 leading-relaxed">{t(`govSchemes.${s.slug}.benefitSummary`, s.benefitSummary) || t(`govSchemes.${s.slug}.description`, s.description)}</p>
                  {s.level && <span className="inline-block mt-3 rounded-full px-3 py-1 text-xs font-bold capitalize bg-gradient-to-r from-emerald-50 to-emerald-100 text-emerald-700 border border-emerald-200">{t('schemesPage.levelScheme', { level: s.level })}</span>}
                </div>

                {open && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="px-6 pb-6 space-y-4 border-t border-slate-200 pt-4 text-sm"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {s.description && <p className="text-slate-700 leading-relaxed">{t(`govSchemes.${s.slug}.description`, s.description)}</p>}

                    {s.benefits?.length > 0 && (
                      <div>
                        <p className="font-bold text-slate-900 mb-2">{t('schemesPage.benefits')}</p>
                        <ul className="space-y-2 list-inside list-disc text-slate-600">
                          {s.benefits.map((b, i) => <li key={i}>{t(`govSchemes.${s.slug}.benefits.${i}`, b)}</li>)}
                        </ul>
                      </div>
                    )}

                    {s.eligibility && (
                      Object.values(s.eligibility).some((v) => (Array.isArray(v) ? v.length : v != null)) && (
                        <div>
                          <p className="font-bold text-slate-900 mb-2">Eligibility</p>
                          <ul className="space-y-2 list-inside list-disc text-slate-600">
                            {s.eligibility.farmerTypes?.length > 0 && <li>Farmer type: {s.eligibility.farmerTypes.join(', ')}</li>}
                            {s.eligibility.maxLandHa != null && <li>Max land: {s.eligibility.maxLandHa} ha</li>}
                            {s.eligibility.minAge != null && <li>Min age: {s.eligibility.minAge}</li>}
                            {s.eligibility.maxAge != null && <li>Max age: {s.eligibility.maxAge}</li>}
                            {s.eligibility.states?.length > 0 && <li>States: {s.eligibility.states.join(', ')}</li>}
                            {s.eligibility.crops?.length > 0 && <li>Crops: {s.eligibility.crops.join(', ')}</li>}
                          </ul>
                        </div>
                      )
                    )}

                    {s.documents?.length > 0 && (
                      <div>
                        <p className="font-bold text-slate-900 mb-2">{t('schemesPage.documents')}</p>
                        <ul className="space-y-2 list-inside list-disc text-slate-600">
                          {s.documents.map((d, i) => <li key={i}>{t(`govSchemes.${s.slug}.documents.${i}`, d)}</li>)}
                        </ul>
                      </div>
                    )}

                    {s.applyUrl && (
                      <motion.a
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        href={s.applyUrl} 
                        target="_blank" 
                        rel="noopener noreferrer" 
                        className="inline-flex items-center gap-2 font-bold text-emerald-600 hover:text-emerald-700 transition-colors rounded-2xl bg-emerald-50 px-4 py-2 hover:bg-emerald-100"
                      >
                        {t('schemesPage.applyBtn')} <ExternalLink size={16} />
                      </motion.a>
                    )}
                  </motion.div>
                )}
              </motion.div>
            );
          })}
        </motion.div>
      )}
    </div>
  );
}