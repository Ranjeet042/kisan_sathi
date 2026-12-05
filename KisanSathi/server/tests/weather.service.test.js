// Unit tests for the weather provider: synthetic fallback, OpenWeatherMap
// mapping, error fallback, and the alert sweep. axios and the two Mongoose
// models are mocked, so nothing here needs network or MongoDB.

import { test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';

import { getWeather, runWeatherAlertSweep } from '../src/services/weather.service.js';
import { config } from '../src/config/env.js';
import { _cache } from '../src/services/cache.service.js';
import { User } from '../src/models/User.js';
import { Notification } from '../src/models/Notification.js';

const ORIGINAL_KEY = config.OPENWEATHER_API_KEY;

beforeEach(() => {
  mock.restoreAll();
  _cache.flushAll();
  config.OPENWEATHER_API_KEY = ORIGINAL_KEY;
});

// --- synthetic fallback -----------------------------------------------------

test('returns a synthetic 7-day forecast when no API key is configured', async () => {
  config.OPENWEATHER_API_KEY = '';
  const wx = await getWeather(26.85, 80.95);

  assert.equal(wx.forecast.length, 7 * 8);
  assert.equal(typeof wx.current.tempC, 'number');
  assert.equal(typeof wx.current.humidity, 'number');
  assert.equal(wx.current.place, null);
  assert.ok(['rain', 'hot', 'cold', 'clear'].includes(wx.current.condition));
  assert.ok(wx.current.sunset > wx.current.sunrise);
  for (const slot of wx.forecast) {
    assert.ok(slot.rain_mm >= 0);
    assert.ok(slot.wind_kph >= 0);
  }
});

test('synthetic forecast is deterministic for the same coordinates', async () => {
  config.OPENWEATHER_API_KEY = '';
  const a = await getWeather(19.07, 72.87);
  const b = await getWeather(19.07, 72.87);
  assert.deepEqual(a.forecast.map((s) => s.temp), b.forecast.map((s) => s.temp));
});

test('falls back to central India when coordinates are missing', async () => {
  config.OPENWEATHER_API_KEY = '';
  const wx = await getWeather(undefined, undefined);
  assert.equal(wx.forecast.length, 7 * 8);
});

// --- OpenWeatherMap path ----------------------------------------------------

function mockOpenWeather({ current, forecast, aqi = 2 }) {
  mock.method(axios, 'get', async (url) => {
    if (url.includes('air_pollution')) return { data: { list: [{ main: { aqi } }] } };
    if (url.endsWith('/weather')) return { data: current };
    if (url.endsWith('/forecast')) return { data: { list: forecast } };
    throw new Error(`unexpected url ${url}`);
  });
}

test('maps an OpenWeatherMap response into the app weather shape', async () => {
  config.OPENWEATHER_API_KEY = 'test-key';
  mockOpenWeather({
    current: {
      name: 'Lucknow',
      main: { temp: 31.4, feels_like: 33.2, humidity: 64 },
      wind: { speed: 5 },
      weather: [{ main: 'Clouds', description: 'broken clouds' }],
      sys: { sunrise: 1000, sunset: 2000 },
    },
    forecast: [
      { dt: 1, main: { temp: 30, feels_like: 32, humidity: 60 }, wind: { speed: 2 }, rain: { '3h': 1.5 }, weather: [{ main: 'Rain' }] },
      { dt: 2, main: { temp: 28, feels_like: 29, humidity: 70 }, wind: {}, weather: [] },
    ],
  });

  const wx = await getWeather(26.85, 80.95);

  assert.equal(wx.current.tempC, 31.4);
  assert.equal(wx.current.place, 'Lucknow');
  assert.equal(wx.current.condition, 'clouds');
  assert.equal(wx.current.description, 'broken clouds');
  assert.equal(wx.current.windKph, 18); // 5 m/s -> 18 kph
  assert.deepEqual(wx.current.aqi, { index: 2, label: 'Fair' });
  assert.equal(wx.forecast.length, 2);
  assert.equal(wx.forecast[0].rain_mm, 1.5);
  assert.equal(wx.forecast[0].weather, 'rain');
  // Missing wind/rain/weather in a slot must not blow up the mapping.
  assert.equal(wx.forecast[1].rain_mm, 0);
  assert.equal(wx.forecast[1].wind_kph, 0);
  assert.equal(wx.forecast[1].weather, 'clear');
});

test('a repeat call for the same coordinates is served from cache', async () => {
  config.OPENWEATHER_API_KEY = 'test-key';
  mockOpenWeather({
    current: { main: { temp: 20 }, weather: [{ main: 'Clear' }] },
    forecast: [],
  });

  await getWeather(12.97, 77.59);
  const callsAfterFirst = axios.get.mock.callCount();
  await getWeather(12.97, 77.59);
  assert.equal(axios.get.mock.callCount(), callsAfterFirst);
});

test('air-quality failure degrades to aqi: null without failing the request', async () => {
  config.OPENWEATHER_API_KEY = 'test-key';
  mock.method(axios, 'get', async (url) => {
    if (url.includes('air_pollution')) throw new Error('aqi down');
    if (url.endsWith('/weather')) return { data: { main: { temp: 25 }, weather: [{ main: 'Clear' }] } };
    return { data: { list: [] } };
  });

  const wx = await getWeather(22.57, 88.36);
  assert.equal(wx.current.aqi, null);
  assert.equal(wx.current.tempC, 25);
});

test('falls back to synthetic data when the provider call fails', async () => {
  config.OPENWEATHER_API_KEY = 'test-key';
  mock.method(axios, 'get', async () => { throw new Error('provider down'); });

  const wx = await getWeather(23.03, 72.58);
  assert.equal(wx.forecast.length, 7 * 8);
  assert.equal(wx.current.place, null);
});

// --- alert sweep ------------------------------------------------------------

function mockUsers(users) {
  mock.method(User, 'find', () => ({ select: () => ({ lean: async () => users }) }));
}

function mockForecast(slots) {
  config.OPENWEATHER_API_KEY = 'test-key';
  mock.method(axios, 'get', async (url) => {
    if (url.includes('air_pollution')) return { data: { list: [] } };
    if (url.endsWith('/weather')) return { data: { main: { temp: slots[0].main.temp }, weather: [{ main: 'Clear' }] } };
    return { data: { list: slots } };
  });
}

const slot = (temp, rain3h = 0) => ({ dt: 1, main: { temp, humidity: 50 }, wind: { speed: 1 }, rain: { '3h': rain3h }, weather: [{ main: 'Clear' }] });

test('heavy rain in the next 24h notifies the farmer', async () => {
  mockUsers([{ _id: 'u1', farm: { lat: 25.1, lon: 82.1 } }]);
  mockForecast([slot(28, 12), slot(28)]);
  const created = [];
  mock.method(Notification, 'create', async (doc) => { created.push(doc); });

  await runWeatherAlertSweep();

  assert.equal(created.length, 1);
  assert.equal(created[0].user, 'u1');
  assert.equal(created[0].type, 'weather');
  assert.equal(created[0].severity, 'warning');
  assert.match(created[0].title, /Heavy rain/);
});

test('heatwave and frost raise their own alerts', async () => {
  mockUsers([{ _id: 'u1', farm: { lat: 25.2, lon: 82.2 } }]);
  mockForecast([slot(41), slot(3)]);
  const created = [];
  mock.method(Notification, 'create', async (doc) => { created.push(doc); });

  await runWeatherAlertSweep();

  const titles = created.map((c) => c.title);
  assert.ok(titles.some((t) => /Heatwave/.test(t)));
  assert.ok(titles.some((t) => /Frost/.test(t)));
  assert.equal(created.find((c) => /Heatwave/.test(c.title)).severity, 'critical');
});

test('mild weather creates no notifications', async () => {
  mockUsers([{ _id: 'u1', farm: { lat: 25.3, lon: 82.3 } }]);
  mockForecast([slot(27, 1), slot(26)]);
  const created = [];
  mock.method(Notification, 'create', async (doc) => { created.push(doc); });

  await runWeatherAlertSweep();

  assert.equal(created.length, 0);
});

test('one failing farmer does not abort the sweep', async () => {
  mockUsers([
    { _id: 'u1', farm: { lat: 25.4, lon: 82.4 } },
    { _id: 'u2', farm: { lat: 25.5, lon: 82.5 } },
  ]);
  mockForecast([slot(42), slot(42)]);
  const created = [];
  mock.method(Notification, 'create', async (doc) => {
    if (doc.user === 'u1') throw new Error('write failed');
    created.push(doc);
  });

  await runWeatherAlertSweep();

  assert.equal(created.length, 1);
  assert.equal(created[0].user, 'u2');
});
