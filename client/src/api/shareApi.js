import { apiRequest } from './client.js';

export const shareApi = {
  create(payload) {
    return apiRequest('/share', { method: 'POST', body: payload });
  },
  list() {
    return apiRequest('/share');
  },
  revoke(id) {
    return apiRequest(`/share/${id}`, { method: 'DELETE' });
  },
  getPublic(token) {
    return apiRequest(`/share/public/${encodeURIComponent(token)}`);
  },
  getPublicStreamUrl(token, download = false) {
    const qs = download ? '?download=1' : '';
    return `/api/share/public/${encodeURIComponent(token)}/stream${qs}`;
  },
};
