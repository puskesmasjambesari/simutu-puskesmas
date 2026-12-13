import { apiClient } from '../core/api-client.js';
import { rbac, UNIT_LABELS } from '../core/rbac.js';
import { syncEngine } from '../core/sync-engine.js';
import { store, showToast, escapeHtml } from '../core/store.js';
import { openRtlDrawer } from '../components/rtl-drawer.js';

let hostEl = null;

function renderDashboard(ctx) {
  if (!hostEl) return;
  const isGlobal = rbac.isGlobalViewer();
  const isKetua = rbac.isKetuaMutuOrAdmin();
  const myUnit = ctx.user.unit_tim || 'ALL';
  const unitTitle = UNIT_LABELS[myUnit] || myUnit;

  const penetapan = rbac.filterRowsForUser(syncEngine.getTable('penetapan', ctx.year));
  const capaian = rbac.filterRowsForUser(syncEngine.getTable('capaian', ctx.year));
  const risiko = rbac.filterRowsForUser(syncEngine.getTable('risiko', ctx.year));
  const icra = rbac.filterRowsForUser(syncEngine.getTable('icra', ctx.year));
  const audit = rbac.filterRowsForUser(syncEngine.getTable('audit', ctx.year));
  const skm = rbac.filterRowsForUser(syncEngine.getTable('skm', ctx.year));
  const kp = rbac.filterRowsForUser(syncEngine.getTable('kp_program', ctx.year));
  const rtl = rbac.filterRowsForUser(syncEngine.getTable('rtl', ctx.year));
  const locksRaw = syncEngine.getTable('period_lock', ctx.year);

  const aktifInd = penetapan.filter(p => p.status_aktif === 'YA' && (!p.status_siklus || p.status_siklus === 'AKTIF'));
  const waitVal = penetapan.filter(p => p.perlu_validasi === 'YA' && p.status_validasi_awal === 'MENUNGGU_VALIDASI').length;
  const verifiable = [...capaian, ...risiko, ...icra, ...audit, ...skm, ...kp, ...rtl];
  const waitVerif = verifiable.filter(x => x.status_verifikasi === 'MENUNGGU_VERIFIKASI').length;
  const invalidCnt = verifiable.filter(x => x.status_verifikasi === 'TIDAK_VALID').length;
  const highRisk = risiko.filter(r => ['HIGH', 'EXTREME'].includes(r.grading)).length +
                   icra.filter(i => i.status_icra === 'AKTIF').length;
  const openRtl = rtl.filter(r => r.status_tl !== 'CLOSED');

  const locks = ['TW1', 'TW2', 'TW3', 'TW4', 'TAHUNAN'].map(code => {
    return locksRaw.find(l => l.periode_kode === code) || { periode_kode: code, status_kunci: 'OPEN', locked_by: '', locked_at: '', alasan_revisi: '' };
  });

  const lockRowsHtml = locks.map(l => {
    const locked = l.status_kunci === 'LOCKED';
    const lockBtn = (isKetua && !ctx.isReadOnly)
      ? '<button type="button" class="btn btn-xs ' + (locked ? 'btn-success' : 'btn-danger') + ' btn-dash-lock" data-p="' + l.periode_kode + '" data-next="' + (locked ? 'OPEN' : 'LOCKED') + '">' + (locked ? '🔓 Buka Kunci' : '🔒 Kunci') + '</button>'
      : '';
    const infoTxt = l.locked_by ? (escapeHtml(l.locked_by) + ' (' + String(l.locked_at || '').slice(0, 10) + ') · ' + escapeHtml(l.alasan_revisi || '')) : '-';
    return '<tr>' +
      '<td><strong>' + l.periode_kode + '</strong></td>' +
      '<td><span class="badge ' + (locked ? 'badge-dark' : 'badge-ok') + '">' + (locked ? '🔒 LOCKED' : '🔓 OPEN') + '</span></td>' +
      '<td><small>' + infoTxt + '</small></td>' +
      '<td style="display:flex;gap:6px;flex-wrap:wrap">' +
        '<a href="#/report-studio?period=' + encodeURIComponent(l.periode_kode) + '" class="btn btn-accent btn-xs">🖨️ Laporan ' + l.periode_kode + '</a>' +
        lockBtn +
      '</td></tr>';
  }).join('');

  const rtlRowsHtml = openRtl.length === 0
    ? '<p style="margin:0;color:var(--text-muted)">Belum ada catatan RTL terbuka untuk ' + escapeHtml(unitTitle) + ' tahun ' + ctx.year + '.</p>'
    : '<div class="table-wrap"><table class="data-table"><thead><tr><th>Modul / Unit</th><th>Periode</th><th>Masalah &amp; RTL</th><th>PJ &amp; Status</th><th>Verifikasi</th><th>Aksi</th></tr></thead><tbody>' +
      openRtl.map((r, idx) => {
        const vCls = r.status_verifikasi === 'VALID' ? 'badge-ok' : r.status_verifikasi === 'TIDAK_VALID' ? 'badge-danger' : 'badge-info';
        const stCls = r.status_tl === 'CARRIED_OVER' ? 'badge-danger' : 'badge-warn';
        return '<tr>' +
          '<td><span class="badge badge-inm">' + escapeHtml(r.source_modul) + '</span><br/><small>' + escapeHtml(r.unit_tim || r.kode_klaster_ilp || '-') + '</small></td>' +
          '<td>' + escapeHtml(r.periode_asal) + ' → <b>' + escapeHtml(r.periode_target_tl) + '</b></td>' +
          '<td><strong>' + escapeHtml(r.masalah_ringkas) + '</strong><br/><small style="color:var(--text-muted)">RTL: ' + escapeHtml(r.rencana_tl) + '</small></td>' +
          '<td>' + escapeHtml(r.pj_tl) + '<br/><span class="badge ' + stCls + '">' + escapeHtml(r.status_tl) + '</span></td>' +
          '<td><span class="badge ' + vCls + '">' + escapeHtml(r.status_verifikasi || 'MENUNGGU') + '</span></td>' +
          '<td><button type="button" class="btn btn-outline btn-xs btn-edit-rtl" data-idx="' + idx + '">Update TL</button></td>' +
        '</tr>';
      }).join('') +
      '</tbody></table></div>';

  const ketuaAlert = (isKetua && (waitVal + waitVerif > 0))
    ? '<div class="alert alert-warn" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">' +
      '<div><strong>Antrean Ketua Mutu:</strong> <b>' + waitVal + '</b> indikator menunggu validasi dan <b>' + waitVerif + '</b> entri capaian/rekap menunggu verifikasi.</div>' +
      '<a href="#/validasi" class="btn btn-primary btn-sm">Buka Validasi &amp; Verifikasi →</a></div>'
    : '';

  const addRtlBtn = (!ctx.isReadOnly && ctx.user.role !== 'KAPUS')
    ? '<button type="button" id="dash-add-rtl" class="btn btn-primary btn-xs">+ Tambah RTL Manual</button>'
    : '';

  hostEl.innerHTML = [
    '<div class="module-sticky-toolbar">',
    '  <div><h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Beranda &amp; Radar Mutu — ' + escapeHtml(unitTitle) + '</h2>',
    '  <small style="color:var(--text-muted)">Tahun ' + ctx.year + ' · Periode ' + ctx.period + ' · Cakupan: ' + (isGlobal ? 'Seluruh Puskesmas' : escapeHtml(unitTitle)) + '</small></div>',
    '  <div style="display:flex;gap:8px;flex-wrap:wrap">',
    '    <a href="#/report-studio?period=' + encodeURIComponent(ctx.period) + '" class="btn btn-accent btn-sm">🖨️ Report Studio ' + ctx.period + '</a>',
    '    <button type="button" id="dash-sync-now" class="btn btn-outline btn-sm">↻ Sinkron Sekarang</button>',
    '  </div>',
    '</div>',
    '<div class="kpi-grid">',
    '  <div class="kpi-card" style="border-left-color:var(--brand-navy)"><div class="kpi-label">Indikator Aktif</div><div class="kpi-val">' + aktifInd.length + '</div></div>',
    '  <div class="kpi-card" style="border-left-color:#d97706"><div class="kpi-label">Menunggu Validasi</div><div class="kpi-val">' + waitVal + '</div></div>',
    '  <div class="kpi-card" style="border-left-color:#2563eb"><div class="kpi-label">Menunggu Verifikasi</div><div class="kpi-val">' + waitVerif + '</div></div>',
    '  <div class="kpi-card" style="border-left-color:#dc2626"><div class="kpi-label">Perlu Revisi</div><div class="kpi-val">' + invalidCnt + '</div></div>',
    '  <div class="kpi-card" style="border-left-color:#b91c1c"><div class="kpi-label">Risiko Tinggi / ICRA</div><div class="kpi-val">' + highRisk + '</div></div>',
    '  <div class="kpi-card" style="border-left-color:#0d6e6e"><div class="kpi-label">RTL Belum Tuntas</div><div class="kpi-val">' + openRtl.length + '</div></div>',
    '</div>',
    ketuaAlert,
    '<div class="card">',
    '  <div class="card-header"><h3>Siklus Pelaporan Triwulanan &amp; Tahunan (' + ctx.year + ')</h3><span class="badge badge-info">Real-Time Sync Aktif</span></div>',
    '  <div class="table-wrap"><table class="data-table"><thead><tr><th>Periode</th><th>Status</th><th>Riwayat Kunci</th><th>Aksi</th></tr></thead><tbody>' + lockRowsHtml + '</tbody></table></div>',
    '</div>',
    '<div class="card">',
    '  <div class="card-header"><h3>Antrean Tindak Lanjut Berkelanjutan (RTL → TL → RTM)</h3>' + addRtlBtn + '</div>',
    rtlRowsHtml,
    '</div>'
  ].join('\n');

  document.getElementById('dash-sync-now').onclick = async () => {
    await syncEngine.loadYear(ctx.year, true);
    renderDashboard(ctx);
    showToast('Dashboard diperbarui dari Google Sheets.', 'ok', 1800);
  };

  hostEl.querySelectorAll('.btn-dash-lock').forEach(btn => {
    btn.onclick = async () => {
      const p = btn.dataset.p;
      const next = btn.dataset.next;
      const alasan = prompt('Alasan mengubah status ' + p + ' menjadi ' + next + ':', next === 'OPEN' ? 'Dibuka kembali untuk revisi' : 'Pengesahan ' + p);
      if (alasan === null) return;
      btn.disabled = true; btn.textContent = '...';
      const r = await apiClient.lockPeriod({ year: ctx.year, periode_kode: p, status_kunci: next, alasan_revisi: alasan });
      if (!r.ok) { btn.disabled = false; return showToast(r.error || 'Gagal.', 'err'); }
      syncEngine.applySavedRecord('period_lock', r.lock, r.db_version, ctx.year);
      showToast('Periode ' + p + ' kini berstatus ' + next + '.', 'ok');
      renderDashboard(ctx);
    };
  });

  const addBtn = document.getElementById('dash-add-rtl');
  if (addBtn) {
    addBtn.onclick = () => openRtlDrawer({
      unit_tim: myUnit,
      kode_klaster_ilp: ['K1', 'K2', 'K3', 'K4', 'K5'].includes(myUnit) ? myUnit : 'K1',
      onSaved: () => renderDashboard(ctx)
    });
  }
  hostEl.querySelectorAll('.btn-edit-rtl').forEach(b => {
    b.onclick = () => openRtlDrawer({ existing: openRtl[Number(b.dataset.idx)], onSaved: () => renderDashboard(ctx) });
  });
}

export default {
  id: 'dashboard-radar',
  async mount(container, ctx) {
    hostEl = container;
    await syncEngine.loadYear(ctx.year, false);
    renderDashboard(ctx);
  },
  onSync(ctx) { renderDashboard(ctx); },
  unmount() { hostEl = null; }
};
