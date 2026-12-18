import { apiRequest } from './client.js';

export const settingsApi = {
  get() {
    return apiRequest('/settings');
  },
  update(payload) {
    return apiRequest('/settings', { method: 'PATCH', body: payload });
  },
};
