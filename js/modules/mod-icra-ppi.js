import { apiClient } from '../core/api-client.js';
import { rbac } from '../core/rbac.js';
import { syncEngine } from '../core/sync-engine.js';
import { calcEngine } from '../core/calc-engine.js';
import { store, showToast, escapeHtml } from '../core/store.js';
import { buildKopSuratHTML } from '../components/kop-surat.js';
import { openRtlDrawer } from '../components/rtl-drawer.js';

let hostEl = null;

function renderIcra(ctx) {
  if (!hostEl) return;
  const mode = ctx.mode || 'PROGRAM';
  const titles = {
    PROGRAM: 'ICRA Program PPI (Awal Tahun) — Tim PPI',
    KONSTRUKSI: 'ICRA Konstruksi / Renovasi (Matriks Kelas I–IV & PCRA Permit) — Tim PPI',
    OUTBREAK: 'ICRA Outbreak Infeksi / KLB (Insidental) — Tim PPI'
  };

  hostEl.innerHTML = [
    '<div class="module-sticky-toolbar">',
    '  <div><h2 style="margin:0;font-size:18px;color:var(--brand-navy)">' + escapeHtml(titles[mode] || 'ICRA PPI') + ' (' + ctx.year + ')</h2>',
    '  <small style="color:var(--text-muted)">Eksklusif Unit: <b>TIM_PPI</b> · Real-time update langsung ke tabel</small></div>',
    '  <div style="display:flex;gap:6px;flex-wrap:wrap" id="icra-top-actions"></div>',
    '</div>',
    '<div id="icra-body"></div>'
  ].join('\n');

  const body = document.getElementById('icra-body');
  if (mode === 'PROGRAM') renderProgram(body, ctx);
  else if (mode === 'KONSTRUKSI') renderKonstruksi(body, ctx);
  else renderOutbreak(body, ctx);
}

/* ==================== ICRA PROGRAM ==================== */
function renderProgram(body, ctx) {
  const canWrite = rbac.canWriteUnit('TIM_PPI');
  const dis = canWrite ? '' : 'disabled';
  const csvProg = (ctx.csvData.icra || []).filter(function (r) { return r.tipe_rekord === 'PROGRAM'; });
  const list = syncEngine.getTable('icra', ctx.year)
    .filter(function (r) { return r.jenis_icra === 'PROGRAM'; })
    .sort(function (a, b) { return Number(b.skor_total || 0) - Number(a.skor_total || 0); });

  document.getElementById('icra-top-actions').innerHTML =
    '<button type="button" id="ic-seed-prg" class="btn btn-primary btn-sm" ' + dis + '>⚡ Impor Preset CSV (' + csvProg.length + ' Item)</button>' +
    '<button type="button" id="ic-ai-prg" class="btn btn-accent btn-sm" ' + dis + '>✨ Strategi Mitigasi (AI)</button>';

  const presetOpts = csvProg.map(function (c, i) {
    return '<option value="' + i + '">' + escapeHtml(c.kode_icra) + ' — ' + escapeHtml(c.kategori_atau_kunci) + ': ' + escapeHtml(c.parameter_matriks) + '</option>';
  }).join('');

  const rowsHtml = list.length === 0
    ? '<tr><td colspan="6" style="color:var(--text-muted)">Belum ada data ICRA Program. Klik <b>⚡ Impor Preset CSV</b> atau tambah pada form di atas.</td></tr>'
    : list.map(function (r, i) {
        return '<tr><td><b>#' + (i + 1) + '</b></td><td><strong>' + escapeHtml(r.judul_atau_proyek) + '</strong><br/><small>' + escapeHtml(r.unit_lokasi) + '</small></td>' +
          '<td>' + r.skor_probabilitas + '×' + r.skor_dampak + '×' + r.skor_sistem + ' = <b>' + r.skor_total + '</b><br/><span class="badge ' + (Number(r.skor_total) >= 12 ? 'badge-danger' : 'badge-warn') + '">' + escapeHtml(r.peringkat_prioritas) + '</span></td>' +
          '<td>' + escapeHtml(r.strategi_mitigasi_isolasi) + '</td><td>' + verBadge(r.status_verifikasi) + '</td>' +
          '<td style="display:flex;gap:4px;flex-wrap:wrap"><button type="button" class="btn btn-outline btn-xs ic-ed" data-i="' + i + '" ' + dis + '>✎</button><button type="button" class="btn btn-outline-danger btn-xs ic-rtl" data-i="' + i + '">+ RTL</button></td></tr>';
      }).join('');

  body.innerHTML = [
    '<div class="card"><div class="card-header"><h3>Form ICRA Program PPI</h3></div>',
    '  <form id="f-ic-prg" class="form-stack">',
    '    <input type="hidden" name="id_icra" value="" />',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Preset CSV (Opsional)</label><select id="ic-pre" ' + dis + '><option value="">-- Pilih Preset --</option>' + presetOpts + '</select></div>',
    '      <div class="form-group"><label>Lokasi / Unit</label><input id="ic-loc" type="text" name="unit_lokasi" value="Seluruh Unit Layanan" required ' + dis + ' /></div>',
    '    </div>',
    '    <div class="form-group"><label>Judul Risiko Infeksi Program PPI</label><input id="ic-jdl" type="text" name="judul_atau_proyek" required ' + dis + ' /></div>',
    '    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;align-items:end">',
    '      <div class="form-group"><label>Probabilitas (1–5)</label><input id="ic-p" type="number" name="skor_probabilitas" min="1" max="5" value="3" required ' + dis + ' /></div>',
    '      <div class="form-group"><label>Dampak (1–5)</label><input id="ic-d" type="number" name="skor_dampak" min="1" max="5" value="3" required ' + dis + ' /></div>',
    '      <div class="form-group"><label>Sistem Ada (1–5)</label><input id="ic-s" type="number" name="skor_sistem" min="1" max="5" value="2" required ' + dis + ' /></div>',
    '      <div id="ic-prev" class="alert alert-info" style="margin:0;padding:8px;text-align:center">Skor: <b>18</b></div>',
    '    </div>',
    '    <div class="form-group"><label>Strategi Mitigasi &amp; Pengendalian PPI</label><textarea id="ic-mit" name="strategi_mitigasi_isolasi" rows="2" required ' + dis + '></textarea></div>',
    '    <div style="display:flex;justify-content:flex-end;gap:8px"><button type="reset" class="btn btn-outline btn-sm">Reset</button><button type="submit" class="btn btn-primary btn-sm" ' + dis + '>💾 Simpan ICRA Program</button></div>',
    '  </form>',
    '</div>',
    '<div class="card"><div class="card-header"><h3>Peringkat Prioritas ICRA Program (' + list.length + ' Risiko)</h3></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Rank</th><th>Risiko &amp; Lokasi</th><th>Skor</th><th>Strategi Mitigasi</th><th>Verifikasi</th><th>Aksi</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div></div>'
  ].join('\n');

  const upd = function () {
    const out = calcEngine.calcIcraProgram(document.getElementById('ic-p').value, document.getElementById('ic-d').value, document.getElementById('ic-s').value);
    document.getElementById('ic-prev').innerHTML = 'Skor: <b>' + out.score + '</b> (' + out.priority + ')';
  };
  ['ic-p', 'ic-d', 'ic-s'].forEach(function (id) { document.getElementById(id).addEventListener('input', upd); });
  upd();

  document.getElementById('ic-pre').onchange = function (e) {
    const it = csvProg[Number(e.target.value)];
    if (!it) return;
    document.getElementById('ic-jdl').value = it.kategori_atau_kunci + ' — ' + it.parameter_matriks;
    document.getElementById('ic-mit').value = it.uraian_risiko_atau_persyaratan;
  };

  document.getElementById('ic-seed-prg').onclick = async function (e) {
    if (!csvProg.length) return showToast('Preset ICRA Program di CSV kosong.', 'warn');
    const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'Mengimpor...';
    const batch = csvProg.map(function (ic) {
      return {
        id_icra: 'ICRA-' + ctx.year + '-' + ic.kode_icra, jenis_icra: 'PROGRAM', unit_tim: 'TIM_PPI',
        kode_icra_csv: ic.kode_icra, judul_atau_proyek: ic.kategori_atau_kunci + ' — ' + ic.parameter_matriks,
        unit_lokasi: 'Seluruh Unit Layanan', tanggal_mulai: ctx.year + '-01-02',
        skor_probabilitas: 3, skor_dampak: 3, skor_sistem: 2, skor_total: 18,
        peringkat_prioritas: 'PRIORITAS_UTAMA', strategi_mitigasi_isolasi: ic.uraian_risiko_atau_persyaratan,
        status_icra: 'AKTIF', origin_year: ctx.year
      };
    });
    const r = await apiClient.saveBatch('icra', batch, ctx.year);
    btn.disabled = false; btn.textContent = '⚡ Impor Preset CSV (' + csvProg.length + ' Item)';
    if (!r.ok) return showToast(r.error || 'Gagal impor.', 'err');
    syncEngine.applySavedBatch('icra', r.records || batch, r.db_version, ctx.year);
    showToast((r.count || batch.length) + ' item ICRA Program tampil di tabel.', 'ok');
    renderIcra(ctx);
  };

  document.getElementById('ic-ai-prg').onclick = async function (e) {
    const jdl = document.getElementById('ic-jdl').value.trim();
    if (!jdl) return showToast('Isi judul risiko ICRA dulu.', 'warn');
    const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'AI...';
    const r = await apiClient.generateAI({ task_type: 'icra_assist', context_data: { jenis_icra: 'PROGRAM', judul: jdl, lokasi: document.getElementById('ic-loc').value } });
    btn.disabled = false; btn.textContent = '✨ Strategi Mitigasi (AI)';
    if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
    document.getElementById('ic-mit').value = (r.data && (r.data.strategi_mitigasi_isolasi || r.data.teks)) || '';
  };

  document.getElementById('f-ic-prg').onsubmit = async function (e) {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const c = calcEngine.calcIcraProgram(fd.skor_probabilitas, fd.skor_dampak, fd.skor_sistem);
    const r = await apiClient.saveRecord('icra', Object.assign({}, fd, {
      jenis_icra: 'PROGRAM', unit_tim: 'TIM_PPI', skor_total: c.score,
      peringkat_prioritas: c.priority, status_icra: 'AKTIF', origin_year: ctx.year
    }), ctx.year);
    if (!r.ok) return showToast(r.error || 'Gagal menyimpan.', 'err');
    syncEngine.applySavedRecord('icra', r.record, r.db_version, ctx.year);
    showToast('ICRA Program tersimpan instan.', 'ok');
    renderIcra(ctx);
  };

  body.querySelectorAll('.ic-ed').forEach(function (b) {
    b.onclick = function () {
      const r = list[Number(b.dataset.i)];
      const f = document.getElementById('f-ic-prg');
      ['id_icra', 'judul_atau_proyek', 'unit_lokasi', 'skor_probabilitas', 'skor_dampak', 'skor_sistem', 'strategi_mitigasi_isolasi'].forEach(function (k) {
        const el = f.querySelector('[name="' + k + '"]');
        if (el) el.value = r[k] ?? '';
      });
      upd();
      f.scrollIntoView({ behavior: 'smooth' });
    };
  });

  body.querySelectorAll('.ic-rtl').forEach(function (b) {
    b.onclick = function () {
      const r = list[Number(b.dataset.i)];
      openRtlDrawer({ source_modul: 'ICRA_PROGRAM', unit_tim: 'TIM_PPI', source_ref_id: r.id_icra, kode_klaster_ilp: 'K5', masalah_ringkas: 'ICRA Program PPI: ' + r.judul_atau_proyek + ' (Skor ' + r.skor_total + ').' });
    };
  });
}

/* ==================== ICRA KONSTRUKSI (PCRA PERMIT KOP BONDOWOSO) ==================== */
function renderKonstruksi(body, ctx) {
  const canWrite = rbac.canWriteUnit('TIM_PPI');
  const dis = canWrite ? '' : 'disabled';
  const csvIcra = ctx.csvData.icra || [];
  const list = syncEngine.getTable('icra', ctx.year).filter(function (r) { return r.jenis_icra === 'KONSTRUKSI'; });
  const monRows = syncEngine.getTable('icra_monitoring', ctx.year);

  document.getElementById('icra-top-actions').innerHTML =
    '<button type="button" id="ic-ai-kon" class="btn btn-accent btn-sm" ' + dis + '>✨ Lengkapi Syarat PPI (AI)</button>';

  const rowsHtml = list.length === 0
    ? '<tr><td colspan="6" style="color:var(--text-muted)">Belum ada pekerjaan konstruksi tercatat.</td></tr>'
    : list.map(function (r, i) {
        const logs = monRows.filter(function (m) { return m.id_icra === r.id_icra; });
        return '<tr><td><strong>' + escapeHtml(r.judul_atau_proyek) + '</strong><br/><small>' + escapeHtml(r.unit_lokasi) + ' · Izin: ' + escapeHtml(r.no_izin_kerja_pcra || '-') + '</small></td>' +
          '<td><small>' + escapeHtml(r.tanggal_mulai || '-') + ' s.d.<br/>' + escapeHtml(r.tanggal_selesai || '-') + '</small></td>' +
          '<td><small>' + escapeHtml(r.kelompok_risiko_pasien) + ' × ' + escapeHtml(r.tipe_konstruksi) + '</small><br/><span class="badge ' + (['III', 'IV'].includes(r.kelas_kewaspadaan) ? 'badge-danger' : 'badge-warn') + '">KELAS ' + escapeHtml(r.kelas_kewaspadaan) + '</span></td>' +
          '<td><span class="badge ' + (r.status_icra === 'AKTIF' ? 'badge-info' : 'badge-ok') + '">' + escapeHtml(r.status_icra) + '</span><br/><small>' + logs.length + ' log</small></td>' +
          '<td>' + verBadge(r.status_verifikasi) + '</td>' +
          '<td style="display:flex;flex-direction:column;gap:4px"><button type="button" class="btn btn-accent btn-xs btn-pcra" data-i="' + i + '">🖨️ Cetak PCRA</button><button type="button" class="btn btn-primary btn-xs btn-mon" data-i="' + i + '">📋 Pantau Harian</button></td></tr>';
      }).join('');

  body.innerHTML = [
    '<div class="card"><div class="card-header"><h3>Pengkajian ICRA Konstruksi (Matriks Kelas I–IV Otomatis)</h3></div>',
    '  <form id="f-ic-kon" class="form-stack">',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Nama Proyek / Renovasi</label><input id="kon-jdl" type="text" name="judul_atau_proyek" required ' + dis + ' /></div>',
    '      <div class="form-group"><label>Lokasi Terdampak</label><input id="kon-loc" type="text" name="unit_lokasi" required ' + dis + ' /></div>',
    '      <div class="form-group"><label>Tanggal Mulai</label><input type="date" name="tanggal_mulai" value="' + new Date().toISOString().slice(0, 10) + '" required ' + dis + ' /></div>',
    '      <div class="form-group"><label>Estimasi Selesai</label><input type="date" name="tanggal_selesai" required ' + dis + ' /></div>',
    '      <div class="form-group"><label>Kelompok Risiko Pasien</label><select id="kon-r" name="kelompok_risiko_pasien" ' + dis + '><option value="RENDAH">Rendah (Kantor/Gudang)</option><option value="SEDANG">Sedang (Rawat Jalan/RM)</option><option value="TINGGI" selected>Tinggi (UGD/Lab/Farmasi/KIA)</option><option value="SANGAT_TINGGI">Sangat Tinggi (VK/CSSD/Isolasi TB)</option></select></div>',
    '      <div class="form-group"><label>Tipe Konstruksi</label><select id="kon-t" name="tipe_konstruksi" ' + dis + '><option value="TIPE_A">Tipe A (Ringan tanpa debu)</option><option value="TIPE_B">Tipe B (Skala kecil)</option><option value="TIPE_C" selected>Tipe C (Debu sedang-tinggi)</option><option value="TIPE_D">Tipe D (Renovasi besar)</option></select></div>',
    '    </div>',
    '    <div id="kon-mtx" class="alert alert-warn"></div>',
    '    <div class="form-grid-2"><div class="form-group"><label>Nomor Izin Kerja (PCRA)</label><input type="text" name="no_izin_kerja_pcra" placeholder="PCRA/01/PPI/' + ctx.year + '" ' + dis + ' /></div><div class="form-group"><label>Status</label><select name="status_icra" ' + dis + '><option value="AKTIF">AKTIF</option><option value="SELESAI">SELESAI</option></select></div></div>',
    '    <div class="form-group"><label>Persyaratan Pengendalian Infeksi Wajib</label><textarea id="kon-syr" name="strategi_mitigasi_isolasi" rows="3" required ' + dis + '></textarea></div>',
    '    <div style="display:flex;justify-content:flex-end"><button type="submit" class="btn btn-primary btn-sm" ' + dis + '>💾 Simpan ICRA Konstruksi</button></div>',
    '  </form>',
    '</div>',
    '<div class="card"><div class="card-header"><h3>Daftar Proyek Konstruksi (' + list.length + ')</h3></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Proyek</th><th>Jadwal</th><th>Kelas</th><th>Status</th><th>Verifikasi</th><th>Aksi</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div></div>'
  ].join('\n');

  const syncMtx = function () {
    const out = calcEngine.lookupIcraKonstruksi(document.getElementById('kon-r').value, document.getElementById('kon-t').value, csvIcra);
    const box = document.getElementById('kon-mtx');
    box.className = 'alert ' + (out.wajibIzin ? 'alert-danger' : 'alert-info');
    box.innerHTML = '<strong>Hasil Matriks Otomatis: KELAS ' + out.kelas + '</strong> — ' + escapeHtml(out.ketentuanIzin);
    document.getElementById('kon-syr').value = out.persyaratan;
    return out;
  };
  document.getElementById('kon-r').onchange = syncMtx;
  document.getElementById('kon-t').onchange = syncMtx;
  syncMtx();

  document.getElementById('ic-ai-kon').onclick = async function (e) {
    const btn = e.currentTarget; const out = syncMtx();
    btn.disabled = true; btn.textContent = 'AI...';
    const r = await apiClient.generateAI({ task_type: 'icra_assist', context_data: { jenis_icra: 'KONSTRUKSI', kelas: out.kelas, proyek: document.getElementById('kon-jdl').value, syarat: document.getElementById('kon-syr').value } });
    btn.disabled = false; btn.textContent = '✨ Lengkapi Syarat PPI (AI)';
    if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
    document.getElementById('kon-syr').value = (r.data && (r.data.strategi_mitigasi_isolasi || r.data.teks)) || '';
  };

  document.getElementById('f-ic-kon').onsubmit = async function (e) {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const out = calcEngine.lookupIcraKonstruksi(fd.kelompok_risiko_pasien, fd.tipe_konstruksi, csvIcra);
    const r = await apiClient.saveRecord('icra', Object.assign({}, fd, {
      jenis_icra: 'KONSTRUKSI', unit_tim: 'TIM_PPI', kelas_kewaspadaan: out.kelas,
      peringkat_prioritas: 'KELAS_' + out.kelas, origin_year: ctx.year
    }), ctx.year);
    if (!r.ok) return showToast(r.error || 'Gagal menyimpan.', 'err');
    syncEngine.applySavedRecord('icra', r.record, r.db_version, ctx.year);
    showToast('ICRA Konstruksi tersimpan instan.', 'ok');
    renderIcra(ctx);
  };

  body.querySelectorAll('.btn-pcra').forEach(function (b) { b.onclick = function () { printPcraPermit(list[Number(b.dataset.i)], ctx.year); }; });
  body.querySelectorAll('.btn-mon').forEach(function (b) { b.onclick = function () { openMonModal(list[Number(b.dataset.i)], ctx); }; });
}

/* ==================== ICRA OUTBREAK ==================== */
function renderOutbreak(body, ctx) {
  const canWrite = rbac.canWriteUnit('TIM_PPI');
  const dis = canWrite ? '' : 'disabled';
  const list = syncEngine.getTable('icra', ctx.year).filter(function (r) { return r.jenis_icra === 'OUTBREAK'; });

  document.getElementById('icra-top-actions').innerHTML =
    '<button type="button" id="ic-ai-otb" class="btn btn-accent btn-sm" ' + dis + '>✨ Protokol Isolasi &amp; KLB (AI)</button>';

  const rowsHtml = list.length === 0
    ? '<tr><td colspan="6" style="color:var(--text-muted)">Nihil kejadian outbreak infeksi pada tahun ini.</td></tr>'
    : list.map(function (r, i) {
        return '<tr><td><strong>' + escapeHtml(r.judul_atau_proyek) + '</strong><br/><small>' + escapeHtml(r.agen_patogen_dugaan) + ' · ' + escapeHtml(r.unit_lokasi) + '</small></td>' +
          '<td>' + escapeHtml(r.tanggal_mulai || '-') + '<br/><b>' + escapeHtml(r.jumlah_kasus || 0) + ' kasus</b></td>' +
          '<td>' + escapeHtml(r.strategi_mitigasi_isolasi) + '</td><td><span class="badge ' + (r.status_icra === 'AKTIF' ? 'badge-danger' : 'badge-ok') + '">' + escapeHtml(r.status_icra) + '</span></td>' +
          '<td>' + verBadge(r.status_verifikasi) + '</td>' +
          '<td style="display:flex;flex-direction:column;gap:4px"><button type="button" class="btn btn-primary btn-xs btn-mon-o" data-i="' + i + '">📋 Log KLB</button><button type="button" class="btn btn-outline-danger btn-xs btn-rtl-o" data-i="' + i + '">+ RTL</button></td></tr>';
      }).join('');

  body.innerHTML = [
    '<div class="card"><div class="card-header"><h3>Laporan &amp; Pengkajian ICRA Outbreak Infeksi</h3></div>',
    '  <form id="f-ic-otb" class="form-stack">',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Judul Kejadian / Klaster Outbreak</label><input id="o-jdl" type="text" name="judul_atau_proyek" required ' + dis + ' /></div>',
    '      <div class="form-group"><label>Agen Patogen / Rute Transmisi</label><input id="o-agn" type="text" name="agen_patogen_dugaan" required ' + dis + ' /></div>',
    '      <div class="form-group"><label>Unit Terdampak</label><input id="o-loc" type="text" name="unit_lokasi" required ' + dis + ' /></div>',
    '      <div class="form-group"><label>Tanggal Deteksi Awal</label><input type="date" name="tanggal_mulai" value="' + new Date().toISOString().slice(0, 10) + '" required ' + dis + ' /></div>',
    '      <div class="form-group"><label>Jumlah Kasus</label><input type="number" name="jumlah_kasus" min="1" value="1" required ' + dis + ' /></div>',
    '      <div class="form-group"><label>Status KLB</label><select name="status_icra" ' + dis + '><option value="AKTIF">AKTIF</option><option value="TERKENDALI">TERKENDALI</option><option value="SELESAI">SELESAI</option></select></div>',
    '    </div>',
    '    <div class="form-group"><label>Tindakan Isolasi, Kohorting &amp; Pemutusan Penularan</label><textarea id="o-mit" name="strategi_mitigasi_isolasi" rows="3" required ' + dis + '></textarea></div>',
    '    <div style="display:flex;justify-content:flex-end"><button type="submit" class="btn btn-danger btn-sm" ' + dis + '>💾 Simpan ICRA Outbreak</button></div>',
    '  </form>',
    '</div>',
    '<div class="card"><div class="card-header"><h3>Riwayat ICRA Outbreak (' + list.length + ')</h3></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Kejadian</th><th>Deteksi &amp; Kasus</th><th>Isolasi/Kohorting</th><th>Status</th><th>Verifikasi</th><th>Aksi</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div></div>'
  ].join('\n');

  document.getElementById('ic-ai-otb').onclick = async function (e) {
    const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'AI...';
    const r = await apiClient.generateAI({ task_type: 'icra_assist', context_data: { jenis_icra: 'OUTBREAK', kejadian: document.getElementById('o-jdl').value, patogen: document.getElementById('o-agn').value, lokasi: document.getElementById('o-loc').value } });
    btn.disabled = false; btn.textContent = '✨ Protokol Isolasi & KLB (AI)';
    if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
    document.getElementById('o-mit').value = (r.data && (r.data.strategi_mitigasi_isolasi || r.data.teks)) || '';
  };

  document.getElementById('f-ic-otb').onsubmit = async function (e) {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const r = await apiClient.saveRecord('icra', Object.assign({}, fd, { jenis_icra: 'OUTBREAK', unit_tim: 'TIM_PPI', peringkat_prioritas: 'KLB_OUTBREAK', origin_year: ctx.year }), ctx.year);
    if (!r.ok) return showToast(r.error || 'Gagal menyimpan.', 'err');
    syncEngine.applySavedRecord('icra', r.record, r.db_version, ctx.year);
    showToast('ICRA Outbreak tersimpan instan.', 'ok');
    renderIcra(ctx);
  };

  body.querySelectorAll('.btn-mon-o').forEach(function (b) { b.onclick = function () { openMonModal(list[Number(b.dataset.i)], ctx); }; });
  body.querySelectorAll('.btn-rtl-o').forEach(function (b) {
    b.onclick = function () {
      const r = list[Number(b.dataset.i)];
      openRtlDrawer({ source_modul: 'ICRA_OUTBREAK', unit_tim: 'TIM_PPI', source_ref_id: r.id_icra, kode_klaster_ilp: 'K4', masalah_ringkas: 'Outbreak Infeksi: ' + r.judul_atau_proyek + ' (' + r.jumlah_kasus + ' kasus).' });
    };
  });
}

function openMonModal(rec, ctx) {
  const root = document.getElementById('modal-root');
  const logs = syncEngine.getTable('icra_monitoring', ctx.year).filter(function (m) { return m.id_icra === rec.id_icra; });
  const dis = rbac.canWriteUnit('TIM_PPI') ? '' : 'disabled';
  const rowsHtml = logs.length === 0 ? '<tr><td colspan="4" style="color:var(--text-muted)">Belum ada log.</td></tr>'
    : logs.map(function (l) { return '<tr><td>' + escapeHtml(l.tanggal_pantau) + '</td><td>' + escapeHtml(l.item_checklist) + '</td><td><span class="badge ' + (l.status_patuh === 'PATUH' ? 'badge-ok' : 'badge-danger') + '">' + escapeHtml(l.status_patuh) + '</span></td><td>' + escapeHtml(l.catatan_lapangan) + '</td></tr>'; }).join('');

  root.innerHTML = [
    '<div class="modal-box" style="max-width:650px">',
    '  <div class="card-header"><h3>📋 Log Pemantauan: ' + escapeHtml(rec.judul_atau_proyek) + '</h3><button type="button" id="m-cls" class="btn btn-outline btn-xs">Tutup</button></div>',
    '  <form id="m-mon-f" class="form-stack" style="margin-bottom:12px">',
    '    <div class="form-grid-2"><div class="form-group"><label>Tanggal</label><input type="date" name="tanggal_pantau" value="' + new Date().toISOString().slice(0, 10) + '" required ' + dis + ' /></div><div class="form-group"><label>Status</label><select name="status_patuh" ' + dis + '><option value="PATUH">PATUH</option><option value="TIDAK_PATUH">TIDAK_PATUH</option></select></div></div>',
    '    <div class="form-group"><label>Item Checklist</label><input type="text" name="item_checklist" required ' + dis + ' /></div>',
    '    <div class="form-group"><label>Catatan Lapangan</label><textarea name="catatan_lapangan" rows="2" ' + dis + '></textarea></div>',
    '    <button type="submit" class="btn btn-primary btn-sm" ' + dis + '>+ Tambah Log</button>',
    '  </form>',
    '  <div class="table-wrap"><table class="data-table"><thead><tr><th>Tanggal</th><th>Item</th><th>Status</th><th>Catatan</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>',
    '</div>'
  ].join('\n');
  root.classList.remove('hidden');
  const close = function () { root.classList.add('hidden'); root.innerHTML = ''; };
  root.onclick = function (e) { if (e.target === root) close(); };
  document.getElementById('m-cls').onclick = close;

  document.getElementById('m-mon-f').onsubmit = async function (e) {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const r = await apiClient.saveRecord('icra_monitoring', Object.assign({}, fd, { id_icra: rec.id_icra }), ctx.year);
    if (!r.ok) return showToast(r.error || 'Gagal.', 'err');
    syncEngine.applySavedRecord('icra_monitoring', r.record, r.db_version, ctx.year);
    showToast('Log pemantauan tersimpan.', 'ok');
    close();
    renderIcra(ctx);
  };
}

function printPcraPermit(rec, year) {
  const cfg = store.get('configMap') || {};
  const win = window.open('', '_blank', 'width=920,height=700');
  win.document.write(
    '<html><head><title>Izin Kerja PCRA</title><link rel="stylesheet" href="./css/components.css" />' +
    '<style>body{font-family:Calibri,sans-serif;font-size:11pt;padding:18mm;color:#000}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{border:1px solid #222;padding:6px;text-align:left;vertical-align:top}th{background:#f1f5f9;width:28%}.ttd{display:flex;justify-content:space-between;margin-top:32px;text-align:center}</style></head><body>' +
    buildKopSuratHTML(cfg) +
    '<h3 style="text-align:center;margin:12px 0 4px">IZIN KERJA PENGENDALIAN RISIKO INFEKSI KONSTRUKSI (PCRA PERMIT)</h3>' +
    '<p style="text-align:center;margin:0 0 12px">Nomor: ' + escapeHtml(rec.no_izin_kerja_pcra || ('PCRA/' + rec.id_icra + '/' + year)) + '</p>' +
    '<table><tr><th>Nama Proyek</th><td>' + escapeHtml(rec.judul_atau_proyek) + '</td></tr>' +
    '<tr><th>Lokasi Terdampak</th><td>' + escapeHtml(rec.unit_lokasi) + '</td></tr>' +
    '<tr><th>Jadwal</th><td>' + escapeHtml(rec.tanggal_mulai || '-') + ' s.d. ' + escapeHtml(rec.tanggal_selesai || '-') + '</td></tr>' +
    '<tr><th>Risiko Pasien × Tipe</th><td>' + escapeHtml(rec.kelompok_risiko_pasien) + ' × ' + escapeHtml(rec.tipe_konstruksi) + '</td></tr>' +
    '<tr><th>Kelas Kewaspadaan PPI</th><td><b style="font-size:13pt">KELAS ' + escapeHtml(rec.kelas_kewaspadaan) + '</b></td></tr>' +
    '<tr><th>Persyaratan Wajib PPI</th><td>' + escapeHtml(rec.strategi_mitigasi_isolasi) + '</td></tr></table>' +
    '<div class="ttd"><div style="width:31%">Ketua Tim PPI<br/><br/><br/><br/>( ................................ )</div>' +
    '<div style="width:31%">Ketua Mutu<br/><br/><br/><br/><u><b>' + escapeHtml(cfg.NAMA_KETUA_MUTU || '') + '</b></u></div>' +
    '<div style="width:31%">Menyetujui,<br/>Kepala ' + escapeHtml(cfg.NAMA_PUSKESMAS || '') + '<br/><br/><br/><br/><u><b>' + escapeHtml(cfg.NAMA_KAPUS || '') + '</b></u></div></div></body></html>'
  );
  win.document.close();
  setTimeout(function () { win.focus(); win.print(); }, 350);
}

function verBadge(st) {
  if (st === 'VALID') return '<span class="badge badge-ok">✓ Valid</span>';
  if (st === 'TIDAK_VALID') return '<span class="badge badge-danger">✗ Revisi</span>';
  return '<span class="badge badge-info">⏳ Menunggu</span>';
}

export default {
  id: 'mod-icra-ppi',
  async mount(container, ctx) {
    hostEl = container;
    await syncEngine.loadYear(ctx.year, false);
    renderIcra(ctx);
  },
  onSync(ctx) { renderIcra(ctx); },
  unmount() { hostEl = null; }
};
