import api from './api';

export const authApi = {
  async register({ name, email, password }) {
    const { data } = await api.post('/api/auth/register', { name, email, password });
    return data; // { access_token, token_type, user }
  },
  async login({ email, password }) {
    // Backend expects OAuth2PasswordRequestForm: username + password
    const body = new URLSearchParams();
    body.append('username', email.trim().toLowerCase());
    body.append('password', password);
    const { data } = await api.post('/api/auth/login', body.toString(), {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });
    return data;
  },
  async me() {
    const { data } = await api.get('/api/users/me');
    return data;
  },
  async updateMe(payload) {
    const { data } = await api.patch('/api/auth/me', payload);
    return data;
  },
  async notifications() {
    const { data } = await api.get('/api/auth/notifications');
    return data;
  },
  async readAllNotifications() {
    const { data } = await api.post('/api/auth/notifications/read-all');
    return data;
  },
};

export const groupsApi = {
  async list() { const { data } = await api.get('/api/groups'); return data; },
  async get(id) { const { data } = await api.get(`/api/groups/${id}`); return data; },
  async create(payload) { const { data } = await api.post('/api/groups', payload); return data; },
  async update(id, payload) { const { data } = await api.patch(`/api/groups/${id}`, payload); return data; },
  async remove(id) { const { data } = await api.delete(`/api/groups/${id}`); return data; },
  async join(invite_code) { const { data } = await api.post('/api/groups/join', { invite_code }); return data; },
  async addMember(groupId, email) { const { data } = await api.post(`/api/groups/${groupId}/members`, { email, role: 'member' }); return data; },
  async removeMember(groupId, userId) { const { data } = await api.delete(`/api/groups/${groupId}/members/${userId}`); return data; },
  async activity(groupId) { const { data } = await api.get(`/api/groups/${groupId}/activity`); return data; },
};

export const expensesApi = {
  async list(groupId, params = {}) { const { data } = await api.get(`/api/groups/${groupId}/expenses`, { params }); return data; },
  async create(payload) { const { data } = await api.post('/api/expenses', payload); return data; },
  async update(id, payload) { const { data } = await api.put(`/api/expenses/${id}`, payload); return data; },
  async remove(id) { const { data } = await api.delete(`/api/expenses/${id}`); return data; },
};

export const receiptsApi = {
  async scan({ groupId, uri, name, type }) {
    const form = new FormData();
    form.append('group_id', String(groupId));
    form.append('file', { uri, name: name || 'receipt.jpg', type: type || 'image/jpeg' });
    const { data } = await api.post('/api/receipts/scan', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    });
    return data;
  },
};

export const settlementsApi = {
  async list(groupId) { const { data } = await api.get(`/api/groups/${groupId}/settlements`); return data; },
  async balances(groupId) { const { data } = await api.get(`/api/groups/${groupId}/balances`); return data; },
  async create(payload) { const { data } = await api.post('/api/settlements', payload); return data; },
  async remove(id) { const { data } = await api.delete(`/api/settlements/${id}`); return data; },
};

export const reportsApi = {
  async summary(groupId) { const { data } = await api.get(`/api/groups/${groupId}/reports/summary`); return data; },
  async byGroup(groupId, format = 'json') { const { data } = await api.get(`/api/reports/${groupId}`, { params: { format } }); return data; },
};
