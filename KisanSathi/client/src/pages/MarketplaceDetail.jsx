import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { Trash2, Phone, ArrowLeft, MapPin, User, Package } from 'lucide-react';
import { getListing, deleteListing } from '../api/marketplace.js';
import { useAuth } from '../context/AuthContext.jsx';
import { assetUrl } from '../lib/assetUrl.js';

const TYPE_COLORS = {
  crop: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  seed: 'bg-amber-50 text-amber-700 border-amber-200',
  fertilizer: 'bg-blue-50 text-blue-700 border-blue-200',
  equipment: 'bg-slate-100 text-slate-700 border-slate-200',
  other: 'bg-violet-50 text-violet-700 border-violet-200',
};

export default function MarketplaceDetail() {
  const { t } = useTranslation();
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [item, setItem] = useState(null);
  const [activeImg, setActiveImg] = useState(0);
  const [loadError, setLoadError] = useState(null);

  useEffect(() => {
    setLoadError(null);
    getListing(id)
      .then(setItem)
      .catch((err) => {
        // Without this the page would sit on "Loading…" forever.
        setItem(null);
        setLoadError(err?.response?.data?.error?.message || t('common.error'));
      });
  }, [id, t]);

  if (loadError) return <p className="text-rose-600">{loadError}</p>;
  if (!item) return <p className="text-slate-500">{t('common.loading')}</p>;

  const isOwner = user && item.seller?._id === user._id;

  const remove = async () => {
    if (!confirm(t('marketplace.detail.confirmDelete'))) return;
    await deleteListing(id);
    navigate('/marketplace');
  };

  return (
    <div className="mx-auto max-w-2xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <Link to="/marketplace" className="flex items-center gap-2 text-sm font-semibold text-emerald-700 hover:text-emerald-800 transition-colors">
          <ArrowLeft size={16} /> {t('marketplace.detail.back')}
        </Link>
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="mt-6 rounded-3xl bg-white/80 backdrop-blur-xl shadow-xl border border-white/50 overflow-hidden"
      >
        {item.images?.length > 0 ? (
          <>
            <div className="relative cursor-pointer" onClick={() => window.open(assetUrl(item.images[activeImg]), '_blank')}>
              <img
                src={assetUrl(item.images[activeImg])}
                alt={item.title}
                className="w-full object-cover max-h-screen"
              />
              <div className="absolute bottom-4 right-4 bg-black/50 text-white px-3 py-1 rounded-full text-xs">
                Click to view full size
              </div>
            </div>
            {item.images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto bg-slate-50 p-4">
                {item.images.map((img, i) => (
                  <motion.button
                    key={i}
                    type="button"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setActiveImg(i)}
                    className={`h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 transition-all ${i === activeImg ? 'border-emerald-600 shadow-lg' : 'border-transparent opacity-70 hover:opacity-100'}`}
                  >
                    <img src={assetUrl(img)} alt="" className="h-full w-full object-cover" />
                  </motion.button>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="flex h-64 items-center justify-center bg-slate-100 text-slate-300">
            <Package size={48} />
          </div>
        )}

        <div className="p-6">
          <motion.span
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className={`inline-block rounded-full px-4 py-1.5 text-xs font-bold capitalize border ${TYPE_COLORS[item.type] || 'bg-slate-100 text-slate-700 border-slate-200'}`}
          >
            {item.type}
          </motion.span>
          <h1 className="mt-3 font-display text-2xl font-bold text-slate-900">{item.title}</h1>
          <p className="mt-3 whitespace-pre-wrap text-slate-700 leading-relaxed">{item.description}</p>
          <div className="mt-6 flex items-center justify-between">
            <span className="text-3xl font-bold text-emerald-700">{t('marketplace.perUnit', { price: item.pricePerUnit, unit: item.unit })}</span>
            {item.quantityKg > 0 && <span className="text-sm text-slate-500 font-medium">{t('marketplace.detail.kgAvailable', { count: item.quantityKg })}</span>}
          </div>
          <div className="mt-4 flex items-center gap-2 text-sm text-slate-600">
            <MapPin size={16} className="shrink-0 text-slate-400" />
            <span className="font-medium">{[item.location?.village, item.location?.district, item.location?.state].filter(Boolean).join(', ')}</span>
          </div>
          {item.seller && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="mt-6 flex items-center justify-between rounded-2xl bg-gradient-to-r from-slate-50 to-slate-100 p-4 border border-slate-200"
            >
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-600 font-bold text-white shadow-lg">
                  {(item.seller.name || '?').charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900">{t('marketplace.detail.sellerLabel', { name: item.seller.name })}</div>
                  {(item.seller.farm?.village || item.seller.farm?.district) && (
                    <div className="text-xs text-slate-500 mt-1">
                      {[item.seller.farm?.village, item.seller.farm?.district, item.seller.farm?.state].filter(Boolean).join(', ')}
                    </div>
                  )}
                </div>
              </div>
              {item.seller.phone && (
                <motion.a
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  href={`tel:${item.seller.phone}`} 
                  className="rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-emerald-500/30 transition-all hover:from-emerald-700 hover:to-emerald-600 hover:shadow-xl hover:shadow-emerald-500/40 flex items-center gap-2"
                >
                  <Phone size={16} /> {t('marketplace.detail.call')}
                </motion.a>
              )}
            </motion.div>
          )}
          {isOwner && (
            <motion.button
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={remove} 
              className="mt-6 w-full rounded-2xl border-2 border-red-300 px-6 py-3 font-semibold text-red-600 transition-all hover:bg-red-50 hover:border-red-400 flex items-center justify-center gap-2"
            >
              <Trash2 size={18} /> {t('marketplace.detail.deleteListing')}
            </motion.button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
