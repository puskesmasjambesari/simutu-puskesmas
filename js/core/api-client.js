import { APP_CONFIG } from '../../config/app.config.js';
import { store, showToast } from './store.js';

async function request(path, options = {}) {
  const method = options.method || 'GET';
  const body = options.body || null;
  const publicRoute = Boolean(options.publicRoute);
  const silent = Boolean(options.silent);

  if (!silent) store.set({ syncStatus: 'busy' });

  const headers = { 'Content-Type': 'application/json' };
  if (!publicRoute) {
    const jwt = store.getToken();
    if (jwt) headers['Authorization'] = 'Bearer ' + jwt;
  }

  let fullUrl = APP_CONFIG.WORKER_BASE_URL + path;
  if (method === 'GET') {
    const sep = fullUrl.includes('?') ? '&' : '?';
    fullUrl += sep + '_t=' + Date.now();
  }

  const controller = new AbortController();
  const timer = setTimeout(function () { controller.abort(); }, APP_CONFIG.REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(fullUrl, {
      method: method,
      headers: headers,
      cache: 'no-store',
      signal: controller.signal,
      body: body ? JSON.stringify(body) : null
    });

    const data = await res.json().catch(function () {
      return { ok: false, error: 'HTTP ' + res.status };
    });

    if (res.status === 401 && !publicRoute) {
      store.clearSession();
      showToast('Sesi berakhir. Silakan login kembali.', 'warn');
      window.location.reload();
      return { ok: false, error: 'Unauthorized' };
    }

    if (!silent) store.set({ syncStatus: res.ok ? 'online' : 'error' });
    return data;
  } catch (err) {
    if (!silent) store.set({ syncStatus: 'error' });
    return {
      ok: false,
      error: err.name === 'AbortError' ? 'Permintaan timeout.' : 'Gagal terhubung ke server.'
    };
  } finally {
    clearTimeout(timer);
  }
}

export const apiClient = {
  login: (nip, pin) => request('/api/auth/login', { method: 'POST', body: { nip, pin }, publicRoute: true }),
  checkVersion: (year) => request('/api/version?year=' + encodeURIComponent(year), { silent: true }),
  getRegistry: () => request('/api/registry'),
  getSnapshot: (year) => request('/api/snapshot?year=' + encodeURIComponent(year)),

  saveRecord: (resource, record, year = store.get('activeYear')) =>
    request('/api/data/' + resource + '/save', { method: 'POST', body: { year, record } }),
  saveBatch: (resource, records, year = store.get('activeYear')) =>
    request('/api/data/' + resource + '/batch', { method: 'POST', body: { year, records } }),
  deleteRecord: (resource, record_id, year = store.get('activeYear')) =>
    request('/api/data/' + resource + '/delete', { method: 'POST', body: { year, record_id } }),

  updateIndicatorLifecycle: (payload) => request('/api/indicator/lifecycle', { method: 'POST', body: payload }),
  validateIndicator: (payload) => request('/api/gate/validate-indicator', { method: 'POST', body: payload }),
  verifyEntry: (payload) => request('/api/gate/verify-entry', { method: 'POST', body: payload }),

  listUsers: () => request('/api/admin/users'),
  saveUser: (payload) => request('/api/admin/users/save', { method: 'POST', body: payload }),
  deleteUser: (user_key) => request('/api/admin/users/delete', { method: 'POST', body: { user_key } }),

  lockPeriod: (payload) => request('/api/admin/period-lock', { method: 'POST', body: payload }),
  runRollover: (payload) => request('/api/admin/rollover', { method: 'POST', body: payload }),
  resetData: (payload) => request('/api/admin/reset-data', { method: 'POST', body: payload }),
  uploadEvidence: (payload) => request('/api/upload-evidence', { method: 'POST', body: payload }),
  generateAI: (payload) => request('/api/ai/generate', { method: 'POST', body: payload })
};
