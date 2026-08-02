// Weather provider. Uses OpenWeatherMap when an API key is present, otherwise
// falls back to a deterministic synthetic forecast based on lat/lon + day-of-year
// so the rest of the app (alerts, advisories) still has data to render.

import axios from 'axios';
import { config } from '../config/env.js';
import { wrap } from './cache.service.js';
import { User } from '../models/User.js';
import { Notification } from '../models/Notification.js';

const FORECAST_TTL = 30 * 60; // 30 min

function deg2rad(d) { return (d * Math.PI) / 180; }

// Cheap, smooth pseudo-random in [-1, 1] from two coordinates + a seed.
function seedRand(lat, lon, seed) {
  const s = Math.sin(lat * 12.9898 + lon * 78.233 + seed * 2.345) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

function syntheticForecast(lat, lon) {
  const now = new Date();
  const list = [];
  for (let i = 0; i < 7 * 8; i += 1) {
    // 3-hourly slots, 7 days
    const dt = new Date(now.getTime() + i * 3 * 3600_000);
    const seed = Math.floor((i + dt.getDate()) / 3);
    const baseTemp = 26 + 6 * Math.sin(deg2rad(lat)) + 4 * Math.sin((dt.getDate() / 365) * 2 * Math.PI);
    const temp = baseTemp + seedRand(lat, lon, seed) * 3;
    const humidity = 55 + seedRand(lat, lon, seed + 7) * 25;
    const rain = Math.max(0, seedRand(lat, lon, seed + 13)) * 8;
    const wind = 2 + Math.abs(seedRand(lat, lon, seed + 21)) * 6;
    list.push({
      dt: Math.floor(dt.getTime() / 1000),
      temp: Number(temp.toFixed(1)),
      feels_like: Number((temp - wind * 0.3).toFixed(1)),
      humidity: Math.round(humidity),
      wind_kph: Number(wind.toFixed(1)),
      rain_mm: Number(rain.toFixed(1)),
      weather: rain > 2 ? 'rain' : temp > 36 ? 'hot' : temp < 6 ? 'cold' : 'clear',
    });
  }
  const cur = list[0];
  const sunrise = new Date(now); sunrise.setHours(6, 0, 0, 0);
  const sunset = new Date(now); sunset.setHours(18, 30, 0, 0);
  return {
    current: {
      tempC: cur.temp,
      feelsLikeC: cur.feels_like,
      humidity: cur.humidity,
      windKph: cur.wind_kph,
      condition: cur.weather,
      description: conditionLabel(cur.weather),
      place: null,
      sunrise: Math.floor(sunrise.getTime() / 1000),
      sunset: Math.floor(sunset.getTime() / 1000),
      aqi: null,
    },
    forecast: list,
  };
}

function conditionLabel(c) {
  switch (c) {
    case 'rain': return 'Rain expected';
    case 'hot': return 'Heatwave conditions';
    case 'cold': return 'Cold wave / frost risk';
    default: return 'Clear / mild';
  }
}

// OpenWeather's air-pollution endpoint returns a 1-5 AQI index; map it to
// the more farmer-recognisable 0-500-style US-AQI band label instead of a
// bare "3" nobody can interpret.
const AQI_LABEL = { 1: 'Good', 2: 'Fair', 3: 'Moderate', 4: 'Poor', 5: 'Very Poor' };
async function getAirQuality(lat, lon) {
  try {
    const { data } = await axios.get('https://api.openweathermap.org/data/2.5/air_pollution', {
      params: { lat, lon, appid: config.OPENWEATHER_API_KEY },
      timeout: 6000,
    });
    const idx = data?.list?.[0]?.main?.aqi;
    if (!idx) return null;
    return { index: idx, label: AQI_LABEL[idx] || 'Unknown' };
  } catch {
    return null; // best-effort only — never block the main weather response
  }
}

export async function getWeather(lat, lon) {
  if (!lat || !lon) {
    // Default to central India for synthetic calls.
    lat = 22.0; lon = 78.0;
  }
  if (!config.OPENWEATHER_API_KEY) {
    // eslint-disable-next-line no-console
    console.log(`[weather] no OPENWEATHER_API_KEY set — using SYNTHETIC data for ${lat},${lon}`);
    return syntheticForecast(lat, lon);
  }
  return wrap(`wx:${lat.toFixed(2)},${lon.toFixed(2)}`, FORECAST_TTL, async () => {
    try {
      const [cur, fc, aqi] = await Promise.all([
        axios.get(`${config.OPENWEATHER_BASE_URL}/weather`, {
          params: { lat, lon, appid: config.OPENWEATHER_API_KEY, units: 'metric' },
          timeout: 8000,
        }),
        axios.get(`${config.OPENWEATHER_BASE_URL}/forecast`, {
          params: { lat, lon, appid: config.OPENWEATHER_API_KEY, units: 'metric' },
          timeout: 8000,
        }),
        getAirQuality(lat, lon),
      ]);
      // eslint-disable-next-line no-console
      console.log(`[weather] REAL OpenWeatherMap data for ${lat},${lon}: ${cur.data?.name || 'unknown place'}, ${cur.data?.main?.temp}°C, ${cur.data?.weather?.[0]?.description}`);
      return {
        current: {
          tempC: cur.data?.main?.temp,
          feelsLikeC: cur.data?.main?.feels_like,
          humidity: cur.data?.main?.humidity,
          windKph: (cur.data?.wind?.speed || 0) * 3.6,
          condition: (cur.data?.weather?.[0]?.main || 'clear').toLowerCase(),
          description: cur.data?.weather?.[0]?.description,
          place: cur.data?.name || null,
          sunrise: cur.data?.sys?.sunrise || null,
          sunset: cur.data?.sys?.sunset || null,
          aqi,
        },
        forecast: (fc.data?.list || []).map((x) => ({
          dt: x.dt,
          temp: x.main?.temp,
          feels_like: x.main?.feels_like,
          humidity: x.main?.humidity,
          wind_kph: (x.wind?.speed || 0) * 3.6,
          rain_mm: x.rain?.['3h'] || 0,
          weather: (x.weather?.[0]?.main || 'clear').toLowerCase(),
        })),
      };
    } catch (err) {
      // eslint-disable-next-line no-console
      console.log(`[weather] OpenWeatherMap call FAILED (${err.message}) — falling back to SYNTHETIC data for ${lat},${lon}`);
      return syntheticForecast(lat, lon);
    }
  });
}

// Sweep all farmers with coordinates and push notifications for severe weather.
export async function runWeatherAlertSweep() {
  const users = await User.find({ 'farm.lat': { $exists: true, $ne: null } })
    .select('_id farm')
    .lean();
  for (const u of users) {
    try {
      const wx = await getWeather(u.farm.lat, u.farm.lon);
      const next24 = wx.forecast.slice(0, 8);
      const heavyRain = next24.some((p) => p.rain_mm >= 10);
      const heatwave = next24.some((p) => p.temp >= 40);
      const frost = next24.some((p) => p.temp <= 4);
      if (heavyRain) {
        await Notification.create({
          user: u._id,
          type: 'weather',
          severity: 'warning',
          title: 'Heavy rain expected in next 24h',
          body: 'Protect harvested crops and check field drainage.',
        });
      }
      if (heatwave) {
        await Notification.create({
          user: u._id,
          type: 'weather',
          severity: 'critical',
          title: 'Heatwave alert',
          body: 'Irrigate early morning/late evening; mulching recommended.',
        });
      }
      if (frost) {
        await Notification.create({
          user: u._id,
          type: 'weather',
          severity: 'warning',
          title: 'Frost alert',
          body: 'Cover sensitive seedlings and avoid irrigation at night.',
        });
      }
    } catch (err) {
      // One farmer's alert failing must not abort the sweep, but it must be visible.
      // eslint-disable-next-line no-console
      console.error(`[weather] alert sweep failed for user ${u._id}:`, err?.message || err);
    }
  }
}