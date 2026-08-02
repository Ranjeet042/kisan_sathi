// Farm profile API — matches server/src/routes/farms.routes.js
// (one farm per user, embedded on the User document).
import api from './client.js';

export const getMyFarm = () => api.get('/farms/me').then((r) => r.data.farm);
export const updateMyFarm = (payload) => api.put('/farms/me', payload).then((r) => r.data.farm);
export const getYieldHistory = () => api.get('/farms/me/yield-history').then((r) => r.data.items);
export const deleteYieldEstimate = (id) => api.delete(`/farms/me/yield-history/${id}`).then((r) => r.data);