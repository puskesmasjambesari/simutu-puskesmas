import { apiClient } from '../core/api-client.js';
import { showToast } from '../core/store.js';

export default {
  id: 'mod-admin-rollover',
  async mount(container, ctx) {
    const nextYear = String(Number(ctx.year) + 1);
    container.innerHTML = `
      <div class="module-sticky-toolbar">
        <div>
          <h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Administrasi Sistem, Period Lock &amp; Rollover Tahunan</h2>
          <small style="color:var(--text-muted)">Tahun Aktif: ${ctx.year} · Penguncian Periode · Log Audit · Rollout Tahun ${nextYear}</small>
        </div>
      </div>

      <div class="form-grid-2">
        <div class="card">
          <div class="card-header"><h3>Penguncian Periode (${ctx.year})</h3></div>
          <div id="adm-locks">Memuat status kunci periode...</div>
        </div>

        <div class="card" style="border-top:4px solid #b91c1c">
          <div class="card-header"><h3>🚀 Annual Rollover ke Tahun Anggaran Baru</h3></div>
          <p style="font-size:13px;color:var(--text-muted);margin-top:0">
            Satu klik ini akan mengunci tahun <b>${ctx.year}</b> menjadi Arsip (Read-Only), membuat DB Mutu &amp; DB IKP privat tahun baru,
            mengkloning indikator aktif, serta memindahkan otomatis <b>Risiko Residu tinggi</b>, <b>ICRA aktif</b>, dan <b>RTL belum tuntas</b>.
          </p>
          <form id="rollover-form" class="form-stack">
            <div class="form-grid-2">
              <div class="form-group"><label>Dari Tahun</label><input type="text" name="from_year" value="${ctx.year}" readonly /></div>
              <div class="form-group"><label>Ke Tahun Baru</label><input type="number" name="to_year" value="${nextYear}" required /></div>
            </div>
            <div class="form-group">
              <label>Versi Folder CSV Referensi Baru</label>
              <input type="text" name="csv_version" value="v${ctx.year}" placeholder="Contoh: v${nextYear} (pastikan folder /data/ ada)" required />
            </div>
            <button type="submit" id="btn-run-rollover" class="btn btn-danger" ${ctx.isReadOnly ? 'disabled' : ''}>
              🚀 Jalankan Annual Rollover Sekarang
            </button>
          </form>
          <div id="rollover-result" style="margin-top:10px"></div>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h3>Jejak Audit Perubahan Data Terbaru (SYS_Audit_Log)</h3></div>
        <div id="adm-audit-log">Memuat log audit...</div>
      </div>
    `;

    const loadAdminData = async () => {
      const [rLock, rLog] = await Promise.all([
        apiClient.getModul('period_lock', ctx.year, 'all', true),
        apiClient.getModul('audit_log', ctx.year, 'all', true)
      ]);

      const locks = rLock.ok ? (rLock.rows || []) : [];
      const lockHost = document.getElementById('adm-locks');
      lockHost.innerHTML = `
        <table class="data-table">
          <thead><tr><th>Periode</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            ${locks.map(l => `
              <tr>
                <td><b>${l.periode_kode}</b></td>
                <td><span class="badge ${l.status_kunci === 'LOCKED' ? 'badge-dark' : 'badge-ok'}">${l.status_kunci}</span></td>
                <td>
                  <button class="btn btn-xs ${l.status_kunci === 'LOCKED' ? 'btn-outline' : 'btn-danger'} btn-tgl-lock"
                    data-p="${l.periode_kode}" data-next="${l.status_kunci === 'LOCKED' ? 'OPEN' : 'LOCKED'}" ${ctx.isReadOnly ? 'disabled' : ''}>
                    ${l.status_kunci === 'LOCKED' ? '🔓 Buka Kembali' : '🔒 Kunci Periode'}
                  </button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;

      lockHost.querySelectorAll('.btn-tgl-lock').forEach(b => {
        b.onclick = async () => {
          const alasan = prompt(`Masukkan alasan mengubah status ${b.dataset.p} menjadi ${b.dataset.next}:`, 'Kebijakan Ketua Tim Mutu');
          if (alasan === null) return;
          const res = await apiClient.lockPeriod({
            year: ctx.year,
            periode_kode: b.dataset.p,
            status_kunci: b.dataset.next,
            alasan_revisi: alasan
          });
          if (!res.ok) return showToast(res.error || 'Gagal memperbarui kunci.', 'err');
          showToast(`Periode ${b.dataset.p} disetel ${b.dataset.next}.`, 'ok');
          loadAdminData();
        };
      });

      const logs = (rLog.ok ? (rLog.rows || []) : []).slice(-25).reverse();
      document.getElementById('adm-audit-log').innerHTML = logs.length === 0
        ? '<p style="margin:0;color:var(--text-muted)">Belum ada aktivitas tercatat.</p>'
        : `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Sheet</th><th>ID Record</th></tr></thead>
              <tbody>
                ${logs.map(x => `
                  <tr>
                    <td><small>${String(x.timestamp || '').slice(0, 19).replace('T', ' ')}</small></td>
                    <td>${x.user_key}</td>
                    <td><span class="badge badge-info">${x.aksi}</span></td>
                    <td><small>${x.sheet_target}</small></td>
                    <td><small>${x.record_id}</small></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;
    };

    document.getElementById('rollover-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      if (!confirm(`Yakin menjalankan Annual Rollover dari ${fd.from_year} ke ${fd.to_year}? Tahun ${fd.from_year} akan dikunci menjadi arsip baca-saja.`)) return;

      const btn = document.getElementById('btn-run-rollover');
      btn.disabled = true;
      btn.textContent = 'Memproses rollover lintas DB (15–25 detik)...';

      const res = await apiClient.runRollover(fd);
      btn.disabled = false;
      btn.textContent = '🚀 Jalankan Annual Rollover Sekarang';

      if (!res.ok) {
        showToast(res.error || 'Rollover gagal.', 'err', 5000);
        return;
      }

      const s = res.summary || {};
      document.getElementById('rollover-result').innerHTML = `
        <div class="alert alert-info">
          <strong>Rollover ke ${res.to_year} Berhasil!</strong><br/>
          Indikator dikloning: <b>${s.cloned_indicators || 0}</b> · Risiko Residu: <b>${s.carried_risks || 0}</b> ·
          ICRA Aktif: <b>${s.carried_icra || 0}</b> · RTL Terbuka: <b>${s.carried_rtl || 0}</b>.<br/>
          Muat ulang halaman (F5) agar pemilih tahun otomatis berpindah ke <b>${res.to_year}</b>.
        </div>
      `;
      showToast(`Rollover ke tahun ${res.to_year} selesai!`, 'ok', 6000);
    };

    await loadAdminData();
  }
};
