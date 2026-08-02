import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { Bell, CheckCheck, CloudRain, Landmark, Bug, Sprout, CheckCircle2 } from 'lucide-react';
import { listNotifications, markRead, markAllRead } from '../api/notifications.js';

const TYPE_STYLE = {
  weather: { icon: CloudRain, tone: 'bg-sky-50 text-sky-600', color: 'from-sky-500 to-sky-600' },
  scheme: { icon: Landmark, tone: 'bg-amber-50 text-amber-600', color: 'from-amber-500 to-amber-600' },
  disease: { icon: Bug, tone: 'bg-red-50 text-red-600', color: 'from-red-500 to-red-600' },
  crop: { icon: Sprout, tone: 'bg-emerald-50 text-emerald-600', color: 'from-emerald-500 to-emerald-600' },
};

export default function Notifications() {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => listNotifications({ limit: 50 }).then((d) => setItems(d.items)).finally(() => setLoading(false));
  useEffect(() => { load(); }, []);

  const read = async (id) => {
    await markRead(id);
    setItems((its) => its.map((i) => (i._id === id ? { ...i, read: true } : i)));
  };

  const readAll = async () => {
    await markAllRead();
    setItems((its) => its.map((i) => ({ ...i, read: true })));
  };

  return (
    <div className="space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between"
      >
        <h1 className="font-display text-3xl font-bold text-slate-900">{t('notificationsPage.title')}</h1>
        {items.some(n => !n.read) && (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={readAll} 
            className="rounded-2xl border-2 border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-all flex items-center gap-2"
          >
            <CheckCheck size={16} /> {t('notificationsPage.markAllRead')}
          </motion.button>
        )}
      </motion.div>
      {loading ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center py-12 text-slate-500"
        >
          {t('notificationsPage.loading')}
        </motion.div>
      ) : items.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-3xl bg-white/80 backdrop-blur-xl p-12 text-center shadow-xl border border-white/50"
        >
          <div className="inline-flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 mb-4">
            <CheckCircle2 size={40} className="text-emerald-500" />
          </div>
          <p className="font-semibold text-slate-700 text-lg">{t('notificationsPage.caughtUp')}</p>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="space-y-4"
        >
          {items.map((n, i) => {
            const style = TYPE_STYLE[n.type] || { icon: Bell, tone: 'bg-slate-100 text-slate-500', color: 'from-slate-500 to-slate-600' };
            const Icon = style.icon;
            return (
              <motion.div
                key={n._id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.15 + i * 0.05 }}
                whileHover={{ x: 8, scale: 1.01 }}
                className={`group rounded-3xl bg-white/80 backdrop-blur-xl p-5 shadow-xl border border-white/50 transition-all hover:shadow-2xl cursor-pointer ${n.read ? 'opacity-60' : ''}`}
              >
                <div className="flex items-start gap-4">
                  <div className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${style.color} text-white shadow-lg`}>
                    <Icon size={20} />
                    {!n.read && (
                      <motion.span
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-red-500 ring-2 ring-white"
                      />
                    )}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <span className="inline-block rounded-full px-3 py-1 text-xs font-bold capitalize bg-gradient-to-r from-slate-50 to-slate-100 text-slate-700 border border-slate-200">{n.type || 'update'}</span>
                      <span className="text-xs text-slate-400">{new Date(n.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="font-bold text-slate-900">{n.title}</p>
                    {n.body && <p className="mt-1 text-sm text-slate-600 leading-relaxed">{n.body}</p>}
                  </div>
                  {!n.read && (
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => read(n._id)} 
                      className="rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-colors"
                    >
                      {t('notificationsPage.markRead')}
                    </motion.button>
                  )}
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      )}
    </div>
  );
}
