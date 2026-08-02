import api from './client.js';

export const recommendCrops = (payload) => api.post('/recommendations/recommend', payload).then((r) => r.data);
export const predictYield = (payload) => api.post('/recommendations/predict', payload).then((r) => r.data);
