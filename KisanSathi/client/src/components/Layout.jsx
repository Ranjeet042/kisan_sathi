import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sprout,
  MessageCircle,
  CloudSun,
  Leaf,
  Bug,
  HandCoins,
  Store,
  Landmark,
  Bell,
  User,
  Menu,
  X,
  LogOut,
  ShieldCheck,
  Map,
  ScanText,
  ChevronLeft,
  ChevronRight,
  Home,
  MessageSquare,
} from 'lucide-react';
  
import { useAuth } from '../context/AuthContext.jsx';
import LanguageSwitcher from './LanguageSwitcher.jsx';
import OfflineBanner from './OfflineBanner.jsx';

const NAV = [
  { to: '/dashboard', key: 'nav.dashboard', icon: Sprout },
  { to: '/chat', key: 'nav.chat', icon: MessageCircle },
  { to: '/weather', key: 'nav.weather', icon: CloudSun },
  { to: '/crop-recommendation', key: 'nav.crops', icon: Leaf },
  { to: '/disease-detection', key: 'nav.disease', icon: Bug },
  { to: '/loan-eligibility', key: 'nav.loan', icon: HandCoins },
  { to: '/maps', key: 'nav.maps', icon: Map },
  { to: '/ocr', key: 'nav.ocr', icon: ScanText },
  { to: '/marketplace', key: 'nav.marketplace', icon: Store },
  { to: '/schemes', key: 'nav.schemes', icon: Landmark },
  { to: '/notifications', key: 'nav.alerts', icon: Bell },
  { to: '/support', key: 'nav.support', icon: MessageSquare },
];

export default function Layout() {
  const { t } = useTranslation();
  const { user, isAuthed, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [mobileMenuOpen]);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="flex flex-col min-h-screen bg-stone-50 overflow-hidden">
      <OfflineBanner />

      <div className="flex flex-1 overflow-hidden relative">

      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden fixed inset-0 bg-black/50 z-40 backdrop-blur-sm"
        />
      )}

      {/* Mobile Sidebar */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.aside
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            exit={{ x: -280 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="lg:hidden fixed inset-y-0 left-0 z-[60] bg-white/95 backdrop-blur-xl border-r border-slate-200/50 shadow-2xl w-72"
          >
          <div className="flex flex-col h-full overflow-hidden">
            {/* Logo */}
            <div className="p-6 border-b border-slate-200/50 flex-shrink-0">
              <Link
                to="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3"
              >
                <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center shadow-xl flex-shrink-0">
                  <Sprout className="text-white" size={26} />
                </div>
                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="font-display text-xl font-bold text-brand-700"
                >
                  {t('app.name')}
                </motion.span>
              </Link>
            </div>

            {/* Navigation */}
            {isAuthed && (
              <nav className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-2">
                {NAV.map(({ to, key, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => {
                      setMobileMenuOpen(false);
                    }}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200 ${
                        isActive 
                          ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-500/30' 
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`
                    }
                  >
                    <Icon size={20} className="flex-shrink-0" />
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                    >
                      {t(key)}
                    </motion.span>
                  </NavLink>
                ))}
                {user?.role === 'admin' && (
                  <NavLink
                    to="/admin"
                    onClick={() => {
                      setMobileMenuOpen(false);
                    }}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200 ${
                        isActive 
                          ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-500/30' 
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`
                    }
                  >
                    <ShieldCheck size={20} className="flex-shrink-0" />
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                    >
                      {t('nav.admin')}
                    </motion.span>
                  </NavLink>
                )}
              </nav>
            )}

            {/* Bottom Section */}
            <div className="p-4 border-t border-slate-200/50 space-y-2 flex-shrink-0">
              <LanguageSwitcher />
              {isAuthed && (
                <>
                  <Link
                    to="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-slate-100 transition-all"
                  >
                    <User size={20} className="flex-shrink-0" />
                    <span>{t('nav.profile')}</span>
                  </Link>
                  <button
                    onClick={() => {
                      handleLogout();
                      setMobileMenuOpen(false);
                    }}
                    className="flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-red-600 hover:bg-red-50 transition-all w-full"
                  >
                    <LogOut size={20} className="flex-shrink-0" />
                    <span>{t('nav.logout')}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </motion.aside>
        )}
      </AnimatePresence>

      {/* Desktop Sidebar */}
      <motion.aside
        initial={{ x: -280 }}
        animate={{ x: 0 }}
        transition={{ duration: 0.3, ease: "easeInOut" }}
        className={`hidden lg:flex static inset-y-0 left-0 z-30 bg-white/90 backdrop-blur-2xl border-r border-slate-200/50 shadow-2xl ${
          sidebarOpen ? 'w-72' : 'w-20'} transition-all duration-300 flex-shrink-0`}
      >
          <div className="flex flex-col h-full overflow-hidden">
            {/* Logo */}
            <div className="p-6 border-b border-slate-200/50 flex-shrink-0">
              <Link
                to="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-3"
              >
                <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center shadow-xl flex-shrink-0">
                  <Sprout className="text-white" size={26} />
                </div>
                {sidebarOpen && (
                  <motion.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="font-display text-xl font-bold text-brand-700"
                  >
                    {t('app.name')}
                  </motion.span>
                )}
              </Link>
            </div>

            {/* Navigation */}
            {isAuthed && (
              <nav className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-2">
                {NAV.map(({ to, key, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={() => {
                      setMobileMenuOpen(false);
                    }}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200 ${
                        isActive 
                          ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-500/30' 
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`
                    }
                  >
                    <Icon size={20} className="flex-shrink-0" />
                    {sidebarOpen && (
                      <motion.span
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                      >
                        {t(key)}
                      </motion.span>
                    )}
                  </NavLink>
                ))}
                {user?.role === 'admin' && (
                  <NavLink
                    to="/admin"
                    onClick={() => {
                      setMobileMenuOpen(false);
                    }}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200 ${
                        isActive 
                          ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg shadow-emerald-500/30' 
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`
                    }
                  >
                    <ShieldCheck size={20} className="flex-shrink-0" />
                    {sidebarOpen && (
                      <motion.span
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                      >
                        {t('nav.admin')}
                      </motion.span>
                    )}
                  </NavLink>
                )}

              </nav>
            )}

            {/* Collapse Toggle */}
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="hidden lg:flex absolute -right-3 top-1/2 -translate-y-1/2 h-6 w-6 rounded-full bg-white border border-slate-200 shadow-md items-center justify-center text-slate-500 hover:text-slate-700 z-10"
            >
              {sidebarOpen ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
            </button>
          </div>
        </motion.aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200/50 bg-white/90 backdrop-blur-2xl shadow-sm px-4 sm:px-6 lg:px-8 py-4 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-lg flex items-center justify-center"
              >
                {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
              <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900">{t('app.name')}</h1>
            </div>
            <div className="flex items-center gap-4">
              <LanguageSwitcher />
              {isAuthed && (
                <div className="hidden sm:flex items-center gap-3">
                  <Link to="/profile" className="flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900">
                    <User size={18} />
                    <span>{user?.name?.split(' ')[0] || t('nav.profile')}</span>
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 transition-colors"
                  >
                    <LogOut size={16} />
                    <span>{t('nav.logout')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 overflow-y-auto">
          <Outlet />
        </main>

        {/* Footer */}
        <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500 flex-shrink-0">
          {t('app.name')} — {t('app.tagline')}.
        </footer>
      </div>
      </div>
    </div>
  );
}
