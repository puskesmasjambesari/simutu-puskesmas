import { apiClient } from '../core/api-client.js';
import { snapshotCache } from '../core/snapshot-cache.js';
import { draftDB } from '../core/draft-db.js';
import { store, showToast } from '../core/store.js';

const ROLE_OPTIONS = [
  { code: 'KETUA_MUTU', label: 'Ketua Mutu (Validasi, Verifikasi, Kunci/Buka Periode & Kelola User)' },
  { code: 'KETUA_TIM_MUTU', label: 'Ketua Tim Mutu (Penetapan, Input, Evaluasi, RTM & Laporan)' },
  { code: 'ANGGOTA_TIM_MUTU', label: 'Anggota Tim Mutu (Input Capaian, Evaluasi & RTL/TL)' },
  { code: 'KAPUS', label: 'Kepala Puskesmas (Monitoring, Keputusan RTM & Laporan)' },
  { code: 'SUPER_ADMIN', label: 'Super Admin Sistem (Akses Penuh + Reset Data Uji Coba)' }
];

const SCOPE_OPTIONS = [
  { code: 'ALL', label: 'ALL (Seluruh Tim & Klaster)' },
  { code: 'K1', label: 'Klaster 1 (Manajemen)' },
  { code: 'K2', label: 'Klaster 2 (Ibu & Anak)' },
  { code: 'K3', label: 'Klaster 3 (Dewasa & Lansia)' },
  { code: 'K4', label: 'Klaster 4 (P2 & Kesling)' },
  { code: 'K5', label: 'Lintas Klaster (UGD/Farmasi/Lab/Gigi/VK)' },
  { code: 'PPI', label: 'Tim PPI' },
  { code: 'KP', label: 'Tim Keselamatan Pasien (KP)' },
  { code: 'MFK', label: 'Tim MFK' },
  { code: 'K3_TIM', label: 'Tim K3' },
  { code: 'MR', label: 'Tim Manajemen Risiko (MR)' },
  { code: 'SKM', label: 'Tim SKM' },
  { code: 'AUDIT', label: 'Tim Audit Internal' }
];

let admTab = 'users'; // 'users' | 'locks' | 'rollover' | 'reset'
let usersList = [];

export default {
  id: 'mod-admin-rollover',
  async mount(container, ctx) {
    const myRole = String(ctx.user?.role || '').trim().toUpperCase();
    const isSuperAdmin = myRole === 'SUPER_ADMIN';
    if (!isSuperAdmin && admTab === 'reset') admTab = 'users';

    container.innerHTML = `
      <div class="module-sticky-toolbar">
        <div>
          <h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Administrasi User, Kunci Periode &amp; Rollover Tahunan</h2>
          <small style="color:var(--text-muted)">Tahun Aktif: ${ctx.year} · Role Anda: <b>${escapeHtml(myRole || '-')}</b></small>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button id="adm-t-users" class="btn btn-primary btn-sm">1. Manajemen User &amp; Role</button>
          <button id="adm-t-locks" class="btn btn-outline btn-sm">2. Kunci &amp; Buka Periode</button>
          <button id="adm-t-roll" class="btn btn-outline btn-sm">3. Rollover &amp; Audit Log</button>
          ${isSuperAdmin ? '<button id="adm-t-reset" class="btn btn-outline-danger btn-sm">4. ⚠️ Reset Data</button>' : ''}
        </div>
      </div>
      <div id="adm-stage"><div class="card">Memuat data administrasi...</div></div>
    `;

    await snapshotCache.load(ctx.year, false);
    const uRes = await apiClient.listUsers();
    usersList = uRes.ok ? (uRes.users || []) : (store.get('usersDirectory') || []);

    const rerender = () => {
      document.getElementById('adm-t-users').className = `btn btn-sm ${admTab === 'users' ? 'btn-primary' : 'btn-outline'}`;
      document.getElementById('adm-t-locks').className = `btn btn-sm ${admTab === 'locks' ? 'btn-primary' : 'btn-outline'}`;
      document.getElementById('adm-t-roll').className = `btn btn-sm ${admTab === 'rollover' ? 'btn-primary' : 'btn-outline'}`;
      const resetTabBtn = document.getElementById('adm-t-reset');
      if (resetTabBtn) {
        resetTabBtn.className = `btn btn-sm ${admTab === 'reset' ? 'btn-danger' : 'btn-outline-danger'}`;
      }

      if (admTab === 'users') renderUsersTab(ctx, rerender);
      else if (admTab === 'locks') renderLocksTab(ctx, rerender);
      else if (admTab === 'rollover') renderRolloverAuditTab(ctx);
      else if (admTab === 'reset' && isSuperAdmin) renderResetTab(ctx);
    };

    document.getElementById('adm-t-users').onclick = () => { admTab = 'users'; rerender(); };
    document.getElementById('adm-t-locks').onclick = () => { admTab = 'locks'; rerender(); };
    document.getElementById('adm-t-roll').onclick = () => { admTab = 'rollover'; rerender(); };
    const resetTabBtn = document.getElementById('adm-t-reset');
    if (resetTabBtn) resetTabBtn.onclick = () => { admTab = 'reset'; rerender(); };

    rerender();
  }
};

/* ==================== TAB 1: MANAJEMEN USER CRUD ==================== */
function renderUsersTab(ctx, rerender) {
  const stage = document.getElementById('adm-stage');
  const myKey = ctx.user?.user_key || '';

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 id="u-form-title">Tambah User Baru / Pengaturan Hak Akses</h3>
        <button type="button" id="u-btn-reset" class="btn btn-outline btn-xs">↺ Mode Tambah Baru</button>
      </div>
      <form id="u-form" class="form-stack">
        <input type="hidden" name="user_key" id="u-key" value="" />
        <div class="form-grid-2">
          <div class="form-group">
            <label>Nama Lengkap &amp; Gelar</label>
            <input type="text" id="u-nama" name="nama_lengkap" required placeholder="Contoh: dr. Siti Aminah / Anwar Hidayat, Amd.Kep" />
          </div>
          <div class="form-group">
            <label>NIP / Username Login</label>
            <input type="text" id="u-nip" name="nip" required placeholder="Contoh: 19811230... atau ketua_ppi" />
          </div>
          <div class="form-group">
            <label>Peran / Role Akses</label>
            <select id="u-role" name="role" required>
              ${ROLE_OPTIONS.map(r => `<option value="${r.code}">${r.label}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Lingkup Klaster ILP / Tim Mutu</label>
            <select id="u-scope" name="scope_klaster_tim" required>
              ${SCOPE_OPTIONS.map(s => `<option value="${s.code}">${s.label}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>PIN Akses <small style="font-weight:400;color:var(--text-muted)">(Wajib saat tambah baru; kosongkan saat edit jika tetap)</small></label>
            <input type="password" id="u-pin" name="pin" placeholder="Minimal 4 karakter / angka" />
          </div>
          <div class="form-group">
            <label>Status Akun</label>
            <select id="u-aktif" name="aktif">
              <option value="YA">YA (Aktif Dapat Login)</option>
              <option value="TIDAK">TIDAK (Nonaktif)</option>
            </select>
          </div>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button type="submit" id="u-save-btn" class="btn btn-primary btn-sm">💾 Simpan User</button>
        </div>
      </form>
    </div>

    <div class="card">
      <div class="card-header">
        <h3>Daftar Pengguna Terdaftar (${usersList.length} Akun)</h3>
        <button type="button" id="u-reload" class="btn btn-outline btn-xs">↻ Muat Ulang User</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th>Nama Lengkap</th><th>NIP / ID Login</th><th>Role Akses</th><th>Klaster / Tim</th><th>Status</th><th>Aksi</th></tr>
          </thead>
          <tbody>
            ${usersList.length === 0 ? '<tr><td colspan="6" style="color:var(--text-muted)">Belum ada data user.</td></tr>' :
              usersList.map((u, i) => `
                <tr>
                  <td><strong>${escapeHtml(u.nama_lengkap)}</strong><br/><small style="color:var(--text-muted)">${escapeHtml(u.user_key)}</small></td>
                  <td><code>${escapeHtml(u.nip)}</code></td>
                  <td><span class="badge ${roleBadgeClass(u.role)}">${roleLabelShort(u.role)}</span></td>
                  <td>${escapeHtml(u.scope_klaster_tim || 'ALL')}</td>
                  <td><span class="badge ${u.aktif === 'YA' ? 'badge-ok' : 'badge-dark'}">${escapeHtml(u.aktif)}</span></td>
                  <td style="display:flex;gap:4px;flex-wrap:wrap">
                    <button type="button" class="btn btn-outline btn-xs u-edit" data-i="${i}">✎ Edit / Reset PIN</button>
                    <button type="button" class="btn btn-danger btn-xs u-del" data-i="${i}" ${u.user_key === myKey ? 'disabled title="Tidak bisa menghapus akun sendiri"' : ''}>🗑 Hapus</button>
                  </td>
                </tr>
              `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('u-btn-reset').onclick = () => {
    document.getElementById('u-form').reset();
    document.getElementById('u-key').value = '';
    document.getElementById('u-form-title').textContent = 'Tambah User Baru / Pengaturan Hak Akses';
    document.getElementById('u-save-btn').textContent = '💾 Simpan User Baru';
  };

  document.getElementById('u-reload').onclick = async () => {
    const r = await apiClient.listUsers();
    if (r.ok) {
      usersList = r.users || [];
      store.set({ usersDirectory: usersList });
      rerender();
      showToast('Daftar user diperbarui.', 'ok', 1500);
    }
  };

  document.getElementById('u-form').onsubmit = async (e) => {
    e.preventDefault();
    const btn = document.getElementById('u-save-btn');
    const fd = Object.fromEntries(new FormData(e.target).entries());
    if (!fd.user_key && String(fd.pin || '').trim().length < 4) {
      return showToast('PIN minimal 4 karakter wajib diisi untuk user baru.', 'warn');
    }
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';
    const res = await apiClient.saveUser(fd);
    btn.disabled = false;
    btn.textContent = '💾 Simpan User';
    if (!res.ok) return showToast(res.error || 'Gagal menyimpan user.', 'err');

    const saved = res.user;
    const idx = usersList.findIndex(u => u.user_key === saved.user_key);
    if (idx >= 0) usersList[idx] = saved;
    else usersList.push(saved);
    store.set({ usersDirectory: [...usersList] });

    showToast(`Akun ${saved.nama_lengkap} (${roleLabelShort(saved.role)}) berhasil disimpan.`, 'ok');
    rerender();
  };

  stage.querySelectorAll('.u-edit').forEach(b => {
    b.onclick = () => {
      const u = usersList[Number(b.dataset.i)];
      document.getElementById('u-key').value = u.user_key;
      document.getElementById('u-nama').value = u.nama_lengkap || '';
      document.getElementById('u-nip').value = u.nip || '';
      const roleSel = document.getElementById('u-role');
      if (!Array.from(roleSel.options).some(o => o.value === u.role)) {
        roleSel.add(new Option(`${u.role} (Role Lama)`, u.role));
      }
      roleSel.value = u.role;
      const scopeSel = document.getElementById('u-scope');
      if (!Array.from(scopeSel.options).some(o => o.value === u.scope_klaster_tim)) {
        scopeSel.add(new Option(u.scope_klaster_tim, u.scope_klaster_tim));
      }
      scopeSel.value = u.scope_klaster_tim || 'ALL';
      document.getElementById('u-aktif').value = u.aktif === 'TIDAK' ? 'TIDAK' : 'YA';
      document.getElementById('u-pin').value = '';
      document.getElementById('u-form-title').textContent = `Edit User: ${u.nama_lengkap}`;
      document.getElementById('u-save-btn').textContent = '💾 Simpan Perubahan User';
      document.getElementById('u-form').scrollIntoView({ behavior: 'smooth' });
    };
  });

  stage.querySelectorAll('.u-del').forEach(b => {
    b.onclick = async () => {
      const u = usersList[Number(b.dataset.i)];
      if (!confirm(`Hapus permanen akun "${u.nama_lengkap}" (${u.nip})?`)) return;
      b.disabled = true;
      b.textContent = '...';
      const res = await apiClient.deleteUser(u.user_key);
      if (!res.ok) {
        b.disabled = false;
        b.textContent = '🗑 Hapus';
        return showToast(res.error || 'Gagal menghapus user.', 'err');
      }
      usersList = usersList.filter(x => x.user_key !== u.user_key);
      store.set({ usersDirectory: [...usersList] });
      showToast(`Akun ${u.nama_lengkap} dihapus.`, 'ok');
      rerender();
    };
  });
}

/* ==================== TAB 2: KUNCI & BUKA KEMBALI PERIODE ==================== */
function renderLocksTab(ctx, rerender) {
  const stage = document.getElementById('adm-stage');
  const rawLocks = snapshotCache.getTable('period_lock', ctx.year);
  const periods = ['TW1', 'TW2', 'TW3', 'TW4', 'TAHUNAN'].map(p =>
    rawLocks.find(l => l.periode_kode === p) || { periode_kode: p, status_kunci: 'OPEN', locked_by: '', locked_at: '', alasan_revisi: '' }
  );

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>Kontrol Kunci &amp; Pembukaan Kembali Periode (${ctx.year})</h3>
        <span class="badge badge-info">Periode Terkunci Dapat Dibuka Kembali Kapan Saja</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Periode</th><th>Status</th><th>Diubah Oleh / Waktu</th><th>Catatan / Alasan</th><th>Aksi</th></tr></thead>
          <tbody>
            ${periods.map(l => {
              const isLocked = l.status_kunci === 'LOCKED';
              return `
                <tr>
                  <td><strong>${l.periode_kode}</strong></td>
                  <td><span class="badge ${isLocked ? 'badge-dark' : 'badge-ok'}">${isLocked ? '🔒 LOCKED' : '🔓 OPEN'}</span></td>
                  <td><small>${l.locked_by ? `${escapeHtml(l.locked_by)} · ${String(l.locked_at || '').slice(0, 16).replace('T', ' ')}` : '-'}</small></td>
                  <td><small>${escapeHtml(l.alasan_revisi || '-')}</small></td>
                  <td>
                    <button type="button" class="btn btn-xs ${isLocked ? 'btn-success' : 'btn-danger'} btn-tgl-lock"
                      data-p="${l.periode_kode}" data-next="${isLocked ? 'OPEN' : 'LOCKED'}" ${ctx.isReadOnly ? 'disabled' : ''}>
                      ${isLocked ? '🔓 Buka Kunci Kembali' : '🔒 Kunci Periode'}
                    </button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  stage.querySelectorAll('.btn-tgl-lock').forEach(btn => {
    btn.onclick = async () => {
      const p = btn.dataset.p;
      const next = btn.dataset.next;
      const alasan = prompt(
        `Masukkan alasan mengubah status ${p} menjadi ${next}:`,
        next === 'OPEN' ? 'Dibuka kembali untuk revisi/pembaruan capaian' : `Pengesahan final periode ${p}`
      );
      if (alasan === null) return;
      btn.disabled = true;
      btn.textContent = 'Memproses...';
      const res = await apiClient.lockPeriod({ year: ctx.year, periode_kode: p, status_kunci: next, alasan_revisi: alasan });
      if (!res.ok) {
        btn.disabled = false;
        return showToast(res.error || 'Gagal memperbarui status kunci.', 'err');
      }
      snapshotCache.patchRecord('period_lock', res.lock, ctx.year);
      showToast(`Periode ${p} kini berstatus ${next}.`, 'ok');
      rerender();
    };
  });
}

/* ==================== TAB 3: ANNUAL ROLLOVER & AUDIT LOG ==================== */
function renderRolloverAuditTab(ctx) {
  const stage = document.getElementById('adm-stage');
  const nextYear = String(Number(ctx.year) + 1);
  const logs = [...snapshotCache.getTable('audit_log', ctx.year)].slice(-40).reverse();

  stage.innerHTML = `
    <div class="card" style="border-top:4px solid #b91c1c">
      <div class="card-header"><h3>🚀 Annual Rollover ke Tahun Anggaran Baru</h3></div>
      <p style="font-size:13px;color:var(--text-muted);margin-top:0">
        Mengunci tahun <b>${ctx.year}</b> menjadi Arsip (Baca Saja), membuat Database &amp; Folder Google Drive tahun <b>${nextYear}</b>,
        mengkloning indikator berstatus <b>AKTIF</b>, serta memindahkan otomatis <b>Risiko Residu tinggi</b>, <b>ICRA aktif</b>, dan <b>RTL belum tuntas</b>.
      </p>
      <form id="rollover-form" class="form-stack">
        <div class="form-grid-2">
          <div class="form-group"><label>Dari Tahun</label><input type="text" name="from_year" value="${ctx.year}" readonly /></div>
          <div class="form-group"><label>Ke Tahun Baru</label><input type="number" name="to_year" value="${nextYear}" required /></div>
        </div>
        <div class="form-group">
          <label>Versi Folder CSV Referensi Baru</label>
          <input type="text" name="csv_version" value="v${ctx.year}" required />
        </div>
        <div>
          <button type="submit" id="btn-run-rollover" class="btn btn-danger btn-sm" ${ctx.isReadOnly ? 'disabled' : ''}>
            🚀 Jalankan Annual Rollover Sekarang
          </button>
        </div>
      </form>
      <div id="rollover-result" style="margin-top:10px"></div>
    </div>

    <div class="card">
      <div class="card-header"><h3>Jejak Audit Perubahan Data Terbaru (${logs.length} Aktivitas Terakhir)</h3></div>
      ${logs.length === 0 ? '<p style="margin:0;color:var(--text-muted)">Belum ada aktivitas tercatat.</p>' : `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Waktu</th><th>Pengguna</th><th>Aksi</th><th>Sheet</th><th>ID Record</th></tr></thead>
            <tbody>
              ${logs.map(x => `
                <tr>
                  <td><small>${String(x.timestamp || '').slice(0, 19).replace('T', ' ')}</small></td>
                  <td>${escapeHtml(x.user_key)}</td>
                  <td><span class="badge badge-info">${escapeHtml(x.aksi)}</span></td>
                  <td><small>${escapeHtml(x.sheet_target)}</small></td>
                  <td><small>${escapeHtml(x.record_id)}</small></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;

  document.getElementById('rollover-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    if (!confirm(`Yakin menjalankan Annual Rollover dari ${fd.from_year} ke ${fd.to_year}? Tahun ${fd.from_year} akan dikunci menjadi arsip baca-saja.`)) return;

    const btn = document.getElementById('btn-run-rollover');
    btn.disabled = true;
    btn.textContent = 'Memproses rollover (10–20 detik)...';
    const res = await apiClient.runRollover(fd);
    btn.disabled = false;
    btn.textContent = '🚀 Jalankan Annual Rollover Sekarang';

    if (!res.ok) return showToast(res.error || 'Rollover gagal.', 'err', 5000);
    const s = res.summary || {};
    document.getElementById('rollover-result').innerHTML = `
      <div class="alert alert-info">
        <strong>Rollover ke ${res.to_year} Berhasil!</strong><br/>
        Indikator aktif dikloning: <b>${s.cloned_indicators || 0}</b> · Risiko Residu: <b>${s.carried_risks || 0}</b> ·
        ICRA Aktif: <b>${s.carried_icra || 0}</b> · RTL Terbuka: <b>${s.carried_rtl || 0}</b>.<br/>
        Silakan muat ulang halaman (F5) untuk langsung beralih ke tahun <b>${res.to_year}</b>.
      </div>
    `;
    showToast(`Rollover ke ${res.to_year} berhasil!`, 'ok', 6000);
  };
}

/* ==================== TAB 4: RESET DATA UJI COBA (KHUSUS SUPER_ADMIN) ==================== */
function renderResetTab(ctx) {
  const stage = document.getElementById('adm-stage');
  const dis = ctx.isReadOnly ? 'disabled' : '';

  stage.innerHTML = `
    <div class="card" style="border-top:4px solid #7f1d1d;background:#fef2f2">
      <div class="card-header">
        <h3 style="color:#991b1b">⚠️ Reset Data Uji Coba Tahun ${ctx.year} (Eksklusif SUPER_ADMIN)</h3>
        <span class="badge badge-danger">Akses SUPER_ADMIN</span>
      </div>
      <p style="font-size:13.5px;color:#7f1d1d;margin-top:0">
        Pilih periode triwulan yang ingin dibersihkan atau reset <b>SELURUH data tahun ${ctx.year}</b> untuk menguji aplikasi dari awal.
        Data akun User (<code>SYS_Users</code>), Kop Puskesmas (<code>SYS_Config</code>), dan tahun arsip lama <b>tidak terhapus</b>.
      </p>

      <form id="superadmin-reset-form" class="form-stack">
        <div class="form-grid-2">
          <div class="form-group">
            <label>Pilih Cakupan Data yang Akan Direset</label>
            <select id="reset-scope-sel" name="scope" required ${dis}>
              <option value="TW1">Reset Data Triwulan I (TW1)</option>
              <option value="TW2">Reset Data Triwulan II (TW2)</option>
              <option value="TW3">Reset Data Triwulan III (TW3)</option>
              <option value="TW4">Reset Data Triwulan IV (TW4)</option>
              <option value="ALL">🔥 Reset SELURUH Data Tahun ${ctx.year} (Mulai dari Nol)</option>
            </select>
          </div>
          <div class="form-group">
            <label>Ketik kata <code>RESET</code> untuk konfirmasi</label>
            <input type="text" id="reset-confirm-txt" placeholder="Ketik RESET" autocomplete="off" required ${dis} />
          </div>
        </div>
        <div style="display:flex;justify-content:flex-end">
          <button type="submit" id="btn-run-reset" class="btn btn-danger" ${dis}>
            🗑 Eksekusi Reset Data Sekarang
          </button>
        </div>
      </form>
      <div id="reset-result-box" style="margin-top:12px"></div>
    </div>
  `;

  document.getElementById('superadmin-reset-form').onsubmit = async (e) => {
    e.preventDefault();
    const scope = document.getElementById('reset-scope-sel').value;
    const confirmTxt = document.getElementById('reset-confirm-txt').value.trim().toUpperCase();
    if (confirmTxt !== 'RESET') {
      return showToast('Ketik kata RESET dengan benar untuk konfirmasi.', 'warn');
    }

    const scopeLabel = scope === 'ALL' ? `SELURUH DATA TAHUN ${ctx.year}` : `DATA ${scope} TAHUN ${ctx.year}`;
    if (!confirm(`KONFIRMASI AKHIR: Hapus permanen ${scopeLabel}?`)) return;

    const btn = document.getElementById('btn-run-reset');
    btn.disabled = true;
    btn.textContent = 'Menghapus data di Google Sheets...';

    const res = await apiClient.resetData({ year: ctx.year, scope });
    btn.disabled = false;
    btn.textContent = '🗑 Eksekusi Reset Data Sekarang';

    if (!res.ok) {
      return showToast(res.error || 'Reset data gagal.', 'err', 5000);
    }

    // Bersihkan memori snapshot & draf lokal IndexedDB agar tidak tersisa angka lama
    snapshotCache.invalidate(ctx.year);
    await snapshotCache.load(ctx.year, true);
    if (typeof draftDB.clearAll === 'function') {
      await draftDB.clearAll().catch(() => {});
    } else {
      try { indexedDB.deleteDatabase('SIMUTU_LOCAL_DRAFTS'); } catch (_) {}
    }

    const summaryList = Object.entries(res.summary || {})
      .map(([k, v]) => `<li><code>${escapeHtml(k)}</code>: <b>${escapeHtml(v)}</b> baris dibersihkan</li>`)
      .join('');

    const sheetLinkHtml = res.spreadsheet_url
      ? `(<a href="${escapeHtml(res.spreadsheet_url)}" target="_blank" rel="noopener">Buka File Google Sheets Target ↗</a>)`
      : '';

    document.getElementById('reset-confirm-txt').value = '';
    document.getElementById('reset-result-box').innerHTML = `
      <div class="alert alert-info">
        <strong>Reset ${scopeLabel} Selesai!</strong><br/>
        File DB Target: <b>${escapeHtml(res.spreadsheet_name || '-')}</b> ${sheetLinkHtml}
        <ul style="margin:6px 0 8px;padding-left:18px;font-size:12.5px">${summaryList}</ul>
        <a href="#/dashboard" class="btn btn-primary btn-xs">→ Buka Beranda &amp; Cek KPI (Harus 0)</a>
      </div>
    `;
    showToast(`Reset ${scopeLabel} berhasil diselesaikan.`, 'ok', 5000);
  };
}

function roleLabelShort(code) {
  return {
    KETUA_MUTU: 'Ketua Mutu',
    KETUA_TIM_MUTU: 'Ketua Tim Mutu',
    ANGGOTA_TIM_MUTU: 'Anggota Tim Mutu',
    KAPUS: 'Kepala Puskesmas',
    SUPER_ADMIN: 'Super Admin'
  }[code] || code;
}

function roleBadgeClass(code) {
  if (code === 'SUPER_ADMIN' || code === 'KETUA_MUTU') return 'badge-danger';
  if (code === 'KETUA_TIM_MUTU' || code === 'KAPUS') return 'badge-inm';
  return 'badge-ok';
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
