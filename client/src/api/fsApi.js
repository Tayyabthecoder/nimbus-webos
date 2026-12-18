import { apiRequest } from './client.js';

export const fsApi = {
  getTree() {
    return apiRequest('/fs/tree');
  },
  getStats() {
    return apiRequest('/fs/stats');
  },
  createNode(payload) {
    return apiRequest('/fs/node', { method: 'POST', body: payload });
  },
  updateNode(id, payload) {
    return apiRequest(`/fs/node/${id}`, { method: 'PATCH', body: payload });
  },
  copyNode(id, targetParentId) {
    return apiRequest(`/fs/node/${id}/copy`, {
      method: 'POST',
      body: { targetParentId },
    });
  },
  deletePermanent(id) {
    return apiRequest(`/fs/node/${id}`, { method: 'DELETE' });
  },
  emptyTrash() {
    return apiRequest('/fs/trash', { method: 'DELETE' });
  },
};
