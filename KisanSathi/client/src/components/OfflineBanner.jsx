import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WifiOff, RefreshCw } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.js';
import { queuedCount } from '../lib/outbox.js';

export default function OfflineBanner() {
  const { t } = useTranslation();
  const online = useOnlineStatus();
  const [pending, setPending] = useState(0);

  useEffect(() => {
    const tick = () => setPending(queuedCount());
    tick();
    // Cheap polling instead of a pub/sub bus — the outbox only changes on
    // user actions or reconnect, so this stays inexpensive.
    const id = setInterval(tick, 2000);
    return () => clearInterval(id);
  }, []);

  if (online && pending === 0) return null;

  return (
    <div className={`px-4 py-2 text-center text-xs font-medium ${online ? 'bg-amber-50 text-amber-800' : 'bg-stone-800 text-white'}`}>
      {!online && (
        <span className="inline-flex items-center gap-1.5">
          <WifiOff size={13} /> {t('offline.banner')}
        </span>
      )}
      {online && pending > 0 && (
        <span className="inline-flex items-center gap-1.5">
          <RefreshCw size={13} className="animate-spin" /> {t('offline.syncing', { count: pending })}
        </span>
      )}
    </div>
  );
}
