import { Sprout, CloudSun, MessageCircle, Leaf } from 'lucide-react';
import { useTranslation } from 'react-i18next';

// One consistent branded frame for every auth screen (login, register,
// forgot password) — a gradient "why KisanSathi" panel on desktop, and a
// simple centered card on mobile, instead of each page being a bare white
// card with nothing tying them together visually.
export default function AuthShell({ children }) {
  const { t } = useTranslation();
  const points = [
    { icon: MessageCircle, text: t('authShell.pointChat') || 'AI se apni bhasha mein baat karein' },
    { icon: CloudSun, text: t('authShell.pointWeather') || 'Mausam ke hisaab se salah paayein' },
    { icon: Leaf, text: t('authShell.pointCrop') || 'Apni mitti ke liye behtareen fasal jaanein' },
  ];
  return (
    <div className="mx-auto flex min-h-[75vh] max-w-4xl items-center">
      <div className="grid w-full overflow-hidden rounded-3xl shadow-lg lg:grid-cols-2">
        <div className="hidden flex-col justify-between bg-gradient-to-br from-brand-600 via-brand-600 to-emerald-800 p-8 text-white lg:flex">
          <div className="flex items-center gap-2 font-display text-xl font-bold">
            <Sprout size={26} /> {t('app.name')}
          </div>
          <div className="space-y-5">
            <p className="font-display text-2xl font-semibold leading-snug">
              {t('app.tagline')}
            </p>
            <ul className="space-y-3">
              {points.map((p, i) => {
                const Icon = p.icon;
                return (
                  <li key={i} className="flex items-center gap-3 text-sm text-brand-50/90">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/15"><Icon size={16} /></span>
                    {p.text}
                  </li>
                );
              })}
            </ul>
          </div>
          <p className="text-xs text-brand-50/60">© {new Date().getFullYear()} {t('app.name')}</p>
        </div>
        <div className="bg-white p-6 sm:p-8">{children}</div>
      </div>
    </div>
  );
}
