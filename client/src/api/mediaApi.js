import { apiRequest, getStoredToken } from './client.js';

export const mediaApi = {
  upload(file, parentId = null) {
    const formData = new FormData();
    formData.append('file', file);
    if (parentId) {
      formData.append('parentId', parentId);
    }
    return apiRequest('/media/upload', {
      method: 'POST',
      body: formData,
    });
  },
  getStreamUrl(gridFsId) {
    const token = getStoredToken();
    const qs = token ? `?token=${encodeURIComponent(token)}` : '';
    return `/api/media/${gridFsId}${qs}`;
  },
  getStats() {
    return apiRequest('/media/stats');
  },
};
