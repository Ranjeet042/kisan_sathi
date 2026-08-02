import api from './client.js';

export const listCrops = (params) => api.get('/crops', { params }).then((r) => r.data.items);
export const getCrop = (slug, lang) => api.get(`/crops/${slug}`, { params: { lang } }).then((r) => r.data.item);
