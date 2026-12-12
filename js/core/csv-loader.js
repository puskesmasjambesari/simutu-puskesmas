import { APP_CONFIG } from '../../config/app.config.js';
import { store } from './store.js';

const CSV_FILES = {
  klaster: 'ref_mapping_klaster_ilp.csv',
  standar: 'ref_standar_akreditasi.csv',
  indikator: 'ref_kamus_indikator.csv',
  icra: 'ref_icra_ppi.csv',
  risiko: 'ref_instrumen_risiko.csv',
  auditSkmKp: 'ref_instrumen_audit_skm_kp.csv'
};

const memCache = new Map();

export function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  const cleanText = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];
    const next = cleanText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n') {
      row.push(field.trim());
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length || row.length) {
    row.push(field.trim());
    rows.push(row);
  }

  const nonEmpty = rows.filter(r => r.some(cell => cell !== ''));
  if (nonEmpty.length < 2) return [];
  const headers = nonEmpty[0];
  return nonEmpty.slice(1).map(r => {
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = r[idx] !== undefined ? r[idx] : ''; });
    return obj;
  });
}

export async function loadAllReferenceCSVs(version = APP_CONFIG.DEFAULT_CSV_VERSION) {
  if (memCache.has(version)) {
    const cached = memCache.get(version);
    store.set({ csvVersion: version, csvData: cached });
    return cached;
  }

  const entries = await Promise.all(
    Object.entries(CSV_FILES).map(async ([key, filename]) => {
      try {
        const res = await fetch(`${APP_CONFIG.DATA_BASE_PATH}/${version}/${filename}`);
        if (!res.ok) return [key, []];
        return [key, parseCSV(await res.text())];
      } catch (_) {
        return [key, []];
      }
    })
  );

  const bundle = Object.fromEntries(entries);
  memCache.set(version, bundle);
  store.set({ csvVersion: version, csvData: bundle });
  return bundle;
}
