import api from './client.js';

export const sendMessage = (payload) => api.post('/chat', payload).then((r) => r.data);
export const listSessions = (params) => api.get('/chat/history', { params }).then((r) => r.data);
export const getSession = (id) => api.get(`/chat/sessions/${id}`).then((r) => r.data.chat);
export const deleteSession = (id) => api.delete(`/chat/sessions/${id}`).then((r) => r.data);
