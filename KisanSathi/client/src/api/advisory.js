import api from './client.js';

export const getAdvisory = ({ lat, lon, cropSlug, language, question }) =>
  api.get('/advisory', { params: { lat, lon, cropSlug, language, question } }).then((r) => r.data);
