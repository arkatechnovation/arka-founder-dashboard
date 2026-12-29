import { api } from './http';
export const enquiriesService = {
  list: (params) => api.get('/enquiries', params),
  get: (id) => api.get(`/enquiries/${id}`),
  create: (data) => api.post('/enquiries', data),
  bulkAssign: (ids, assigneeId) => api.post('/enquiries/bulk-assign', { ids, assigneeId }),
  // The public intake endpoint authenticates CRM previews with the dashboard session.
  submitPreview: (websiteId, payload, signal) => api.request('POST', '/public/enquiries', {
    body: { ...payload, previewWebsiteId: websiteId },
    signal,
  }),
};
