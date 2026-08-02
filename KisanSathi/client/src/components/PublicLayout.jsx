import { Outlet, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { Sprout } from 'lucide-react';
import LanguageSwitcher from './LanguageSwitcher.jsx';
import OfflineBanner from './OfflineBanner.jsx';

export default function PublicLayout() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50 to-blue-50">
      <OfflineBanner />
      
      {/* Public Navbar */}
      <header className="sticky top-0 z-50 border-b border-slate-200/50 bg-white/90 backdrop-blur-2xl shadow-sm">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-2 sm:gap-3">
              <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center shadow-lg">
                <Sprout className="text-white" size={18} />
              </div>
              <span className="hidden min-[400px]:block font-display text-lg sm:text-xl font-bold text-slate-900">{t('app.name')}</span>
            </Link>

            {/* Right side buttons */}
            <div className="flex items-center gap-1.5 sm:gap-3">
              <LanguageSwitcher className="max-w-[100px] sm:max-w-none text-xs sm:text-sm px-1.5 py-1" />
              <Link
                to="/login"
                className="px-3 py-2 sm:px-5 sm:py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                {t('nav.login')}
              </Link>
              <Link
                to="/register"
                className="hidden sm:inline-flex px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-emerald-600 to-emerald-500 shadow-lg shadow-emerald-500/30 hover:from-emerald-700 hover:to-emerald-600 hover:shadow-xl transition-all"
              >
                {t('nav.register')}
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* Page Content */}
      <main>
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-sm text-slate-500">
        {t('app.name')} — {t('app.tagline')}.
      </footer>
    </div>
  );
}
