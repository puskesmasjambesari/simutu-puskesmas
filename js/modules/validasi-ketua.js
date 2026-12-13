import { apiClient } from '../core/api-client.js';
import { syncEngine } from '../core/sync-engine.js';
import { showToast, escapeHtml } from '../core/store.js';

const VERIFY_SOURCES = [
  { key: 'capaian', sheet: 'T_Capaian_Bulanan', pk: 'id_capaian', label: 'Capaian Indikator' },
  { key: 'risiko', sheet: 'T_Risiko_MFK_K3_MR', pk: 'id_risiko', label: 'HVA / HRA / MR' },
  { key: 'icra', sheet: 'T_ICRA_PPI', pk: 'id_icra', label: 'ICRA PPI' },
  { key: 'audit', sheet: 'T_Audit_Internal_PPI', pk: 'id_audit', label: 'Audit Internal / PPI' },
  { key: 'skm', sheet: 'T_SKM_Rekap', pk: 'id_skm', label: 'SKM 9 Unsur' },
  { key: 'kp_program', sheet: 'T_KP_Program', pk: 'id_kp_prog', label: 'KP (7 Std/7 Lgk/Budaya/IKP)' },
  { key: 'rtl', sheet: 'T_Analisis_RTL_TL', pk: 'id_rtl', label: 'Analisis & RTL/TL' }
];

let hostEl = null;
let tab = 'g1';
let filterG2 = 'ALL';

function renderValidasi(ctx) {
  if (!hostEl) return;
  const contentHtml = tab === 'g1' ? buildGate1Html(ctx) : buildGate2Html(ctx);

  hostEl.innerHTML = [
    '<div class="module-sticky-toolbar">',
    '  <div><h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Gerbang Validasi &amp; Verifikasi Ketua Mutu (' + ctx.year + ')</h2>',
    '  <small style="color:var(--text-muted)">Status berubah seketika di layar &amp; langsung tersimpan permanen ke Spreadsheet</small></div>',
    '  <div style="display:flex;gap:6px;flex-wrap:wrap">',
    '    <button type="button" id="vk-t1" class="btn btn-sm ' + (tab === 'g1' ? 'btn-primary' : 'btn-outline') + '">Gerbang 1: Validasi Indikator</button>',
    '    <button type="button" id="vk-t2" class="btn btn-sm ' + (tab === 'g2' ? 'btn-primary' : 'btn-outline') + '">Gerbang 2: Verifikasi Capaian</button>',
    '  </div>',
    '</div>',
    contentHtml
  ].join('\n');

  document.getElementById('vk-t1').onclick = () => { tab = 'g1'; renderValidasi(ctx); };
  document.getElementById('vk-t2').onclick = () => { tab = 'g2'; renderValidasi(ctx); };
  if (tab === 'g1') bindGate1Events(ctx);
  else bindGate2Events(ctx);
}

function buildGate1Html(ctx) {
  const list = syncEngine.getTable('penetapan', ctx.year)
    .filter(p => String(p.perlu_validasi).toUpperCase() === 'YA');
  if (!list.length) {
    return '<div class="card"><div class="alert alert-info">Tidak ada indikator bertanda <b>Perlu Validasi = YA</b>. Secara default indikator langsung aktif tanpa validasi, kecuali indikator baru/penting/perubahan regulasi.</div></div>';
  }
  const dis = ctx.isReadOnly ? 'disabled' : '';
  const rowsHtml = list.map((p, i) => {
    const cls = p.status_validasi_awal === 'VALID_AKTIF' ? 'badge-ok' : p.status_validasi_awal === 'DITOLAK_REVISI' ? 'badge-danger' : 'badge-warn';
    return '<tr data-idx="' + i + '">' +
      '<td><span class="badge badge-inm">' + escapeHtml(p.modul) + '</span><br/><small>' + escapeHtml(p.unit_tim || p.kode_klaster_ilp) + '</small></td>' +
      '<td><strong>' + escapeHtml(p.judul_indikator) + '</strong><br/><small>' + escapeHtml(p.alasan_validasi || '-') + '</small></td>' +
      '<td><span class="badge ' + cls + '">' + escapeHtml(p.status_validasi_awal) + '</span></td>' +
      '<td><input type="number" class="g1-pct" min="0" max="100" value="' + escapeHtml(p.nilai_kesesuaian_validasi || 100) + '" style="width:76px;margin-bottom:4px" ' + dis + ' /><textarea class="g1-note" rows="2" placeholder="Catatan validasi..." ' + dis + '>' + escapeHtml(p.catatan_validasi_ketua || '') + '</textarea></td>' +
      '<td style="display:flex;flex-direction:column;gap:5px"><button type="button" class="btn btn-success btn-xs g1-ok" ' + dis + '>✓ Sahkan</button><button type="button" class="btn btn-danger btn-xs g1-no" ' + dis + '>✗ Tolak</button></td></tr>';
  }).join('');

  return '<div class="card"><div class="card-header"><h3>Indikator Memerlukan Validasi Awal (' + list.length + ')</h3></div>' +
    '<div class="table-wrap"><table class="data-table"><thead><tr><th>Modul/Unit</th><th>Indikator</th><th>Status</th><th>% Cocok &amp; Catatan</th><th>Keputusan</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div></div>';
}

function bindGate1Events(ctx) {
  const list = syncEngine.getTable('penetapan', ctx.year).filter(p => String(p.perlu_validasi).toUpperCase() === 'YA');
  hostEl.querySelectorAll('tbody tr').forEach(tr => {
    const item = list[Number(tr.dataset.idx)];
    const send = async (status, btn) => {
      const pct = tr.querySelector('.g1-pct').value;
      const note = tr.querySelector('.g1-note').value.trim();
      if (status === 'DITOLAK_REVISI' && note.length < 5) return showToast('Isi catatan revisi minimal 5 karakter.', 'warn');
      btn.disabled = true; btn.textContent = '...';
      const r = await apiClient.validateIndicator({ year: ctx.year, id_penetapan: item.id_penetapan, status_validasi_awal: status, nilai_kesesuaian_validasi: pct, catatan_ketua: note });
      if (!r.ok) { btn.disabled = false; return showToast(r.error || 'Gagal.', 'err'); }
      syncEngine.applySavedRecord('penetapan', r.record, r.db_version, ctx.year);
      showToast('Status validasi langsung berubah menjadi ' + status + '.', 'ok');
      renderValidasi(ctx);
    };
    tr.querySelector('.g1-ok').onclick = (e) => send('VALID_AKTIF', e.currentTarget);
    tr.querySelector('.g1-no').onclick = (e) => send('DITOLAK_REVISI', e.currentTarget);
  });
}

function collectQueue(year) {
  const q = [];
  VERIFY_SOURCES.forEach(src => {
    syncEngine.getTable(src.key, year).forEach(row => {
      q.push({
        key: src.key, sheet: src.sheet, label: src.label, id: row[src.pk], raw: row,
        unit: row.unit_tim || row.kode_klaster_ilp || '-',
        ringkas: summarize(src.sheet, row),
        status: row.status_verifikasi || 'MENUNGGU_VERIFIKASI',
        rev: row.revisi_ke || 0,
        catatan: row.catatan_verifikasi_ketua || '',
        by: row.updated_by || '-'
      });
    });
  });
  const ord = { MENUNGGU_VERIFIKASI: 0, TIDAK_VALID: 1, VALID: 2 };
  return q.sort((a, b) => (ord[a.status] ?? 9) - (ord[b.status] ?? 9));
}

function buildGate2Html(ctx) {
  const all = collectQueue(ctx.year);
  const shown = filterG2 === 'ALL' ? all : all.filter(x => x.status === filterG2);
  const dis = ctx.isReadOnly ? 'disabled' : '';

  const fltBtns = ['ALL', 'MENUNGGU_VERIFIKASI', 'TIDAK_VALID', 'VALID'].map(f => {
    const cnt = f === 'ALL' ? all.length : all.filter(x => x.status === f).length;
    return '<button type="button" class="btn btn-xs ' + (filterG2 === f ? 'btn-primary' : 'btn-outline') + ' g2-flt" data-f="' + f + '">' + f + ' (' + cnt + ')</button>';
  }).join('');

  const rowsHtml = shown.length === 0
    ? '<tr><td colspan="6" style="color:var(--text-muted)">Tidak ada antrean pada filter ini.</td></tr>'
    : shown.map((q, i) => {
        const cls = q.status === 'VALID' ? 'badge-ok' : q.status === 'TIDAK_VALID' ? 'badge-danger' : 'badge-warn';
        return '<tr data-i="' + i + '">' +
          '<td><span class="badge badge-info">' + escapeHtml(q.label) + '</span><br/><small>' + escapeHtml(q.unit) + ' · ' + escapeHtml(q.id) + '</small></td>' +
          '<td>' + escapeHtml(q.ringkas) + '</td>' +
          '<td><small>' + escapeHtml(q.by) + '<br/>Rev-' + q.rev + '</small></td>' +
          '<td><span class="badge ' + cls + '">' + escapeHtml(q.status) + '</span></td>' +
          '<td><textarea class="g2-note" rows="2" placeholder="Masukan bila Tidak Valid..." ' + dis + '>' + escapeHtml(q.catatan) + '</textarea></td>' +
          '<td style="display:flex;flex-direction:column;gap:5px"><button type="button" class="btn btn-success btn-xs g2-ok" ' + dis + '>✓ Valid</button><button type="button" class="btn btn-danger btn-xs g2-no" ' + dis + '>✗ Tidak Valid</button></td></tr>';
      }).join('');

  return '<div class="card"><div class="card-header"><h3>Kotak Masuk Verifikasi Capaian &amp; Laporan</h3><div style="display:flex;gap:5px;flex-wrap:wrap">' + fltBtns + '</div></div>' +
    '<div class="table-wrap"><table class="data-table"><thead><tr><th>Modul &amp; Unit</th><th>Ringkasan</th><th>Penginput</th><th>Status</th><th>Masukan Ketua</th><th>Aksi</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div></div>';
}

function bindGate2Events(ctx) {
  const all = collectQueue(ctx.year);
  const shown = filterG2 === 'ALL' ? all : all.filter(x => x.status === filterG2);

  hostEl.querySelectorAll('.g2-flt').forEach(b => {
    b.onclick = () => { filterG2 = b.dataset.f; renderValidasi(ctx); };
  });

  hostEl.querySelectorAll('tbody tr').forEach(tr => {
    const q = shown[Number(tr.dataset.i)];
    if (!q) return;
    const send = async (status, btn) => {
      const note = tr.querySelector('.g2-note').value.trim();
      if (status === 'TIDAK_VALID' && note.length < 5) return showToast('Wajib isi masukan minimal 5 karakter.', 'warn');
      btn.disabled = true; btn.textContent = '...';
      const r = await apiClient.verifyEntry({ year: ctx.year, sheet_target: q.sheet, record_id: q.id, status_verifikasi: status, catatan_ketua: note });
      if (!r.ok) { btn.disabled = false; return showToast(r.error || 'Gagal.', 'err'); }
      syncEngine.applySavedRecord(q.key, r.record, r.db_version, ctx.year);
      showToast(q.id + ' diverifikasi: ' + status + '.', 'ok');
      renderValidasi(ctx);
    };
    tr.querySelector('.g2-ok').onclick = (e) => send('VALID', e.currentTarget);
    tr.querySelector('.g2-no').onclick = (e) => send('TIDAK_VALID', e.currentTarget);
  });
}

function summarize(sheet, r) {
  if (sheet === 'T_Capaian_Bulanan') return '[' + r.modul + ' Bln ' + r.bulan + '] ' + r.numerator + '/' + r.denominator + ' = ' + r.nilai_capaian + ' (' + r.status_target + ')';
  if (sheet === 'T_Risiko_MFK_K3_MR') return '[' + r.modul + '] ' + r.deskripsi_risiko + ' (Skor ' + r.skor_total + ' / ' + r.grading + ')';
  if (sheet === 'T_ICRA_PPI') return '[ICRA ' + r.jenis_icra + '] ' + r.judul_atau_proyek;
  if (sheet === 'T_Audit_Internal_PPI') return '[' + r.modul + ' ' + r.periode_tw + '] ' + r.kategori_temuan + ': ' + r.kondisi_fakta;
  if (sheet === 'T_SKM_Rekap') return '[SKM ' + r.periode + '] IKM ' + r.nilai_ikm + ' (Mutu ' + r.mutu_pelayanan + ')';
  if (sheet === 'T_KP_Program') return '[' + r.komponen + ' ' + r.periode_tw + '] ' + (r.judul_item || r.kode_item_csv) + ' — ' + r.status_implementasi;
  if (sheet === 'T_Analisis_RTL_TL') return '[RTL ' + r.source_modul + '] ' + r.masalah_ringkas + ' (' + r.status_tl + ')';
  return '-';
}

export default {
  id: 'validasi-ketua',
  async mount(container, ctx) {
    hostEl = container;
    await syncEngine.loadYear(ctx.year, false);
    renderValidasi(ctx);
  },
  onSync(ctx) { renderValidasi(ctx); },
  unmount() { hostEl = null; }
};
