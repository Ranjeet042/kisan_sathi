import api from './client.js';

export const listListings = (params) => api.get('/marketplace', { params }).then((r) => r.data);
export const getMyListings = () => api.get('/marketplace/mine').then((r) => r.data.items);
export const getListing = (id) => api.get(`/marketplace/${id}`).then((r) => r.data.item);
export const createListing = (payload) =>
  // Don't set Content-Type manually — payload is FormData, and the browser
  // needs to auto-generate the multipart boundary. A manual header here
  // strips the boundary and breaks multer parsing server-side.
  api.post('/marketplace', payload).then((r) => r.data.item);
export const updateListing = (id, payload) => api.patch(`/marketplace/${id}`, payload).then((r) => r.data.item);
export const deleteListing = (id) => api.delete(`/marketplace/${id}`).then((r) => r.data);