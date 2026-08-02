import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { Plus, Search, MapPin, PackageSearch, Sparkles, ArrowRight } from 'lucide-react';
import { listListings } from '../api/marketplace.js';
import { useGeolocation } from '../hooks/useGeolocation.js';
import { assetUrl } from '../lib/assetUrl.js';
import { distanceKm } from '../lib/geo.js';

const TYPE_COLORS = {
  crop: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  seed: 'bg-amber-50 text-amber-700 border-amber-200',
  fertilizer: 'bg-blue-50 text-blue-700 border-blue-200',
  equipment: 'bg-slate-100 text-slate-700 border-slate-200',
  other: 'bg-violet-50 text-violet-700 border-violet-200',
};

function ListingCardSkeleton() {
  return (
    <div className="rounded-3xl bg-white/80 backdrop-blur-xl p-4 shadow-xl border border-white/50 animate-pulse">
      <div className="mb-4 h-52 rounded-2xl bg-slate-200" />
      <div className="h-3 w-20 rounded-xl bg-slate-200" />
      <div className="mt-3 h-4 w-3/4 rounded-xl bg-slate-200" />
      <div className="mt-2 h-3 w-full rounded-xl bg-slate-200" />
      <div className="mt-4 h-4 w-1/3 rounded-xl bg-slate-200" />
    </div>
  );
}

export default function Marketplace() {
  const { t } = useTranslation();
  const { coords } = useGeolocation();
  const [nearMe, setNearMe] = useState(false);
  const TYPES = [
    { value: '', label: t('marketplace.allTypes') },
    { value: 'crop', label: t('marketplace.typeCrop') },
    { value: 'seed', label: t('marketplace.typeSeed') },
    { value: 'fertilizer', label: t('marketplace.typeFertilizer') },
    { value: 'equipment', label: t('marketplace.typeEquipment') },
    { value: 'other', label: t('marketplace.typeOther') },
  ];
  const [items, setItems] = useState([]);
  const [q, setQ] = useState('');
  const [type, setType] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = { q, type: type || undefined };
    if (nearMe) params.near = `${coords.lat},${coords.lon},100`;
    listListings(params)
      .then((d) => setItems(d.items))
      .finally(() => setLoading(false));
  }, [q, type, nearMe, coords]);

  return (
    <div className="space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-wrap items-center justify-between gap-4"
      >
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900">{t('marketplace.title')}</h1>
          <p className="text-slate-600 mt-2">{t('marketplace.subtitle') || 'Fasal, beej, khaad aur equipment — seedhe kisano se'}</p>
        </div>
        <motion.div
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          <Link to="/marketplace/new" className="group rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-6 py-3 font-semibold text-white shadow-lg shadow-emerald-500/30 transition-all hover:from-emerald-700 hover:to-emerald-600 hover:shadow-xl hover:shadow-emerald-500/40 flex items-center gap-2">
            <Plus size={18} /> {t('marketplace.newListing')}
          </Link>
        </motion.div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex flex-wrap gap-4"
      >
        <div className="relative min-w-[250px] flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            className="w-full rounded-2xl border border-slate-300 pl-12 pr-4 py-3 text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all" 
            placeholder={t('marketplace.searchPlaceholder')} 
            value={q} 
            onChange={(e) => setQ(e.target.value)} 
          />
        </div>
        <div className="relative">
          <select 
            className="rounded-2xl border border-slate-300 px-5 py-3 text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 transition-all appearance-none cursor-pointer min-w-[180px]" 
            value={type} 
            onChange={(e) => setType(e.target.value)}
          >
            {TYPES.map((t2) => <option key={t2.value} value={t2.value}>{t2.label}</option>)}
          </select>
          <ArrowRight className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400 rotate-90 pointer-events-none" />
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          type="button"
          onClick={() => setNearMe((v) => !v)}
          className={`rounded-2xl px-5 py-3 font-semibold transition-all flex items-center gap-2 ${nearMe ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-lg shadow-emerald-500/30' : 'border-2 border-slate-300 text-slate-700 hover:border-slate-400 hover:bg-slate-50'}`}
        >
          <MapPin size={18} /> {t('marketplace.nearMe')} {nearMe && '· 100km'}
        </motion.button>
      </motion.div>

      {loading ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {Array.from({ length: 6 }).map((_, i) => <ListingCardSkeleton key={i} />)}
        </motion.div>
      ) : items.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-3xl bg-white/80 backdrop-blur-xl p-12 text-center shadow-xl border border-white/50"
        >
          <div className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-slate-100 mb-4">
            <PackageSearch size={40} className="text-slate-400" />
          </div>
          <p className="font-semibold text-slate-700 text-lg">{t('marketplace.noListings')}</p>
          {nearMe && <p className="text-sm text-slate-500 mt-2">{t('marketplace.noListingsNearHint') || 'Apne 100km ke daayre mein koi listing nahi mili — filter hata ke dekhein.'}</p>}
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3"
        >
          {items.map((it, i) => {
            const km = nearMe && it.location?.lat != null
              ? distanceKm(coords.lat, coords.lon, it.location.lat, it.location.lon)
              : null;
            return (
              <motion.div
                key={it._id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.25 + i * 0.05 }}
                whileHover={{ y: -8 }}
              >
                <Link to={`/marketplace/${it._id}`} className="group block rounded-3xl bg-white/80 backdrop-blur-xl overflow-hidden shadow-xl border border-white/50 transition-all hover:shadow-2xl">
                  <div className="relative h-52 w-full overflow-hidden bg-slate-100">
                    {it.images?.length > 0 ? (
                      <img
                        src={assetUrl(it.images[0])}
                        alt={it.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-slate-300"><PackageSearch size={40} /></div>
                    )}
                    <motion.span
                      whileHover={{ scale: 1.05 }}
                      className={`absolute left-3 top-3 rounded-full px-4 py-1.5 text-xs font-bold capitalize backdrop-blur-md border ${TYPE_COLORS[it.type] || 'bg-slate-100 text-slate-700 border-slate-200'}`}
                    >
                      {it.type}
                    </motion.span>
                    {km != null && (
                      <span className="absolute right-3 top-3 rounded-full bg-black/60 backdrop-blur-md px-4 py-1.5 text-xs font-bold text-white">
                        {t('marketplace.distanceAway', { km: Math.round(km) })}
                      </span>
                    )}
                  </div>
                  <div className="p-5">
                    <h3 className="font-bold text-lg text-slate-900 group-hover:text-emerald-700 transition-colors">{it.title}</h3>
                    <p className="mt-2 line-clamp-2 text-sm text-slate-600 leading-relaxed">{it.description}</p>
                    <div className="mt-3 text-xs text-slate-500 font-medium">
                      {it.seller?.name ? t('marketplace.soldBy', { name: it.seller.name }) : ''}
                    </div>
                    <div className="mt-4 flex items-center justify-between text-sm">
                      <span className="font-bold text-emerald-700">{t('marketplace.perUnit', { price: it.pricePerUnit, unit: it.unit })}</span>
                      <span className="text-slate-500 font-medium">{it.location?.district || it.location?.state || ''}</span>
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </motion.div>
      )}
    </div>
  );
}
