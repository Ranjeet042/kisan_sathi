import api from './client.js';

export const listLanguages = () => api.get('/ai/languages').then((r) => r.data.languages);
export const detectLanguage = (text) => api.post('/ai/detect', { text }).then((r) => r.data);
export const translateText = (text, target) => api.post('/ai/translate', { text, target }).then((r) => r.data.translation);
