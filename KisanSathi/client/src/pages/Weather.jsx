import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { CloudRain, Sun, CloudSun, Snowflake, Moon, Droplets, Sunrise, Sunset, ChevronDown, MapPin, Thermometer, Wind, Eye, Gauge as GaugeIcon } from 'lucide-react';
import { useGeolocation } from '../hooks/useGeolocation.js';
import { getCurrentWeather, getForecast } from '../api/weather.js';

const ICONS = { rain: CloudRain, hot: Sun, cold: Snowflake, clear: Sun, clouds: CloudSun };
const NIGHT_ICONS = { rain: CloudRain, hot: Moon, cold: Snowflake, clear: Moon, clouds: CloudSun };

// The look (gradient, icon set) reacts to the actual condition + whether
// it's day or night right now — "jaisa mausam waisa UI" — instead of one
// flat card design regardless of weather, matching how native phone
// weather apps look.
const GRADIENTS = {
  clear_day: 'from-sky-400 via-sky-300 to-amber-100',
  clear_night: 'from-indigo-950 via-indigo-800 to-purple-700',
  rain_day: 'from-slate-500 via-slate-400 to-slate-300',
  rain_night: 'from-slate-900 via-slate-800 to-indigo-900',
  hot_day: 'from-orange-500 via-amber-400 to-yellow-200',
  hot_night: 'from-orange-900 via-red-900 to-indigo-950',
  cold_day: 'from-sky-200 via-blue-200 to-slate-100',
  cold_night: 'from-slate-900 via-blue-950 to-indigo-950',
  clouds_day: 'from-slate-400 via-slate-300 to-stone-200',
  clouds_night: 'from-slate-900 via-slate-800 to-slate-700',
};

function AlertBanner({ forecast, t }) {
  const rain = forecast.find((f) => f.weather === 'rain' && f.rain_mm > 4);
  const hot = forecast.find((f) => f.weather === 'hot');
  const cold = forecast.find((f) => f.weather === 'cold');
  const alerts = [];
  if (rain) alerts.push({ text: t('weatherPage.alertRain'), tone: 'bg-blue-50 text-blue-800 border-blue-200' });
  if (hot) alerts.push({ text: t('weatherPage.alertHeat'), tone: 'bg-orange-50 text-orange-800 border-orange-200' });
  if (cold) alerts.push({ text: t('weatherPage.alertCold'), tone: 'bg-sky-50 text-sky-800 border-sky-200' });
  if (!alerts.length) return null;
  return (
    <motion.div 
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-2"
    >
      {alerts.map((a, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: i * 0.1 }}
          className={`rounded-2xl border px-5 py-4 text-sm font-medium ${a.tone}`}
        >
          {a.text}
        </motion.div>
      ))}
    </motion.div>
  );
}

// Small circular gauge (used for UV/humidity-style dials) drawn with plain
// SVG — no chart library needed for a single-value ring.
function Gauge({ value, max, label, valueLabel, color }) {
  const pct = Math.max(0, Math.min(1, value / max));
  const r = 30, c = 2 * Math.PI * r;
  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: 0.2 }}
      className="flex flex-col items-center gap-2"
    >
      <svg width="76" height="76" viewBox="0 0 76 76" className="-rotate-90">
        <circle cx="38" cy="38" r={r} fill="none" stroke="currentColor" className="text-white/20" strokeWidth="7" />
        <circle
          cx="38" cy="38" r={r} fill="none" stroke={color} strokeWidth="7" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - pct)}
        />
        <text x="38" y="38" transform="rotate(90 38 38)" textAnchor="middle" dominantBaseline="central" className="fill-white text-sm font-semibold" style={{ transform: 'rotate(90deg)', transformOrigin: '38px 38px' }}>
          {valueLabel}
        </text>
      </svg>
      <span className="text-xs text-white/70 font-medium">{label}</span>
    </motion.div>
  );
}

export default function Weather() {
  const { t } = useTranslation();
  const { coords, status, retry } = useGeolocation();
  const [current, setCurrent] = useState(null);
  const [forecast, setForecast] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openDay, setOpenDay] = useState(null);

  useEffect(() => {
    setLoading(true);
    Promise.all([getCurrentWeather(coords.lat, coords.lon), getForecast(coords.lat, coords.lon)])
      .then(([cur, fc]) => { setCurrent(cur); setForecast(fc); })
      .finally(() => setLoading(false));
  }, [coords]);

  const daily = [];
  const dayGroups = {};
  const seen = new Set();
  for (const f of forecast) {
    const day = new Date(f.dt * 1000).toDateString();
    if (!dayGroups[day]) dayGroups[day] = [];
    dayGroups[day].push(f);
    if (seen.has(day)) continue;
    seen.add(day);
    daily.push(f);
    if (daily.length >= 7) break;
  }

  const getDayName = (date) => {
    const dayIndex = date.getDay();
    const dayKeys = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    return t(`weatherPage.${dayKeys[dayIndex]}`);
  };

  const getWeatherDescription = (description) => {
    const desc = description?.toLowerCase() || '';
    if (desc.includes('clear') || desc.includes('sunny')) return t('weatherPage.clear');
    if (desc.includes('cloud')) return t('weatherPage.clouds');
    if (desc.includes('rain')) return t('weatherPage.rain');
    if (desc.includes('drizzle')) return t('weatherPage.drizzle');
    if (desc.includes('thunder')) return t('weatherPage.thunderstorm');
    if (desc.includes('snow')) return t('weatherPage.snow');
    if (desc.includes('mist')) return t('weatherPage.mist');
    if (desc.includes('fog')) return t('weatherPage.fog');
    if (desc.includes('haze')) return t('weatherPage.haze');
    return description;
  };

  if (loading) {
    return (
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex items-center justify-center py-20"
      >
        <div className="text-center">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-600 text-white shadow-xl animate-pulse mb-4">
            <CloudSun size={24} />
          </div>
          <p className="text-slate-500 font-medium">{t('weatherPage.loading')}</p>
        </div>
      </motion.div>
    );
  }

  const isNight = current ? (() => {
    const nowSec = Date.now() / 1000;
    if (current.sunrise && current.sunset) return nowSec < current.sunrise || nowSec > current.sunset;
    const h = new Date().getHours();
    return h < 6 || h >= 19;
  })() : false;
  const conditionKey = current?.condition && GRADIENTS[`${current.condition}_day`] ? current.condition : 'clear';
  const gradient = GRADIENTS[`${conditionKey}_${isNight ? 'night' : 'day'}`] || GRADIENTS.clear_day;
  const IconSet = isNight ? NIGHT_ICONS : ICONS;
  const HeroIcon = IconSet[current?.condition] || Sun;
  const textTone = isNight || current?.condition === 'rain' ? 'text-white' : 'text-stone-900';
  const subTone = isNight || current?.condition === 'rain' ? 'text-white/75' : 'text-stone-700';

  // Next 24h as a horizontal strip (3-hourly data → 8 slots).
  const hourly = forecast.slice(0, 8);

  return (
    <div className="space-y-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="font-display text-3xl font-bold text-slate-900">{t('weatherPage.title')}</h1>
      </motion.div>

      {coords.source === 'default' && (
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-wrap items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800 border border-amber-200"
        >
          <span>
            {status === 'denied'
              ? (t('weatherPage.locationDenied') || 'Location access nahi mili — ye New Delhi ka weather hai, aapka nahi. Browser settings mein location allow karein.')
              : (t('weatherPage.locationPending') || 'Aapki location dhoondi ja rahi hai — abhi New Delhi ka default weather dikh raha hai.')}
          </span>
          <button 
            onClick={retry} 
            className="rounded-xl bg-amber-100 px-4 py-2 font-semibold text-amber-900 hover:bg-amber-200 transition-colors"
          >
            {t('weatherPage.retryLocation') || 'Dobara try karein'}
          </button>
        </motion.div>
      )}

      {current && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className={`relative overflow-hidden rounded-3xl bg-gradient-to-b p-8 shadow-2xl ${gradient} ${textTone}`}
        >
          <div className="flex items-center gap-2 text-sm font-semibold opacity-90 mb-4">
            <MapPin size={16} />
            {current.place || t('weatherPage.yourLocation') || 'Aapki location'}
          </div>
          <div className="mt-4 flex items-end gap-6">
            <div className="text-8xl font-light leading-none">{Math.round(current.tempC)}°</div>
            <motion.div
              animate={{ rotate: [0, 10, -10, 0] }}
              transition={{ duration: 3, repeat: Infinity }}
            >
              <HeroIcon size={56} className="mb-2" />
            </motion.div>
          </div>
          <div className={`mt-2 text-lg font-medium capitalize ${subTone}`}>{getWeatherDescription(current.description)}</div>
          {current.aqi && (
            <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-black/15 px-4 py-2 text-sm font-semibold backdrop-blur-md border border-white/20">
              <GaugeIcon size={16} />
              {t('weatherPage.aqi') || 'Air Quality'}: {current.aqi.label}
            </div>
          )}

          {/* 24-hour horizontal strip */}
          <div className="mt-6 flex gap-4 overflow-x-auto pb-2">
            {hourly.map((h, i) => {
              const HIcon = IconSet[h.weather] || Sun;
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 + i * 0.05 }}
                  whileHover={{ y: -4 }}
                  className="flex shrink-0 flex-col items-center gap-2 text-xs bg-white/10 backdrop-blur-sm rounded-2xl p-3 border border-white/20"
                >
                  <span className="opacity-80 font-medium">{i === 0 ? (t('weatherPage.now') || 'Abhi') : new Date(h.dt * 1000).toLocaleTimeString(undefined, { hour: 'numeric' })}</span>
                  <HIcon size={24} />
                  <span className="font-semibold text-base">{Math.round(h.temp)}°</span>
                </motion.div>
              );
            })}
          </div>

          {/* Gauges: real feel, humidity, wind, sunrise/sunset */}
          <div className="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-4">
            <Gauge value={current.feelsLikeC} max={50} valueLabel={`${Math.round(current.feelsLikeC)}°`} label={t('weatherPage.feelsLikeShort') || 'Real feel'} color="#fb923c" />
            <Gauge value={current.humidity} max={100} valueLabel={`${current.humidity}%`} label={t('weatherPage.humidityShort') || 'Humidity'} color="#38bdf8" />
            <Gauge value={Math.min(current.windKph, 40)} max={40} valueLabel={`${Math.round(current.windKph)}`} label={t('weatherPage.windShort') || 'Wind km/h'} color="#a3e635" />
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3 }}
              className="flex flex-col items-center justify-center gap-2 text-xs bg-white/10 backdrop-blur-sm rounded-2xl p-3 border border-white/20"
            >
              <div className="flex items-center gap-2 font-medium"><Sunrise size={18} /> {current.sunrise ? new Date(current.sunrise * 1000).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : '—'}</div>
              <div className="flex items-center gap-2 font-medium"><Sunset size={18} /> {current.sunset ? new Date(current.sunset * 1000).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }) : '—'}</div>
            </motion.div>
          </div>
        </motion.div>
      )}

      <AlertBanner forecast={forecast} t={t} />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <h2 className="mb-4 font-display text-2xl font-bold text-slate-900">{t('weatherPage.forecast7')}</h2>
        <div className="divide-y divide-slate-200 overflow-hidden rounded-3xl border border-slate-200 bg-white/80 backdrop-blur-xl shadow-xl">
          {daily.map((f, i) => {
            const Icon = ICONS[f.weather] || Sun;
            const dayKey = new Date(f.dt * 1000).toDateString();
            const isOpen = openDay === dayKey;
            return (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.3 + i * 0.05 }}
              >
                <button
                  type="button"
                  onClick={() => setOpenDay(isOpen ? null : dayKey)}
                  className="flex w-full items-center gap-4 px-5 py-4 text-left hover:bg-slate-50 transition-colors"
                >
                  <span className="w-24 text-sm font-medium text-slate-600">
                    {i === 0 ? (t('weatherPage.today') || 'Aaj') : getDayName(new Date(f.dt * 1000))}
                  </span>
                  <Icon className="text-emerald-600" size={24} />
                  <span className="flex-1 text-sm text-slate-500">{f.rain_mm > 0 ? t('weatherPage.rainAmount', { mm: f.rain_mm }) : '—'}</span>
                  <span className="font-bold text-lg text-slate-900">{Math.round(f.temp)}°C</span>
                  <ChevronDown size={20} className={`text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    className="flex gap-4 overflow-x-auto bg-slate-50 px-5 py-4"
                  >
                    {(dayGroups[dayKey] || []).map((h, hi) => {
                      const HIcon = ICONS[h.weather] || Sun;
                      return (
                        <div key={hi} className="flex shrink-0 flex-col items-center gap-2 text-xs text-slate-600 bg-white rounded-2xl p-3 shadow-sm border border-slate-100">
                          <span className="font-medium">{new Date(h.dt * 1000).toLocaleTimeString(undefined, { hour: 'numeric' })}</span>
                          <HIcon size={20} className="text-emerald-600" />
                          <span className="font-bold text-base text-slate-900">{Math.round(h.temp)}°</span>
                          <span className="flex items-center gap-1 text-slate-500"><Droplets size={12} /> {h.humidity}%</span>
                        </div>
                      );
                    })}
                  </motion.div>
                )}
              </motion.div>
            );
          })}
        </div>
      </motion.div>
    </div>
  );
}
