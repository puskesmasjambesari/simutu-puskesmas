import { apiClient } from '../core/api-client.js';
import { authGuard } from '../core/auth-guard.js';
import { snapshotCache } from '../core/snapshot-cache.js';
import { store, showToast } from '../core/store.js';
import { openRtlDrawer } from '../components/rtl-drawer.js';

export default {
  id: 'dashboard-radar',
  async mount(container, ctx) {
    container.innerHTML = `
      <div class="module-sticky-toolbar">
        <div>
          <h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Beranda &amp; Compliance Radar Tim Mutu</h2>
          <small style="color:var(--text-muted)">Tahun ${ctx.year} · Periode Aktif: ${ctx.period} · Peran: ${ctx.user.role}</small>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <a href="#/kp-program" class="btn btn-outline btn-sm">📋 Rekap KP, Budaya &amp; IKP</a>
          <a href="#/report-studio?period=${encodeURIComponent(ctx.period)}" class="btn btn-accent btn-sm">🖨️ Generator Laporan ${ctx.period}</a>
          <button id="dash-btn-refresh" class="btn btn-outline btn-sm">↻ Sinkron Server</button>
        </div>
      </div>
      <div id="dash-body"></div>
    `;

    await snapshotCache.load(ctx.year, false);

    const render = () => {
      const bodyEl = document.getElementById('dash-body');
      if (!bodyEl) return;

      const penetapan = snapshotCache.getTable('penetapan', ctx.year);
      const capaian = snapshotCache.getTable('capaian', ctx.year);
      const risiko = snapshotCache.getTable('risiko', ctx.year);
      const icra = snapshotCache.getTable('icra', ctx.year);
      const audit = snapshotCache.getTable('audit', ctx.year);
      const skm = snapshotCache.getTable('skm', ctx.year);
      const kpProg = snapshotCache.getTable('kp_program', ctx.year);
      const rtl = snapshotCache.getTable('rtl', ctx.year);
      const locksRaw = snapshotCache.getTable('period_lock', ctx.year);

      const aktifInd = penetapan.filter(p => p.status_aktif === 'YA' && (!p.status_siklus || p.status_siklus === 'AKTIF'));
      const waitVal = penetapan.filter(p => p.perlu_validasi === 'YA' && p.status_validasi_awal === 'MENUNGGU_VALIDASI').length;
      const allVerifiable = [...capaian, ...risiko, ...icra, ...audit, ...skm, ...kpProg, ...rtl];
      const waitVerif = allVerifiable.filter(x => x.status_verifikasi === 'MENUNGGU_VERIFIKASI').length;
      const invalidCnt = allVerifiable.filter(x => x.status_verifikasi === 'TIDAK_VALID').length;
      const highRiskIcra = risiko.filter(r => ['HIGH', 'EXTREME'].includes(r.grading)).length +
                           icra.filter(i => i.status_icra === 'AKTIF').length;
      const openRtl = rtl.filter(r => r.status_tl !== 'CLOSED');

      const isKetua = authGuard.isKetuaMutuOrAdmin();
      const epTotal = (ctx.csvData.standar || []).length;

      const periodCodes = ['TW1', 'TW2', 'TW3', 'TW4', 'TAHUNAN'];
      const locks = periodCodes.map(code => {
        const found = locksRaw.find(l => l.periode_kode === code);
        return found || { periode_kode: code, status_kunci: 'OPEN', locked_by: '', locked_at: '', alasan_revisi: '' };
      });

      bodyEl.innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-card" style="border-left-color:var(--brand-navy)">
            <div class="kpi-label">Indikator Mutu Aktif</div>
            <div class="kpi-val">${aktifInd.length}</div>
          </div>
          <div class="kpi-card" style="border-left-color:#d97706">
            <div class="kpi-label">Menunggu Validasi Indikator</div>
            <div class="kpi-val">${waitVal}</div>
          </div>
          <div class="kpi-card" style="border-left-color:#2563eb">
            <div class="kpi-label">Menunggu Verifikasi Ketua</div>
            <div class="kpi-val">${waitVerif}</div>
          </div>
          <div class="kpi-card" style="border-left-color:#dc2626">
            <div class="kpi-label">Perlu Revisi (Tidak Valid)</div>
            <div class="kpi-val">${invalidCnt}</div>
          </div>
          <div class="kpi-card" style="border-left-color:#b91c1c">
            <div class="kpi-label">Risiko Tinggi &amp; ICRA Aktif</div>
            <div class="kpi-val">${highRiskIcra}</div>
          </div>
          <div class="kpi-card" style="border-left-color:#0d6e6e">
            <div class="kpi-label">RTL/TL Belum Tuntas</div>
            <div class="kpi-val">${openRtl.length}</div>
          </div>
        </div>

        ${isKetua && (waitVal + waitVerif > 0) ? `
          <div class="alert alert-warn" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
            <div>
              <strong>Antrean Ketua Mutu:</strong> <b>${waitVal}</b> indikator menunggu validasi dan <b>${waitVerif}</b> entri capaian/rekap menunggu verifikasi.
            </div>
            <a href="#/validasi-ketua" class="btn btn-primary btn-sm">Buka Validasi &amp; Verifikasi →</a>
          </div>
        ` : ''}

        <!-- Siklus Pelaporan Triwulanan & Tahunan + Kunci / Buka Kunci Langsung -->
        <div class="card">
          <div class="card-header">
            <h3>Siklus Pelaporan Triwulanan &amp; Tahunan (${ctx.year})</h3>
            <span class="badge badge-info">Standar Akreditasi: ${epTotal} EP (${store.get('csvVersion')})</span>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Periode</th>
                  <th>Status Kunci</th>
                  <th>Keterangan / Waktu</th>
                  <th>Aksi Laporan &amp; Kunci Periode</th>
                </tr>
              </thead>
              <tbody>
                ${locks.map(l => {
                  const isLocked = l.status_kunci === 'LOCKED';
                  return `
                    <tr>
                      <td><strong>${l.periode_kode}</strong></td>
                      <td>
                        <span class="badge ${isLocked ? 'badge-dark' : 'badge-ok'}">
                          ${isLocked ? '🔒 LOCKED (Terkunci)' : '🔓 OPEN (Terbuka)'}
                        </span>
                      </td>
                      <td><small>${l.locked_by ? `${l.locked_by} (${String(l.locked_at || '').slice(0, 10)}) · ${escapeHtml(l.alasan_revisi || '')}` : '-'}</small></td>
                      <td style="display:flex;gap:6px;flex-wrap:wrap">
                        <a href="#/report-studio?period=${encodeURIComponent(l.periode_kode)}" class="btn btn-accent btn-xs">
                          🖨️ Generate Laporan ${l.periode_kode}
                        </a>
                        ${isKetua && !ctx.isReadOnly ? `
                          <button type="button" class="btn btn-xs ${isLocked ? 'btn-outline' : 'btn-danger'} btn-dash-lock"
                            data-p="${l.periode_kode}" data-next="${isLocked ? 'OPEN' : 'LOCKED'}">
                            ${isLocked ? '🔓 Buka Kunci' : '🔒 Kunci'}
                          </button>
                        ` : ''}
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <!-- Antrean Estafet RTL & TL -->
        <div class="card">
          <div class="card-header">
            <h3>Antrean Tindak Lanjut Berkelanjutan (RTL → TL → RTM)</h3>
            ${!ctx.isReadOnly ? `<button id="dash-add-rtl" class="btn btn-primary btn-xs">+ Tambah RTL Manual</button>` : ''}
          </div>
          ${openRtl.length === 0 ? `<p style="margin:0;color:var(--text-muted)">Belum ada RTL terbuka pada tahun ${ctx.year}.</p>` : `
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr><th>Modul / Klaster</th><th>Periode</th><th>Masalah &amp; RTL</th><th>PJ &amp; Status</th><th>Verifikasi</th><th>Aksi</th></tr>
                </thead>
                <tbody>
                  ${openRtl.map((r, idx) => `
                    <tr>
                      <td><span class="badge badge-inm">${r.source_modul}</span><br/><small>${r.kode_klaster_ilp || '-'}</small></td>
                      <td>${r.periode_asal} → <b>${r.periode_target_tl}</b></td>
                      <td><strong>${escapeHtml(r.masalah_ringkas)}</strong><br/><small style="color:var(--text-muted)">RTL: ${escapeHtml(r.rencana_tl)}</small></td>
                      <td>${escapeHtml(r.pj_tl)}<br/><span class="badge ${r.status_tl === 'CARRIED_OVER' ? 'badge-danger' : 'badge-warn'}">${r.status_tl}</span></td>
                      <td><span class="badge ${r.status_verifikasi === 'VALID' ? 'badge-ok' : r.status_verifikasi === 'TIDAK_VALID' ? 'badge-danger' : 'badge-info'}">${r.status_verifikasi}</span></td>
                      <td><button class="btn btn-outline btn-xs btn-edit-rtl" data-idx="${idx}">Update TL</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      `;

      // Kunci & Buka Kunci Periode Langsung (Update Instan di Memori)
      bodyEl.querySelectorAll('.btn-dash-lock').forEach(btn => {
        btn.onclick = async () => {
          const periode = btn.dataset.p;
          const nextState = btn.dataset.next;
          const defaultReason = nextState === 'OPEN' ? 'Dibuka kembali untuk revisi capaian' : `Pengesahan periode ${periode}`;
          const alasan = prompt(`Alasan mengubah status ${periode} menjadi ${nextState}:`, defaultReason);
          if (alasan === null) return;

          btn.disabled = true;
          btn.textContent = 'Memproses...';
          const res = await apiClient.lockPeriod({
            year: ctx.year, periode_kode: periode, status_kunci: nextState, alasan_revisi: alasan
          });
          if (!res.ok) {
            btn.disabled = false;
            return showToast(res.error || 'Gagal memperbarui status kunci.', 'err');
          }
          snapshotCache.patchRecord('period_lock', res.lock, ctx.year);
          showToast(`Periode ${periode} kini berstatus ${nextState}.`, 'ok');
          render();
        };
      });

      const addBtn = document.getElementById('dash-add-rtl');
      if (addBtn) addBtn.onclick = () => openRtlDrawer({ onSaved: () => render() });
      bodyEl.querySelectorAll('.btn-edit-rtl').forEach(b => {
        b.onclick = () => openRtlDrawer({ existing: openRtl[Number(b.dataset.idx)], onSaved: () => render() });
      });
    };

    document.getElementById('dash-btn-refresh').onclick = async () => {
      showToast('Menyinkronkan snapshot terbaru...', 'ok', 1600);
      await snapshotCache.load(ctx.year, true);
      render();
      showToast('Dashboard diperbarui.', 'ok', 1600);
    };

    render();
  }
};

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
