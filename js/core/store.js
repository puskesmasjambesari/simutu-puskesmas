const SESSION_TOKEN_KEY = 'simutu_v3_jwt';
const SESSION_USER_KEY = 'simutu_v3_user';

const state = {
  user: null,
  years: [],
  configMap: {},
  usersDirectory: [],
  activeYear: String(new Date().getFullYear()),
  activeYearRecord: null,
  activePeriod: 'TW' + Math.ceil((new Date().getMonth() + 1) / 3),
  csvVersion: 'v2026',
  csvData: {},
  syncStatus: 'online' // 'online' | 'busy' | 'error'
};

const listeners = new Map();

export const store = {
  get(key) {
    return key ? state[key] : Object.assign({}, state);
  },
  set(partial) {
    const changed = [];
    Object.keys(partial).forEach(function (k) {
      if (state[k] !== partial[k]) {
        state[k] = partial[k];
        changed.push(k);
      }
    });
    changed.forEach(function (k) {
      const set = listeners.get(k);
      if (set) set.forEach(function (fn) { fn(state[k], state); });
    });
    const wild = listeners.get('*');
    if (wild) wild.forEach(function (fn) { fn(state, changed); });
  },
  subscribe(key, fn) {
    if (!listeners.has(key)) listeners.set(key, new Set());
    listeners.get(key).add(fn);
    return function () {
      const set = listeners.get(key);
      if (set) set.delete(fn);
    };
  },
  saveSession(token, user) {
    sessionStorage.setItem(SESSION_TOKEN_KEY, token);
    sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
    this.set({ user: user });
  },
  getToken() {
    return sessionStorage.getItem(SESSION_TOKEN_KEY) || '';
  },
  restoreSession() {
    const token = this.getToken();
    const raw = sessionStorage.getItem(SESSION_USER_KEY);
    if (!token || !raw) return null;
    try {
      const seg = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const payload = JSON.parse(atob(seg));
      if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
        this.clearSession();
        return null;
      }
      const user = JSON.parse(raw);
      this.set({ user: user });
      return user;
    } catch (_) {
      this.clearSession();
      return null;
    }
  },
  clearSession() {
    sessionStorage.removeItem(SESSION_TOKEN_KEY);
    sessionStorage.removeItem(SESSION_USER_KEY);
    this.set({ user: null });
  },
  isReadOnlyYear() {
    return Boolean(state.activeYearRecord && state.activeYearRecord.status_tahun !== 'ACTIVE');
  }
};

export function showToast(message, type = 'ok', durationMs = 3400) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(function () { el.remove(); }, durationMs);
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, function (m) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
  });
}
