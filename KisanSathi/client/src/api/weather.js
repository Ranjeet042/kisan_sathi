import api from './client.js';

export const getCurrentWeather = (lat, lon) =>
  api.get('/weather/current', { params: { lat, lon } }).then((r) => r.data.current);

export const getForecast = (lat, lon) =>
  api.get('/weather/forecast', { params: { lat, lon } }).then((r) => r.data.forecast);
