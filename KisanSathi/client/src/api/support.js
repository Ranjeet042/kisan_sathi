import api from './client.js';

export const createTicket = (payload) => api.post('/support', payload).then((r) => r.data);

export const getMyTickets = (params) => api.get('/support', { params }).then((r) => r.data);

export const getTicketById = (id) => api.get(`/support/${id}`).then((r) => r.data);

export const updateTicket = (id, payload) => api.patch(`/support/${id}`, payload).then((r) => r.data);

// Admin functions
export const getAllTickets = (params) => api.get('/support/admin/all', { params }).then((r) => r.data);

export const adminUpdateTicket = (id, payload) => api.patch(`/support/admin/${id}`, payload).then((r) => r.data);
