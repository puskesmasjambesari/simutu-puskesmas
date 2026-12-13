import { apiClient } from '../core/api-client.js';
import { rbac } from '../core/rbac.js';
import { syncEngine } from '../core/sync-engine.js';
import { store, showToast, escapeHtml } from '../core/store.js';
import { buildKopSuratHTML } from '../components/kop-surat.js';

let hostEl = null;
let step = 1;

function inferUnitForCsvItem(item) {
  if (item.modul === 'SKP') return 'TIM_KP';
  if (item.modul === 'PPI' || item.modul === 'HAIS') return 'TIM_PPI';
  if (item.kode_indikator === 'INM-06') return 'TIM_SKM';
  if (['K1', 'K2', 'K3', 'K4', 'K5'].includes(item.klaster_default)) return item.klaster_default;
  return 'K1';
}

function renderWizard(ctx) {
  if (!hostEl) return;
  const pills = ['1. Penetapan CSV (Batch)', '2. Tambah Indikator Baru', '3. Ubah / Selesai / Ganti', '4. Cetak SK (Kop Bondowoso)'].map((lb, idx) =>
    '<button type="button" class="btn btn-xs ' + (step === idx + 1 ? 'btn-primary' : 'btn-outline') + ' wiz-p" data-s="' + (idx + 1) + '">' + lb + '</button>'
  ).join('');

  hostEl.innerHTML = [
    '<div class="module-sticky-toolbar">',
    '  <div><h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Penetapan Awal &amp; Siklus Indikator (' + ctx.year + ')</h2>',
    '  <small style="color:var(--text-muted)">Default tidak perlu validasi · Simpan Batch 1× Klik · Kelola perubahan indikator tengah tahun</small></div>',
    '  <div style="display:flex;gap:6px;flex-wrap:wrap">' + pills + '</div>',
    '</div>',
    '<div id="wiz-body"></div>'
  ].join('\n');

  hostEl.querySelectorAll('.wiz-p').forEach(b => {
    b.onclick = () => { step = Number(b.dataset.s); renderWizard(ctx); };
  });

  const body = document.getElementById('wiz-body');
  if (step === 1) renderStep1Csv(body, ctx);
  else if (step === 2) renderStep2Add(body, ctx);
  else if (step === 3) renderStep3Lifecycle(body, ctx);
  else renderStep4SK(body, ctx);
}

function renderStep1Csv(body, ctx) {
  const existing = syncEngine.getTable('penetapan', ctx.year);
  const myUnit = ctx.user.unit_tim;
  const isGlobal = rbac.isGlobalViewer();
  const csvAll = (ctx.csvData.indikator || []).filter(item => isGlobal || inferUnitForCsvItem(item) === myUnit);
  const dis = ctx.isReadOnly ? 'disabled' : '';

  const rowsHtml = csvAll.map((it, idx) => {
    const unit = inferUnitForCsvItem(it);
    const saved = existing.find(p => p.kode_indikator_csv === it.kode_indikator);
    const checked = saved ? saved.status_aktif === 'YA' : true;
    const perluVal = saved ? (saved.perlu_validasi || 'TIDAK') : 'TIDAK';
    return '<tr data-idx="' + idx + '">' +
      '<td><input type="checkbox" class="s1-chk" ' + (checked ? 'checked' : '') + ' ' + dis + ' /></td>' +
      '<td><span class="badge badge-' + (it.modul === 'HAIS' ? 'ppi' : it.modul.toLowerCase()) + '">' + escapeHtml(it.modul) + '</span><br/><small>' + escapeHtml(unit) + '</small></td>' +
      '<td><strong>' + escapeHtml(it.nama_indikator) + '</strong><br/><small style="color:var(--text-muted)">EP: ' + escapeHtml(it.kode_ep_list) + '</small></td>' +
      '<td><input type="number" step="0.01" class="s1-tgt" value="' + (saved ? saved.target_nilai : it.target_default) + '" style="width:74px" ' + dis + ' /> <small>' + escapeHtml(it.operator + ' ' + it.satuan) + '</small></td>' +
      '<td><select class="s1-val" ' + dis + '><option value="TIDAK"' + (perluVal !== 'YA' ? ' selected' : '') + '>TIDAK (Langsung Aktif)</option><option value="YA"' + (perluVal === 'YA' ? ' selected' : '') + '>YA (Baru/Penting)</option></select></td>' +
      '<td>' + (saved ? '<span class="badge badge-ok">✓ Tersimpan (' + escapeHtml(saved.status_validasi_awal) + ')</span>' : '<span class="badge badge-dark">Belum Disimpan</span>') + '</td></tr>';
  }).join('');

  body.innerHTML = [
    '<div class="card">',
    '  <div class="card-header"><h3>Pilih Indikator dari Kamus CSV (' + csvAll.length + ' Item Tersedia untuk Unit Anda)</h3>',
    '  <button type="button" id="wiz-batch-btn" class="btn btn-primary btn-sm" ' + dis + '>⚡ Simpan Semua Terpilih (1× Batch)</button></div>',
    '  <div class="table-wrap"><table class="data-table"><thead><tr><th>Aktif</th><th>Modul/Unit</th><th>Indikator</th><th>Target</th><th>Perlu Validasi?</th><th>Status DB</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>',
    '</div>'
  ].join('\n');

  document.getElementById('wiz-batch-btn').onclick = async (e) => {
    const btn = e.currentTarget;
    const records = [];
    body.querySelectorAll('tbody tr').forEach(tr => {
      if (!tr.querySelector('.s1-chk').checked) return;
      const it = csvAll[Number(tr.dataset.idx)];
      const unit = inferUnitForCsvItem(it);
      const ex = existing.find(p => p.kode_indikator_csv === it.kode_indikator);
      const pv = tr.querySelector('.s1-val').value;
      records.push({
        id_penetapan: ex ? ex.id_penetapan : ('PEN-' + ctx.year + '-' + it.kode_indikator),
        tahun: ctx.year, modul: it.modul, unit_tim: unit, kode_klaster_ilp: it.klaster_default || unit,
        kode_indikator_csv: it.kode_indikator, judul_indikator: it.nama_indikator,
        definisi_operasional: it.definisi_operasional, rumus_numerator: it.rumus_numerator,
        rumus_denominator: it.rumus_denominator, target_nilai: tr.querySelector('.s1-tgt').value,
        satuan: it.satuan, operator_target: it.operator, frekuensi_input: it.frekuensi_input || 'BULANAN',
        pj_user_key: ctx.user.user_key, kode_ep: it.kode_ep_list,
        status_aktif: 'YA', status_siklus: (ex && ex.status_siklus) || 'AKTIF',
        perlu_validasi: pv, status_validasi_awal: pv === 'YA' ? (ex && ex.status_validasi_awal === 'VALID_AKTIF' ? 'VALID_AKTIF' : 'MENUNGGU_VALIDASI') : 'TIDAK_PERLU'
      });
    });
    if (!records.length) return showToast('Centang minimal 1 indikator.', 'warn');
    btn.disabled = true; btn.textContent = 'Menyimpan batch...';
    const r = await apiClient.saveBatch('penetapan', records, ctx.year);
    btn.disabled = false; btn.textContent = '⚡ Simpan Semua Terpilih (1× Batch)';
    if (!r.ok) return showToast(r.error || 'Gagal menyimpan.', 'err');
    syncEngine.applySavedBatch('penetapan', r.records || records, r.db_version, ctx.year);
    showToast((r.count || records.length) + ' indikator ditetapkan.', 'ok');
    renderWizard(ctx);
  };
}

function renderStep2Add(body, ctx) {
  const dis = ctx.isReadOnly ? 'disabled' : '';
  const myUnit = rbac.isGlobalViewer() ? 'K1' : ctx.user.unit_tim;

  body.innerHTML = [
    '<div class="card">',
    '  <div class="card-header"><h3>Tambah Indikator Lokal Baru</h3><button type="button" id="w2-ai" class="btn btn-accent btn-sm" ' + dis + '>✨ Bantu DO &amp; Rumus (AI)</button></div>',
    '  <form id="w2-form" class="form-stack">',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Modul</label><select name="modul" ' + dis + '><option value="IMPEL">IMPEL (Klaster ILP)</option><option value="IMPP">IMPP (Prioritas)</option><option value="SKP">SKP (Tim KP)</option><option value="PPI">PPI (Tim PPI)</option><option value="HAIS">HAIs (Tim PPI)</option></select></div>',
    '      <div class="form-group"><label>Unit / Klaster Pemilik</label><input type="text" name="unit_tim" value="' + escapeHtml(myUnit) + '" ' + (rbac.isGlobalViewer() ? '' : 'readonly') + ' /></div>',
    '    </div>',
    '    <div class="form-group"><label>Judul Indikator</label><input id="w2-judul" type="text" name="judul_indikator" required ' + dis + ' /></div>',
    '    <div class="form-group"><label>Definisi Operasional</label><textarea id="w2-do" name="definisi_operasional" rows="2" ' + dis + '></textarea></div>',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Rumus Numerator</label><input id="w2-num" type="text" name="rumus_numerator" required ' + dis + ' /></div>',
    '      <div class="form-group"><label>Rumus Denominator</label><input id="w2-den" type="text" name="rumus_denominator" required ' + dis + ' /></div>',
    '    </div>',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Target &amp; Satuan</label><div style="display:flex;gap:6px"><select name="operator_target" style="width:70px"><option value=">=">&ge;</option><option value="<=">&le;</option></select><input type="number" step="0.01" name="target_nilai" value="90" required /><select name="satuan" style="width:85px"><option value="%">%</option><option value="‰">‰</option><option value="Indeks">Indeks</option></select></div></div>',
    '      <div class="form-group"><label>Perlu Validasi Ketua?</label><select name="perlu_validasi" ' + dis + '><option value="TIDAK">TIDAK (Langsung Aktif)</option><option value="YA">YA (Indikator Baru/Penting)</option></select></div>',
    '    </div>',
    '    <div style="display:flex;justify-content:flex-end"><button type="submit" class="btn btn-primary btn-sm" ' + dis + '>+ Simpan Indikator Baru</button></div>',
    '  </form>',
    '</div>'
  ].join('\n');

  document.getElementById('w2-ai').onclick = async (e) => {
    const judul = document.getElementById('w2-judul').value.trim();
    if (!judul) return showToast('Ketik judul indikator dulu.', 'warn');
    const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'AI...';
    const r = await apiClient.generateAI({ task_type: 'indicator_assist', context_data: { judul_indikator: judul } });
    btn.disabled = false; btn.textContent = '✨ Bantu DO & Rumus (AI)';
    if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
    if (r.data?.definisi_operasional) document.getElementById('w2-do').value = r.data.definisi_operasional;
    if (r.data?.rumus_numerator) document.getElementById('w2-num').value = r.data.rumus_numerator;
    if (r.data?.rumus_denominator) document.getElementById('w2-den').value = r.data.rumus_denominator;
  };

  document.getElementById('w2-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const rec = Object.assign({}, fd, {
      kode_klaster_ilp: ['K1', 'K2', 'K3', 'K4', 'K5'].includes(fd.unit_tim) ? fd.unit_tim : 'LINTAS_KLASTER',
      frekuensi_input: 'BULANAN', pj_user_key: ctx.user.user_key, kode_ep: '5.1.2.a',
      status_aktif: 'YA', status_siklus: 'AKTIF',
      status_validasi_awal: fd.perlu_validasi === 'YA' ? 'MENUNGGU_VALIDASI' : 'TIDAK_PERLU'
    });
    const r = await apiClient.saveRecord('penetapan', rec, ctx.year);
    if (!r.ok) return showToast(r.error || 'Gagal menyimpan.', 'err');
    syncEngine.applySavedRecord('penetapan', r.record, r.db_version, ctx.year);
    showToast('Indikator baru ditambahkan.', 'ok');
    e.target.reset();
  };
}

function renderStep3Lifecycle(body, ctx) {
  const list = rbac.filterRowsForUser(syncEngine.getTable('penetapan', ctx.year)).filter(p => p.status_aktif === 'YA');
  const dis = ctx.isReadOnly ? 'disabled' : '';
  const rowsHtml = list.length === 0
    ? '<tr><td colspan="5" style="color:var(--text-muted)">Belum ada indikator ditetapkan.</td></tr>'
    : list.map((p, i) => {
        const st = p.status_siklus || 'AKTIF';
        const actions = st === 'AKTIF'
          ? '<button type="button" class="btn btn-primary btn-xs lc-done" data-i="' + i + '" ' + dis + '>✓ Selesai</button> <button type="button" class="btn btn-accent btn-xs lc-rep" data-i="' + i + '" ' + dis + '>⇄ Ganti Baru</button>'
          : '<small style="color:var(--text-muted)">' + escapeHtml(p.alasan_perubahan || '-') + '</small>';
        return '<tr><td><span class="badge badge-inm">' + escapeHtml(p.modul) + '</span><br/><small>' + escapeHtml(p.unit_tim) + '</small></td>' +
          '<td><strong>' + escapeHtml(p.judul_indikator) + '</strong><br/><small>Target: ' + escapeHtml(p.operator_target + ' ' + p.target_nilai + p.satuan) + '</small></td>' +
          '<td><span class="badge ' + (st === 'AKTIF' ? 'badge-ok' : 'badge-dark') + '">' + escapeHtml(st) + '</span></td>' +
          '<td><small>' + escapeHtml(p.tanggal_efektif_ubah || '-') + '</small></td>' +
          '<td>' + actions + '</td></tr>';
      }).join('');

  body.innerHTML = '<div class="card"><div class="card-header"><h3>Kelola Siklus Hidup Indikator Berjalan (' + list.length + ')</h3></div>' +
    '<div class="table-wrap"><table class="data-table"><thead><tr><th>Modul/Unit</th><th>Indikator</th><th>Siklus</th><th>Tgl Ubah</th><th>Aksi</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div></div>';

  body.querySelectorAll('.lc-done').forEach(b => {
    b.onclick = async () => {
      const ind = list[Number(b.dataset.i)];
      const alasan = prompt('Alasan menyatakan indikator "' + ind.judul_indikator + '" SELESAI:', 'Target tercapai konsisten >= 3 bulan');
      if (alasan === null) return;
      const r = await apiClient.updateIndicatorLifecycle({ year: ctx.year, id_penetapan: ind.id_penetapan, mode: 'SELESAI', alasan_perubahan: alasan });
      if (!r.ok) return showToast(r.error || 'Gagal.', 'err');
      syncEngine.applySavedRecord('penetapan', r.updated, r.db_version, ctx.year);
      showToast('Indikator dinyatakan SELESAI.', 'ok');
      renderWizard(ctx);
    };
  });

  body.querySelectorAll('.lc-rep').forEach(b => {
    b.onclick = async () => {
      const ind = list[Number(b.dataset.i)];
      const judulBaru = prompt('Judul Indikator Pengganti Baru untuk menggantikan "' + ind.judul_indikator + '":');
      if (!judulBaru || !judulBaru.trim()) return;
      const targetBaru = prompt('Nilai Target Indikator Baru (angka):', String(ind.target_nilai || 90));
      if (targetBaru === null) return;
      const r = await apiClient.updateIndicatorLifecycle({
        year: ctx.year, id_penetapan: ind.id_penetapan, mode: 'GANTI', alasan_perubahan: 'Diganti indikator baru',
        replacement: { judul_indikator: judulBaru.trim(), target_nilai: targetBaru, satuan: ind.satuan, operator_target: ind.operator_target, perlu_validasi: 'YA' }
      });
      if (!r.ok) return showToast(r.error || 'Gagal.', 'err');
      if (r.updated) syncEngine.applySavedRecord('penetapan', r.updated, r.db_version, ctx.year);
      if (r.replacement) syncEngine.applySavedRecord('penetapan', r.replacement, r.db_version, ctx.year);
      showToast('Indikator lama ditandai DIGANTI & indikator baru aktif.', 'ok');
      renderWizard(ctx);
    };
  });
}

function renderStep4SK(body, ctx) {
  const cfg = store.get('configMap') || {};
  const list = rbac.filterRowsForUser(syncEngine.getTable('penetapan', ctx.year)).filter(p => p.status_aktif === 'YA');
  const rowsHtml = list.map((p, i) =>
    '<tr><td>' + (i + 1) + '</td><td>' + escapeHtml(p.modul) + '</td><td>' + escapeHtml(p.unit_tim || p.kode_klaster_ilp) + '</td><td>' + escapeHtml(p.judul_indikator) + '</td><td>' + escapeHtml(p.operator_target + ' ' + p.target_nilai + p.satuan) + '</td><td>' + escapeHtml(p.status_siklus || 'AKTIF') + '</td></tr>'
  ).join('');

  body.innerHTML = [
    '<div class="card">',
    '  <div class="card-header"><h3>Pratinjau SK Penetapan Indikator (' + ctx.year + ')</h3><button type="button" id="btn-print-sk" class="btn btn-accent btn-sm">🖨️ Cetak SK Resmi</button></div>',
    '  <div id="sk-print-box" style="background:#fff;padding:20px;border:1px solid var(--border-subtle)">',
    buildKopSuratHTML(cfg),
    '    <div style="text-align:center;margin:14px 0"><strong>KEPUTUSAN KEPALA ' + escapeHtml(cfg.NAMA_PUSKESMAS || 'UPTD PUSKESMAS JAMBESARI') + '</strong><br/><strong>TENTANG PENETAPAN INDIKATOR MUTU TAHUN ' + ctx.year + '</strong></div>',
    '    <table class="data-table"><thead><tr><th>No</th><th>Modul</th><th>Unit/Klaster</th><th>Indikator Mutu</th><th>Target</th><th>Status</th></tr></thead><tbody>' + rowsHtml + '</tbody></table>',
    '    <div style="display:flex;justify-content:space-between;margin-top:30px;text-align:center">',
    '      <div style="width:45%">Mengetahui,<br/>Ketua Mutu<br/><br/><br/><br/><u><b>' + escapeHtml(cfg.NAMA_KETUA_MUTU || '') + '</b></u><br/>NIP. ' + escapeHtml(cfg.NIP_KETUA_MUTU || '-') + '</div>',
    '      <div style="width:45%">Ditetapkan pada ' + ctx.year + '<br/>Kepala ' + escapeHtml(cfg.NAMA_PUSKESMAS || '') + '<br/><br/><br/><br/><u><b>' + escapeHtml(cfg.NAMA_KAPUS || '') + '</b></u><br/>NIP. ' + escapeHtml(cfg.NIP_KAPUS || '-') + '</div>',
    '    </div>',
    '  </div>',
    '</div>'
  ].join('\n');

  document.getElementById('btn-print-sk').onclick = () => {
    const html = document.getElementById('sk-print-box').innerHTML;
    const win = window.open('', '_blank', 'width=960,height=720');
    win.document.write('<html><head><title>SK Penetapan ' + ctx.year + '</title><link rel="stylesheet" href="./css/components.css" /><style>body{font-family:Calibri,sans-serif;padding:18mm;color:#000}table{width:100%;border-collapse:collapse;font-size:10pt}th,td{border:1px solid #222;padding:5px;text-align:left}</style></head><body>' + html + '</body></html>');
    win.document.close();
    setTimeout(() => { win.focus(); win.print(); }, 350);
  };
}

export default {
  id: 'wizard-penetapan',
  async mount(container, ctx) {
    hostEl = container;
    await syncEngine.loadYear(ctx.year, false);
    renderWizard(ctx);
  },
  onSync(ctx) { renderWizard(ctx); },
  unmount() { hostEl = null; }
};
