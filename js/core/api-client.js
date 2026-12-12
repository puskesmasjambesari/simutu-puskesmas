import { APP_CONFIG } from '../../config/app.config.js';
import { authGuard } from './auth-guard.js';
import { store, showToast } from './store.js';

let lastWriteAt = 0;
const needFresh = (explicit = false) => explicit || (Date.now() - lastWriteAt < 60000);

async function request(path, { method = 'GET', body = null, publicRoute = false } = {}) {
  store.set({ syncStatus: 'busy' });
  const headers = { 'Content-Type': 'application/json' };
  if (!publicRoute) {
    const jwt = authGuard.getToken();
    if (jwt) headers['Authorization'] = `Bearer ${jwt}`;
  }

  let fullUrl = `${APP_CONFIG.WORKER_BASE_URL}${path}`;
  if (method === 'GET') {
    const sep = fullUrl.includes('?') ? '&' : '?';
    fullUrl += `${sep}_t=${Date.now()}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), APP_CONFIG.REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(fullUrl, {
      method,
      headers,
      cache: 'no-store',
      signal: controller.signal,
      body: body ? JSON.stringify(body) : null
    });
    const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));

    if (res.status === 401 && !publicRoute) {
      authGuard.clearSession();
      showToast('Sesi berakhir. Silakan login kembali.', 'warn');
      window.location.reload();
      return { ok: false, error: 'Unauthorized' };
    }

    if (method === 'POST' && res.ok && data.ok) {
      lastWriteAt = Date.now();
    }
    store.set({ syncStatus: res.ok ? 'online' : 'error' });
    return data;
  } catch (err) {
    store.set({ syncStatus: 'error' });
    return {
      ok: false,
      error: err.name === 'AbortError' ? 'Permintaan timeout.' : 'Gagal terhubung ke server.'
    };
  } finally {
    clearTimeout(timer);
  }
}

export const apiClient = {
  // Autentikasi & Registry
  login: (nip, pin) => request('/api/auth/login', { method: 'POST', body: { nip, pin }, publicRoute: true }),
  getRegistry: (fresh = false) => request(`/api/registry${needFresh(fresh) ? '?fresh=1' : ''}`),

  // Single Snapshot & Modul CRUD / Batch
  getSnapshot: (year = store.get('activeYear'), fresh = false) =>
    request(`/api/snapshot?year=${encodeURIComponent(year)}${needFresh(fresh) ? '&fresh=1' : ''}`),
  getModul: (modul, year = store.get('activeYear'), period = 'all', fresh = false) =>
    request(`/api/modul/${modul}?year=${encodeURIComponent(year)}&period=${encodeURIComponent(period)}${needFresh(fresh) ? '&fresh=1' : ''}`),
  saveModul: (modul, record, year = store.get('activeYear')) =>
    request(`/api/modul/${modul}`, { method: 'POST', body: { year, record } }),
  saveBatch: (modul, records, year = store.get('activeYear')) =>
    request(`/api/modul/${modul}/batch`, { method: 'POST', body: { year, records } }),

  // Siklus Hidup Indikator (Edit / Selesai / Ganti)
  updateIndicatorLifecycle: (payload) => request('/api/indicator/lifecycle', { method: 'POST', body: payload }),

  // Gerbang Validasi & Verifikasi Ketua Mutu
  validateIndicator: (payload) => request('/api/gate/validate-indicator', { method: 'POST', body: payload }),
  verifyEntry: (payload) => request('/api/gate/verify-entry', { method: 'POST', body: payload }),

  // Manajemen User CRUD (Ketua Mutu / Super Admin)
  listUsers: () => request('/api/admin/users'),
  saveUser: (payload) => request('/api/admin/users/save', { method: 'POST', body: payload }),
  deleteUser: (user_key) => request('/api/admin/users/delete', { method: 'POST', body: { user_key } }),

  // Report Studio, Upload Drive, AI Universal, Period Lock, Rollover & Reset Super Admin
  getReportBundle: (period, year = store.get('activeYear'), fresh = false) =>
    request(`/api/report-bundle?year=${encodeURIComponent(year)}&period=${encodeURIComponent(period)}${needFresh(fresh) ? '&fresh=1' : ''}`),
  uploadEvidence: (payload) => request('/api/upload-evidence', { method: 'POST', body: payload }),
  generateAI: (payload) => request('/api/ai/generate', { method: 'POST', body: payload }),
  lockPeriod: (payload) => request('/api/admin/period-lock', { method: 'POST', body: payload }),
  runRollover: (payload) => request('/api/admin/rollover', { method: 'POST', body: payload }),
  resetData: (payload) => request('/api/admin/reset-data', { method: 'POST', body: payload })
};
