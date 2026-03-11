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
  submitForApproval: (id) => request(`/changes/${id}/submit`, { method: 'POST' }),
  cancelChange: (id) => request(`/changes/${id}/cancel`, { method: 'POST' }),

  // Systems
  getSystems: () => request('/systems'),
  createSystem: (body) => request('/systems', { method: 'POST', body: JSON.stringify(body) }),
  updateSystem: (id, body) => request(`/systems/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteSystem: (id) => request(`/systems/${id}`, { method: 'DELETE' }),

  // Dashboard
  getDashboard: () => request('/dashboard'),
};
