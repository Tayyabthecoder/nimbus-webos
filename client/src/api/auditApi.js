import { apiRequest } from './client.js';

export const auditApi = {
  list(limit = 50) {
    return apiRequest(`/audit?limit=${limit}`);
  },
};
