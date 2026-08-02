import api from './client.js';

export const geocode = (q) => api.get('/maps/geocode', { params: { q } }).then((r) => r.data.result);
