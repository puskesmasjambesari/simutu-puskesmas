import { apiClient } from './api-client.js';
import { store } from './store.js';

const memByYear = new Map(); // year -> { tables, config, loadedAt }
const inFlight = new Map();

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

export const snapshotCache = {
  /**
   * Memuat seluruh data tahun aktif dalam 1x panggilan; berikutnya 0 ms dari RAM browser
   */
  async load(year = store.get('activeYear'), forceFresh = false) {
    const y = String(year);
    if (!forceFresh && memByYear.has(y)) {
      return memByYear.get(y);
    }
    if (!forceFresh && inFlight.has(y)) {
      return await inFlight.get(y);
    }

    const p = apiClient.getSnapshot(y, forceFresh).then(res => {
      inFlight.delete(y);
      if (res.ok && res.tables) {
        const snap = { year: y, tables: res.tables, config: res.config || [], loadedAt: Date.now() };
        memByYear.set(y, snap);
        return snap;
      }
      return memByYear.get(y) || { year: y, tables: {}, config: [], loadedAt: 0 };
    });

    inFlight.set(y, p);
    return await p;
  },

  getTable(tableKey, year = store.get('activeYear')) {
    return memByYear.get(String(year))?.tables?.[tableKey] || [];
  },

  /**
   * Memperbarui 1 baris langsung di memori browser segera setelah POST berhasil (tanpa menunggu GAS/KV!)
   */
  patchRecord(tableKey, record, year = store.get('activeYear')) {
    const y = String(year);
    const snap = memByYear.get(y);
    if (!snap || !record) return;
    if (!snap.tables[tableKey]) snap.tables[tableKey] = [];
    const list = snap.tables[tableKey];
    const pk = PK_MAP[tableKey];
    if (!pk || record[pk] === undefined) {
      list.push(record);
      return;
    }
    const idx = list.findIndex(r => String(r[pk]) === String(record[pk]));
    if (idx >= 0) list[idx] = { ...list[idx], ...record };
    else list.push(record);
  },

  patchMany(tableKey, records = [], year = store.get('activeYear')) {
    records.forEach(r => this.patchRecord(tableKey, r, year));
  },

  invalidate(year = store.get('activeYear')) {
    memByYear.delete(String(year));
  }
};
