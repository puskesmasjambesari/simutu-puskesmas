import { APP_CONFIG } from '../../config/app.config.js';
import { authGuard } from './auth-guard.js';
import { store, showToast } from './store.js';

// Penanda waktu tulis terakhir agar bacaan 60 detik berikutnya otomatis bypass Edge Cache
let lastWriteAt = 0;

function isFreshNeeded(explicitFresh = false) {
  return explicitFresh || (Date.now() - lastWriteAt < 60000);
}

async function request(path, { method = 'GET', body = null, useIkpToken = false, publicRoute = false } = {}) {
  store.set({ syncStatus: 'busy' });
  const headers = { 'Content-Type': 'application/json' };

  if (!publicRoute) {
    const jwt = authGuard.getToken();
    if (jwt) headers['Authorization'] = `Bearer ${jwt}`;
  }
  if (useIkpToken) {
    const ikpTok = authGuard.getIkpToken();
    if (ikpTok) headers['X-IKP-Token'] = ikpTok;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), APP_CONFIG.REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(`${APP_CONFIG.WORKER_BASE_URL}${path}`, {
      method,
      headers,
      signal: controller.signal,
      body: body ? JSON.stringify(body) : null
    });

    const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));

    if (res.status === 401 && !publicRoute && !useIkpToken) {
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
    const msg = err.name === 'AbortError'
      ? 'Permintaan timeout (koneksi/server lambat).'
      : 'Gagal terhubung ke server gateway.';
    return { ok: false, error: msg };
  } finally {
    clearTimeout(timer);
  }
}

export const apiClient = {
  // Login (Publik) & Pelaporan IKP / Budaya KP (Wajib Login Karyawan, Tetap Anonim di DB)
  login: (nip, pin) => request('/api/auth/login', { method: 'POST', body: { nip, pin }, publicRoute: true }),
  submitAnonymousIkp: (payload) => request('/api/ikp/report-anonymous', { method: 'POST', body: payload, publicRoute: false }),
  submitAnonymousBudaya: (payload) => request('/api/ikp/budaya-anonymous', { method: 'POST', body: payload, publicRoute: false }),
  unlockIkp: (pin) => request('/api/auth/ikp-unlock', { method: 'POST', body: { pin } }),

  // Registry & Modul Mutu Umum (otomatis fresh=1 selama 60 detik pasca POST)
  getRegistry: (fresh = false) =>
    request(`/api/registry${isFreshNeeded(fresh) ? '?fresh=1' : ''}`),
  getModul: (modul, year = store.get('activeYear'), period = 'all', fresh = false) =>
    request(`/api/modul/${modul}?year=${encodeURIComponent(year)}&period=${encodeURIComponent(period)}${isFreshNeeded(fresh) ? '&fresh=1' : ''}`),
  saveModul: (modul, record, year = store.get('activeYear')) =>
    request(`/api/modul/${modul}`, { method: 'POST', body: { year, record } }),

  // Gerbang Ketua Tim Mutu (Validasi Indikator & Verifikasi Capaian)
  validateIndicator: (payload) => request('/api/gate/validate-indicator', { method: 'POST', body: payload }),
  verifyEntry: (payload) => request('/api/gate/verify-entry', { method: 'POST', body: payload }),

  // Report Studio, Upload Drive, AI & Admin
  getReportBundle: (period, year = store.get('activeYear'), fresh = false) =>
    request(`/api/report-bundle?year=${encodeURIComponent(year)}&period=${encodeURIComponent(period)}${isFreshNeeded(fresh) ? '&fresh=1' : ''}`),
  uploadEvidence: (payload) => request('/api/upload-evidence', { method: 'POST', body: payload }),
  generateAI: (payload) => request('/api/ai/generate', { method: 'POST', body: payload }),
  lockPeriod: (payload) => request('/api/admin/period-lock', { method: 'POST', body: payload }),
  runRollover: (payload) => request('/api/admin/rollover', { method: 'POST', body: payload }),

  // Modul Privat IKP (Wajib X-IKP-Token)
  listPrivateIkp: (year = store.get('activeYear')) =>
    request(`/api/ikp/private/list?year=${encodeURIComponent(year)}`, { useIkpToken: true }),
  updatePrivateIkp: (payload) =>
    request('/api/ikp/private/update', { method: 'POST', body: payload, useIkpToken: true }),
  publishIkpAggregate: (payload) =>
    request('/api/ikp/private/publish-aggregate', { method: 'POST', body: payload, useIkpToken: true })
};
