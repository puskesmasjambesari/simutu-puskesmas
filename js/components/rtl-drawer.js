import { apiClient } from '../core/api-client.js';
import { syncEngine } from '../core/sync-engine.js';
import { store, showToast, escapeHtml } from '../core/store.js';

export function openRtlDrawer(options = {}) {
  const root = document.getElementById('drawer-root');
  if (!root) return;

  const user = store.get('user') || {};
  const isRO = store.isReadOnlyYear() || user.role === 'KAPUS';
  const dis = isRO ? 'disabled' : '';
  const pAsal = options.periode_asal || store.get('activePeriod');

  const rec = options.existing || {
    id_rtl: '',
    source_modul: options.source_modul || 'INM',
    unit_tim: options.unit_tim || user.unit_tim || 'ALL',
    source_ref_id: options.source_ref_id || '',
    kode_klaster_ilp: options.kode_klaster_ilp || 'K1',
    periode_asal: pAsal,
    periode_target_tl: ({ TW1: 'TW2', TW2: 'TW3', TW3: 'TW4', TW4: 'TAHUN_DEPAN' })[pAsal] || 'TW2',
    masalah_ringkas: options.masalah_ringkas || '',
    akar_masalah: '',
    rencana_tl: '',
    pj_tl: user.nama_lengkap || '',
    indikator_keberhasilan: '',
    realisasi_tl: '',
    status_tl: 'OPEN',
    bukti_tl_drive_ref: '',
    ai_draft_json: ''
  };

  const pOpts = ['TW1', 'TW2', 'TW3', 'TW4', 'TAHUN_DEPAN'].map(function (p) {
    return '<option value="' + p + '"' + (rec.periode_target_tl === p ? ' selected' : '') + '>' + p + '</option>';
  }).join('');

  const sOpts = ['OPEN', 'IN_PROGRESS', 'CLOSED', 'CARRIED_OVER'].map(function (s) {
    return '<option value="' + s + '"' + (rec.status_tl === s ? ' selected' : '') + '>' + s + '</option>';
  }).join('');

  const revBox = rec.status_verifikasi === 'TIDAK_VALID'
    ? '<div class="alert alert-danger" style="margin-bottom:10px"><strong>Masukan Revisi Ketua Mutu:</strong> ' + escapeHtml(rec.catatan_verifikasi_ketua || '-') + '</div>'
    : '';

  root.innerHTML = [
    '<div class="drawer-box">',
    '  <div class="card-header">',
    '    <div><h3>' + (rec.id_rtl ? 'Perbarui Analisis, RTL &amp; TL' : 'Buat Analisis &amp; RTL Baru') + '</h3>',
    '    <small style="color:var(--text-muted)">' + escapeHtml(rec.source_modul) + ' · Unit: ' + escapeHtml(rec.unit_tim) + '</small></div>',
    '    <button type="button" id="rtl-close" class="btn btn-outline btn-xs">Tutup</button>',
    '  </div>',
    revBox,
    '  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap">',
    '    <span class="badge badge-info">AI Mengisi Seluruh Kolom</span>',
    '    <button type="button" id="btn-rtl-ai" class="btn btn-accent btn-sm" ' + dis + '>✨ Bantu Isi Semua Kolom (AI)</button>',
    '  </div>',
    '  <form id="rtl-form" class="form-stack">',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Periode Asal</label><input type="text" name="periode_asal" value="' + escapeHtml(rec.periode_asal) + '" readonly /></div>',
    '      <div class="form-group"><label>Target Periode TL</label><select name="periode_target_tl" ' + dis + '>' + pOpts + '</select></div>',
    '    </div>',
    '    <div class="form-group"><label>Ringkasan Masalah / Kesenjangan</label><textarea id="rtl-masalah" name="masalah_ringkas" rows="2" required ' + dis + '>' + escapeHtml(rec.masalah_ringkas) + '</textarea></div>',
    '    <div class="form-group"><label>Analisis Akar Masalah (5 Whys / Fishbone)</label><textarea id="rtl-akar" name="akar_masalah" rows="3" required ' + dis + '>' + escapeHtml(rec.akar_masalah) + '</textarea></div>',
    '    <div class="form-group"><label>Rencana Tindak Lanjut (RTL)</label><textarea id="rtl-rencana" name="rencana_tl" rows="3" required ' + dis + '>' + escapeHtml(rec.rencana_tl) + '</textarea></div>',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Penanggung Jawab TL</label><input type="text" name="pj_tl" value="' + escapeHtml(rec.pj_tl) + '" required ' + dis + ' /></div>',
    '      <div class="form-group"><label>Status TL</label><select name="status_tl" ' + dis + '>' + sOpts + '</select></div>',
    '    </div>',
    '    <div class="form-group"><label>Indikator Keberhasilan</label><input id="rtl-indikator" type="text" name="indikator_keberhasilan" value="' + escapeHtml(rec.indikator_keberhasilan) + '" required ' + dis + ' /></div>',
    '    <div class="form-group"><label>Realisasi Tindak Lanjut (TL)</label><textarea id="rtl-realisasi" name="realisasi_tl" rows="2" ' + dis + '>' + escapeHtml(rec.realisasi_tl) + '</textarea></div>',
    '    <div class="form-group"><label>URL Bukti TL Drive (Opsional)</label><input type="url" name="bukti_tl_drive_ref" value="' + escapeHtml(rec.bukti_tl_drive_ref) + '" ' + dis + ' /></div>',
    '    <input type="hidden" id="rtl-ai-json" name="ai_draft_json" value="' + escapeHtml(rec.ai_draft_json || '') + '" />',
    '    <div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" id="rtl-cancel" class="btn btn-outline">Batal</button><button type="submit" id="rtl-save" class="btn btn-primary" ' + dis + '>💾 Simpan RTL</button></div>',
    '  </form>',
    '</div>'
  ].join('\n');

  root.classList.remove('hidden');
  const close = function () { root.classList.add('hidden'); root.innerHTML = ''; };
  root.onclick = function (e) { if (e.target === root) close(); };
  document.getElementById('rtl-close').onclick = close;
  document.getElementById('rtl-cancel').onclick = close;

  document.getElementById('btn-rtl-ai').onclick = async function () {
    const btn = document.getElementById('btn-rtl-ai');
    btn.disabled = true; btn.textContent = 'AI menyusun seluruh kolom...';
    const r = await apiClient.generateAI({
      task_type: 'rtl_draft',
      context_data: {
        modul: rec.source_modul, unit_tim: rec.unit_tim, periode: rec.periode_asal,
        catatan_masalah_awal: document.getElementById('rtl-masalah').value.trim() || ('Kesenjangan mutu pada ' + rec.source_modul + ' (' + rec.unit_tim + ')'),
        angka: options.context_angka || {}
      }
    });
    btn.disabled = false; btn.textContent = '✨ Bantu Isi Semua Kolom (AI)';
    if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
    const d = r.data || {};
    if (d.masalah_ringkas) document.getElementById('rtl-masalah').value = d.masalah_ringkas;
    if (d.akar_masalah) document.getElementById('rtl-akar').value = d.akar_masalah;
    if (d.rencana_tl) document.getElementById('rtl-rencana').value = d.rencana_tl;
    if (d.indikator_keberhasilan) document.getElementById('rtl-indikator').value = d.indikator_keberhasilan;
    if (d.realisasi_tl && !document.getElementById('rtl-realisasi').value.trim()) {
      document.getElementById('rtl-realisasi').value = d.realisasi_tl;
    }
    document.getElementById('rtl-ai-json').value = JSON.stringify({ provider: r.provider, ...d });
    showToast('Seluruh kolom RTL diisi oleh AI (' + r.provider + ').', 'ok');
  };

  document.getElementById('rtl-form').onsubmit = async function (e) {
    e.preventDefault();
    const btn = document.getElementById('rtl-save');
    btn.disabled = true; btn.textContent = 'Menyimpan...';
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const payload = Object.assign({}, rec, fd);
    const res = await apiClient.saveRecord('rtl', payload);
    btn.disabled = false; btn.textContent = '💾 Simpan RTL';
    if (!res.ok) return showToast(res.error || 'Gagal menyimpan RTL.', 'err');

    syncEngine.applySavedRecord('rtl', res.record, res.db_version);
    showToast('Analisis & RTL tersimpan dan langsung diperbarui.', 'ok');
    close();
    if (typeof options.onSaved === 'function') options.onSaved(res.record);
  };
}
