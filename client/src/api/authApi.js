import { apiRequest } from './client.js';

export const authApi = {
  register(payload) {
    return apiRequest('/auth/register', { method: 'POST', body: payload });
  },
  login(payload) {
    return apiRequest('/auth/login', { method: 'POST', body: payload });
  },
  guest() {
    return apiRequest('/auth/guest', { method: 'POST' });
  },
  me() {
    return apiRequest('/auth/me');
  },
};
