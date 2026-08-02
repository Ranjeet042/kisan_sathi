import api from './client.js';

export const register = (payload) => api.post('/auth/register', payload).then((r) => r.data);
export const login = (payload) => api.post('/auth/login', payload).then((r) => r.data);
export const me = () => api.get('/auth/me').then((r) => r.data);
export const updateProfile = (payload) => api.patch('/auth/me', payload).then((r) => r.data);
export const changePassword = (payload) => api.post('/auth/change-password', payload).then((r) => r.data);
export const forgotPassword = (payload) => api.post('/auth/forgot-password', payload).then((r) => r.data);
export const resetPassword = (payload) => api.post('/auth/reset-password', payload).then((r) => r.data);
export const sendRegistrationOTP = (payload) => api.post('/auth/send-registration-otp', payload).then((r) => r.data);

// Google OAuth
export const getGoogleAuthUrl = () => `${import.meta.env.VITE_API_BASE_URL}/auth/google`;
