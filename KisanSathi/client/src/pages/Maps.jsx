import { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Save, Layers, Sprout, Navigation, Sparkles, ArrowRight } from 'lucide-react';
import { useGeolocation } from '../hooks/useGeolocation.js';
import { useAuth } from '../context/AuthContext.jsx';
import { updateMyFarm } from '../api/farms.js';
import { getSoilHistory } from '../api/soil.js';
import { getCurrentWeather } from '../api/weather.js';
import { recommendCrops } from '../api/recommendations.js';
import { estimateSoilType } from '../lib/soilByState.js';

// Kharif (monsoon-sown): Jun-Oct. Rabi (winter-sown): Nov-Mar. Zaid (summer): Apr-Jun.
function currentSeason() {
  const m = new Date().getMonth() + 1;
  if (m >= 6 && m <= 10) return 'kharif';
  if (m >= 11 || m <= 3) return 'rabi';
  return 'zaid';
}

// Leaflet's default marker relies on 3 separate PNG files being resolved
// correctly by the bundler at runtime (marker-icon.png, its @2x variant, and
// a shadow) — when any one of those fails to load (stale cache, CDN/proxy
// blocking image requests, a bundler asset-path mismatch after a rebuild,
// etc.) the browser shows the classic "broken image" placeholder instead of
// a pin. We sidestep the whole class of failure by using a self-contained
// inline SVG divIcon instead: nothing external to fetch, so it can never
// show a broken-image icon.
const FARM_PIN_SVG = `
<svg width="32" height="42" viewBox="0 0 32 42" xmlns="http://www.w3.org/2000/svg">
  <path d="M16 0C7.2 0 0 7.2 0 16c0 11 16 26 16 26s16-15 16-26C32 7.2 24.8 0 16 0z" fill="#d97706" stroke="#7c3d05" stroke-width="1"/>
  <circle cx="16" cy="16" r="6.5" fill="white"/>
</svg>`;
const farmIcon = L.divIcon({
  className: '',
  html: FARM_PIN_SVG,
  iconSize: [32, 42],
  iconAnchor: [16, 42],
  popupAnchor: [0, -38],
});

// The farmer's live GPS position — always blue, always fixed (not
// draggable, can't be repositioned by mistake), and separate from the
// orange "marked spot" pin below. A pulsing ring makes it read as "this is
// moving/live" rather than a static point of interest.
const LIVE_LOCATION_SVG = `
<svg width="26" height="26" viewBox="0 0 26 26" xmlns="http://www.w3.org/2000/svg">
  <circle cx="13" cy="13" r="11" fill="#2563eb" fill-opacity="0.18">
    <animate attributeName="r" values="7;11;7" dur="2s" repeatCount="indefinite" />
    <animate attributeName="fill-opacity" values="0.35;0.05;0.35" dur="2s" repeatCount="indefinite" />
  </circle>
  <circle cx="13" cy="13" r="6" fill="#2563eb" stroke="white" stroke-width="2.5"/>
</svg>`;
const liveLocationIcon = L.divIcon({
  className: '',
  html: LIVE_LOCATION_SVG,
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

const HEALTH_COLOR = { poor: '#dc2626', fair: '#d97706', good: '#65a30d', excellent: '#16a34a' };
const OWM_KEY = import.meta.env.VITE_OWM_TILE_KEY;

function FarmMarker({ position, onMove }) {
  useMapEvents({}); // keeps the map instance mounted for the drag handler below
  return (
    <Marker
      position={position}
      icon={farmIcon}
      draggable
      eventHandlers={{
        dragend: (e) => onMove(e.target.getLatLng()),
      }}
    />
  );
}

export default function Maps() {
  const { t } = useTranslation();
  const { user, login, token } = useAuth();
  const [error, setError] = useState(null);
  // Live-tracked while this page is open — this is the "always shows my
  // exact current location" marker. It is NOT what gets dragged/saved.
  const { coords, status: geoStatus } = useGeolocation({ live: true });
  // The farm-location marker: defaults to the farmer's saved farm spot (or
  // their live position if none saved yet), and can be dragged to mark a
  // *different* spot than "where I am right now" — e.g. a specific field.
  // Dragging this never touches the live-location dot above it.
  const [farmPos, setFarmPos] = useState(null);
  const [soilReports, setSoilReports] = useState([]);
  const [layers, setLayers] = useState({ soil: true, irrigation: true, weather: false });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [cropSuggestions, setCropSuggestions] = useState(null);
  const [cropLoading, setCropLoading] = useState(false);

  // Only set the initial farm-marker position ONCE (when it's first known),
  // not on every GPS update — otherwise a live-tracked position would keep
  // yanking the draggable marker the farmer just placed.
  useEffect(() => {
    try {
      if (farmPos) return;
      if (user?.farm?.lat && user?.farm?.lon) {
        setFarmPos({ lat: user.farm.lat, lng: user.farm.lon });
      } else if (geoStatus === 'done') {
        setFarmPos({ lat: coords.lat, lng: coords.lon });
      }
    } catch (err) {
      console.error('[Maps] Error setting farm position:', err);
      setError('Failed to set farm position');
    }
  }, [user, coords, geoStatus, farmPos]);

  useEffect(() => {
    getSoilHistory()
      .then((data) => {
        const reports = Array.isArray(data?.items) ? data.items : Array.isArray(data) ? data : [];
        setSoilReports(reports);
      })
      .catch((err) => {
        console.error('[Maps] Error fetching soil history:', err);
        setSoilReports([]);
      });
  }, []);

  // Soil type: use what the farmer has explicitly set; if they haven't,
  // fall back to a state-level estimate rather than blocking them with
  // "not set" — most farmers don't know the technical soil-type name, but
  // do know which state/district they farm in.
  const explicitSoilType = user?.farm?.soilType && user.farm.soilType !== 'unknown' ? user.farm.soilType : null;
  const estimate = !explicitSoilType ? estimateSoilType(user?.farm?.state) : null;
  const effectiveSoilType = explicitSoilType || estimate?.value || 'alluvial'; // Default to alluvial if nothing set

  // Soil-type-based "best crop for this location" suggestions: pull the
  // effective soil type + real local weather (temperature/rainfall signal)
  // and ask the recommendation engine what would grow best here, right
  // now, in the current sowing season.
  useEffect(() => {
    if (!farmPos || !effectiveSoilType) { setCropSuggestions(null); return; }
    setCropLoading(true);
    getCurrentWeather(farmPos.lat, farmPos.lng)
      .then((wx) => recommendCrops({
        soilType: effectiveSoilType,
        district: user?.farm?.district || '',
        season: currentSeason(),
        tempC: wx.tempC ?? 28,
        rainfallMm: 800,
        humidity: wx.humidity ?? 60,
        water: 'medium',
      }))
      .then((d) => setCropSuggestions(d.recommendations?.slice(0, 3) || []))
      .catch((err) => {
        console.error('[Maps] Error fetching crop suggestions:', err);
        setCropSuggestions([]);
      })
      .finally(() => setCropLoading(false));
  }, [farmPos?.lat, farmPos?.lng, effectiveSoilType, user?.farm?.district]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (key) => setLayers((l) => ({ ...l, [key]: !l[key] }));

  const saveFarmLocation = useCallback(async () => {
    if (!farmPos) return;
    setSaving(true);
    setSaved(false);
    try {
      const farm = await updateMyFarm({ ...user?.farm, lat: farmPos.lat, lon: farmPos.lng });
      login(token, { ...user, farm });
      setSaved(true);
    } catch (err) {
      console.error('[Maps] Error saving farm location:', err);
      setError('Failed to save farm location');
    } finally {
      setSaving(false);
    }
  }, [farmPos, user, token, login]);

  if (error) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-center">
          <p className="text-red-600 font-semibold">Error loading map</p>
          <p className="text-slate-500 text-sm mt-2">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!farmPos || !farmPos.lat || !farmPos.lng) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-stone-500">{t('common.loading')} - Getting location...</p>
      </div>
    );
  }

  // Rough radius so a farm's area (hectares) reads as a circle on the map:
  // area = pi * r^2 => r = sqrt(area_m2 / pi)
  const areaM2 = (user?.farm?.areaHectares || 1) * 10000;
  const radiusM = Math.sqrt(areaM2 / Math.PI);

  return (
    <div className="space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-wrap items-center justify-between gap-4"
      >
        <h1 className="font-display text-3xl font-bold text-slate-900">{t('mapsPage.title')}</h1>
        <div className="flex gap-3">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setFarmPos({ lat: coords.lat, lng: coords.lon })}
            className="rounded-2xl border-2 border-slate-300 px-5 py-2.5 font-semibold text-slate-700 hover:bg-slate-50 transition-all flex items-center gap-2"
            title={t('mapsPage.useMyLocation') || 'Mere current location par le jayein'}
          >
            <Navigation size={18} /> {t('mapsPage.useMyLocation') || 'Meri location'}
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={saveFarmLocation} 
            className="rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-5 py-2.5 font-semibold text-white shadow-lg shadow-emerald-500/30 transition-all hover:from-emerald-700 hover:to-emerald-600 hover:shadow-xl hover:shadow-emerald-500/40 flex items-center gap-2" 
            disabled={saving}
          >
            <Save size={18} /> {saving ? t('common.loading') : t('mapsPage.saveLocation')}
          </motion.button>
        </div>
      </motion.div>
      {saved && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 text-sm font-semibold text-emerald-700 bg-emerald-50 p-4 rounded-2xl border border-emerald-200"
        >
          <Sparkles size={18} /> {t('mapsPage.saved')}
        </motion.div>
      )}

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex flex-wrap items-center gap-3 text-sm"
      >
        <span className="flex items-center gap-2 text-slate-600 font-semibold"><Layers size={18} /> {t('mapsPage.layers')}:</span>
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => toggle('soil')} 
          className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all ${layers.soil ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
        >
          {t('mapsPage.soilLayer')}
        </motion.button>
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={() => toggle('irrigation')} 
          className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all ${layers.irrigation ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
        >
          {t('mapsPage.irrigationLayer')}
        </motion.button>
        {OWM_KEY && (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => toggle('weather')} 
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all ${layers.weather ? 'bg-gradient-to-r from-emerald-500 to-emerald-600 text-white shadow-lg' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
          >
            {t('mapsPage.weatherLayer')}
          </motion.button>
        )}
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="grid gap-6 lg:grid-cols-[1fr_320px]"
      >
        <div className="rounded-3xl bg-white/80 backdrop-blur-xl shadow-xl border border-white/50 overflow-hidden">
          <div style={{ height: '520px' }}>
            <MapContainer 
              key={`${farmPos.lat}-${farmPos.lng}`}
              center={[farmPos.lat, farmPos.lng]} 
              zoom={13} 
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                attribution='&copy; OpenStreetMap contributors'
                url={import.meta.env.VITE_MAP_TILE_URL || 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'}
              />
              {layers.weather && OWM_KEY && (
                <TileLayer
                  url={`https://tile.openweathermap.org/map/precipitation_new/{z}/{x}/{y}.png?appid=${OWM_KEY}`}
                  opacity={0.6}
                />
              )}

              <FarmMarker position={farmPos} onMove={setFarmPos} />

              {geoStatus === 'done' && coords.lat && coords.lon && (
                <Marker position={{ lat: coords.lat, lng: coords.lon }} icon={liveLocationIcon}>
                  <Popup>{t('mapsPage.youAreHere') || 'Aap yahan hain (live)'}</Popup>
                </Marker>
              )}

              {layers.irrigation && farmPos.lat && farmPos.lng && (
                <Circle
                  center={[farmPos.lat, farmPos.lng]}
                  radius={radiusM}
                  pathOptions={{ color: '#2563eb', fillColor: '#2563eb', fillOpacity: 0.08 }}
                >
                  <Popup>{t('mapsPage.irrigationPopup', { ha: user?.farm?.areaHectares || 1 })}</Popup>
                </Circle>
              )}

              {layers.soil && soilReports
                .filter((r) => r.location?.lat && r.location?.lon)
                .map((r) => (
                  <Marker
                    key={r._id}
                    position={{ lat: r.location.lat, lng: r.location.lon }}
                    icon={L.divIcon({
                      className: '',
                      html: `<div style="width:14px;height:14px;border-radius:50%;background:${HEALTH_COLOR[r.health] || '#78716c'};border:2px solid white;box-shadow:0 0 0 1px rgba(0,0,0,0.2)"></div>`,
                    })}
                  >
                    <Popup>
                      {t('mapsPage.soilPopup', { health: r.health, date: new Date(r.createdAt).toLocaleDateString() })}
                    </Popup>
                  </Marker>
                ))}
            </MapContainer>
          </div>
        </div>

        {/* Soil type at this location + best crops for it — the map pin is
            just a location; this panel is what turns it into farming advice. */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="rounded-3xl bg-white/80 backdrop-blur-xl p-6 shadow-xl border border-white/50 space-y-6"
        >
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900"><Sprout size={18} className="text-emerald-600" /> {t('mapsPage.soilTypeHere') || 'Yahan ki mitti'}</h3>
            {explicitSoilType ? (
              <p className="mt-2 text-lg font-bold capitalize text-slate-900">{explicitSoilType}</p>
            ) : estimate ? (
              <>
                <p className="mt-2 text-lg font-bold text-slate-900">{estimate.label}</p>
                <p className="text-sm text-slate-500">
                  {t('mapsPage.soilEstimated') || 'Andaza hai (aapke state ke aadhar par)'} —{' '}
                  <Link to="/profile" className="font-semibold text-emerald-600 hover:text-emerald-700">{t('mapsPage.confirmSoilType') || 'confirm karein'}</Link>
                </p>
              </>
            ) : (
              <>
                <p className="mt-2 text-lg font-bold text-slate-900">Alluvial Soil (Default)</p>
                <p className="text-sm text-slate-500">
                  Default soil type based on location —{' '}
                  <Link to="/profile" className="font-semibold text-emerald-600 hover:text-emerald-700">{t('mapsPage.setSoilType') || 'Profile mein change karein'}</Link>
                </p>
              </>
            )}
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">{t('mapsPage.bestCrops') || 'Iss mitti/mausam ke liye behtareen fasal'}</h3>
            {cropLoading && <p className="mt-2 text-xs text-slate-400">{t('common.loading')}</p>}
            {!cropLoading && cropSuggestions?.length > 0 && (
              <ul className="mt-3 space-y-3">
                {cropSuggestions.map((c) => (
                  <motion.li
                    key={c.slug}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="rounded-2xl bg-gradient-to-r from-emerald-50 to-emerald-100 px-4 py-3 border border-emerald-200"
                  >
                    <div className="flex items-center justify-between text-sm font-bold text-emerald-800">
                      <span className="capitalize">{c.name}</span>
                      <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-emerald-700 shadow-sm">{c.score}%</span>
                    </div>
                    {c.reason && <p className="mt-1.5 text-xs text-slate-600">{c.reason}</p>}
                  </motion.li>
                ))}
              </ul>
            )}
            {!cropLoading && cropSuggestions?.length === 0 && (
              <p className="mt-2 text-xs text-slate-400">{t('mapsPage.noCrops') || 'Suggestions abhi nahi mil paye.'}</p>
            )}
            <Link to="/crop-recommendation" className="mt-3 inline-flex items-center gap-2 text-xs font-bold text-emerald-600 hover:text-emerald-700 transition-colors">{t('mapsPage.fullRecommendation') || 'Poori recommendation dekhein →'} <ArrowRight size={14} /></Link>
          </div>
        </motion.div>
      </motion.div>

      <motion.p
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
        className="flex items-center gap-2 text-xs text-slate-500"
      >
        <MapPin size={14} />
        {coords.source === 'gps'
          ? (t('mapsPage.dragHint'))
          : (t('mapsPage.notExactLocation') || 'Ye exact GPS location nahi hai (browser ne location allow nahi kiya) — pin ko haath se drag karke sahi jagah pe rakhein, ya location permission allow karein.')}
      </motion.p>
    </div>
  );
}
