import { apiClient } from '../core/api-client.js';
import { snapshotCache } from '../core/snapshot-cache.js';
import { store, showToast } from '../core/store.js';

export function openRtlDrawer(options = {}) {
  const {
    existing = null,
    source_modul = 'INM',
    source_ref_id = '',
    kode_klaster_ilp = 'K1',
    periode_asal = store.get('activePeriod'),
    masalah_ringkas = '',
    context_angka = {},
    kode_ep = '',
    onSaved = null
  } = options;

  const root = document.getElementById('drawer-root');
  if (!root) return;

  const isRO = store.isReadOnlyYear();
  const disAttr = isRO ? 'disabled' : '';

  const rec = existing || {
    id_rtl: '',
    source_modul: source_modul,
    source_ref_id: source_ref_id,
    kode_klaster_ilp: kode_klaster_ilp,
    periode_asal: periode_asal,
    periode_target_tl: nextPeriod(periode_asal),
    masalah_ringkas: masalah_ringkas,
    akar_masalah: '',
    rencana_tl: '',
    pj_tl: (store.get('user') && store.get('user').nama_lengkap) || '',
    indikator_keberhasilan: '',
    realisasi_tl: '',
    status_tl: 'OPEN',
    bukti_tl_drive_ref: '',
    ai_draft_json: ''
  };

  const titleText = rec.id_rtl ? 'Perbarui Analisis, RTL & TL' : 'Buat Analisis & RTL Baru';

  let invalidBanner = '';
  if (rec.status_verifikasi === 'TIDAK_VALID') {
    invalidBanner =
      '<div class="alert alert-danger" style="margin-bottom:12px">' +
      '<strong>Masukan Ketua Mutu (Revisi ke-' + escapeHtml(rec.revisi_ke || 0) + '):</strong><br/>' +
      escapeHtml(rec.catatan_verifikasi_ketua || '-') +
      '</div>';
  }

  const periodeOpts = ['TW1', 'TW2', 'TW3', 'TW4', 'TAHUN_DEPAN'].map(function (p) {
    const sel = rec.periode_target_tl === p ? ' selected' : '';
    return '<option value="' + p + '"' + sel + '>' + p + '</option>';
  }).join('');

  const statusOpts = ['OPEN', 'IN_PROGRESS', 'CLOSED', 'CARRIED_OVER'].map(function (st) {
    const sel = rec.status_tl === st ? ' selected' : '';
    return '<option value="' + st + '"' + sel + '>' + st + '</option>';
  }).join('');

  root.innerHTML = [
    '<div class="drawer-box">',
    '  <div class="card-header">',
    '    <div>',
    '      <h3>' + titleText + '</h3>',
    '      <small style="color:var(--text-muted)">' + escapeHtml(rec.source_modul) + ' · Ref: ' + escapeHtml(rec.source_ref_id || '-') + ' · Klaster ' + escapeHtml(rec.kode_klaster_ilp) + '</small>',
    '    </div>',
    '    <button type="button" id="rtl-close" class="btn btn-outline btn-xs">Tutup</button>',
    '  </div>',
    invalidBanner,
    '  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:8px;flex-wrap:wrap">',
    '    <span class="badge badge-info">AI Mengisi Seluruh Kolom Analisis &amp; RTL</span>',
    '    <button type="button" id="btn-rtl-ai" class="btn btn-accent btn-sm" ' + disAttr + '>✨ Bantu Isi Semua Kolom (AI Gemini)</button>',
    '  </div>',
    '  <form id="rtl-form" class="form-stack">',
    '    <div class="form-grid-2">',
    '      <div class="form-group">',
    '        <label>Periode Asal</label>',
    '        <input type="text" name="periode_asal" value="' + escapeHtml(rec.periode_asal) + '" readonly />',
    '      </div>',
    '      <div class="form-group">',
    '        <label>Target Periode TL</label>',
    '        <select name="periode_target_tl" ' + disAttr + '>' + periodeOpts + '</select>',
    '      </div>',
    '    </div>',
    '    <div class="form-group">',
    '      <label>Ringkasan Masalah / Kesenjangan</label>',
    '      <textarea id="rtl-masalah" name="masalah_ringkas" rows="2" required placeholder="Klik ✨ AI atau ketik ringkasan masalah..." ' + disAttr + '>' + escapeHtml(rec.masalah_ringkas) + '</textarea>',
    '    </div>',
    '    <div class="form-group">',
    '      <label>Analisis Akar Masalah (5 Whys / Fishbone)</label>',
    '      <textarea id="rtl-akar" name="akar_masalah" rows="3" required ' + disAttr + '>' + escapeHtml(rec.akar_masalah) + '</textarea>',
    '    </div>',
    '    <div class="form-group">',
    '      <label>Rencana Tindak Lanjut (RTL)</label>',
    '      <textarea id="rtl-rencana" name="rencana_tl" rows="3" required ' + disAttr + '>' + escapeHtml(rec.rencana_tl) + '</textarea>',
    '    </div>',
    '    <div class="form-grid-2">',
    '      <div class="form-group">',
    '        <label>Penanggung Jawab TL</label>',
    '        <input type="text" name="pj_tl" value="' + escapeHtml(rec.pj_tl) + '" required ' + disAttr + ' />',
    '      </div>',
    '      <div class="form-group">',
    '        <label>Status Tindak Lanjut</label>',
    '        <select name="status_tl" ' + disAttr + '>' + statusOpts + '</select>',
    '      </div>',
    '    </div>',
    '    <div class="form-group">',
    '      <label>Indikator Keberhasilan Perbaikan</label>',
    '      <input id="rtl-indikator" type="text" name="indikator_keberhasilan" value="' + escapeHtml(rec.indikator_keberhasilan) + '" required ' + disAttr + ' />',
    '    </div>',
    '    <div class="form-group">',
    '      <label>Realisasi Tindak Lanjut (TL) &amp; Evaluasi</label>',
    '      <textarea id="rtl-realisasi" name="realisasi_tl" rows="2" placeholder="Diisi saat TL berjalan/selesai..." ' + disAttr + '>' + escapeHtml(rec.realisasi_tl) + '</textarea>',
    '    </div>',
    '    <div class="form-group">',
    '      <label>Tautan Bukti TL Google Drive (Opsional)</label>',
    '      <input type="url" name="bukti_tl_drive_ref" value="' + escapeHtml(rec.bukti_tl_drive_ref) + '" placeholder="https://drive.google.com/..." ' + disAttr + ' />',
    '    </div>',
    '    <input type="hidden" id="rtl-ai-json" name="ai_draft_json" value="' + escapeHtml(rec.ai_draft_json || '') + '" />',
    '    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:6px">',
    '      <button type="button" id="rtl-cancel" class="btn btn-outline">Batal</button>',
    '      <button type="submit" id="rtl-save" class="btn btn-primary" ' + disAttr + '>💾 Simpan &amp; Ajukan Verifikasi Ketua Mutu</button>',
    '    </div>',
    '  </form>',
    '</div>'
  ].join('\n');

  root.classList.remove('hidden');
  const close = function () {
    root.classList.add('hidden');
    root.innerHTML = '';
  };
  root.onclick = function (e) { if (e.target === root) close(); };
  document.getElementById('rtl-close').onclick = close;
  document.getElementById('rtl-cancel').onclick = close;

  // Bantuan AI Gemini — mengisi seluruh kolom termasuk Ringkasan Masalah & Realisasi TL
  document.getElementById('btn-rtl-ai').onclick = async function () {
    const btn = document.getElementById('btn-rtl-ai');
    btn.disabled = true;
    btn.textContent = 'AI sedang menyusun seluruh kolom...';

    const allStandar = (store.get('csvData') && store.get('csvData').standar) || [];
    const standarCsv = allStandar.filter(function (s) {
      return !kode_ep || kode_ep.includes(s.kode_ep) || String(s.modul_terkait || '').includes(rec.source_modul);
    }).slice(0, 5);

    const masalahAwal = document.getElementById('rtl-masalah').value.trim();

    const res = await apiClient.generateAI({
      task_type: 'rtl_draft',
      context_data: {
        modul: rec.source_modul,
        klaster: rec.kode_klaster_ilp,
        periode: rec.periode_asal,
        catatan_masalah_awal: masalahAwal || ('Kesenjangan mutu pada modul ' + rec.source_modul + ' klaster ' + rec.kode_klaster_ilp + ' periode ' + rec.periode_asal),
        angka_terverifikasi: context_angka,
        instruksi: 'Isi seluruh kolom secara lengkap: masalah_ringkas, akar_masalah, rencana_tl, indikator_keberhasilan, dan realisasi_tl.'
      },
      csv_regulasi: standarCsv
    });

    btn.disabled = false;
    btn.textContent = '✨ Bantu Isi Semua Kolom (AI Gemini)';

    if (!res.ok) {
      showToast(res.error || 'AI tidak dapat dihubungi.', 'err');
      return;
    }

    const d = res.data || {};
    if (d.masalah_ringkas) document.getElementById('rtl-masalah').value = d.masalah_ringkas;
    if (d.akar_masalah) document.getElementById('rtl-akar').value = d.akar_masalah;
    if (d.rencana_tl) document.getElementById('rtl-rencana').value = d.rencana_tl;
    if (d.indikator_keberhasilan) document.getElementById('rtl-indikator').value = d.indikator_keberhasilan;
    if (d.realisasi_tl && !document.getElementById('rtl-realisasi').value.trim()) {
      document.getElementById('rtl-realisasi').value = d.realisasi_tl;
    }
    document.getElementById('rtl-ai-json').value = JSON.stringify({ provider: res.provider, ...d });
    showToast('Seluruh kolom analisis & RTL diisi oleh AI (' + res.provider + ').', 'ok');
  };

  // Simpan ke T_Analisis_RTL_TL & langsung patch Snapshot Cache
  document.getElementById('rtl-form').onsubmit = async function (e) {
    e.preventDefault();
    const saveBtn = document.getElementById('rtl-save');
    saveBtn.disabled = true;
    saveBtn.textContent = 'Menyimpan...';

    const fd = Object.fromEntries(new FormData(e.target).entries());
    const payloadRecord = {
      ...rec,
      ...fd,
      source_modul: rec.source_modul,
      source_ref_id: rec.source_ref_id,
      kode_klaster_ilp: rec.kode_klaster_ilp
    };

    const res = await apiClient.saveModul('rtl', payloadRecord);
    saveBtn.disabled = false;
    saveBtn.textContent = '💾 Simpan & Ajukan Verifikasi Ketua Mutu';

    if (!res.ok) {
      showToast(res.error || 'Gagal menyimpan RTL.', 'err');
      return;
    }

    snapshotCache.patchRecord('rtl', res.record);
    showToast('Analisis & RTL tersimpan dan langsung diperbarui.', 'ok');
    close();
    if (typeof onSaved === 'function') onSaved(res.record);
  };
}

function nextPeriod(p) {
  const map = { TW1: 'TW2', TW2: 'TW3', TW3: 'TW4', TW4: 'TAHUN_DEPAN' };
  return map[p] || 'TW2';
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, function (m) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
  });
}
