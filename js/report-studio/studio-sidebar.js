export function renderStudioSidebar(sidebarEl, opts) {
  const activeTab = opts.activeTab;
  const s = opts.settings;
  const bundle = opts.bundle;

  const content = activeTab === 'tampilan'
    ? tabTampilanHtml(s)
    : activeTab === 'bagian'
    ? tabBagianHtml(s)
    : tabAiHtml(bundle, opts.scopeLabel);

  sidebarEl.innerHTML = [
    '<div class="studio-tabs">',
    '  <button type="button" class="studio-tab-btn ' + (activeTab === 'tampilan' ? 'active' : '') + '" data-tab="tampilan">Tampilan</button>',
    '  <button type="button" class="studio-tab-btn ' + (activeTab === 'bagian' ? 'active' : '') + '" data-tab="bagian">Bagian</button>',
    '  <button type="button" class="studio-tab-btn ' + (activeTab === 'ai' ? 'active' : '') + '" data-tab="ai">✨ AI</button>',
    '</div>',
    '<div class="studio-sidebar-scroll">' + content + '</div>'
  ].join('\n');

  sidebarEl.querySelectorAll('.studio-tab-btn').forEach(function (btn) {
    btn.onclick = function () { opts.onTabChange(btn.dataset.tab); };
  });

  sidebarEl.querySelectorAll('[data-bind]').forEach(function (el) {
    const evt = (el.type === 'text' || el.type === 'date') ? 'input' : 'change';
    el.addEventListener(evt, function () {
      const val = el.type === 'checkbox' ? el.checked : (el.type === 'number' ? Number(el.value) : el.value);
      opts.onSettingChange(el.dataset.bind, val, el.dataset.targetSection || '');
    });
  });

  sidebarEl.querySelectorAll('[data-ai-task]').forEach(function (btn) {
    btn.onclick = function () { opts.onRunAI(btn.dataset.aiTask, btn); };
  });
}

function tabTampilanHtml(s) {
  return [
    '<div class="sb-section-title">Kertas &amp; Orientasi Cetak</div>',
    '<div class="form-grid-2" style="margin-bottom:8px">',
    '  <div class="form-group"><label>Ukuran Kertas</label><select data-bind="paperSize" data-target-section="#sec-cover">',
    '    <option value="A4"' + (s.paperSize === 'A4' ? ' selected' : '') + '>A4 (210×297 mm)</option>',
    '    <option value="F4"' + (s.paperSize === 'F4' ? ' selected' : '') + '>F4 / Folio (215×330 mm)</option>',
    '  </select></div>',
    '  <div class="form-group"><label>Margin (mm)</label><input type="number" min="10" max="30" data-bind="marginMm" value="' + s.marginMm + '" /></div>',
    '</div>',
    '<div class="form-group" style="margin-bottom:8px"><label>Orientasi Halaman</label><select data-bind="orientMode" data-target-section="#sec-bab2">',
    '  <option value="hybrid"' + (s.orientMode === 'hybrid' ? ' selected' : '') + '>Auto Hibrida (Potret Narasi + Lanskap Tabel)</option>',
    '  <option value="portrait"' + (s.orientMode === 'portrait' ? ' selected' : '') + '>Semua Potret</option>',
    '  <option value="landscape"' + (s.orientMode === 'landscape' ? ' selected' : '') + '>Semua Lanskap</option>',
    '</select></div>',
    '<div class="form-grid-2" style="margin-bottom:10px">',
    '  <div class="form-group"><label>Font</label><select data-bind="fontFamily">',
    '    <option value="Calibri"' + (s.fontFamily === 'Calibri' ? ' selected' : '') + '>Calibri (Default)</option>',
    '    <option value="Arial"' + (s.fontFamily === 'Arial' ? ' selected' : '') + '>Arial</option>',
    '    <option value="Times New Roman"' + (s.fontFamily === 'Times New Roman' ? ' selected' : '') + '>Times New Roman</option>',
    '  </select></div>',
    '  <div class="form-group"><label>Ukuran (pt)</label><select data-bind="fontSize">',
    '    <option value="10"' + (s.fontSize == 10 ? ' selected' : '') + '>10 pt</option>',
    '    <option value="11"' + (s.fontSize == 11 ? ' selected' : '') + '>11 pt</option>',
    '    <option value="12"' + (s.fontSize == 12 ? ' selected' : '') + '>12 pt</option>',
    '  </select></div>',
    '</div>',
    chk('showKop', '#sec-kop', s.showKop, 'Tampilkan Kop Surat Bondowoso'),
    chk('onlyVerifiedData', '#sec-bab2', s.onlyVerifiedData, 'Hanya Hitung Data Berstatus VALID'),
    chk('autoPageBreak', '#sec-bab1', s.autoPageBreak, 'Pindah Halaman Otomatis Bab I'),
    '<div class="sb-section-title">Identitas &amp; Penandatangan</div>',
    '<div class="form-stack">',
    '  <div class="form-group"><label>Nomor Dokumen (Opsional)</label><input type="text" data-bind="docNumber" data-target-section="#sec-cover" value="' + escA(s.docNumber) + '" placeholder="440/012/430.9.3.15/2026" /></div>',
    '  <div class="form-group"><label>Tanggal Laporan</label><input type="text" data-bind="reportDate" data-target-section="#sec-pengesahan" value="' + escA(s.reportDate) + '" /></div>',
    '  <div class="form-group"><label>Penandatangan Kiri</label><input type="text" data-bind="signLeftName" data-target-section="#sec-pengesahan" value="' + escA(s.signLeftName) + '" /></div>',
    '  <div class="form-group"><label>NIP Kiri</label><input type="text" data-bind="signLeftNip" data-target-section="#sec-pengesahan" value="' + escA(s.signLeftNip) + '" /></div>',
    '  <div class="form-group"><label>Penandatangan Kanan</label><input type="text" data-bind="signRightName" data-target-section="#sec-pengesahan" value="' + escA(s.signRightName) + '" /></div>',
    '  <div class="form-group"><label>NIP Kanan</label><input type="text" data-bind="signRightNip" data-target-section="#sec-pengesahan" value="' + escA(s.signRightNip) + '" /></div>',
    '</div>'
  ].join('\n');
}

function tabBagianHtml(s) {
  return [
    '<div class="sb-section-title">Sistematika Laporan</div>',
    chk('sections.cover', '#sec-cover', s.sections.cover, 'Cover &amp; Lembar Pengesahan'),
    chk('sections.ringkasan', '#sec-ringkasan', s.sections.ringkasan, 'Ringkasan Eksekutif'),
    chk('sections.bab1', '#sec-bab1', s.sections.bab1, 'Bab I: Pendahuluan &amp; Dasar Hukum'),
    chk('sections.bab2', '#sec-bab2', s.sections.bab2, 'Bab II: Capaian Indikator Mutu'),
    chk('sub.tabelBulanan', '#sec-bab2-bulanan', s.sub.tabelBulanan, 'Tabel Rincian Bulanan', true),
    chk('sub.tabelRekap', '#sec-bab2-rekap', s.sub.tabelRekap, 'Tabel Rekap TW/Tahunan', true),
    chk('sub.grafikCapaian', '#sec-bab2', s.sub.grafikCapaian, 'Grafik Batang Capaian (SVG)', true),
    chk('sections.bab3', '#sec-bab3', s.sections.bab3, 'Bab III: Manajemen Risiko &amp; 3 ICRA'),
    chk('sections.bab4', '#sec-bab4', s.sections.bab4, 'Bab IV: SKM, KP &amp; Audit'),
    chk('sections.bab5', '#sec-bab5', s.sections.bab5, 'Bab V: Matriks RTL/TL &amp; RTM'),
    chk('sections.bab6', '#sec-bab6', s.sections.bab6, 'Bab VI: Penutup &amp; Saran'),
    '<div class="sb-section-title">Lampiran Akreditasi</div>',
    chk('lampiran.l1Validasi', '#sec-lamp1', s.lampiran.l1Validasi, 'Lamp. 1: Profil &amp; Validasi Indikator'),
    chk('lampiran.l2Verifikasi', '#sec-lamp2', s.lampiran.l2Verifikasi, 'Lamp. 2: Log Verifikasi Capaian'),
    chk('lampiran.l3IcraMon', '#sec-lamp3', s.lampiran.l3IcraMon, 'Lamp. 3: Log Pemantauan ICRA'),
    chk('lampiran.l4DriveIndex', '#sec-lamp4', s.lampiran.l4DriveIndex, 'Lamp. 4: Indeks Bukti Google Drive'),
    '<div class="alert alert-info" style="margin-top:12px;font-size:12px">Klik langsung paragraf narasi di halaman kanan untuk menyunting teks secara manual, lalu klik <b>Simpan Draf</b>.</div>'
  ].join('\n');
}

function tabAiHtml(bundle, scopeLabel) {
  const pf = bundle.pre_flight || {};
  return [
    '<div class="sb-section-title">Pre-Flight Check (' + bundle.period + ')</div>',
    '<div class="alert ' + (pf.is_ready_for_final_lock ? 'alert-info' : 'alert-warn') + '" style="font-size:12.5px;margin-bottom:12px">',
    '  Cakupan: <b>' + escA(scopeLabel) + '</b><br/>',
    '  Verifikasi Ketua Mutu: <b>' + (pf.valid_entries || 0) + '/' + (pf.total_entries || 0) + ' (' + (pf.valid_percent || 0) + '%)</b>.',
    '</div>',
    '<div class="sb-section-title">Asisten AI Laporan</div>',
    '<div class="form-stack">',
    '  <button type="button" class="btn btn-accent btn-sm" data-ai-task="full_report_draft">✨ Susun Seluruh Narasi Laporan</button>',
    '  <button type="button" class="btn btn-outline btn-sm" data-ai-task="executive_summary">1. Susun Ringkasan Eksekutif</button>',
    '  <button type="button" class="btn btn-outline btn-sm" data-ai-task="bab5_analysis">2. Analisis Capaian, Risiko &amp; Evaluasi</button>',
    '  <button type="button" class="btn btn-outline btn-sm" data-ai-task="conclusion">3. Rumuskan Kesimpulan &amp; Saran RTM</button>',
    '</div>'
  ].join('\n');
}

function chk(bind, sec, checked, label, sub) {
  return '<label class="sb-check-row' + (sub ? ' sub-indent' : '') + '"><input type="checkbox" data-bind="' + bind + '" data-target-section="' + sec + '"' + (checked ? ' checked' : '') + ' /> ' + label + '</label>';
}
function escA(s) { return String(s ?? '').replace(/"/g, '&quot;'); }
