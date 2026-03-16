const BASE = '/api';

async function request(path, options = {}) {
  const token = localStorage.getItem('token');
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const api = {
  // Auth
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  getMe: () => request('/auth/me'),

  // Changes
  createChange: (body) => request('/changes', { method: 'POST', body: JSON.stringify(body) }),
  getChanges: (params) => request(`/changes${params ? '?' + new URLSearchParams(params) : ''}`),
  getChange: (id) => request(`/changes/${id}`),
  updateChange: (id, body) => request(`/changes/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  evaluate: (id) => request(`/changes/${id}/evaluate`, { method: 'POST' }),
  submitFollowUp: (id, answers) => request(`/changes/${id}/followup`, { method: 'POST', body: JSON.stringify({ answers }) }),
  submitForApproval: (id, body = {}) => request(`/changes/${id}/submit`, { method: 'POST', body: JSON.stringify(body) }),
  approveChange: (id, body = {}) => request(`/changes/${id}/approve`, { method: 'POST', body: JSON.stringify(body) }),
  rejectChange: (id, body) => request(`/changes/${id}/reject`, { method: 'POST', body: JSON.stringify(body) }),
  resubmitChange: (id) => request(`/changes/${id}/resubmit`, { method: 'POST' }),
  cabReviewChange: (id, body = {}) => request(`/changes/${id}/cab-review`, { method: 'POST', body: JSON.stringify(body) }),
  getPendingApprovals: () => request('/changes/pending-approvals'),
  getPendingCabReviews: () => request('/changes/pending-cab-review'),
  cancelChange: (id) => request(`/changes/${id}/cancel`, { method: 'POST' }),
  deleteChange: (id) => request(`/changes/${id}`, { method: 'DELETE' }),
  bulkDeleteChanges: (ids) => request('/changes/bulk-delete', { method: 'POST', body: JSON.stringify({ ids }) }),
  purgeChanges: (days) => request('/changes/purge', { method: 'POST', body: JSON.stringify({ days }) }),
  getTags: () => request('/changes/meta/tags'),

  // Systems
  getSystems: () => request('/systems'),
  createSystem: (body) => request('/systems', { method: 'POST', body: JSON.stringify(body) }),
  updateSystem: (id, body) => request(`/systems/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteSystem: (id) => request(`/systems/${id}`, { method: 'DELETE' }),

  // Dashboard
  getDashboard: () => request('/dashboard'),
};
