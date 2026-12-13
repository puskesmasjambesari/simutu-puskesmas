import { apiClient } from '../core/api-client.js';
import { rbac, UNIT_LABELS, ROLE_LABELS } from '../core/rbac.js';
import { syncEngine } from '../core/sync-engine.js';
import { store, showToast, escapeHtml } from '../core/store.js';

let hostEl = null;
let admTab = 'users';
let usersList = [];

function renderAdmin(ctx) {
  if (!hostEl) return;
  const isSuper = rbac.isSuperAdmin();
  if (!isSuper && admTab === 'reset') admTab = 'users';

  hostEl.innerHTML = [
    '<div class="module-sticky-toolbar">',
    '  <div><h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Administrasi Sistem, User &amp; Periode (' + ctx.year + ')</h2>',
    '  <small style="color:var(--text-muted)">Role Anda: <b>' + escapeHtml(ctx.user.role) + '</b> · Pengaturan Role &amp; Unit Tim tanpa tumpang tindih</small></div>',
    '  <div style="display:flex;gap:6px;flex-wrap:wrap">',
    '    <button type="button" id="a-t1" class="btn btn-sm ' + (admTab === 'users' ? 'btn-primary' : 'btn-outline') + '">1. Manajemen User</button>',
    '    <button type="button" id="a-t2" class="btn btn-sm ' + (admTab === 'locks' ? 'btn-primary' : 'btn-outline') + '">2. Kunci &amp; Buka Periode</button>',
    '    <button type="button" id="a-t3" class="btn btn-sm ' + (admTab === 'roll' ? 'btn-primary' : 'btn-outline') + '">3. Rollover &amp; Audit</button>',
    isSuper ? '    <button type="button" id="a-t4" class="btn btn-sm ' + (admTab === 'reset' ? 'btn-danger' : 'btn-outline-danger') + '">4. ⚠️ Reset Data</button>' : '',
    '  </div>',
    '</div>',
    '<div id="adm-body"></div>'
  ].join('\n');

  document.getElementById('a-t1').onclick = () => { admTab = 'users'; renderAdmin(ctx); };
  document.getElementById('a-t2').onclick = () => { admTab = 'locks'; renderAdmin(ctx); };
  document.getElementById('a-t3').onclick = () => { admTab = 'roll'; renderAdmin(ctx); };
  const t4 = document.getElementById('a-t4');
  if (t4) t4.onclick = () => { admTab = 'reset'; renderAdmin(ctx); };

  const body = document.getElementById('adm-body');
  if (admTab === 'users') renderUsers(body, ctx);
  else if (admTab === 'locks') renderLocks(body, ctx);
  else if (admTab === 'roll') renderRollover(body, ctx);
  else if (admTab === 'reset' && isSuper) renderReset(body, ctx);
}

function renderUsers(body, ctx) {
  const isSuper = rbac.isSuperAdmin();
  const roleKeys = isSuper ? ['KETUA_MUTU', 'KETUA_TIM', 'ANGGOTA_TIM', 'KAPUS', 'SUPER_ADMIN'] : ['KETUA_MUTU', 'KETUA_TIM', 'ANGGOTA_TIM', 'KAPUS'];
  const roleOpts = roleKeys.map(k => '<option value="' + k + '">' + escapeHtml(ROLE_LABELS[k] || k) + '</option>').join('');
  const unitOpts = Object.keys(UNIT_LABELS).map(k => '<option value="' + k + '">' + escapeHtml(UNIT_LABELS[k]) + '</option>').join('');

  const rowsHtml = usersList.map((u, i) => {
    const canDel = u.user_key !== ctx.user.user_key && (u.role !== 'SUPER_ADMIN' || isSuper);
    return '<tr>' +
      '<td><strong>' + escapeHtml(u.nama_lengkap) + '</strong><br/><small>' + escapeHtml(u.user_key) + '</small></td>' +
      '<td><code>' + escapeHtml(u.nip) + '</code></td>' +
      '<td><span class="badge ' + (u.role === 'SUPER_ADMIN' || u.role === 'KETUA_MUTU' ? 'badge-danger' : 'badge-inm') + '">' + escapeHtml(ROLE_LABELS[u.role] || u.role) + '</span></td>' +
      '<td>' + escapeHtml(UNIT_LABELS[u.unit_tim] || u.unit_tim) + '</td>' +
      '<td><span class="badge ' + (u.aktif === 'YA' ? 'badge-ok' : 'badge-dark') + '">' + escapeHtml(u.aktif) + '</span></td>' +
      '<td style="display:flex;gap:4px">' +
        '<button type="button" class="btn btn-outline btn-xs u-edit" data-i="' + i + '">✎ Edit / Reset PIN</button>' +
        '<button type="button" class="btn btn-danger btn-xs u-del" data-i="' + i + '" ' + (canDel ? '' : 'disabled') + '>🗑</button>' +
      '</td></tr>';
  }).join('');

  body.innerHTML = [
    '<div class="card">',
    '  <div class="card-header"><h3 id="u-title">Tambah User Baru / Pengaturan Unit Tim</h3><button type="button" id="u-reset" class="btn btn-outline btn-xs">↺ Mode Tambah</button></div>',
    '  <form id="u-form" class="form-stack">',
    '    <input type="hidden" id="u-key" name="user_key" value="" />',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Nama Lengkap</label><input id="u-nama" type="text" name="nama_lengkap" required /></div>',
    '      <div class="form-group"><label>NIP / Username Login</label><input id="u-nip" type="text" name="nip" required /></div>',
    '      <div class="form-group"><label>Peran (Role)</label><select id="u-role" name="role" required>' + roleOpts + '</select></div>',
    '      <div class="form-group"><label>Unit / Tim Eksklusif</label><select id="u-unit" name="unit_tim" required>' + unitOpts + '</select></div>',
    '      <div class="form-group"><label>PIN (Wajib saat tambah; isi bila ingin reset PIN)</label><input id="u-pin" type="password" name="pin" placeholder="Minimal 4 karakter" /></div>',
    '      <div class="form-group"><label>Status Aktif</label><select id="u-aktif" name="aktif"><option value="YA">YA</option><option value="TIDAK">TIDAK</option></select></div>',
    '    </div>',
    '    <div style="display:flex;justify-content:flex-end"><button type="submit" id="u-save" class="btn btn-primary btn-sm">💾 Simpan User</button></div>',
    '  </form>',
    '</div>',
    '<div class="card">',
    '  <div class="card-header"><h3>Daftar Pengguna (' + usersList.length + ' Akun)</h3></div>',
    '  <div class="table-wrap"><table class="data-table"><thead><tr><th>Nama</th><th>Username/NIP</th><th>Role</th><th>Unit / Tim</th><th>Aktif</th><th>Aksi</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>',
    '</div>'
  ].join('\n');

  const syncUnitByRole = () => {
    const r = document.getElementById('u-role').value;
    const uSel = document.getElementById('u-unit');
    if (['SUPER_ADMIN', 'KETUA_MUTU', 'KAPUS'].includes(r)) {
      uSel.value = 'ALL';
      uSel.disabled = true;
    } else {
      uSel.disabled = false;
      if (uSel.value === 'ALL') uSel.value = 'TIM_KP';
    }
  };
  document.getElementById('u-role').onchange = syncUnitByRole;
  syncUnitByRole();

  document.getElementById('u-reset').onclick = () => {
    document.getElementById('u-form').reset();
    document.getElementById('u-key').value = '';
    document.getElementById('u-title').textContent = 'Tambah User Baru / Pengaturan Unit Tim';
    syncUnitByRole();
  };

document.getElementById('u-form').onsubmit = async (e) => {
    e.preventDefault();
    const roleVal = document.getElementById('u-role').value;
    const unitVal = ['SUPER_ADMIN', 'KETUA_MUTU', 'KAPUS'].includes(roleVal)
      ? 'ALL'
      : document.getElementById('u-unit').value;

    if (!['SUPER_ADMIN', 'KETUA_MUTU', 'KAPUS'].includes(roleVal) && (!unitVal || unitVal === 'ALL')) {
      return showToast('Pilih Unit / Tim spesifik (bukan Keseluruhan Puskesmas) untuk Ketua Tim / Anggota Tim.', 'warn');
    }

    const payload = {
      user_key: document.getElementById('u-key').value.trim(),
      nama_lengkap: document.getElementById('u-nama').value.trim(),
      nip: document.getElementById('u-nip').value.trim(),
      role: roleVal,
      unit_tim: unitVal,
      pin: document.getElementById('u-pin').value.trim(),
      aktif: document.getElementById('u-aktif').value
    };

    const btn = document.getElementById('u-save');
    btn.disabled = true; btn.textContent = 'Menyimpan...';
    const res = await apiClient.saveUser(payload);
    btn.disabled = false; btn.textContent = '💾 Simpan User';
    if (!res.ok) return showToast(res.error || 'Gagal menyimpan user.', 'err');

    // Tarik ulang langsung dari Spreadsheet agar 100% sinkron dengan yang tertulis di Sheets
    const freshList = await apiClient.listUsers();
    if (freshList.ok && Array.isArray(freshList.users)) {
      usersList = freshList.users;
    } else if (res.user) {
      const idx = usersList.findIndex(x => x.user_key === res.user.user_key);
      if (idx >= 0) usersList[idx] = res.user;
      else usersList.push(res.user);
    }
    store.set({ usersDirectory: [...usersList] });
    showToast('User ' + res.user.nama_lengkap + ' tersimpan di Spreadsheet (' + res.user.unit_tim + ').', 'ok');
    renderAdmin(ctx);
  };

  body.querySelectorAll('.u-edit').forEach(b => {
    b.onclick = () => {
      const u = usersList[Number(b.dataset.i)];
      document.getElementById('u-key').value = u.user_key;
      document.getElementById('u-nama').value = u.nama_lengkap || '';
      document.getElementById('u-nip').value = u.nip || '';
      document.getElementById('u-role').value = u.role;
      syncUnitByRole();
      document.getElementById('u-unit').value = u.unit_tim || 'ALL';
      document.getElementById('u-aktif').value = u.aktif === 'TIDAK' ? 'TIDAK' : 'YA';
      document.getElementById('u-pin').value = '';
      document.getElementById('u-title').textContent = 'Edit / Reset PIN: ' + u.nama_lengkap;
      document.getElementById('u-form').scrollIntoView({ behavior: 'smooth' });
    };
  });

  body.querySelectorAll('.u-del').forEach(b => {
    b.onclick = async () => {
      const u = usersList[Number(b.dataset.i)];
      if (!confirm('Hapus akun "' + u.nama_lengkap + '"?')) return;
      const res = await apiClient.deleteUser(u.user_key);
      if (!res.ok) return showToast(res.error || 'Gagal menghapus.', 'err');
      usersList = usersList.filter(x => x.user_key !== u.user_key);
      showToast('Akun dihapus.', 'ok');
      renderAdmin(ctx);
    };
  });
}

function renderLocks(body, ctx) {
  const raw = syncEngine.getTable('period_lock', ctx.year);
  const rowsHtml = ['TW1', 'TW2', 'TW3', 'TW4', 'TAHUNAN'].map(p => {
    const l = raw.find(x => x.periode_kode === p) || { periode_kode: p, status_kunci: 'OPEN', locked_by: '', locked_at: '', alasan_revisi: '' };
    const locked = l.status_kunci === 'LOCKED';
    return '<tr><td><strong>' + p + '</strong></td>' +
      '<td><span class="badge ' + (locked ? 'badge-dark' : 'badge-ok') + '">' + (locked ? '🔒 LOCKED' : '🔓 OPEN') + '</span></td>' +
      '<td><small>' + escapeHtml(l.locked_by || '-') + ' ' + String(l.locked_at || '').slice(0, 10) + '</small></td>' +
      '<td><small>' + escapeHtml(l.alasan_revisi || '-') + '</small></td>' +
      '<td><button type="button" class="btn btn-xs ' + (locked ? 'btn-success' : 'btn-danger') + ' btn-lk" data-p="' + p + '" data-next="' + (locked ? 'OPEN' : 'LOCKED') + '" ' + (ctx.isReadOnly ? 'disabled' : '') + '>' + (locked ? '🔓 Buka Kunci' : '🔒 Kunci') + '</button></td></tr>';
  }).join('');

  body.innerHTML = '<div class="card"><div class="card-header"><h3>Kunci &amp; Buka Kembali Periode (' + ctx.year + ')</h3></div>' +
    '<div class="table-wrap"><table class="data-table"><thead><tr><th>Periode</th><th>Status</th><th>Oleh</th><th>Alasan</th><th>Aksi</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div></div>';

  body.querySelectorAll('.btn-lk').forEach(b => {
    b.onclick = async () => {
      const alasan = prompt('Alasan mengubah status ' + b.dataset.p + ' ke ' + b.dataset.next + ':', b.dataset.next === 'OPEN' ? 'Dibuka kembali untuk revisi' : 'Pengesahan periode');
      if (alasan === null) return;
      const r = await apiClient.lockPeriod({ year: ctx.year, periode_kode: b.dataset.p, status_kunci: b.dataset.next, alasan_revisi: alasan });
      if (!r.ok) return showToast(r.error || 'Gagal.', 'err');
      syncEngine.applySavedRecord('period_lock', r.lock, r.db_version, ctx.year);
      showToast('Periode ' + b.dataset.p + ' → ' + b.dataset.next, 'ok');
      renderAdmin(ctx);
    };
  });
}

function renderRollover(body, ctx) {
  const nextY = String(Number(ctx.year) + 1);
  const logs = [...syncEngine.getTable('audit_log', ctx.year)].slice(-30).reverse();
  const logHtml = logs.length === 0 ? '<p style="margin:0;color:var(--text-muted)">Belum ada log.</p>'
    : '<div class="table-wrap"><table class="data-table"><thead><tr><th>Waktu</th><th>User</th><th>Aksi</th><th>Sheet</th><th>ID</th></tr></thead><tbody>' +
      logs.map(x => '<tr><td><small>' + String(x.timestamp || '').slice(0, 19).replace('T', ' ') + '</small></td><td>' + escapeHtml(x.user_key) + '</td><td><span class="badge badge-info">' + escapeHtml(x.aksi) + '</span></td><td><small>' + escapeHtml(x.sheet_target) + '</small></td><td><small>' + escapeHtml(x.record_id) + '</small></td></tr>').join('') +
      '</tbody></table></div>';

  body.innerHTML = [
    '<div class="card" style="border-top:4px solid #b91c1c">',
    '  <div class="card-header"><h3>🚀 Annual Rollover ke Tahun ' + nextY + '</h3></div>',
    '  <form id="roll-form" class="form-stack">',
    '    <div class="form-grid-2"><div class="form-group"><label>Dari Tahun</label><input type="text" name="from_year" value="' + ctx.year + '" readonly /></div><div class="form-group"><label>Ke Tahun Baru</label><input type="number" name="to_year" value="' + nextY + '" required /></div></div>',
    '    <div class="form-group"><label>Versi CSV</label><input type="text" name="csv_version" value="v' + ctx.year + '" required /></div>',
    '    <div><button type="submit" id="btn-roll" class="btn btn-danger btn-sm" ' + (ctx.isReadOnly ? 'disabled' : '') + '>🚀 Jalankan Rollover</button></div>',
    '  </form><div id="roll-out" style="margin-top:10px"></div>',
    '</div>',
    '<div class="card"><div class="card-header"><h3>Jejak Audit Terbaru (' + logs.length + ')</h3></div>' + logHtml + '</div>'
  ].join('\n');

  document.getElementById('roll-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    if (!confirm('Jalankan Rollover ke tahun ' + fd.to_year + '?')) return;
    const btn = document.getElementById('btn-roll');
    btn.disabled = true; btn.textContent = 'Memproses...';
    const r = await apiClient.runRollover(fd);
    btn.disabled = false; btn.textContent = '🚀 Jalankan Rollover';
    if (!r.ok) return showToast(r.error || 'Gagal rollover.', 'err');
    document.getElementById('roll-out').innerHTML = '<div class="alert alert-info">Rollover ke <b>' + r.to_year + '</b> berhasil! Tekan F5 untuk beralih ke tahun baru.</div>';
  };
}

function renderReset(body, ctx) {
  const dis = ctx.isReadOnly ? 'disabled' : '';
  body.innerHTML = [
    '<div class="card" style="border-top:4px solid #7f1d1d;background:#fef2f2">',
    '  <div class="card-header"><h3 style="color:#991b1b">⚠️ Reset Data Uji Coba (' + ctx.year + ') — Eksklusif SUPER_ADMIN</h3></div>',
    '  <p style="font-size:13px;color:#7f1d1d;margin-top:0">Data User, Kop Surat, dan Tahun Arsip tidak terhapus. Data langsung kosong real-time tanpa sisa cache.</p>',
    '  <form id="rst-form" class="form-stack">',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Cakupan Reset</label><select id="rst-scope" ' + dis + '><option value="TW1">Reset TW1</option><option value="TW2">Reset TW2</option><option value="TW3">Reset TW3</option><option value="TW4">Reset TW4</option><option value="ALL">🔥 Reset SELURUH Data Tahun ' + ctx.year + '</option></select></div>',
    '      <div class="form-group"><label>Ketik <code>RESET</code> untuk konfirmasi</label><input id="rst-txt" type="text" placeholder="RESET" required ' + dis + ' /></div>',
    '    </div>',
    '    <div style="display:flex;justify-content:flex-end"><button type="submit" id="btn-rst" class="btn btn-danger" ' + dis + '>🗑 Eksekusi Reset Sekarang</button></div>',
    '  </form><div id="rst-out" style="margin-top:10px"></div>',
    '</div>'
  ].join('\n');

  document.getElementById('rst-form').onsubmit = async (e) => {
    e.preventDefault();
    const scope = document.getElementById('rst-scope').value;
    if (document.getElementById('rst-txt').value.trim().toUpperCase() !== 'RESET') return showToast('Ketik RESET dengan benar.', 'warn');
    if (!confirm('Hapus permanen data ' + scope + ' tahun ' + ctx.year + '?')) return;

    const btn = document.getElementById('btn-rst');
    btn.disabled = true; btn.textContent = 'Menghapus di Google Sheets...';
    const r = await apiClient.resetData({ year: ctx.year, scope });
    btn.disabled = false; btn.textContent = '🗑 Eksekusi Reset Sekarang';
    if (!r.ok) return showToast(r.error || 'Reset gagal.', 'err');

    syncEngine.clearYear(ctx.year);
    await syncEngine.loadYear(ctx.year, true);
    const items = Object.entries(r.summary || {}).map(([k, v]) => '<li><code>' + escapeHtml(k) + '</code>: <b>' + v + '</b> baris</li>').join('');
    document.getElementById('rst-txt').value = '';
    document.getElementById('rst-out').innerHTML = '<div class="alert alert-info"><strong>Reset ' + scope + ' Selesai!</strong> File: <a href="' + escapeHtml(r.spreadsheet_url || '#') + '" target="_blank">' + escapeHtml(r.spreadsheet_name || 'Sheets') + ' ↗</a><ul style="margin:6px 0">' + items + '</ul></div>';
    showToast('Data berhasil direset & langsung kosong real-time.', 'ok');
  };
}

export default {
  id: 'mod-admin',
  async mount(container, ctx) {
    hostEl = container;
    await syncEngine.loadYear(ctx.year, false);
    const uRes = await apiClient.listUsers();
    usersList = uRes.ok ? (uRes.users || []) : (store.get('usersDirectory') || []);
    renderAdmin(ctx);
  },
  onSync(ctx) { renderAdmin(ctx); },
  unmount() { hostEl = null; }
};
