import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import {
  Landmark, Building2, Banknote, Sprout, HandCoins, ExternalLink, FileText, X, SlidersHorizontal, Sparkles, ArrowRight, Search, Filter
} from 'lucide-react';

// ---------------------------------------------------------------------------
// All 28 states + 8 union territories of India.
// ---------------------------------------------------------------------------
const STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
  'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan',
  'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
  'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry',
];

const PURPOSES = [
  { value: 'equipment', labelKey: 'purposeEquipment' },
  { value: 'working_capital', labelKey: 'purposeWorkingCapital' },
  { value: 'infrastructure', labelKey: 'purposeInfrastructure' },
  { value: 'general', labelKey: 'purposeGeneral' },
];

const PILLARS = {
  central: { labelKey: 'pillarCentral', icon: Landmark, tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  state: { labelKey: 'pillarState', icon: Sprout, tone: 'bg-amber-50 text-amber-700 border-amber-200' },
  bank: { labelKey: 'pillarBank', icon: Building2, tone: 'bg-blue-50 text-blue-700 border-blue-200' },
  rrb: { labelKey: 'pillarRrb', icon: Banknote, tone: 'bg-violet-50 text-violet-700 border-violet-200' },
  nbfc: { labelKey: 'pillarNbfc', icon: HandCoins, tone: 'bg-rose-50 text-rose-700 border-rose-200' },
};

// ---------------------------------------------------------------------------
// Dummy/sample scheme data. Replace `url` with the real portal link and
// extend this array with more entries per pillar/state as needed — the
// filtering logic below doesn't care how many entries exist.
//
// Fields:
//   pillar        one of the PILLARS keys above
//   name          scheme/loan name
//   issuer        who runs it
//   description   1-2 line summary
//   maxAmount     e.g. "Up to ₹25 lakh" (string, since limits vary by scheme)
//   minLandAcres  minimum land size in acres this scheme requires (0 = none)
//   purposes      which loan purposes this scheme covers (array of PURPOSES values)
//   states        ['all'] or a specific list of state names it's restricted to
//   documents     array of required documents shown in the modal
//   url           official application/info link
// ---------------------------------------------------------------------------
const SCHEMES = [
  {
    pillar: 'central', translationKey: 'smam', states: ['all'], minLandAcres: 0, purposes: ['equipment'],
    url: 'https://agrimachinery.nic.in',
  },
  {
    pillar: 'central', translationKey: 'kcc', states: ['all'], minLandAcres: 0, purposes: ['working_capital'],
    url: 'https://jansamarth.in',
  },
  {
    pillar: 'central', translationKey: 'aif', states: ['all'], minLandAcres: 0, purposes: ['infrastructure'],
    url: 'https://agriinfra.dac.gov.in',
  },
  {
    pillar: 'central', translationKey: 'pmKisan', states: ['all'], minLandAcres: 0, purposes: ['general'],
    url: 'https://pmkisan.gov.in',
  },

  { pillar: 'state', translationKey: 'mahaDbt', states: ['Maharashtra'], minLandAcres: 0, purposes: ['equipment', 'general'],
    url: 'https://mahadbt.maharashtra.gov.in',
  },
  { pillar: 'state', translationKey: 'upKrishi', states: ['Uttar Pradesh'], minLandAcres: 0, purposes: ['equipment'],
    url: 'https://upagriculture.com',
  },
  { pillar: 'state', translationKey: 'biharKrishi', states: ['Bihar'], minLandAcres: 0, purposes: ['general', 'equipment'],
    url: 'https://state.bihar.gov.in/krishi',
  },
  { pillar: 'state', translationKey: 'punjabMechanization', states: ['Punjab'], minLandAcres: 0, purposes: ['equipment'],
    url: 'https://agri.punjab.gov.in',
  },

  { pillar: 'bank', translationKey: 'sbiTractor', states: ['all'], minLandAcres: 1, purposes: ['equipment'],
    url: 'https://sbi.co.in/web/agri-rural/agriculture-banking',
  },
  { pillar: 'bank', translationKey: 'hdfcAgri', states: ['all'], minLandAcres: 2, purposes: ['working_capital', 'infrastructure'],
    url: 'https://hdfcbank.com',
  },
  { pillar: 'bank', translationKey: 'pnbKisan', states: ['all'], minLandAcres: 0, purposes: ['working_capital'],
    url: 'https://pnbindia.in',
  },

  { pillar: 'rrb', translationKey: 'dccbCrop', states: ['all'], minLandAcres: 0, purposes: ['working_capital', 'general'],
    url: 'https://nabard.org',
  },
  { pillar: 'rrb', translationKey: 'rrbFarm', states: ['all'], minLandAcres: 0, purposes: ['equipment', 'working_capital', 'general'],
    url: 'https://rrb.org.in',
  },

  { pillar: 'nbfc', translationKey: 'mahindraTractor', states: ['all'], minLandAcres: 0, purposes: ['equipment'],
    url: 'https://mahindrafinance.com',
  },
  { pillar: 'nbfc', translationKey: 'cholaFarm', states: ['all'], minLandAcres: 0, purposes: ['equipment'],
    url: 'https://cholamandalam.com',
  },
];

function DocumentsModal({ scheme, onClose }) {
  const { t } = useTranslation();
  if (!scheme) return null;
  const schemeData = t(`loanSchemes.${scheme.translationKey}`, { returnObjects: true });
  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-sm p-0 sm:items-center sm:p-4" 
      onClick={onClose}
    >
      <motion.div
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        transition={{ duration: 0.3 }}
        className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white/95 backdrop-blur-xl p-6 sm:rounded-3xl shadow-2xl" 
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-4">
          <h3 className="font-display text-xl font-bold text-slate-900">{schemeData.name}</h3>
          <motion.button 
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={onClose} 
            className="rounded-2xl p-2 text-slate-400 hover:bg-slate-100 transition-colors"
          >
            <X size={20} />
          </motion.button>
        </div>
        <p className="text-sm text-slate-500 font-medium mb-4">{t('loanPage.requiredDocuments')}</p>
        <ul className="space-y-3">
          {schemeData.documents.map((d, i) => (
            <motion.li
              key={i}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05 }}
              className="flex items-start gap-3 text-sm text-slate-700 bg-slate-50 p-3 rounded-xl"
            >
              <FileText size={16} className="mt-0.5 shrink-0 text-emerald-600" /> {d}
            </motion.li>
          ))}
        </ul>
        <motion.a 
          href={scheme.url} 
          target="_blank" 
          rel="noreferrer" 
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          className="mt-6 w-full justify-center rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-6 py-3 font-semibold text-white shadow-lg shadow-emerald-500/30 transition-all hover:from-emerald-700 hover:to-emerald-600 hover:shadow-xl hover:shadow-emerald-500/40 flex items-center justify-center gap-2"
        >
          <ExternalLink size={16} /> {t('loanPage.applyLearnMore')}
        </motion.a>
      </motion.div>
    </motion.div>
  );
}

function SchemeCard({ scheme, onShowDocs }) {
  const { t } = useTranslation();
  const pillar = PILLARS[scheme.pillar];
  const Icon = pillar.icon;
  const schemeData = t(`loanSchemes.${scheme.translationKey}`, { returnObjects: true });
  return (
    <motion.div
      whileHover={{ y: -8 }}
      className="group flex flex-col rounded-3xl bg-white/80 backdrop-blur-xl p-6 shadow-xl border border-white/50"
    >
      <div className="flex items-start justify-between gap-2">
        <motion.span
          whileHover={{ scale: 1.05 }}
          className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold ${pillar.tone}`}
        >
          <Icon size={14} /> {t(`loanPage.${pillar.labelKey}`)}
        </motion.span>
      </div>
      <h3 className="mt-4 font-bold text-lg text-slate-900">{schemeData.name}</h3>
      <p className="text-xs text-slate-500 font-medium mt-1">{schemeData.issuer}</p>
      <p className="mt-3 flex-1 text-sm text-slate-600 leading-relaxed">{schemeData.description}</p>
      <div className="mt-4 rounded-2xl bg-gradient-to-r from-slate-50 to-slate-100 px-4 py-3 text-sm border border-slate-200">
        <span className="font-bold text-slate-800">{schemeData.maxAmount}</span>
      </div>
      {scheme.minLandAcres > 0 && (
        <p className="mt-3 text-xs text-slate-500 font-medium">{t('loanPage.minLand', { acres: scheme.minLandAcres })}</p>
      )}
      <div className="mt-5 flex gap-3">
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onShowDocs(scheme)} 
          className="flex-1 rounded-2xl border-2 border-emerald-500 px-4 py-2.5 text-sm font-semibold text-emerald-600 transition-all hover:bg-emerald-50 flex items-center justify-center gap-2"
        >
          <FileText size={16} /> {t('loanPage.documents')}
        </motion.button>
        <motion.a
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          href={scheme.url} 
          target="_blank" 
          rel="noreferrer" 
          className="flex-1 rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-500/30 transition-all hover:from-emerald-700 hover:to-emerald-600 hover:shadow-xl hover:shadow-emerald-500/40 flex items-center justify-center gap-2"
        >
          <ExternalLink size={16} /> {t('loanPage.apply')}
        </motion.a>
      </div>
    </motion.div>
  );
}

export default function LoanEligibility() {
  const { t } = useTranslation();
  const [filters, setFilters] = useState({ amount: 500000, landSize: '', state: '', purpose: '' });
  const [applied, setApplied] = useState(null); // null = show everything, unfiltered
  const [docsFor, setDocsFor] = useState(null);
  const [activePillar, setActivePillar] = useState('all');

  const set = (k) => (e) => setFilters((f) => ({ ...f, [k]: e.target.value }));

  const checkEligibility = (e) => {
    e.preventDefault();
    setApplied({ ...filters, landSize: Number(filters.landSize) || 0 });
  };

  const resetFilters = () => {
    setFilters({ amount: 500000, landSize: '', state: '', purpose: '' });
    setApplied(null);
  };

  const visibleSchemes = useMemo(() => {
    let list = SCHEMES;
    if (applied) {
      list = list.filter((s) => {
        const purposeOk = !applied.purpose || s.purposes.includes(applied.purpose);
        const landOk = !applied.landSize || s.minLandAcres <= applied.landSize;
        const stateOk = !applied.state || s.states.includes('all') || s.states.includes(applied.state);
        return purposeOk && landOk && stateOk;
      });
    }
    if (activePillar !== 'all') list = list.filter((s) => s.pillar === activePillar);
    return list;
  }, [applied, activePillar]);

  return (
    <div className="space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="font-display text-3xl font-bold text-slate-900">{t('loanPage.title')}</h1>
        <p className="mt-2 text-slate-600">{t('loanPage.subtitle')}</p>
      </motion.div>

      {/* Eligibility checker */}
      <motion.form
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        onSubmit={checkEligibility} 
        className="rounded-3xl bg-white/80 backdrop-blur-xl p-8 shadow-xl border border-white/50 space-y-6"
      >
        <h2 className="flex items-center gap-3 font-bold text-xl text-slate-900">
          <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center text-white shadow-lg">
            <SlidersHorizontal size={20} />
          </div>
          {t('loanPage.checkEligibility')}
        </h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
          >
            <label className="block text-sm font-semibold text-slate-700 mb-2">{t('loanPage.loanAmount')}</label>
            <input
              type="range" min="10000" max="10000000" step="10000"
              value={filters.amount} onChange={set('amount')}
              className="w-full accent-emerald-600"
            />
            <p className="mt-2 text-sm font-bold text-emerald-700">₹{Number(filters.amount).toLocaleString('en-IN')}</p>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <label className="block text-sm font-semibold text-slate-700 mb-2">{t('loanPage.landSize')}</label>
            <input 
              type="number" 
              min="0" 
              step="0.5" 
              className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" 
              placeholder={t('loanPage.landSizePlaceholder')} 
              value={filters.landSize} 
              onChange={set('landSize')} 
            />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
          >
            <label className="block text-sm font-semibold text-slate-700 mb-2">{t('loanPage.stateUt')}</label>
            <div className="relative">
              <select 
                className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all appearance-none cursor-pointer" 
                value={filters.state} 
                onChange={set('state')}
              >
                <option value="">{t('loanPage.allStates')}</option>
                {STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <ArrowRight className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 rotate-90 pointer-events-none" />
            </div>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <label className="block text-sm font-semibold text-slate-700 mb-2">{t('loanPage.purpose')}</label>
            <div className="relative">
              <select 
                className="w-full rounded-2xl border border-slate-300 px-4 py-3 text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all appearance-none cursor-pointer" 
                value={filters.purpose} 
                onChange={set('purpose')}
              >
                <option value="">{t('loanPage.anyPurpose')}</option>
                {PURPOSES.map((p) => <option key={p.value} value={p.value}>{t(`loanPage.${p.labelKey}`)}</option>)}
              </select>
              <ArrowRight className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 rotate-90 pointer-events-none" />
            </div>
          </motion.div>
        </div>
        <div className="flex gap-3">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            type="submit" 
            className="rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-8 py-3 font-semibold text-white shadow-lg shadow-emerald-500/30 transition-all hover:from-emerald-700 hover:to-emerald-600 hover:shadow-xl hover:shadow-emerald-500/40 flex items-center justify-center gap-2"
          >
            <Search size={18} /> {t('loanPage.checkEligibilityBtn')}
          </motion.button>
          {applied && (
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="button" 
              onClick={resetFilters} 
              className="rounded-2xl border-2 border-slate-300 px-6 py-3 font-semibold text-slate-700 transition-all hover:border-slate-400 hover:bg-slate-50 flex items-center justify-center gap-2"
            >
              <Filter size={18} /> {t('loanPage.clearFilters')}
            </motion.button>
          )}
        </div>
      </motion.form>

      {/* Pillar tabs */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="flex flex-wrap gap-3"
      >
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setActivePillar('all')}
          className={`rounded-2xl px-5 py-2.5 text-sm font-semibold transition-all ${activePillar === 'all' ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-lg shadow-emerald-500/30' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
        >
          {t('loanPage.all')} ({SCHEMES.length})
        </motion.button>
        {Object.entries(PILLARS).map(([key, p], i) => {
          const count = SCHEMES.filter((s) => s.pillar === key).length;
          return (
            <motion.button
              key={key}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 + i * 0.05 }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setActivePillar(key)}
              className={`rounded-2xl px-5 py-2.5 text-sm font-semibold transition-all flex items-center gap-2 ${activePillar === key ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-lg shadow-emerald-500/30' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              <p.icon size={14} /> {t(`loanPage.${p.labelKey}`)} ({count})
            </motion.button>
          );
        })}
      </motion.div>

      {/* Results */}
      {applied && (
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-sm text-slate-600 font-medium"
        >
          {t('loanPage.schemesMatch', { count: visibleSchemes.length })}
          {applied.state ? ` in ${applied.state}` : ''}.
        </motion.p>
      )}
      {visibleSchemes.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-3xl bg-white/80 backdrop-blur-xl py-16 text-center text-slate-500 shadow-xl border border-white/50"
        >
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 mb-4">
            <Filter size={32} className="text-slate-400" />
          </div>
          <p className="font-medium">{t('loanPage.noSchemes')}</p>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {visibleSchemes.map((s, i) => (
            <motion.div
              key={s.name}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 + i * 0.05 }}
            >
              <SchemeCard scheme={s} onShowDocs={setDocsFor} />
            </motion.div>
          ))}
        </motion.div>
      )}

      <DocumentsModal scheme={docsFor} onClose={() => setDocsFor(null)} />
    </div>
  );
}
