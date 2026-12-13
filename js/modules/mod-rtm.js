import { apiClient } from '../core/api-client.js';
import { rbac } from '../core/rbac.js';
import { syncEngine } from '../core/sync-engine.js';
import { store, showToast, escapeHtml } from '../core/store.js';
import { buildKopSuratHTML } from '../components/kop-surat.js';
import { openRtlDrawer } from '../components/rtl-drawer.js';

let hostEl = null;
let subTab = 'rtl';

function renderRtmModule(ctx) {
  if (!hostEl) return;
  hostEl.innerHTML = [
    '<div class="module-sticky-toolbar">',
    '  <div><h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Matriks RTL/TL Berkelanjutan &amp; RTM (' + ctx.year + ')</h2>',
    '  <small style="color:var(--text-muted)">Tersaring otomatis sesuai unit/tim Anda · Tarik batch ke RTM · Cetak Bundel Kop Bondowoso</small></div>',
    '  <div style="display:flex;gap:6px;flex-wrap:wrap">',
    '    <button type="button" id="rm-t1" class="btn btn-sm ' + (subTab === 'rtl' ? 'btn-primary' : 'btn-outline') + '">1. Matriks RTL &amp; TL</button>',
    '    <button type="button" id="rm-t2" class="btn btn-sm ' + (subTab === 'rtm' ? 'btn-primary' : 'btn-outline') + '">2. Rapat Tinjauan Manajemen (RTM)</button>',
    '  </div>',
    '</div>',
    '<div id="rm-body"></div>'
  ].join('\n');

  document.getElementById('rm-t1').onclick = function () { subTab = 'rtl'; renderRtmModule(ctx); };
  document.getElementById('rm-t2').onclick = function () { subTab = 'rtm'; renderRtmModule(ctx); };

  const body = document.getElementById('rm-body');
  if (subTab === 'rtl') renderRtlTab(body, ctx);
  else renderRtmTab(body, ctx);
}

function renderRtlTab(body, ctx) {
  const rows = rbac.filterRowsForUser(syncEngine.getTable('rtl', ctx.year));
  const dis = (ctx.isReadOnly || ctx.user.role === 'KAPUS') ? 'disabled' : '';
  const trs = rows.length === 0
    ? '<tr><td colspan="6" style="color:var(--text-muted)">Belum ada catatan RTL untuk unit Anda.</td></tr>'
    : rows.map(function (r, i) {
        const sCls = r.status_tl === 'CLOSED' ? 'badge-ok' : r.status_tl === 'CARRIED_OVER' ? 'badge-danger' : 'badge-warn';
        return '<tr><td><span class="badge badge-inm">' + escapeHtml(r.source_modul) + '</span><br/><small>' + escapeHtml(r.unit_tim || r.kode_klaster_ilp) + '</small></td>' +
          '<td>' + escapeHtml(r.periode_asal) + ' → <b>' + escapeHtml(r.periode_target_tl) + '</b></td>' +
          '<td><strong>' + escapeHtml(r.masalah_ringkas) + '</strong><br/><small>Akar: ' + escapeHtml(r.akar_masalah) + '</small></td>' +
          '<td>' + escapeHtml(r.rencana_tl) + '<br/><small style="color:#166534">Realisasi: ' + escapeHtml(r.realisasi_tl || '-') + '</small></td>' +
          '<td><span class="badge ' + sCls + '">' + escapeHtml(r.status_tl) + '</span><br/><small>' + escapeHtml(r.status_verifikasi || '') + '</small></td>' +
          '<td><button type="button" class="btn btn-outline btn-xs rm-upd" data-i="' + i + '">✎ Update TL</button></td></tr>';
      }).join('');

  body.innerHTML = [
    '<div class="card">',
    '  <div class="card-header"><h3>Daftar Analisis, RTL &amp; Realisasi TL (' + rows.length + ')</h3><button type="button" id="rm-add" class="btn btn-primary btn-sm" ' + dis + '>+ Tambah Analisis &amp; RTL (AI)</button></div>',
    '  <div class="table-wrap"><table class="data-table"><thead><tr><th>Modul / Unit</th><th>Periode</th><th>Masalah &amp; Akar</th><th>RTL &amp; Realisasi</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' + trs + '</tbody></table></div>',
    '</div>'
  ].join('\n');

  document.getElementById('rm-add').onclick = function () {
    openRtlDrawer({ unit_tim: ctx.user.unit_tim, onSaved: function () { renderRtmModule(ctx); } });
  };
  body.querySelectorAll('.rm-upd').forEach(function (b) {
    b.onclick = function () { openRtlDrawer({ existing: rows[Number(b.dataset.i)], onSaved: function () { renderRtmModule(ctx); } }); };
  });
}

function renderRtmTab(body, ctx) {
  const pCode = ['TW1', 'TW2', 'TW3', 'TW4'].includes(ctx.period) ? ctx.period : 'TW1';
  const rtls = rbac.filterRowsForUser(syncEngine.getTable('rtl', ctx.year)).filter(function (r) { return r.status_tl !== 'CLOSED'; });
  const agendas = rbac.filterRowsForUser(syncEngine.getTable('rtm', ctx.year)).filter(function (a) { return a.periode_rtm === pCode; });
  const canEdit = !ctx.isReadOnly && ['SUPER_ADMIN', 'KETUA_MUTU', 'KETUA_TIM'].includes(ctx.user.role);
  const dis = canEdit ? '' : 'disabled';

  const trs = agendas.length === 0
    ? '<tr><td colspan="5" style="color:var(--text-muted)">Belum ada agenda RTM ' + pCode + '. Klik <b>⚡ Tarik Batch RTL Terbuka</b>.</td></tr>'
    : agendas.map(function (a, i) {
        return '<tr data-i="' + i + '"><td><span class="badge badge-info">' + escapeHtml(a.sumber_modul) + '</span><br/><small>' + escapeHtml(a.unit_tim || '') + '</small></td>' +
          '<td>' + escapeHtml(a.ringkasan_masalah) + '</td>' +
          '<td><textarea class="rtm-kep" rows="2" placeholder="Keputusan RTM..." ' + dis + '>' + escapeHtml(a.keputusan_manajemen || '') + '</textarea><input class="rtm-sd" type="text" style="margin-top:4px;width:100%" placeholder="Kebutuhan sumber daya..." value="' + escapeHtml(a.kebutuhan_sumber_daya || '') + '" ' + dis + ' /></td>' +
          '<td><input class="rtm-pj" type="text" style="width:115px" value="' + escapeHtml(a.pj_keputusan || '') + '" ' + dis + ' /><input class="rtm-due" type="date" style="margin-top:4px;width:115px" value="' + escapeHtml(a.batas_waktu || '') + '" ' + dis + ' /></td>' +
          '<td style="display:flex;flex-direction:column;gap:4px"><button type="button" class="btn btn-accent btn-xs rtm-ai" ' + dis + '>✨ AI</button><button type="button" class="btn btn-primary btn-xs rtm-sv" ' + dis + '>💾</button></td></tr>';
      }).join('');

  body.innerHTML = [
    '<div class="card">',
    '  <div class="card-header"><h3>Rapat Tinjauan Manajemen (RTM) — ' + pCode + ' (' + ctx.year + ')</h3>',
    '  <div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" id="rtm-pull" class="btn btn-primary btn-sm" ' + dis + '>⚡ Tarik Batch RTL Terbuka (' + rtls.length + ')</button><button type="button" id="rtm-prt" class="btn btn-accent btn-sm">🖨️ Cetak Bundel RTM</button></div></div>',
    '  <div class="table-wrap"><table class="data-table"><thead><tr><th>Sumber</th><th>Bahasan RTM</th><th>Keputusan &amp; Sumber Daya</th><th>PJ &amp; Tenggat</th><th>Aksi</th></tr></thead><tbody>' + trs + '</tbody></table></div>',
    '</div>'
  ].join('\n');

  document.getElementById('rtm-pull').onclick = async function (e) {
    const toAdd = rtls.filter(function (r) { return !agendas.some(function (a) { return a.id_rtl_terkait === r.id_rtl; }); })
      .map(function (r) {
        return {
          id_rtm: 'RTM-' + ctx.year + '-' + pCode + '-' + r.id_rtl, periode_rtm: pCode,
          tanggal_rtm: new Date().toISOString().slice(0, 10), id_rtl_terkait: r.id_rtl,
          sumber_modul: r.source_modul, unit_tim: r.unit_tim || ctx.user.unit_tim,
          ringkasan_masalah: r.masalah_ringkas + ' | RTL: ' + r.rencana_tl,
          pj_keputusan: r.pj_tl, status_keputusan: 'DIBAHAS'
        };
      });
    if (!toAdd.length) return showToast('Seluruh RTL terbuka sudah masuk agenda RTM.', 'ok');
    const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'Menarik...';
    const res = await apiClient.saveBatch('rtm', toAdd, ctx.year);
    btn.disabled = false;
    if (!res.ok) return showToast(res.error || 'Gagal menarik agenda.', 'err');
    syncEngine.applySavedBatch('rtm', res.records || toAdd, res.db_version, ctx.year);
    showToast((res.count || toAdd.length) + ' agenda masuk RTM instan.', 'ok');
    renderRtmModule(ctx);
  };

  body.querySelectorAll('.rtm-ai').forEach(function (btn) {
    btn.onclick = async function () {
      const tr = btn.closest('tr');
      const rec = agendas[Number(tr.dataset.i)];
      btn.disabled = true; btn.textContent = '...';
      const r = await apiClient.generateAI({ task_type: 'rtm_assist', context_data: { periode: pCode, sumber: rec.sumber_modul, masalah: rec.ringkasan_masalah } });
      btn.disabled = false; btn.textContent = '✨ AI';
      if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
      if (r.data && r.data.keputusan_manajemen) tr.querySelector('.rtm-kep').value = r.data.keputusan_manajemen;
      if (r.data && r.data.kebutuhan_sumber_daya) tr.querySelector('.rtm-sd').value = r.data.kebutuhan_sumber_daya;
    };
  });

  body.querySelectorAll('.rtm-sv').forEach(function (btn) {
    btn.onclick = async function () {
      const tr = btn.closest('tr');
      const rec = agendas[Number(tr.dataset.i)];
      btn.disabled = true; btn.textContent = '...';
      const r = await apiClient.saveRecord('rtm', Object.assign({}, rec, {
        keputusan_manajemen: tr.querySelector('.rtm-kep').value.trim(),
        kebutuhan_sumber_daya: tr.querySelector('.rtm-sd').value.trim(),
        pj_keputusan: tr.querySelector('.rtm-pj').value.trim(),
        batas_waktu: tr.querySelector('.rtm-due').value,
        status_keputusan: 'DISAHKAN'
      }), ctx.year);
      btn.disabled = false; btn.textContent = '💾';
      if (!r.ok) return showToast(r.error || 'Gagal.', 'err');
      syncEngine.applySavedRecord('rtm', r.record, r.db_version, ctx.year);
      showToast('Keputusan RTM tersimpan instan.', 'ok');
      renderRtmModule(ctx);
    };
  });

  document.getElementById('rtm-prt').onclick = function () {
    const cfg = store.get('configMap') || {};
    const rows = agendas.map(function (a, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + escapeHtml(a.sumber_modul) + '</td><td>' + escapeHtml(a.ringkasan_masalah) + '</td><td>' + escapeHtml(a.keputusan_manajemen || '-') + '</td><td>' + escapeHtml(a.kebutuhan_sumber_daya || '-') + '</td><td>' + escapeHtml(a.pj_keputusan || '-') + '<br/>' + escapeHtml(a.batas_waktu || '-') + '</td></tr>';
    }).join('');
    const hadir = Array.from({ length: 15 }, function (_, i) { return '<tr><td>' + (i + 1) + '</td><td style="height:26px"></td><td></td><td></td></tr>'; }).join('');
    const win = window.open('', '_blank', 'width=960,height=740');
    win.document.write(
      '<html><head><title>Bundel RTM ' + pCode + ' ' + ctx.year + '</title><link rel="stylesheet" href="./css/components.css" />' +
      '<style>body{font-family:Calibri,sans-serif;font-size:11pt;padding:18mm;color:#000}.pb{page-break-before:always}table{width:100%;border-collapse:collapse;margin:10px 0;font-size:10pt}th,td{border:1px solid #222;padding:5px;text-align:left;vertical-align:top}th{background:#f1f5f9}.ttd{display:flex;justify-content:space-between;margin-top:32px;text-align:center}</style></head><body>' +
      buildKopSuratHTML(cfg) +
      '<h3 style="text-align:center;margin:12px 0">NOTULEN &amp; MATRIKS KEPUTUSAN RAPAT TINJAUAN MANAJEMEN (RTM)<br/>PERIODE ' + pCode + ' TAHUN ' + ctx.year + '</h3>' +
      '<table><thead><tr><th>No</th><th>Modul</th><th>Masalah &amp; RTL</th><th>Keputusan Manajemen</th><th>Sumber Daya</th><th>PJ &amp; Tenggat</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="ttd"><div style="width:45%">Ketua Mutu<br/><br/><br/><br/><u><b>' + escapeHtml(cfg.NAMA_KETUA_MUTU || '') + '</b></u></div>' +
      '<div style="width:45%">Kepala ' + escapeHtml(cfg.NAMA_PUSKESMAS || '') + '<br/><br/><br/><br/><u><b>' + escapeHtml(cfg.NAMA_KAPUS || '') + '</b></u></div></div>' +
      '<div class="pb"></div>' + buildKopSuratHTML(cfg) +
      '<h3 style="text-align:center">DAFTAR HADIR RAPAT TINJAUAN MANAJEMEN (RTM) — ' + pCode + ' ' + ctx.year + '</h3>' +
      '<table><thead><tr><th style="width:36px">No</th><th>Nama Peserta</th><th>Jabatan / Unit Tim</th><th style="width:150px">Tanda Tangan</th></tr></thead><tbody>' + hadir + '</tbody></table></body></html>'
    );
    win.document.close();
    setTimeout(function () { win.focus(); win.print(); }, 350);
  };
}

export default {
  id: 'mod-rtm',
  async mount(container, ctx) {
    hostEl = container;
    await syncEngine.loadYear(ctx.year, false);
    renderRtmModule(ctx);
  },
  onSync(ctx) { renderRtmModule(ctx); },
  unmount() { hostEl = null; }
};
