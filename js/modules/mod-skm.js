import { apiClient } from '../core/api-client.js';
import { rbac } from '../core/rbac.js';
import { syncEngine } from '../core/sync-engine.js';
import { calcEngine } from '../core/calc-engine.js';
import { showToast, escapeHtml } from '../core/store.js';
import { openRtlDrawer } from '../components/rtl-drawer.js';

let hostEl = null;

function renderSkm(ctx) {
  if (!hostEl) return;
  const canWrite = rbac.canWriteUnit('TIM_SKM');
  const dis = canWrite ? '' : 'disabled';
  const unsurCsv = (ctx.csvData.auditSkmKp || []).filter(function (r) { return r.modul === 'SKM'; });
  const rows = syncEngine.getTable('skm', ctx.year);

  const uInputs = Array.from({ length: 9 }, function (_, i) {
    const u = unsurCsv[i];
    const lb = u ? ('U' + (i + 1) + ': ' + String(u.uraian_parameter || '').split(':')[0]) : ('Unsur U' + (i + 1));
    return '<div class="form-group"><label>' + escapeHtml(lb) + ' (1–4)</label><input type="number" step="0.01" min="1" max="4" class="skm-u" name="nilai_u' + (i + 1) + '" value="3.25" required ' + dis + ' /></div>';
  }).join('');

  const histRows = rows.length === 0
    ? '<tr><td colspan="6" style="color:var(--text-muted)">Belum ada rekap SKM tersimpan.</td></tr>'
    : rows.map(function (r, i) {
        let low = [];
        try { low = JSON.parse(r.unsur_terendah_json || '[]'); } catch (_) {}
        const lowTxt = low.map(function (x) { return x.unsur + '(' + x.nilai + ')'; }).join(', ') || '-';
        return '<tr><td><b>' + escapeHtml(r.periode) + '</b> · ' + escapeHtml(r.klaster_layanan) + '</td><td>' + escapeHtml(r.jumlah_responden) + '</td>' +
          '<td><b>' + escapeHtml(r.nilai_ikm) + '</b> <span class="badge ' + (Number(r.nilai_ikm) >= 76.61 ? 'badge-ok' : 'badge-danger') + '">Mutu ' + escapeHtml(r.mutu_pelayanan) + '</span></td>' +
          '<td>' + escapeHtml(lowTxt) + '</td><td><span class="badge ' + (r.status_verifikasi === 'VALID' ? 'badge-ok' : 'badge-info') + '">' + escapeHtml(r.status_verifikasi || 'MENUNGGU') + '</span></td>' +
          '<td><button type="button" class="btn btn-outline-danger btn-xs skm-rtl" data-i="' + i + '">+ RTL</button></td></tr>';
      }).join('');

  hostEl.innerHTML = [
    '<div class="module-sticky-toolbar">',
    '  <div><h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Survei Kepuasan Masyarakat (SKM 9 Unsur) — Tim SKM (' + ctx.year + ')</h2>',
    '  <small style="color:var(--text-muted)">Eksklusif Unit: <b>TIM_SKM</b> · IKM otomatis &amp; 3 Unsur Terendah</small></div>',
    '  <div style="display:flex;gap:8px;align-items:center"><span id="skm-badge" class="badge badge-info">IKM: -</span><button type="button" id="skm-ai" class="btn btn-accent btn-sm" ' + dis + '>✨ Analisis Keluhan (AI)</button></div>',
    '</div>',
    '<div class="card"><div class="card-header"><h3>Input Rekapitulasi SKM Periode</h3></div>',
    '  <form id="skm-form" class="form-stack">',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Periode</label><select id="skm-per" name="periode" ' + dis + '><option value="TW1">TW1</option><option value="TW2">TW2</option><option value="TW3">TW3</option><option value="TW4">TW4</option><option value="SM1" selected>Semester I</option><option value="SM2">Semester II</option></select></div>',
    '      <div class="form-group"><label>Layanan &amp; Jumlah Responden</label><div style="display:flex;gap:6px"><select name="klaster_layanan" style="flex:1" ' + dis + '><option value="PUSKESMAS_TOTAL">Seluruh Puskesmas</option><option value="K2">K2</option><option value="K3">K3</option><option value="K4">K4</option><option value="K5">K5</option></select><input type="number" name="jumlah_responden" min="1" value="150" style="width:92px" required ' + dis + ' /></div></div>',
    '    </div>',
    '    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(205px,1fr));gap:10px">' + uInputs + '</div>',
    '    <div id="skm-low3" class="alert alert-info"></div>',
    '    <div class="form-group"><label>Ringkasan Keluhan &amp; Fokus Perbaikan</label><textarea id="skm-kel" name="ringkasan_keluhan" rows="2" ' + dis + '></textarea></div>',
    '    <div style="display:flex;justify-content:flex-end"><button type="submit" class="btn btn-primary btn-sm" ' + dis + '>💾 Simpan Rekap SKM</button></div>',
    '  </form>',
    '</div>',
    '<div class="card"><div class="card-header"><h3>Riwayat SKM (' + rows.length + ')</h3></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Periode</th><th>n</th><th>IKM &amp; Mutu</th><th>3 Unsur Terendah</th><th>Verifikasi</th><th>RTL</th></tr></thead><tbody>' + histRows + '</tbody></table></div></div>'
  ].join('\n');

  const calc = function () {
    const vals = Array.from(hostEl.querySelectorAll('.skm-u')).map(function (el) { return Number(el.value || 0); });
    const out = calcEngine.calcSKM(vals);
    const b = document.getElementById('skm-badge');
    b.className = 'badge ' + (out.ikm >= 76.61 ? 'badge-ok' : 'badge-danger');
    b.textContent = 'IKM: ' + out.ikm + ' · Mutu ' + out.mutu;
    document.getElementById('skm-low3').innerHTML = '<strong>3 Unsur Terendah:</strong> ' + out.terendah3.map(function (x) { return '<span class="badge badge-warn" style="margin-right:4px">' + x.unsur + ': ' + x.nilai + '</span>'; }).join('');
    return out;
  };
  hostEl.querySelectorAll('.skm-u').forEach(function (el) { el.addEventListener('input', calc); });
  calc();

  document.getElementById('skm-ai').onclick = async function (e) {
    const btn = e.currentTarget; const c = calc();
    btn.disabled = true; btn.textContent = 'AI...';
    const r = await apiClient.generateAI({ task_type: 'field_assist', context_data: { nama_kolom: 'Ringkasan Analisis SKM 9 Unsur', periode: document.getElementById('skm-per').value, ikm: c.ikm, mutu: c.mutu, terendah: c.terendah3 } });
    btn.disabled = false; btn.textContent = '✨ Analisis Keluhan (AI)';
    if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
    document.getElementById('skm-kel').value = (r.data && (r.data.teks || r.data.raw_text)) || '';
  };

  document.getElementById('skm-form').onsubmit = async function (e) {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const c = calc();
    const r = await apiClient.saveRecord('skm', Object.assign({}, fd, {
      id_skm: 'SKM-' + ctx.year + '-' + fd.periode + '-' + fd.klaster_layanan, unit_tim: 'TIM_SKM',
      nilai_ikm: c.ikm, mutu_pelayanan: c.mutu, unsur_terendah_json: JSON.stringify(c.terendah3)
    }), ctx.year);
    if (!r.ok) return showToast(r.error || 'Gagal menyimpan.', 'err');
    syncEngine.applySavedRecord('skm', r.record, r.db_version, ctx.year);
    showToast('Rekap SKM tersimpan instan.', 'ok');
    renderSkm(ctx);
  };

  hostEl.querySelectorAll('.skm-rtl').forEach(function (b) {
    b.onclick = function () {
      const r = rows[Number(b.dataset.i)];
      openRtlDrawer({ source_modul: 'SKM', unit_tim: 'TIM_SKM', source_ref_id: r.id_skm, kode_klaster_ilp: 'K1', periode_asal: r.periode, masalah_ringkas: 'SKM ' + r.periode + ' IKM ' + r.nilai_ikm + ' (Mutu ' + r.mutu_pelayanan + ').' });
    };
  });
}

export default {
  id: 'mod-skm',
  async mount(container, ctx) {
    hostEl = container;
    await syncEngine.loadYear(ctx.year, false);
    renderSkm(ctx);
  },
  onSync(ctx) { renderSkm(ctx); },
  unmount() { hostEl = null; }
};
