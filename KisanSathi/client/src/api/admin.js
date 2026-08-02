import api from './client.js';

export const getAdminStats = () => api.get('/admin/stats').then((r) => r.data);
export const listUsers = (params) => api.get('/admin/users', { params }).then((r) => r.data);
export const setUserActive = (id, isActive) => api.patch(`/admin/users/${id}/active`, { isActive }).then((r) => r.data.user);
export const getPendingTrainingImages = (params) => api.get('/admin/pending-training-images', { params }).then((r) => r.data);
export const updatePendingTrainingImage = (id, data) => api.patch(`/admin/pending-training-images/${id}`, data).then((r) => r.data.image);
export const retrainMLModel = () => api.post('/admin/ml/retrain').then((r) => r.data);
export const exportDataset = (params) => api.get('/admin/ml/export-dataset', { params }).then((r) => r.data);
export const getMLStatus = () => api.get('/admin/ml/status').then((r) => r.data);

// Disease Report Management
export const getDiseaseReports = (params) => api.get('/admin/disease-reports', { params }).then((r) => r.data);
export const getDiseaseReport = (id) => api.get(`/admin/disease-reports/${id}`).then((r) => r.data.report);
export const deleteDiseaseReport = (id) => api.delete(`/admin/disease-reports/${id}`).then((r) => r.data);
export const bulkDeleteDiseaseReports = (reportIds) => api.post('/admin/disease-reports/bulk-delete', { reportIds }).then((r) => r.data);
export const cleanupDiseaseReports = (criteria) => api.post('/admin/disease-reports/cleanup', criteria).then((r) => r.data);

// Marketplace Management
export const adminDeleteListing = (id) => api.delete(`/admin/marketplace/${id}`).then((r) => r.data);
