import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { CloudSun, MessageCircle, Leaf, Bug, FlaskConical, Store, Landmark, TrendingUp, IndianRupee, ScanText, Bell, ArrowRight, MapPin, Trash2, HandCoins, Sparkles, CheckCircle, Thermometer, Droplets, Wind } from 'lucide-react';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, LineElement, PointElement,
  Tooltip, Legend, Filler,
} from 'chart.js';
import { getYieldHistory, deleteYieldEstimate } from '../api/farms.js';
import { Bar, Line } from 'react-chartjs-2';
import { useAuth } from '../context/AuthContext.jsx';
import { useGeolocation } from '../hooks/useGeolocation.js';
import { getCurrentWeather, getForecast } from '../api/weather.js';
import { listNotifications } from '../api/notifications.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Tooltip, Legend, Filler);

const CHART_COLORS = { green: '#16a34a', greenSoft: 'rgba(22,163,74,0.15)', amber: '#d97706' };

function YieldChart({ items, t }) {
  if (!items.length) return null;
  const ordered = [...items].reverse(); // oldest -> newest
  const data = {
    labels: ordered.map((it) => new Date(it.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })),
    datasets: [{
      label: t('dashboard.chartYieldLabel'),
      data: ordered.map((it) => it.prediction?.tonsPerHa ?? 0),
      backgroundColor: CHART_COLORS.greenSoft,
      borderColor: CHART_COLORS.green,
      borderWidth: 2,
      borderRadius: 6,
    }],
  };
  const options = {
    responsive: true,
    plugins: { legend: { display: false } },
    scales: { y: { beginAtZero: true, ticks: { callback: (v) => `${v} t/ha` } } },
  };
  return <Bar data={data} options={options} height={220} />;
}

function ForecastChart({ forecast, t }) {
  if (!forecast.length) return null;
  const seen = new Set();
  const daily = [];
  for (const f of forecast) {
    const day = new Date(f.dt * 1000).toDateString();
    if (seen.has(day)) continue;
    seen.add(day);
    daily.push(f);
    if (daily.length >= 7) break;
  }
  const data = {
    labels: daily.map((f) => new Date(f.dt * 1000).toLocaleDateString(undefined, { weekday: 'short' })),
    datasets: [{
      label: t('dashboard.chartTempLabel'),
      data: daily.map((f) => f.temp),
      borderColor: CHART_COLORS.amber,
      backgroundColor: 'rgba(217,119,6,0.15)',
      fill: true,
      tension: 0.35,
      pointRadius: 3,
    }],
  };
  const options = {
    responsive: true,
    plugins: { legend: { display: false } },
    scales: { y: { ticks: { callback: (v) => `${v}°C` } } },
  };
  return <Line data={data} options={options} height={220} />;
}

// Each stat/quick-action tile gets its own soft accent color so the grid
// reads as distinct information at a glance instead of one repeated green
// icon on every card.
const STAT_STYLES = {
  weather: 'bg-sky-50 text-sky-600',
  alerts: 'bg-amber-50 text-amber-600',
  yield: 'bg-brand-50 text-brand-600',
  income: 'bg-emerald-50 text-emerald-600',
};
const QUICK_STYLES = [
  'bg-violet-50 text-violet-600',
  'bg-brand-50 text-brand-600',
  'bg-red-50 text-red-600',
  'bg-amber-50 text-amber-700',
  'bg-blue-50 text-blue-600',
  'bg-orange-50 text-orange-600',
  'bg-indigo-50 text-indigo-600',
];

function timeOfDayGreetingKey() {
  const h = new Date().getHours();
  if (h < 12) return 'dashboard.greetingMorning';
  if (h < 17) return 'dashboard.greetingAfternoon';
  return 'dashboard.greetingEvening';
}

export default function Dashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { coords } = useGeolocation();
  const [weather, setWeather] = useState(null);
  const [forecast, setForecast] = useState([]);
  const [yields, setYields] = useState([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState(null);

  useEffect(() => {
    getCurrentWeather(coords.lat, coords.lon).then(setWeather).catch((err) => console.error('[dashboard] current weather failed:', err));
    getForecast(coords.lat, coords.lon).then(setForecast).catch((err) => console.error('[dashboard] forecast failed:', err));
  }, [coords]);

  useEffect(() => {
    getYieldHistory().then(setYields).catch((err) => console.error('[dashboard] yield history failed:', err));
    listNotifications({ unread: true, limit: 1 })
      .then((d) => setUnread(d.unreadCount || 0))
      .catch((err) => console.error('[dashboard] notification count failed:', err));
  }, []);

  const totalIncome = useMemo(
    () => yields.reduce((sum, y) => sum + (y.prediction?.incomeEstimateInr || 0), 0),
    [yields],
  );

  const removeYieldEstimate = async (id) => {
    setError(null);
    try {
      await deleteYieldEstimate(id);
      setYields((prev) => prev.filter((y) => y._id !== id));
    } catch (err) {
      // The row stays in the list on failure — tell the farmer why.
      console.error('[dashboard] failed to delete yield estimate:', err);
      setError(err?.response?.data?.error?.message || t('common.error'));
    }
  };

  const stats = [
    { key: 'weather', to: '/weather', label: t('dashboard.weatherNow'), value: weather ? `${Math.round(weather.tempC)}°C, ${t(`weatherPage.${weather.condition.toLowerCase()}`, weather.condition)}` : t('dashboard.loading'), icon: CloudSun, color: 'from-sky-500 to-blue-600', bg: 'bg-sky-50' },
    { key: 'alerts', to: '/notifications', label: t('dashboard.unreadAlerts'), value: unread, icon: Bell, color: 'from-amber-500 to-orange-600', bg: 'bg-amber-50' },
    { key: 'yield', to: null, label: t('dashboard.yieldSaved'), value: yields.length, icon: TrendingUp, color: 'from-emerald-500 to-emerald-600', bg: 'bg-emerald-50' },
    { key: 'income', to: null, label: t('dashboard.totalIncomeEstimate'), value: `₹${totalIncome.toLocaleString('en-IN')}`, icon: IndianRupee, color: 'from-green-500 to-teal-600', bg: 'bg-green-50' },
  ];

  const quick = [
    { to: '/chat', label: t('dashboard.quickChat'), icon: MessageCircle, color: 'from-violet-500 to-purple-600', bg: 'bg-violet-50' },
    { to: '/crop-recommendation', label: t('dashboard.quickCrops'), icon: Leaf, color: 'from-emerald-500 to-emerald-600', bg: 'bg-emerald-50' },
    { to: '/disease-detection', label: t('dashboard.quickDisease'), icon: Bug, color: 'from-red-500 to-pink-600', bg: 'bg-red-50' },
    { to: '/ocr', label: t('dashboard.quickOcr'), icon: ScanText, color: 'from-blue-500 to-indigo-600', bg: 'bg-blue-50' },
    { to: '/marketplace', label: t('dashboard.quickMarketplace'), icon: Store, color: 'from-orange-500 to-red-600', bg: 'bg-orange-50' },
    { to: '/schemes', label: t('dashboard.quickSchemes'), icon: Landmark, color: 'from-indigo-500 to-blue-600', bg: 'bg-indigo-50' },
    { to: '/loan-eligibility', label: t('dashboard.quickLoan'), icon: HandCoins, color: 'from-green-500 to-teal-600', bg: 'bg-green-50' },
  ];

  const activities = [
    { icon: CloudSun, text: t('dashboard.activityWeather'), time: '2 hours ago', color: 'text-sky-500' },
    { icon: Bug, text: t('dashboard.activityDisease'), time: '5 hours ago', color: 'text-red-500' },
    { icon: Store, text: t('dashboard.activityMarketplace'), time: '1 day ago', color: 'text-orange-500' },
    { icon: Landmark, text: t('dashboard.activityScheme'), time: '2 days ago', color: 'text-indigo-500' },
    { icon: TrendingUp, text: t('dashboard.activityLoan'), time: '3 days ago', color: 'text-emerald-500' },
  ];

  const today = new Date().toLocaleDateString('en-US', { 
    weekday: 'long', 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });

  const greetingKey = timeOfDayGreetingKey();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50 to-blue-50">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
        {error && (
          <p role="alert" className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm text-rose-700">{error}</p>
        )}
        
        {/* Premium Greeting Section */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-500 via-teal-600 to-blue-700 p-8 sm:p-10 text-white shadow-2xl"
        >
          {/* Animated Background */}
          <div className="absolute inset-0 overflow-hidden">
            <motion.div 
              animate={{ scale: [1, 1.4, 1], rotate: [0, 90, 0] }}
              transition={{ duration: 25, repeat: Infinity }}
              className="absolute -top-60 -right-60 h-[500px] w-[500px] rounded-full bg-gradient-to-br from-emerald-400/30 to-blue-400/30 blur-3xl"
            />
            <motion.div 
              animate={{ scale: [1, 1.3, 1], rotate: [0, -90, 0] }}
              transition={{ duration: 20, repeat: Infinity, delay: 5 }}
              className="absolute -bottom-60 -left-60 h-[500px] w-[500px] rounded-full bg-gradient-to-br from-teal-400/30 to-cyan-400/30 blur-3xl"
            />
            <motion.div 
              animate={{ y: [0, -30, 0] }}
              transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
              className="absolute top-20 right-40 h-32 w-32 rounded-full bg-white/10 blur-2xl"
            />
          </div>

          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-3">
              <motion.div
                animate={{ rotate: [0, 360] }}
                transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
              >
                <Sparkles className="h-6 w-6 text-amber-300" />
              </motion.div>
              <span className="text-sm font-semibold text-emerald-100 bg-white/10 px-3 py-1 rounded-full backdrop-blur-sm">{today}</span>
            </div>
            <h1 className="font-display text-4xl sm:text-5xl font-bold mb-3 leading-tight">
              {t(greetingKey, { name: user?.name?.split(' ')[0] || 'Farmer' })}
            </h1>
            <p className="text-xl text-emerald-100 mb-6 font-light">{t('dashboard.farmingOverview')}</p>
            
            <div className="flex flex-wrap items-center gap-4 mb-6">
              <div className="flex items-center gap-2 bg-white/15 px-4 py-2 rounded-full backdrop-blur-md border border-white/20">
                <MapPin size={18} />
                <span className="text-sm font-medium">
                  {user?.farm?.district ? `${user.farm.district}, ${user.farm.state || ''}` : t('dashboard.addFarmHint')}
                </span>
              </div>
              {weather && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.3 }}
                  className="flex items-center gap-3 bg-white/15 px-5 py-2 rounded-full backdrop-blur-md border border-white/20"
                >
                  <CloudSun size={20} className="text-amber-300" />
                  <span className="font-bold text-lg">{Math.round(weather.tempC)}°C</span>
                  <span className="text-emerald-200">·</span>
                  <span className="text-sm">{weather.description || weather.condition}</span>
                </motion.div>
              )}
            </div>
          </div>
        </motion.div>

        {/* Summary Cards */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 mt-8"
        >
          {stats.map((stat, index) => {
            const Icon = stat.icon;
            return (
              <motion.div
                key={stat.key}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 + index * 0.1 }}
                whileHover={{ y: -12, scale: 1.02 }}
                className="group relative overflow-hidden rounded-3xl bg-white/80 backdrop-blur-xl p-6 shadow-xl border border-white/50"
              >
                <div className={`absolute inset-0 bg-gradient-to-br ${stat.color} opacity-0 transition-opacity group-hover:opacity-10`} />
                <motion.div 
                  whileHover={{ rotate: [0, -10, 10, -10, 0] }}
                  transition={{ duration: 0.5 }}
                  className={`relative inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br ${stat.color} text-white shadow-lg mb-4 group-hover:scale-110 transition-transform`}
                >
                  <Icon size={28} />
                </motion.div>
                <h3 className="relative text-sm font-medium text-slate-500 mb-1">{stat.label}</h3>
                <p className="relative text-3xl font-bold text-slate-900">{stat.value}</p>
              </motion.div>
            );
          })}
        </motion.div>

        {/* Quick Actions */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="mt-8"
        >
          <h2 className="font-display text-3xl font-bold text-slate-900 mb-6">{t('dashboard.quickActionsTitle')}</h2>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {quick.map(({ to, label, icon: Icon, color, bg }, index) => (
              <motion.div
                key={to}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + index * 0.05 }}
                whileHover={{ y: -12, scale: 1.03 }}
              >
                <Link 
                  to={to} 
                  className="group relative block h-full overflow-hidden rounded-3xl bg-white/80 backdrop-blur-xl p-6 shadow-xl border border-white/50 transition-all hover:shadow-2xl hover:shadow-emerald-500/20"
                >
                  <div className={`absolute inset-0 bg-gradient-to-br ${color} opacity-0 transition-opacity group-hover:opacity-10`} />
                  <motion.div 
                    whileHover={{ rotate: [0, -15, 15, -15, 0] }}
                    transition={{ duration: 0.5 }}
                    className={`relative inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${color} text-white shadow-lg mb-4 group-hover:scale-110 transition-transform`}
                  >
                    <Icon size={28} />
                  </motion.div>
                  <h3 className="relative font-semibold text-lg text-slate-900 group-hover:text-emerald-600 transition-colors">{label}</h3>
                  <motion.div 
                    initial={{ x: 0 }}
                    whileHover={{ x: 5 }}
                    className="absolute top-6 right-6"
                  >
                    <ArrowRight className="h-6 w-6 text-slate-300 group-hover:text-emerald-600 transition-colors" />
                  </motion.div>
                </Link>
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Dashboard Panels */}
        <div className="grid gap-6 lg:grid-cols-3 mt-8">
          {/* Weather Panel */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            whileHover={{ y: -8 }}
            className="group relative overflow-hidden rounded-3xl bg-white/80 backdrop-blur-xl p-8 shadow-xl border border-white/50"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-sky-500 to-blue-600 opacity-0 transition-opacity group-hover:opacity-5" />
            <div className="relative z-10">
              <div className="flex items-center gap-4 mb-6">
                <motion.div 
                  whileHover={{ rotate: [0, -15, 15, -15, 0] }}
                  transition={{ duration: 0.5 }}
                  className="h-16 w-16 rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 flex items-center justify-center text-white shadow-xl group-hover:scale-110 transition-transform"
                >
                  <CloudSun size={32} />
                </motion.div>
                <div>
                  <h3 className="font-display text-2xl font-bold text-slate-900">{t('dashboard.weatherTitle')}</h3>
                  <p className="text-slate-500">{t('dashboard.currentConditions')}</p>
                </div>
              </div>
              
              {weather ? (
                <div className="space-y-5">
                  <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 hover:bg-slate-100 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-sky-100 flex items-center justify-center">
                        <Thermometer className="h-5 w-5 text-sky-600" />
                      </div>
                      <span className="font-medium text-slate-700">{t('dashboard.temperature')}</span>
                    </div>
                    <span className="text-2xl font-bold text-slate-900">{Math.round(weather.tempC)}°C</span>
                  </div>
                  <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 hover:bg-slate-100 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-blue-100 flex items-center justify-center">
                        <Droplets className="h-5 w-5 text-blue-600" />
                      </div>
                      <span className="font-medium text-slate-700">{t('dashboard.humidity')}</span>
                    </div>
                    <span className="text-2xl font-bold text-slate-900">{weather.humidity}%</span>
                  </div>
                  <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 hover:bg-slate-100 transition-colors">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl bg-slate-100 flex items-center justify-center">
                        <Wind className="h-5 w-5 text-slate-600" />
                      </div>
                      <span className="font-medium text-slate-700">{t('dashboard.wind')}</span>
                    </div>
                    <span className="text-2xl font-bold text-slate-900">{weather.windSpeed} km/h</span>
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 text-slate-400">{t('dashboard.loadingWeather')}</div>
              )}
            </div>
          </motion.div>

          {/* AI Assistant Panel */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4 }}
            whileHover={{ y: -8 }}
            className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-purple-600 to-indigo-700 p-8 shadow-2xl text-white"
          >
            <div className="absolute inset-0 overflow-hidden">
              <motion.div 
                animate={{ scale: [1, 1.4, 1], rotate: [0, 180, 0] }}
                transition={{ duration: 30, repeat: Infinity }}
                className="absolute -top-60 -right-60 h-[500px] w-[500px] rounded-full bg-gradient-to-br from-violet-400/30 to-purple-400/30 blur-3xl"
              />
              <motion.div 
                animate={{ y: [0, -40, 0] }}
                transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
                className="absolute top-20 right-20 h-40 w-40 rounded-full bg-white/10 blur-2xl"
              />
            </div>

            <div className="relative z-10">
              <div className="flex items-center gap-4 mb-6">
                <motion.div 
                  whileHover={{ rotate: [0, -15, 15, -15, 0] }}
                  transition={{ duration: 0.5 }}
                  className="h-16 w-16 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform"
                >
                  <Sparkles size={32} />
                </motion.div>
                <div>
                  <h3 className="font-display text-2xl font-bold">{t('dashboard.aiAssistantTitle')}</h3>
                  <p className="text-violet-200">{t('dashboard.farmingExpert')}</p>
                </div>
              </div>
              
              <p className="text-xl mb-8 text-violet-100 font-light leading-relaxed">{t('dashboard.aiAssistantDesc')}</p>
              
              <motion.div
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Link 
                  to="/chat"
                  className="inline-flex items-center gap-3 rounded-full bg-white px-8 py-4 font-semibold text-violet-600 shadow-xl hover:bg-violet-50 transition-all"
                >
                  {t('dashboard.startChat')}
                  <ArrowRight size={24} />
                </Link>
              </motion.div>
            </div>
          </motion.div>

          {/* Market Prices Panel */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5 }}
            whileHover={{ y: -8 }}
            className="group relative overflow-hidden rounded-3xl bg-white/80 backdrop-blur-xl p-8 shadow-xl border border-white/50"
          >
            <div className="absolute inset-0 bg-gradient-to-br from-orange-500 to-red-600 opacity-0 transition-opacity group-hover:opacity-5" />
            <div className="relative z-10">
              <div className="flex items-center gap-4 mb-6">
                <motion.div 
                  whileHover={{ rotate: [0, -15, 15, -15, 0] }}
                  transition={{ duration: 0.5 }}
                  className="h-16 w-16 rounded-2xl bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center text-white shadow-xl group-hover:scale-110 transition-transform"
                >
                  <IndianRupee size={32} />
                </motion.div>
                <div>
                  <h3 className="font-display text-2xl font-bold text-slate-900">{t('dashboard.marketPricesTitle')}</h3>
                  <p className="text-slate-500">{t('dashboard.todaysRates')}</p>
                </div>
              </div>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors">
                  <span className="font-medium text-slate-700">{t('dashboard.marketWheat')}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">₹2,250</span>
                    <span className="text-emerald-500 text-sm">↑ 2%</span>
                  </div>
                </div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors">
                  <span className="font-medium text-slate-700">{t('dashboard.marketRice')}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">₹3,100</span>
                    <span className="text-emerald-500 text-sm">↑ 1.5%</span>
                  </div>
                </div>
                <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 hover:bg-slate-100 transition-colors">
                  <span className="font-medium text-slate-700">{t('dashboard.marketCotton')}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">₹6,800</span>
                    <span className="text-red-500 text-sm">↓ 0.5%</span>
                  </div>
                </div>
                <Link to="/marketplace" className="block text-center mt-4 text-emerald-600 font-semibold hover:text-emerald-700">
                  {t('dashboard.viewAllPrices')}
                </Link>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Charts Section */}
        {(yields.length > 0 || forecast.length > 0) && (
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.5 }}
            className="grid gap-6 lg:grid-cols-2 mt-8"
          >
            {yields.length > 0 && (
              <div className="rounded-3xl bg-white p-6 shadow-lg border border-slate-100">
                <h2 className="mb-4 font-display text-xl font-bold text-slate-900">{t('dashboard.chartYieldTitle')}</h2>
                <YieldChart items={yields} t={t} />
              </div>
            )}
            {forecast.length > 0 && (
              <div className="rounded-3xl bg-white p-6 shadow-lg border border-slate-100">
                <h2 className="mb-4 font-display text-xl font-bold text-slate-900">{t('dashboard.chartTempTitle')}</h2>
                <ForecastChart forecast={forecast} t={t} />
              </div>
            )}
          </motion.div>
        )}
        {yields.length > 0 && (
        <div className="card">
          <h2 className="mb-3 font-display text-lg font-semibold">{t('dashboard.yieldSaved')}</h2>
          <div className="divide-y divide-stone-100">
            {yields.map((y) => (
              <div key={y._id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div>
                  <span className="font-medium capitalize">{y.cropSlug}</span>
                  <span className="ml-2 text-stone-500">
                    {y.prediction?.tonsPerHa} t/ha · ₹{(y.prediction?.incomeEstimateInr || 0).toLocaleString('en-IN')}
                  </span>
                  <span className="ml-2 text-xs text-stone-400">
                    {new Date(y.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </span>
                </div>
                <button
                  onClick={() => removeYieldEstimate(y._id)}
                  aria-label="Remove this estimate"
                  className="rounded-full p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

        {/* Recent Activity */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="mt-8"
        >
          <h2 className="font-display text-3xl font-bold text-slate-900 mb-6">{t('dashboard.recentActivityTitle')}</h2>
          <div className="relative overflow-hidden rounded-3xl bg-white/80 backdrop-blur-xl p-8 shadow-xl border border-white/50">
            <div className="space-y-4">
              {activities.map((activity, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.7 + index * 0.1 }}
                  whileHover={{ x: 8, scale: 1.02 }}
                  className="flex items-center gap-4 p-5 rounded-2xl bg-gradient-to-r from-slate-50 to-white hover:from-emerald-50 hover:to-emerald-100 transition-all cursor-pointer shadow-sm hover:shadow-md"
                >
                  <motion.div 
                    whileHover={{ rotate: [0, -15, 15, -15, 0] }}
                    transition={{ duration: 0.5 }}
                    className={`h-12 w-12 rounded-2xl bg-white flex items-center justify-center shadow-lg ${activity.color} group-hover:scale-110 transition-transform`}
                  >
                    <activity.icon size={24} />
                  </motion.div>
                  <div className="flex-1">
                    <p className="font-semibold text-slate-900">{activity.text}</p>
                    <p className="text-sm text-slate-500">{activity.time}</p>
                  </div>
                  <motion.div
                    animate={{ scale: [1, 1.1, 1] }}
                    transition={{ duration: 2, repeat: Infinity, delay: index * 0.2 }}
                  >
                    <CheckCircle className="h-6 w-6 text-emerald-500" />
                  </motion.div>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}