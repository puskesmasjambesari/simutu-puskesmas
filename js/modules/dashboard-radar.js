import { apiClient } from '../core/api-client.js';
import { authGuard } from '../core/auth-guard.js';
import { store, showToast } from '../core/store.js';
import { openAnonymousIkpModal, openAnonymousBudayaModal } from '../main.js';
import { openRtlDrawer } from '../components/rtl-drawer.js';

export default {
  id: 'dashboard-radar',
  async mount(container, ctx) {
    container.innerHTML = `
      <div class="module-sticky-toolbar">
        <div>
          <h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Beranda &amp; Compliance Radar Mutu</h2>
          <small style="color:var(--text-muted)">Tahun ${ctx.year} · Periode Aktif: ${ctx.period} · Peran: ${ctx.user.role}</small>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button id="dash-btn-ikp" class="btn btn-outline-danger btn-sm">🔒 Lapor IKP (Anonim)</button>
          <button id="dash-btn-budaya" class="btn btn-outline btn-sm">📋 Survei Budaya KP</button>
          ${authGuard.hasRole(['SUPER_ADMIN', 'KETUA_MUTU', 'KAPUS', 'PJ_TIM']) ? `
            <button id="dash-btn-report" class="btn btn-accent btn-sm">🖨️ Buka Generator Laporan ${ctx.period}</button>
          ` : ''}
          <button id="dash-btn-refresh" class="btn btn-outline btn-sm">↻ Muat Ulang</button>
        </div>
      </div>

      <div id="dash-body">
        <div class="card"><p style="margin:0;color:var(--text-muted)">Memuat data radar mutu dari server...</p></div>
      </div>
    `;

    document.getElementById('dash-btn-ikp').onclick = openAnonymousIkpModal;
    document.getElementById('dash-btn-budaya').onclick = openAnonymousBudayaModal;
    const repBtn = document.getElementById('dash-btn-report');
    if (repBtn) {
      repBtn.onclick = () => {
        window.location.hash = `#/report-studio?period=${encodeURIComponent(ctx.period)}`;
      };
    }

    const loadData = async (fresh = false) => {
      const res = await apiClient.getModul('dashboard', ctx.year, ctx.period, fresh);
      const bodyEl = document.getElementById('dash-body');
      if (!bodyEl) return;

      if (!res.ok) {
        bodyEl.innerHTML = `<div class="card"><div class="alert alert-danger">${res.error || 'Gagal memuat dashboard.'}</div></div>`;
        return;
      }

      const kpi = res.kpi || {};
      const locks = res.locks || [];
      const openRtl = res.openRtl || [];
      const isKetua = authGuard.isKetuaMutuOrAdmin();
      const epTotal = (ctx.csvData.standar || []).length;

      bodyEl.innerHTML = `
        <div class="kpi-grid">
          <div class="kpi-card" style="border-left-color:var(--brand-navy)">
            <div class="kpi-label">Indikator Mutu Aktif</div>
            <div class="kpi-val">${kpi.total_indikator || 0}</div>
          </div>
          <div class="kpi-card" style="border-left-color:#d97706">
            <div class="kpi-label">Menunggu Validasi Indikator</div>
            <div class="kpi-val">${kpi.menunggu_validasi_indikator || 0}</div>
          </div>
          <div class="kpi-card" style="border-left-color:#2563eb">
            <div class="kpi-label">Menunggu Verifikasi Ketua</div>
            <div class="kpi-val">${kpi.menunggu_verifikasi_ketua || 0}</div>
          </div>
          <div class="kpi-card" style="border-left-color:#dc2626">
            <div class="kpi-label">Perlu Revisi PJ (Tidak Valid)</div>
            <div class="kpi-val">${kpi.perlu_revisi_pj || 0}</div>
          </div>
          <div class="kpi-card" style="border-left-color:#b91c1c">
            <div class="kpi-label">Risiko Tinggi/Ekstrem &amp; ICRA Aktif</div>
            <div class="kpi-val">${(kpi.risiko_tinggi_ekstrem || 0) + (kpi.icra_aktif || 0)}</div>
          </div>
          <div class="kpi-card" style="border-left-color:#0d6e6e">
            <div class="kpi-label">RTL/TL Belum Tuntas (Open)</div>
            <div class="kpi-val">${kpi.rtl_open || 0}</div>
          </div>
        </div>

        ${isKetua && ((kpi.menunggu_validasi_indikator || 0) + (kpi.menunggu_verifikasi_ketua || 0) > 0) ? `
          <div class="alert alert-warn" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
            <div>
              <strong>Perhatian Ketua Tim Mutu:</strong> Terdapat
              <b>${kpi.menunggu_validasi_indikator || 0}</b> penetapan indikator menunggu validasi dan
              <b>${kpi.menunggu_verifikasi_ketua || 0}</b> capaian/laporan menunggu verifikasi.
            </div>
            <a href="#/validasi-ketua" class="btn btn-primary btn-sm">Buka Kotak Masuk Validasi &amp; Verifikasi →</a>
          </div>
        ` : ''}

        <!-- Status Periode Triwulanan & Tombol Generator Laporan -->
        <div class="card">
          <div class="card-header">
            <h3>Siklus Pelaporan Triwulanan &amp; Tahunan (${ctx.year})</h3>
            <span class="badge badge-info">Referensi Standar Akreditasi: ${epTotal} EP (${store.get('csvVersion')})</span>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Periode</th>
                  <th>Status Penguncian</th>
                  <th>Dikunci Oleh / Waktu</th>
                  <th>Aksi Cepat</th>
                </tr>
              </thead>
              <tbody>
                ${(locks.length ? locks : ['TW1', 'TW2', 'TW3', 'TW4', 'TAHUNAN'].map(p => ({ periode_kode: p, status_kunci: 'OPEN' }))).map(l => `
                  <tr>
                    <td><strong>${l.periode_kode}</strong></td>
                    <td>
                      <span class="badge ${l.status_kunci === 'LOCKED' ? 'badge-dark' : 'badge-ok'}">
                        ${l.status_kunci === 'LOCKED' ? '🔒 LOCKED (Final)' : '● OPEN'}
                      </span>
                    </td>
                    <td>${l.locked_by ? `${l.locked_by} (${String(l.locked_at || '').slice(0, 10)})` : '-'}</td>
                    <td style="display:flex;gap:6px;flex-wrap:wrap">
                      ${authGuard.hasRole(['SUPER_ADMIN', 'KETUA_MUTU', 'KAPUS', 'PJ_TIM']) ? `
                        <a href="#/report-studio?period=${encodeURIComponent(l.periode_kode)}" class="btn btn-accent btn-xs">
                          🖨️ Generate Laporan ${l.periode_kode}
                        </a>
                      ` : '<span style="color:var(--text-muted)">Akses Baca</span>'}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <!-- Antrean Estafet RTL & TL Berkelanjutan -->
        <div class="card">
          <div class="card-header">
            <h3>Antrean Tindak Lanjut Berkelanjutan (RTL → TL → RTM)</h3>
            ${!ctx.isReadOnly && ctx.user.role !== 'KARYAWAN' ? `
              <button id="dash-add-rtl" class="btn btn-primary btn-xs">+ Tambah RTL Manual</button>
            ` : ''}
          </div>
          ${openRtl.length === 0 ? `
            <p style="margin:0;color:var(--text-muted)">Belum ada catatan RTL terbuka pada tahun ${ctx.year}.</p>
          ` : `
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Modul / Klaster</th>
                    <th>Asal → Target</th>
                    <th>Masalah &amp; Rencana TL</th>
                    <th>PJ &amp; Status</th>
                    <th>Verifikasi Ketua</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  ${openRtl.map((r, idx) => `
                    <tr>
                      <td>
                        <span class="badge badge-inm">${r.source_modul}</span><br/>
                        <small>${r.kode_klaster_ilp || '-'}</small>
                      </td>
                      <td>${r.periode_asal} → <b>${r.periode_target_tl}</b></td>
                      <td>
                        <strong>${escapeHtml(r.masalah_ringkas)}</strong><br/>
                        <small style="color:var(--text-muted)">RTL: ${escapeHtml(r.rencana_tl)}</small>
                      </td>
                      <td>
                        ${escapeHtml(r.pj_tl)}<br/>
                        <span class="badge ${r.status_tl === 'CARRIED_OVER' ? 'badge-danger' : 'badge-warn'}">${r.status_tl}</span>
                      </td>
                      <td>${renderVerifBadge(r.status_verifikasi)}</td>
                      <td>
                        <button class="btn btn-outline btn-xs btn-edit-rtl" data-idx="${idx}">Update TL</button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      `;

      const addBtn = document.getElementById('dash-add-rtl');
      if (addBtn) {
        addBtn.onclick = () => openRtlDrawer({ onSaved: () => loadData(true) });
      }
      bodyEl.querySelectorAll('.btn-edit-rtl').forEach(btn => {
        btn.onclick = () => {
          const item = openRtl[Number(btn.dataset.idx)];
          openRtlDrawer({ existing: item, onSaved: () => loadData(true) });
        };
      });
    };

    document.getElementById('dash-btn-refresh').onclick = () => {
      showToast('Menyegarkan data terbaru dari database...', 'ok', 1800);
      loadData(true);
    };

    await loadData(false);
  }
};

function renderVerifBadge(status) {
  if (status === 'VALID') return '<span class="badge badge-ok">✓ Valid</span>';
  if (status === 'TIDAK_VALID') return '<span class="badge badge-danger">✗ Revisi</span>';
  return '<span class="badge badge-info">⏳ Menunggu</span>';
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}
