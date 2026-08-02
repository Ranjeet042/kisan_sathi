import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, X, CloudRain, Landmark, Bug, Sprout, ShoppingBag, AlertCircle } from 'lucide-react';
import { listNotifications } from '../api/notifications.js';

const TYPE_ICONS = {
  weather: CloudRain,
  disease: Bug,
  scheme: Landmark,
  irrigation: Sprout,
  market: ShoppingBag,
  system: AlertCircle,
};

const TYPE_COLORS = {
  weather: 'from-sky-500 to-sky-600',
  disease: 'from-red-500 to-red-600',
  scheme: 'from-amber-500 to-amber-600',
  irrigation: 'from-emerald-500 to-emerald-600',
  market: 'from-purple-500 to-purple-600',
  system: 'from-slate-500 to-slate-600',
};

export default function NotificationToast() {
  const [toast, setToast] = useState(null);
  const [lastCount, setLastCount] = useState(0);

  useEffect(() => {
    // Poll for new notifications every 30 seconds
    const interval = setInterval(async () => {
      try {
        const response = await listNotifications({ unread: true, limit: 1 });
        const unreadCount = response.items?.length || 0;
        
        // Show toast if new unread notification appeared
        if (unreadCount > 0 && unreadCount > lastCount) {
          const newNotification = response.items[0];
          setToast(newNotification);
          // Auto-hide after 5 seconds
          setTimeout(() => setToast(null), 5000);
        }
        
        setLastCount(unreadCount);
      } catch (err) {
        console.error('Failed to check notifications:', err);
      }
    }, 30000);

    // Initial check
    listNotifications({ unread: true, limit: 1 }).then((response) => {
      setLastCount(response.items?.length || 0);
    });

    return () => clearInterval(interval);
  }, [lastCount]);

  const Icon = toast ? TYPE_ICONS[toast.type] || Bell : Bell;
  const color = toast ? TYPE_COLORS[toast.type] || 'from-slate-500 to-slate-600' : 'from-slate-500 to-slate-600';

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: 100, x: -20 }}
          animate={{ opacity: 1, y: 0, x: 0 }}
          exit={{ opacity: 0, y: 100, x: -20 }}
          className="fixed bottom-4 right-4 z-50 max-w-sm"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            {/* Header */}
            <div className={`bg-gradient-to-r ${color} px-4 py-3 flex items-center justify-between`}>
              <div className="flex items-center gap-2">
                <Icon className="h-5 w-5 text-white" />
                <span className="text-white font-semibold text-sm capitalize">{toast.type}</span>
              </div>
              <button
                onClick={() => setToast(null)}
                className="text-white hover:bg-white/20 rounded-full p-1 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            
            {/* Content */}
            <div className="p-4">
              <p className="font-semibold text-slate-900 mb-1">{toast.title}</p>
              {toast.body && <p className="text-sm text-slate-600">{toast.body}</p>}
              <button
                onClick={() => {
                  window.location.href = '/notifications';
                  setToast(null);
                }}
                className="mt-3 text-sm text-emerald-600 font-medium hover:text-emerald-700"
              >
                View all notifications →
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
