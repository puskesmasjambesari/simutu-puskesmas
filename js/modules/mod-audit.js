import { apiClient } from '../core/api-client.js';
import { rbac } from '../core/rbac.js';
import { syncEngine } from '../core/sync-engine.js';
import { store, showToast, escapeHtml } from '../core/store.js';
import { openRtlDrawer } from '../components/rtl-drawer.js';

let hostEl = null;

function renderAudit(ctx) {
  if (!hostEl) return;
  const modKey = ctx.mode === 'AUDIT_PPI' ? 'AUDIT_PPI' : 'AUDIT_INTERNAL';
  const unitOwner = modKey === 'AUDIT_PPI' ? 'TIM_PPI' : 'TIM_AUDIT';
  const title = modKey === 'AUDIT_PPI' ? 'Audit Kepatuhan PPI — Tim PPI' : 'Audit Internal — Tim Audit Internal';
  const canWrite = rbac.canWriteUnit(unitOwner);
  const dis = canWrite ? '' : 'disabled';

  const csvItems = (ctx.csvData.auditSkmKp || []).filter(function (r) { return r.modul === modKey; });
  const list = syncEngine.getTable('audit', ctx.year).filter(function (r) { return r.modul === modKey; });

  const csvOpts = csvItems.map(function (c, i) {
    return '<option value="' + escapeHtml(c.kode_item) + '" data-i="' + i + '">' + escapeHtml(c.kode_item) + ' — [' + escapeHtml(c.sub_kelompok) + '] ' + escapeHtml(String(c.uraian_parameter || '').slice(0, 58)) + '...</option>';
  }).join('');

  const rowsHtml = list.length === 0
    ? '<tr><td colspan="5" style="color:var(--text-muted)">Belum ada data ' + escapeHtml(modKey.replace('_', ' ')) + ' tercatat.</td></tr>'
    : list.map(function (r, i) {
        const kCls = r.kategori_temuan === 'MAYOR' ? 'badge-danger' : r.kategori_temuan === 'MINOR' ? 'badge-warn' : 'badge-ok';
        const vCls = r.status_verifikasi === 'VALID' ? 'badge-ok' : r.status_verifikasi === 'TIDAK_VALID' ? 'badge-danger' : 'badge-info';
        const rtlBtn = ['MAYOR', 'MINOR', 'OBS'].includes(r.kategori_temuan)
          ? '<button type="button" class="btn btn-outline-danger btn-xs aud-rtl" data-i="' + i + '">+ Tiket RTL</button>' : '-';
        return '<tr><td><b>' + escapeHtml(r.periode_tw) + '</b><br/><span class="badge badge-dark">' + escapeHtml(r.unit_klaster_sasaran) + '</span></td>' +
          '<td><strong>' + escapeHtml(r.kriteria_audit) + '</strong><br/><small>' + escapeHtml(r.kondisi_fakta) + '</small></td>' +
          '<td><span class="badge ' + kCls + '">' + escapeHtml(r.kategori_temuan) + '</span><br/><small>Batas: ' + escapeHtml(r.batas_waktu_tl || '-') + ' · ' + escapeHtml(r.status_temuan) + '</small></td>' +
          '<td><span class="badge ' + vCls + '">' + escapeHtml(r.status_verifikasi || 'MENUNGGU') + '</span></td>' +
          '<td>' + rtlBtn + '</td></tr>';
      }).join('');

  hostEl.innerHTML = [
    '<div class="module-sticky-toolbar">',
    '  <div><h2 style="margin:0;font-size:18px;color:var(--brand-navy)">' + escapeHtml(title) + ' (' + ctx.year + ')</h2>',
    '  <small style="color:var(--text-muted)">Eksklusif Unit: <b>' + unitOwner + '</b> · Daftar tilik CSV &amp; AI Fakta Audit</small></div>',
    '  <button type="button" id="aud-ai" class="btn btn-accent btn-sm" ' + dis + '>✨ Bantu Fakta Audit (AI)</button>',
    '</div>',
    '<div class="card"><div class="card-header"><h3>Catat Hasil / Temuan ' + escapeHtml(modKey.replace('_', ' ')) + '</h3></div>',
    '  <form id="aud-form" class="form-stack">',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Periode &amp; Sasaran Klaster</label><div style="display:flex;gap:6px"><select name="periode_tw" style="width:95px" ' + dis + '><option value="TW1">TW1</option><option value="TW2">TW2</option><option value="TW3">TW3</option><option value="TW4">TW4</option></select><select id="aud-unit" name="unit_klaster_sasaran" style="flex:1" ' + dis + '><option value="K1">K1 (Manajemen)</option><option value="K2">K2 (Ibu &amp; Anak)</option><option value="K3">K3 (Dewasa &amp; Lansia)</option><option value="K4">K4 (P2 &amp; Kesling)</option><option value="K5">K5 (Lintas Klaster)</option></select></div></div>',
    '      <div class="form-group"><label>Pilih Kriteria Daftar Tilik CSV</label><select id="aud-csv" name="kode_item_csv" ' + dis + '><option value="">-- Pilih Item CSV --</option>' + csvOpts + '</select></div>',
    '    </div>',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Kriteria Audit (Standar/SOP)</label><input id="aud-kr" type="text" name="kriteria_audit" required ' + dis + ' /></div>',
    '      <div class="form-group"><label>Kode EP &amp; Kategori Temuan</label><div style="display:flex;gap:6px"><input id="aud-ep" type="text" name="kode_ep" value="1.6.3.a" style="width:110px" ' + dis + ' /><select id="aud-kat" name="kategori_temuan" style="flex:1" ' + dis + '><option value="PATUH">PATUH</option><option value="OBS">OBSERVASI</option><option value="MINOR">MINOR</option><option value="MAYOR">MAYOR</option></select></div></div>',
    '    </div>',
    '    <div class="form-group"><label>Kondisi / Fakta Objektif Lapangan</label><textarea id="aud-fakta" name="kondisi_fakta" rows="2" required ' + dis + '></textarea></div>',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Batas Waktu TL &amp; Status</label><div style="display:flex;gap:6px"><input type="date" name="batas_waktu_tl" ' + dis + ' /><select name="status_temuan" ' + dis + '><option value="OPEN">OPEN</option><option value="IN_PROGRESS">IN_PROGRESS</option><option value="CLOSED">CLOSED</option></select></div></div>',
    '      <div class="form-group"><label>PJ Unit Sasaran</label><input type="text" name="pj_sasaran" placeholder="Nama PJ Klaster/Ruang" ' + dis + ' /></div>',
    '    </div>',
    '    <div style="display:flex;justify-content:flex-end"><button type="submit" class="btn btn-primary btn-sm" ' + dis + '>💾 Simpan Hasil Audit</button></div>',
    '  </form>',
    '</div>',
    '<div class="card"><div class="card-header"><h3>Daftar Temuan &amp; Hasil Audit (' + list.length + ')</h3></div><div class="table-wrap"><table class="data-table"><thead><tr><th>TW / Unit</th><th>Kriteria &amp; Fakta</th><th>Kategori &amp; Tenggat</th><th>Verifikasi</th><th>RTL</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div></div>'
  ].join('\n');

  document.getElementById('aud-csv').onchange = function (e) {
    const opt = e.target.selectedOptions[0];
    const it = opt ? csvItems[Number(opt.dataset.i)] : null;
    if (!it) return;
    document.getElementById('aud-kr').value = it.uraian_parameter;
    document.getElementById('aud-ep').value = it.kode_ep || '1.6.3.a';
  };

  document.getElementById('aud-ai').onclick = async function (e) {
    const kr = document.getElementById('aud-kr').value.trim();
    if (!kr) return showToast('Pilih atau isi kriteria audit dulu.', 'warn');
    const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'AI...';
    const r = await apiClient.generateAI({ task_type: 'audit_assist', context_data: { modul: modKey, unit: document.getElementById('aud-unit').value, kriteria: kr, kategori: document.getElementById('aud-kat').value } });
    btn.disabled = false; btn.textContent = '✨ Bantu Fakta Audit (AI)';
    if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
    document.getElementById('aud-fakta').value = (r.data && (r.data.kondisi_fakta || r.data.teks)) || '';
  };

  document.getElementById('aud-form').onsubmit = async function (e) {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const r = await apiClient.saveRecord('audit', Object.assign({}, fd, { modul: modKey, unit_tim: unitOwner, auditor_key: store.get('user').user_key }), ctx.year);
    if (!r.ok) return showToast(r.error || 'Gagal menyimpan.', 'err');
    syncEngine.applySavedRecord('audit', r.record, r.db_version, ctx.year);
    showToast('Hasil audit tersimpan dan langsung tampil di tabel.', 'ok');
    renderAudit(ctx);
  };

  hostEl.querySelectorAll('.aud-rtl').forEach(function (b) {
    b.onclick = function () {
      const r = list[Number(b.dataset.i)];
      openRtlDrawer({ source_modul: r.modul, unit_tim: unitOwner, source_ref_id: r.id_audit, kode_klaster_ilp: r.unit_klaster_sasaran || 'K1', periode_asal: r.periode_tw, masalah_ringkas: 'Temuan ' + r.modul + ' (' + r.kategori_temuan + '): ' + r.kondisi_fakta });
    };
  });
}

export default {
  id: 'mod-audit',
  async mount(container, ctx) {
    hostEl = container;
    await syncEngine.loadYear(ctx.year, false);
    renderAudit(ctx);
  },
  onSync(ctx) { renderAudit(ctx); },
  unmount() { hostEl = null; }
};
