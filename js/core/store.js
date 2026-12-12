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
    return key ? state[key] : { ...state };
  },
  set(partial) {
    const changedKeys = [];
    Object.entries(partial).forEach(([k, v]) => {
      if (state[k] !== v) {
        state[k] = v;
        changedKeys.push(k);
      }
    });
    changedKeys.forEach(k => {
      (listeners.get(k) || []).forEach(fn => fn(state[k], state));
    });
    (listeners.get('*') || []).forEach(fn => fn(state, changedKeys));
  },
  subscribe(key, fn) {
    if (!listeners.has(key)) listeners.set(key, new Set());
    listeners.get(key).add(fn);
    return () => listeners.get(key)?.delete(fn);
  },
  isReadOnlyYear() {
    return Boolean(state.activeYearRecord && state.activeYearRecord.status_tahun !== 'ACTIVE');
  }
};

export function showToast(message, type = 'ok', durationMs = 3600) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => el.remove(), durationMs);
}
