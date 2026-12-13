import { APP_CONFIG } from '../../config/app.config.js';
import { apiClient } from './api-client.js';
import { store, showToast } from './store.js';

const PK_MAP = {
  penetapan: 'id_penetapan',
  capaian: 'id_capaian',
  risiko: 'id_risiko',
  icra: 'id_icra',
  icra_monitoring: 'id_mon',
  audit: 'id_audit',
  skm: 'id_skm',
  kp_program: 'id_kp_prog',
  rtl: 'id_rtl',
  rtm: 'id_rtm',
  report_drafts: 'id_draft',
  period_lock: 'periode_kode'
};

const cacheByYear = new Map(); // year -> { year, db_version, tables, config }
const subscribers = new Set();
let pollTimer = null;
let loadingPromise = null;

function notifySubscribers(reason) {
  subscribers.forEach(function (fn) {
    try { fn(reason); } catch (_) {}
  });
}

export const syncEngine = {
  subscribe(fn) {
    subscribers.add(fn);
    return function () { subscribers.delete(fn); };
  },

  async loadYear(year = store.get('activeYear'), force = false) {
    const y = String(year);
    if (!force && cacheByYear.has(y)) {
      return cacheByYear.get(y);
    }
    if (loadingPromise) return await loadingPromise;

    loadingPromise = apiClient.getSnapshot(y).then(function (res) {
      loadingPromise = null;
      if (res.ok && res.tables) {
        const snap = {
          year: y,
          db_version: String(res.db_version || Date.now()),
          tables: res.tables,
          config: res.config || []
        };
        cacheByYear.set(y, snap);
        if (res.config && res.config.length) {
          const cfgMap = {};
          res.config.forEach(function (c) { cfgMap[c.config_key] = c.nilai; });
          store.set({ configMap: cfgMap });
        }
        notifySubscribers('snapshot-loaded');
        return snap;
      }
      return cacheByYear.get(y) || { year: y, db_version: '0', tables: {}, config: [] };
    });

    return await loadingPromise;
  },

  /**
   * Cek stempel DB_VER ringan di server; hanya tarik snapshot jika memang ada perubahan baru
   */
  async checkRemoteUpdate(showNotice = false) {
    if (!store.get('user')) return false;
    const y = String(store.get('activeYear'));
    const local = cacheByYear.get(y);
    const res = await apiClient.checkVersion(y);
    if (!res.ok) return false;

    const remoteVer = String(res.db_version || '');
    if (!local || (remoteVer && remoteVer !== local.db_version)) {
      await this.loadYear(y, true);
      if (showNotice) showToast('Data baru dari database telah disinkronkan.', 'ok', 2200);
      return true;
    }
    return false;
  },

  startAutoSync() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(function () {
      if (document.visibilityState === 'visible') {
        syncEngine.checkRemoteUpdate(true);
      }
    }, APP_CONFIG.POLL_VERSION_INTERVAL_MS);

    window.addEventListener('focus', function () {
      syncEngine.checkRemoteUpdate(false);
    });
  },

  getTable(tableKey, year = store.get('activeYear')) {
    const snap = cacheByYear.get(String(year));
    return (snap && snap.tables && snap.tables[tableKey]) ? snap.tables[tableKey] : [];
  },

  getSnapshot(year = store.get('activeYear')) {
    return cacheByYear.get(String(year)) || { year: String(year), db_version: '0', tables: {}, config: [] };
  },

  applySavedRecord(tableKey, record, newDbVersion, year = store.get('activeYear')) {
    const y = String(year);
    const snap = cacheByYear.get(y);
    if (!snap || !record) return;
    if (!snap.tables[tableKey]) snap.tables[tableKey] = [];
    const list = snap.tables[tableKey];
    const pk = PK_MAP[tableKey];

    if (pk && record[pk] !== undefined) {
      const idx = list.findIndex(function (r) { return String(r[pk]) === String(record[pk]); });
      if (idx >= 0) list[idx] = Object.assign({}, list[idx], record);
      else list.push(record);
    } else {
      list.push(record);
    }

    if (newDbVersion) snap.db_version = String(newDbVersion);
    notifySubscribers('local-write:' + tableKey);
  },

  applySavedBatch(tableKey, records = [], newDbVersion, year = store.get('activeYear')) {
    records.forEach(function (r) {
      syncEngine.applySavedRecord(tableKey, r, null, year);
    });
    const snap = cacheByYear.get(String(year));
    if (snap && newDbVersion) snap.db_version = String(newDbVersion);
    notifySubscribers('local-batch:' + tableKey);
  },

  applyDeletedRecord(tableKey, recordId, newDbVersion, year = store.get('activeYear')) {
    const snap = cacheByYear.get(String(year));
    if (!snap || !snap.tables[tableKey]) return;
    const pk = PK_MAP[tableKey];
    if (!pk) return;
    snap.tables[tableKey] = snap.tables[tableKey].filter(function (r) {
      return String(r[pk]) !== String(recordId);
    });
    if (newDbVersion) snap.db_version = String(newDbVersion);
    notifySubscribers('local-delete:' + tableKey);
  },

  clearYear(year = store.get('activeYear')) {
    cacheByYear.delete(String(year));
  }
};
