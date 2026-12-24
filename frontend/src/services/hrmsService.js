import api, { triggerBlobDownload } from './api';

const getFilenameFromHeader = (disposition, fallback) => {
  if (!disposition) return fallback;
  const match = disposition.match(/filename="?([^"]+)"?/i);
  return match ? match[1] : fallback;
};

export const authService = {
  login: (identifier, password, portal) =>
    api.post('/auth/login', { identifier, password, portal }).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  changePassword: (currentPassword, newPassword) =>
    api.put('/auth/change-password', { currentPassword, newPassword }).then((r) => r.data),
};

export const dashboardService = {
  getMDDashboard: (date, shop) => api.get('/dashboard/md', { params: { date, shop } }).then((r) => r.data),
  getShops: (date) => api.get('/dashboard/shops', { params: { date } }).then((r) => r.data),
  getEmployeeDashboard: () => api.get('/dashboard/employee').then((r) => r.data),
};

export const employeeService = {
  getAll: (params) => api.get('/employees', { params }).then((r) => r.data),
  getById: (id) => api.get(`/employees/${id}`).then((r) => r.data),
  create: (payload) => api.post('/employees', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/employees/${id}`, payload).then((r) => r.data),
  toggleStatus: (id) => api.patch(`/employees/${id}/toggle-status`).then((r) => r.data),
  resetPassword: (id, newPassword) =>
    api.patch(`/employees/${id}/reset-password`, { newPassword }).then((r) => r.data),
  remove: (id, permanent = false) =>
    api.delete(`/employees/${id}`, { params: { permanent } }).then((r) => r.data),
};

export const attendanceService = {
  getToday: () => api.get('/attendance/today').then((r) => r.data),
  getMy: (params) => api.get('/attendance/my', { params }).then((r) => r.data),
  checkIn: (payload = {}) => api.post('/attendance/check-in', payload).then((r) => r.data),
  checkOut: (payload = {}) => api.post('/attendance/check-out', payload).then((r) => r.data),
  getAll: (params) => api.get('/attendance', { params }).then((r) => r.data),
  markByMD: (payload) => api.post('/attendance/mark', payload).then((r) => r.data),
};

export const taskService = {
  getAll: (params) => api.get('/tasks', { params }).then((r) => r.data),
  create: (payload) => api.post('/tasks', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/tasks/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/tasks/${id}`).then((r) => r.data),
};

export const reportService = {
  submitDaily: (formData) =>
    api
      .post('/reports/submit', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data),
  getMy: (params) => api.get('/reports/my', { params }).then((r) => r.data),
  getAll: (params) => api.get('/reports/all', { params }).then((r) => r.data),
  getById: (id) => api.get(`/reports/${id}`).then((r) => r.data),
  getNotSubmitted: (date, shop) => api.get('/reports/not-submitted', { params: { date, shop } }).then((r) => r.data),
  addManagerRemarks: (id, managerRemarks) =>
    api.patch(`/reports/${id}/remarks`, { managerRemarks }).then((r) => r.data),
  preview: (params) => api.get('/reports/preview', { params }).then((r) => r.data),
  downloadPDF: async (params) => {
    const res = await api.get('/reports/export/pdf', { params, responseType: 'blob' });
    const filename = getFilenameFromHeader(
      res.headers['content-disposition'],
      `GopiTech_${params.reportType || 'report'}.pdf`
    );
    triggerBlobDownload(new Blob([res.data], { type: 'application/pdf' }), filename);
  },
  exportExcel: async (params) => {
    const res = await api.get('/reports/export/excel', { params, responseType: 'blob' });
    const filename = getFilenameFromHeader(
      res.headers['content-disposition'],
      `GopiTech_${params.reportType || 'report'}.xlsx`
    );
    triggerBlobDownload(
      new Blob([res.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      filename
    );
  },
  downloadAttachment: async (reportId, filename, originalName) => {
    const res = await api.get(`/reports/${reportId}/attachments/${encodeURIComponent(filename)}`, {
      responseType: 'blob',
    });
    triggerBlobDownload(new Blob([res.data]), originalName || filename);
  },
};

export const requestService = {
  create: (payload) => api.post('/requests', payload).then((r) => r.data),
  getMy: () => api.get('/requests/my').then((r) => r.data),
  getAll: (params) => api.get('/requests', { params }).then((r) => r.data),
  respond: (id, payload) => api.patch(`/requests/${id}/respond`, payload).then((r) => r.data),
};
