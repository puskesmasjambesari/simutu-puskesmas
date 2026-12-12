import { apiClient } from '../core/api-client.js';
import { authGuard } from '../core/auth-guard.js';
import { snapshotCache } from '../core/snapshot-cache.js';
import { store, showToast } from '../core/store.js';
import { openRtlDrawer } from '../components/rtl-drawer.js';

let rtmTab = 'rtl'; // 'rtl' | 'rtm'

export default {
  id: 'mod-rtm',
  async mount(container, ctx) {
    container.innerHTML = `
      <div class="module-sticky-toolbar">
        <div>
          <h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Analisis, RTL/TL Berkelanjutan &amp; RTM (${ctx.year})</h2>
          <small style="color:var(--text-muted)">Pemantauan tindak lanjut lintas triwulan, Rapat Tinjauan Manajemen, AI Keputusan &amp; Kunci/Buka Periode</small>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button id="m-tab-rtl" class="btn btn-primary btn-sm">1. Matriks RTL &amp; TL</button>
          <button id="m-tab-rtm" class="btn btn-outline btn-sm">2. Rapat Tinjauan Manajemen (RTM)</button>
          <a href="#/report-studio?period=${encodeURIComponent(ctx.period)}" class="btn btn-accent btn-sm">🖨️ Generator Laporan ${ctx.period}</a>
          <button id="rtm-sync" class="btn btn-outline btn-sm">↻ Sinkron</button>
        </div>
      </div>
      <div id="rtm-stage"></div>
    `;

    await snapshotCache.load(ctx.year, false);
    const rerender = () => renderTab(ctx, rerender);

    document.getElementById('m-tab-rtl').onclick = () => { rtmTab = 'rtl'; rerender(); };
    document.getElementById('m-tab-rtm').onclick = () => { rtmTab = 'rtm'; rerender(); };
    document.getElementById('rtm-sync').onclick = async () => {
      await snapshotCache.load(ctx.year, true);
      rerender();
      showToast('Data RTL & RTM disinkronkan.', 'ok', 1500);
    };

    rerender();
  }
};

function renderTab(ctx, rerender) {
  document.getElementById('m-tab-rtl').className = `btn btn-sm ${rtmTab === 'rtl' ? 'btn-primary' : 'btn-outline'}`;
  document.getElementById('m-tab-rtm').className = `btn btn-sm ${rtmTab === 'rtm' ? 'btn-primary' : 'btn-outline'}`;
  if (rtmTab === 'rtl') renderRtlView(ctx, rerender);
  else renderRtmView(ctx, rerender);
}

function renderRtlView(ctx, rerender) {
  const stage = document.getElementById('rtm-stage');
  const rtlRows = snapshotCache.getTable('rtl', ctx.year);
  const dis = ctx.isReadOnly;

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>Daftar Seluruh Analisis, RTL &amp; Realisasi TL (${rtlRows.length} Item)</h3>
        <button id="btn-new-rtl" class="btn btn-primary btn-sm" ${dis ? 'disabled' : ''}>+ Tambah Analisis &amp; RTL (dengan AI)</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Modul / Klaster</th><th>Periode</th><th>Masalah &amp; Akar Masalah</th><th>RTL &amp; Realisasi TL</th><th>Status &amp; Verifikasi</th><th>Aksi</th></tr></thead>
          <tbody>
            ${rtlRows.length === 0 ? '<tr><td colspan="6" style="color:var(--text-muted)">Belum ada catatan RTL.</td></tr>' :
              rtlRows.map((r, i) => `
                <tr>
                  <td><span class="badge badge-inm">${r.source_modul}</span><br/><small>${r.kode_klaster_ilp}</small></td>
                  <td>${r.periode_asal} → <b>${r.periode_target_tl}</b></td>
                  <td>
                    <strong>${escapeHtml(r.masalah_ringkas)}</strong><br/>
                    <small>Akar: ${escapeHtml(r.akar_masalah)}</small>
                    ${r.status_verifikasi === 'TIDAK_VALID' ? `<div class="alert alert-danger" style="margin-top:4px;padding:4px 6px;font-size:11.5px"><b>Revisi Ketua:</b> ${escapeHtml(r.catatan_verifikasi_ketua)}</div>` : ''}
                  </td>
                  <td>${escapeHtml(r.rencana_tl)}<br/><small style="color:#166534">Realisasi: ${escapeHtml(r.realisasi_tl || '-')}</small></td>
                  <td>
                    <span class="badge ${r.status_tl === 'CLOSED' ? 'badge-ok' : r.status_tl === 'CARRIED_OVER' ? 'badge-danger' : 'badge-warn'}">${r.status_tl}</span><br/>
                    <small>${r.status_verifikasi}</small>
                  </td>
                  <td><button class="btn btn-outline btn-xs btn-upd-rtl" data-i="${i}">✎ Update TL</button></td>
                </tr>
              `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('btn-new-rtl').onclick = () => openRtlDrawer({ onSaved: () => rerender() });
  stage.querySelectorAll('.btn-upd-rtl').forEach(b => {
    b.onclick = () => openRtlDrawer({ existing: rtlRows[Number(b.dataset.i)], onSaved: () => rerender() });
  });
}

function renderRtmView(ctx, rerender) {
  const stage = document.getElementById('rtm-stage');
  const activeRtmPeriode = ['TW1', 'TW2', 'TW3', 'TW4'].includes(ctx.period) ? ctx.period : 'TW1';
  const rtlRows = snapshotCache.getTable('rtl', ctx.year);
  const rtmRows = snapshotCache.getTable('rtm', ctx.year);
  const locks = snapshotCache.getTable('period_lock', ctx.year);

  const lockRec = locks.find(l => l.periode_kode === activeRtmPeriode);
  const isLocked = lockRec && lockRec.status_kunci === 'LOCKED';
  const isKetua = authGuard.isKetuaMutuOrAdmin();
  const canDecide = !ctx.isReadOnly && authGuard.hasRole(['SUPER_ADMIN', 'KETUA_MUTU', 'KETUA_TIM_MUTU', 'KAPUS']);

  const openRtls = rtlRows.filter(r => r.status_tl !== 'CLOSED');
  const agendaNow = rtmRows.filter(r => r.periode_rtm === activeRtmPeriode);

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <div>
          <h3>Rapat Tinjauan Manajemen (RTM) — Periode ${activeRtmPeriode} (${ctx.year})</h3>
          <span class="badge ${isLocked ? 'badge-dark' : 'badge-ok'}">${isLocked ? '🔒 Periode Terkunci (LOCKED)' : '🔓 Periode Terbuka (OPEN)'}</span>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button id="btn-pull-rtm" class="btn btn-primary btn-sm" ${!canDecide ? 'disabled' : ''}>⚡ Tarik Batch RTL Terbuka (${openRtls.length})</button>
          <button id="btn-print-rtm" class="btn btn-accent btn-sm">🖨️ Cetak Bundel RTM</button>
          ${isKetua && !ctx.isReadOnly ? `
            <button id="btn-toggle-lock-tw" class="btn btn-sm ${isLocked ? 'btn-outline' : 'btn-danger'}">
              ${isLocked ? `🔓 Buka Kunci ${activeRtmPeriode}` : `🔒 Kunci ${activeRtmPeriode}`}
            </button>
          ` : ''}
        </div>
      </div>

      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Sumber / ID RTL</th><th>Ringkasan Bahasan RTM</th><th>Keputusan Manajemen &amp; Sumber Daya</th><th>PJ &amp; Tenggat</th><th>Aksi</th></tr></thead>
          <tbody>
            ${agendaNow.length === 0 ? '<tr><td colspan="5" style="color:var(--text-muted)">Belum ada agenda RTM untuk periode ini. Klik "Tarik Batch RTL Terbuka".</td></tr>' :
              agendaNow.map((a, i) => `
                <tr data-i="${i}">
                  <td><span class="badge badge-info">${a.sumber_modul}</span><br/><small>${a.id_rtl_terkait || '-'}</small></td>
                  <td>${escapeHtml(a.ringkasan_masalah)}</td>
                  <td>
                    <textarea class="rtm-kep" rows="2" placeholder="Keputusan Kepala Puskesmas / RTM..." ${!canDecide ? 'disabled' : ''}>${escapeHtml(a.keputusan_manajemen)}</textarea>
                    <input class="rtm-sd" type="text" style="margin-top:4px;width:100%" placeholder="Kebutuhan SDM / Anggaran / Sarpras..." value="${escapeHtml(a.kebutuhan_sumber_daya)}" ${!canDecide ? 'disabled' : ''} />
                  </td>
                  <td>
                    <input class="rtm-pj" type="text" style="width:120px" value="${escapeHtml(a.pj_keputusan)}" placeholder="PJ" ${!canDecide ? 'disabled' : ''} />
                    <input class="rtm-due" type="date" style="margin-top:4px;width:120px" value="${a.batas_waktu || ''}" ${!canDecide ? 'disabled' : ''} />
                  </td>
                  <td style="display:flex;flex-direction:column;gap:4px">
                    <button class="btn btn-accent btn-xs btn-rtm-ai" ${!canDecide ? 'disabled' : ''}>✨ Usul AI</button>
                    <button class="btn btn-primary btn-xs btn-save-rtm" ${!canDecide ? 'disabled' : ''}>💾 Simpan</button>
                  </td>
                </tr>
              `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  // Tarik agenda RTM dalam 1× request Batch (sangat cepat!)
  document.getElementById('btn-pull-rtm').onclick = async (e) => {
    const btn = e.currentTarget;
    const toAdd = openRtls
      .filter(r => !agendaNow.some(a => a.id_rtl_terkait === r.id_rtl))
      .map(r => ({
        id_rtm: `RTM-${ctx.year}-${activeRtmPeriode}-${r.id_rtl}`,
        periode_rtm: activeRtmPeriode,
        tanggal_rtm: new Date().toISOString().slice(0, 10),
        id_rtl_terkait: r.id_rtl,
        sumber_modul: r.source_modul,
        ringkasan_masalah: `${r.masalah_ringkas} | RTL: ${r.rencana_tl}`,
        pj_keputusan: r.pj_tl,
        status_keputusan: 'DIBAHAS'
      }));
    if (!toAdd.length) return showToast('Seluruh RTL terbuka sudah masuk agenda RTM periode ini.', 'ok');

    btn.disabled = true; btn.textContent = 'Menarik batch...';
    const res = await apiClient.saveBatch('rtm', toAdd, ctx.year);
    btn.disabled = false;
    if (!res.ok) return showToast(res.error || 'Gagal menarik agenda RTM.', 'err');

    snapshotCache.patchMany('rtm', res.records || toAdd, ctx.year);
    showToast(`${res.count || toAdd.length} agenda masuk RTM dalam 1× klik.`, 'ok');
    rerender();
  };

  // Bantuan AI untuk merumuskan Keputusan Manajemen & Kebutuhan Sumber Daya
  stage.querySelectorAll('.btn-rtm-ai').forEach(btn => {
    btn.onclick = async () => {
      const tr = btn.closest('tr');
      const rec = agendaNow[Number(tr.dataset.i)];
      btn.disabled = true; btn.textContent = 'AI...';
      const r = await apiClient.generateAI({
        task_type: 'rtm_assist',
        context_data: { periode: activeRtmPeriode, sumber: rec.sumber_modul, masalah: rec.ringkasan_masalah }
      });
      btn.disabled = false; btn.textContent = '✨ Usul AI';
      if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
      if (r.data?.keputusan_manajemen) tr.querySelector('.rtm-kep').value = r.data.keputusan_manajemen;
      if (r.data?.kebutuhan_sumber_daya) tr.querySelector('.rtm-sd').value = r.data.kebutuhan_sumber_daya;
      showToast(`Usulan keputusan RTM disusun AI (${r.provider}).`, 'ok', 1800);
    };
  });

  stage.querySelectorAll('.btn-save-rtm').forEach(btn => {
    btn.onclick = async () => {
      const tr = btn.closest('tr');
      const rec = agendaNow[Number(tr.dataset.i)];
      btn.disabled = true; btn.textContent = '...';
      const res = await apiClient.saveModul('rtm', {
        ...rec,
        keputusan_manajemen: tr.querySelector('.rtm-kep').value.trim(),
        kebutuhan_sumber_daya: tr.querySelector('.rtm-sd').value.trim(),
        pj_keputusan: tr.querySelector('.rtm-pj').value.trim(),
        batas_waktu: tr.querySelector('.rtm-due').value,
        status_keputusan: 'DISAHKAN'
      }, ctx.year);
      btn.disabled = false; btn.textContent = '💾 Simpan';
      if (!res.ok) return showToast(res.error || 'Gagal menyimpan.', 'err');
      snapshotCache.patchRecord('rtm', res.record, ctx.year);
      showToast('Keputusan RTM tersimpan instan.', 'ok');
      rerender();
    };
  });

  // Kunci & Buka Kunci Periode Langsung dari RTM
  const lockBtn = document.getElementById('btn-toggle-lock-tw');
  if (lockBtn) {
    lockBtn.onclick = async () => {
      const nextState = isLocked ? 'OPEN' : 'LOCKED';
      const alasan = prompt(`Alasan mengubah status ${activeRtmPeriode} menjadi ${nextState}:`, isLocked ? 'Dibuka kembali untuk revisi data' : `Pengesahan RTM ${activeRtmPeriode}`);
      if (alasan === null) return;
      const r = await apiClient.lockPeriod({ year: ctx.year, periode_kode: activeRtmPeriode, status_kunci: nextState, alasan_revisi: alasan });
      if (!r.ok) return showToast(r.error || 'Gagal memperbarui status kunci.', 'err');
      snapshotCache.patchRecord('period_lock', r.lock, ctx.year);
      showToast(`Periode ${activeRtmPeriode} kini berstatus ${nextState}.`, 'ok');
      rerender();
    };
  }

  document.getElementById('btn-print-rtm').onclick = () => printRtmBundle(agendaNow, activeRtmPeriode, ctx.year);
}

function printRtmBundle(agendas, periode, year) {
  const cfg = store.get('configMap') || {};
  const win = window.open('', '_blank', 'width=980,height=740');
  win.document.write(`
    <html><head><title>Bundel RTM ${periode} ${year}</title>
    <style>body{font-family:Calibri,sans-serif;font-size:11pt;padding:24px;color:#111}.page-break{page-break-before:always}.kop{text-align:center;border-bottom:2px solid #000;padding-bottom:8px;margin-bottom:16px}table{width:100%;border-collapse:collapse;margin:12px 0;font-size:10pt}th,td{border:1px solid #333;padding:6px;text-align:left;vertical-align:top}th{background:#f1f5f9}.ttd{display:flex;justify-content:space-between;margin-top:32px;text-align:center}</style></head><body>
      <div class="kop"><b>${escapeHtml(cfg.KABUPATEN || '')} — ${escapeHtml(cfg.DINAS || '')}</b><br/><span style="font-size:15pt;font-weight:800">${escapeHtml(cfg.NAMA_PUSKESMAS || '')}</span><br/><small>${escapeHtml(cfg.ALAMAT || '')}</small></div>
      <h3 style="text-align:center">NOTULEN &amp; MATRIKS KEPUTUSAN RAPAT TINJAUAN MANAJEMEN (RTM)<br/>PERIODE ${periode} TAHUN ${year}</h3>
      <table>
        <thead><tr><th>No</th><th>Modul</th><th>Masalah &amp; Capaian/Temuan</th><th>Keputusan Manajemen</th><th>Kebutuhan Sumber Daya</th><th>PJ &amp; Tenggat</th></tr></thead>
        <tbody>
          ${agendas.map((a, i) => `<tr><td>${i + 1}</td><td>${a.sumber_modul}</td><td>${escapeHtml(a.ringkasan_masalah)}</td><td>${escapeHtml(a.keputusan_manajemen || '-')}</td><td>${escapeHtml(a.kebutuhan_sumber_daya || '-')}</td><td>${escapeHtml(a.pj_keputusan || '-')}<br/>${a.batas_waktu || '-'}</td></tr>`).join('')}
        </tbody>
      </table>
      <div class="ttd">
        <div style="width:45%">Notulis / Ketua Mutu<br/><br/><br/><br/><u><b>${escapeHtml(cfg.NAMA_KETUA_MUTU || '')}</b></u></div>
        <div style="width:45%">Mengetahui,<br/>Kepala ${escapeHtml(cfg.NAMA_PUSKESMAS || '')}<br/><br/><br/><br/><u><b>${escapeHtml(cfg.NAMA_KAPUS || '')}</b></u></div>
      </div>
      <div class="page-break"></div>
      <h3 style="text-align:center">DAFTAR HADIR RAPAT TINJAUAN MANAJEMEN (RTM) — ${periode} ${year}</h3>
      <table>
        <thead><tr><th style="width:40px">No</th><th>Nama Peserta</th><th>Jabatan / Klaster ILP / Tim</th><th style="width:160px">Tanda Tangan</th></tr></thead>
        <tbody>${Array.from({ length: 15 }, (_, i) => `<tr><td>${i + 1}</td><td style="height:28px"></td><td></td><td></td></tr>`).join('')}</tbody>
      </table>
    </body></html>
  `);
  win.document.close(); win.focus(); win.print();
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
