import { apiClient } from '../core/api-client.js';
import { authGuard } from '../core/auth-guard.js';
import { showToast } from '../core/store.js';

export default {
  id: 'mod-kp-ikp-private',
  async mount(container, ctx) {
    container.innerHTML = `
      <div class="module-sticky-toolbar">
        <div>
          <h2 style="margin:0;font-size:18px;color:#991b1b">🔒 Ruang Privat IKP &amp; Survei Budaya KP (${ctx.year})</h2>
          <small style="color:var(--text-muted)">Terisolasi di DB_KP_SENSITIF · Zero-Cache · Khusus Tim KP &amp; Kepala Puskesmas</small>
        </div>
      </div>
      <div id="ikp-priv-stage"></div>
    `;

    if (!authGuard.getIkpToken()) {
      renderPinGate(ctx);
    } else {
      await loadPrivateDashboard(ctx);
    }
  }
};

function renderPinGate(ctx) {
  const stage = document.getElementById('ikp-priv-stage');
  stage.innerHTML = `
    <div class="card" style="max-width:440px;margin:20px auto">
      <div class="card-header"><h3>Verifikasi Ulang PIN (Step-Up Auth 15 Menit)</h3></div>
      <p style="font-size:13px;color:var(--text-muted);margin-top:0">
        Demi menjaga kerahasiaan data Insiden Keselamatan Pasien, masukkan kembali PIN akun Anda untuk membuka ruang privat ini.
      </p>
      <form id="ikp-unlock-form" class="form-stack">
        <div class="form-group">
          <label>PIN Verifikasi</label>
          <input type="password" id="ikp-pin-input" required placeholder="Masukkan PIN Anda" />
        </div>
        <button type="submit" class="btn btn-danger">🔓 Buka Ruang Privat IKP</button>
      </form>
    </div>
  `;

  document.getElementById('ikp-unlock-form').onsubmit = async (e) => {
    e.preventDefault();
    const pin = document.getElementById('ikp-pin-input').value.trim();
    const res = await apiClient.unlockIkp(pin);
    if (!res.ok) return showToast(res.error || 'PIN verifikasi salah.', 'err');
    authGuard.setIkpToken(res.ikp_token, res.expires_in || 900);
    showToast('Ruang privat IKP terbuka selama 15 menit.', 'ok');
    await loadPrivateDashboard(ctx);
  };
}

async function loadPrivateDashboard(ctx) {
  const stage = document.getElementById('ikp-priv-stage');
  stage.innerHTML = '<div class="card">Memuat data terisolasi dari DB_KP_SENSITIF...</div>';

  const res = await apiClient.listPrivateIkp(ctx.year);
  if (!res.ok) {
    authGuard.setIkpToken('', 0);
    showToast(res.error || 'Sesi privat IKP berakhir.', 'warn');
    renderPinGate(ctx);
    return;
  }

  const ikpList = res.ikp_list || [];
  const budayaList = res.budaya_list || [];
  const avgBudaya = budayaList.length
    ? Math.round((budayaList.reduce((s, r) => s + Number(r.skor_positif_persen || 0), 0) / budayaList.length) * 100) / 100
    : 0;

  stage.innerHTML = `
    <div class="card" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
      <div>
        <strong>Total Laporan IKP (${ctx.year}): ${ikpList.length} kasus</strong> ·
        <strong>Responden Budaya KP: ${budayaList.length} staf (Rata-rata Positif: ${avgBudaya}%)</strong>
      </div>
      <div style="display:flex;gap:8px;align-items:center">
        <select id="ikp-pub-tw" class="select-compact" style="color:var(--text-main);border-color:var(--border-color);background:#fff">
          <option value="TW1">TW1</option><option value="TW2">TW2</option><option value="TW3">TW3</option><option value="TW4">TW4</option>
        </select>
        <button id="btn-pub-agg" class="btn btn-primary btn-sm">📤 Publikasikan Agregat Anonim ke Mutu Utama</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header"><h3>Daftar Laporan IKP (Investigasi, Grading Warna &amp; Rekomendasi Sistem)</h3></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th>ID / Tgl / Unit</th><th>Jenis &amp; Kronologi</th><th>Grading Warna</th><th>Investigasi / RCA &amp; Rekomendasi Sistem</th><th>Simpan</th></tr>
          </thead>
          <tbody>
            ${ikpList.length === 0 ? '<tr><td colspan="5" style="color:var(--text-muted)">Belum ada laporan IKP pada tahun ini.</td></tr>' :
              ikpList.map((r, i) => `
                <tr data-i="${i}">
                  <td><b>${r.id_ikp}</b><br/><small>${r.tanggal_kejadian} (${r.periode_tw})<br/>${escapeHtml(r.unit_lokasi)}</small></td>
                  <td><span class="badge badge-danger">${r.jenis_insiden}</span><br/><small>${escapeHtml(r.kronologi)}</small></td>
                  <td>
                    <select class="ikp-grade">
                      ${['BELUM_GRADING', 'BIRU', 'HIJAU', 'KUNING', 'MERAH'].map(g => `<option value="${g}" ${r.grading_warna === g ? 'selected' : ''}>${g}</option>`).join('')}
                    </select>
                    <select class="ikp-status" style="margin-top:4px">
                      ${['BARU', 'INVESTIGASI', 'SELESAI'].map(st => `<option value="${st}" ${r.status_kasus === st ? 'selected' : ''}>${st}</option>`).join('')}
                    </select>
                  </td>
                  <td>
                    <textarea class="ikp-rca" rows="2" placeholder="Hasil investigasi sederhana / RCA...">${escapeHtml(r.investigasi_atau_rca)}</textarea>
                    <textarea class="ikp-rek" rows="2" style="margin-top:4px" placeholder="Rekomendasi perbaikan sistem (anonim untuk RTM)...">${escapeHtml(r.rekomendasi_sistem)}</textarea>
                  </td>
                  <td><button class="btn btn-primary btn-xs btn-ikp-upd">💾</button></td>
                </tr>
              `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('btn-pub-agg').onclick = async () => {
    const tw = document.getElementById('ikp-pub-tw').value;
    const r = await apiClient.publishIkpAggregate({ year: ctx.year, periode_tw: tw });
    if (!r.ok) return showToast(r.error || 'Gagal mempublikasikan agregat.', 'err');
    showToast(`Agregat anonim IKP & Budaya KP (${tw}) berhasil dipublikasikan ke Mutu Utama.`, 'ok');
  };

  stage.querySelectorAll('.btn-ikp-upd').forEach(btn => {
    btn.onclick = async () => {
      const tr = btn.closest('tr');
      const rec = ikpList[Number(tr.dataset.i)];
      const r = await apiClient.updatePrivateIkp({
        year: ctx.year,
        id_ikp: rec.id_ikp,
        grading_warna: tr.querySelector('.ikp-grade').value,
        status_kasus: tr.querySelector('.ikp-status').value,
        investigasi_atau_rca: tr.querySelector('.ikp-rca').value.trim(),
        rekomendasi_sistem: tr.querySelector('.ikp-rek').value.trim()
      });
      if (!r.ok) return showToast(r.error || 'Gagal memperbarui kasus IKP.', 'err');
      showToast(`Kasus ${rec.id_ikp} diperbarui.`, 'ok');
      await loadPrivateDashboard(ctx);
    };
  });
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
