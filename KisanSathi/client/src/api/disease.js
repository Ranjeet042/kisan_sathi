// client/src/api/disease.js
import api from './client.js';

export const diagnoseBySymptoms = (payload) => api.post('/disease/diagnose', payload).then((r) => r.data);

export const diagnoseByImage = (formData) =>
  api.post('/disease/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 45000,
  }).then((r) => r.data);

export const getDiseaseHistory = () => api.get('/disease/history').then((r) => r.data.reports);