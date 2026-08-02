import api from './client.js';

export const getSoilHistory = () => api.get('/soil/history').then((r) => r.data);
