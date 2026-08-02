import api from './client.js';

export const listSchemes = (params) => api.get('/schemes', { params }).then((r) => r.data);
export const getScheme = (slug) => api.get(`/schemes/${slug}`).then((r) => r.data.item);
export const checkEligibility = (payload) => api.post('/schemes/eligibility', payload).then((r) => r.data);
export const askAboutSchemes = (payload) => api.post('/schemes/ask', payload).then((r) => r.data);
