export function renderStudioSidebar(sidebarEl, {
  activeTab,
  settings,
  bundle,
  onTabChange,
  onSettingChange,
  onRunAI
}) {
  sidebarEl.innerHTML = `
    <div class="studio-tabs">
      <button type="button" class="studio-tab-btn ${activeTab === 'tampilan' ? 'active' : ''}" data-tab="tampilan">Tampilan</button>
      <button type="button" class="studio-tab-btn ${activeTab === 'bagian' ? 'active' : ''}" data-tab="bagian">Bagian</button>
      <button type="button" class="studio-tab-btn ${activeTab === 'ai' ? 'active' : ''}" data-tab="ai">✨ AI</button>
    </div>

    <div class="studio-sidebar-scroll">
      ${activeTab === 'tampilan' ? renderTabTampilan(settings) : ''}
      ${activeTab === 'bagian' ? renderTabBagian(settings) : ''}
      ${activeTab === 'ai' ? renderTabAI(bundle) : ''}
    </div>
  `;

  sidebarEl.querySelectorAll('.studio-tab-btn').forEach(btn => {
    btn.onclick = () => onTabChange(btn.dataset.tab);
  });

  // Bind seluruh input pengaturan agar langsung me-render ulang & Auto-Highlight bagian terkait
  sidebarEl.querySelectorAll('[data-bind]').forEach(el => {
    const evt = el.type === 'text' || el.type === 'date' ? 'input' : 'change';
    el.addEventListener(evt, () => {
      const path = el.dataset.bind;
      const val = el.type === 'checkbox' ? el.checked : (el.type === 'number' ? Number(el.value) : el.value);
      onSettingChange(path, val, el.dataset.targetSection || '');
    });
  });

  // Bind tombol AI di Tab AI
  sidebarEl.querySelectorAll('[data-ai-task]').forEach(btn => {
    btn.onclick = () => onRunAI(btn.dataset.aiTask, btn);
  });
}

function renderTabTampilan(s) {
  return `
    <div class="sb-section-title">Kertas &amp; Orientasi Cetak</div>
    <div class="form-grid-2" style="margin-bottom:8px">
      <div class="form-group">
        <label>Ukuran Kertas</label>
        <select data-bind="paperSize" data-target-section="#sec-cover">
          <option value="A4" ${s.paperSize === 'A4' ? 'selected' : ''}>A4 (210×297 mm)</option>
          <option value="F4" ${s.paperSize === 'F4' ? 'selected' : ''}>F4 / Folio (215×330 mm)</option>
        </select>
      </div>
      <div class="form-group">
        <label>Margin (mm)</label>
        <input type="number" min="10" max="30" data-bind="marginMm" value="${s.marginMm}" />
      </div>
    </div>

    <div class="form-group" style="margin-bottom:8px">
      <label>Mode Orientasi Halaman</label>
      <select data-bind="orientMode" data-target-section="#sec-bab2">
        <option value="hybrid" ${s.orientMode === 'hybrid' ? 'selected' : ''}>Auto Hibrida (Potret Narasi + Lanskap Tabel)</option>
        <option value="portrait" ${s.orientMode === 'portrait' ? 'selected' : ''}>Semua Potret</option>
        <option value="landscape" ${s.orientMode === 'landscape' ? 'selected' : ''}>Semua Lanskap</option>
      </select>
    </div>

    <div class="form-grid-2" style="margin-bottom:10px">
      <div class="form-group">
        <label>Jenis Huruf</label>
        <select data-bind="fontFamily">
          <option value="Calibri" ${s.fontFamily === 'Calibri' ? 'selected' : ''}>Calibri (Default)</option>
          <option value="Arial" ${s.fontFamily === 'Arial' ? 'selected' : ''}>Arial</option>
          <option value="Times New Roman" ${s.fontFamily === 'Times New Roman' ? 'selected' : ''}>Times New Roman</option>
        </select>
      </div>
      <div class="form-group">
        <label>Ukuran Font (pt)</label>
        <select data-bind="fontSize">
          <option value="10" ${s.fontSize == 10 ? 'selected' : ''}>10 pt</option>
          <option value="11" ${s.fontSize == 11 ? 'selected' : ''}>11 pt (Standar)</option>
          <option value="12" ${s.fontSize == 12 ? 'selected' : ''}>12 pt</option>
        </select>
      </div>
    </div>

    <label class="sb-check-row"><input type="checkbox" data-bind="showKop" data-target-section="#sec-kop" ${s.showKop ? 'checked' : ''}/> Tampilkan Kop Surat Resmi</label>
    <label class="sb-check-row"><input type="checkbox" data-bind="onlyVerifiedData" data-target-section="#sec-bab2" ${s.onlyVerifiedData ? 'checked' : ''}/> Hanya Hitung Capaian Berstatus VALID</label>
    <label class="sb-check-row"><input type="checkbox" data-bind="autoPageBreak" data-target-section="#sec-bab1" ${s.autoPageBreak ? 'checked' : ''}/> Pindah Halaman Otomatis Bab I</label>

    <div class="sb-section-title">Identitas &amp; Pengesahan Dokumen</div>
    <div class="form-stack">
      <div class="form-group">
        <label>Nomor Dokumen (Opsional)</label>
        <input type="text" data-bind="docNumber" data-target-section="#sec-cover" value="${escAttr(s.docNumber)}" placeholder="Contoh: 440/012/430.9.3.15/2026" />
      </div>
      <div class="form-group">
        <label>Tanggal Laporan</label>
        <input type="text" data-bind="reportDate" data-target-section="#sec-pengesahan" value="${escAttr(s.reportDate)}" />
      </div>
      <div class="form-group">
        <label>Penandatangan Kiri (Ketua Tim Mutu)</label>
        <input type="text" data-bind="signLeftName" data-target-section="#sec-pengesahan" value="${escAttr(s.signLeftName)}" />
      </div>
      <div class="form-group">
        <label>NIP Ketua Tim Mutu</label>
        <input type="text" data-bind="signLeftNip" data-target-section="#sec-pengesahan" value="${escAttr(s.signLeftNip)}" />
      </div>
      <div class="form-group">
        <label>Penandatangan Kanan (Kepala Puskesmas)</label>
        <input type="text" data-bind="signRightName" data-target-section="#sec-pengesahan" value="${escAttr(s.signRightName)}" />
      </div>
      <div class="form-group">
        <label>NIP Kepala Puskesmas</label>
        <input type="text" data-bind="signRightNip" data-target-section="#sec-pengesahan" value="${escAttr(s.signRightNip)}" />
      </div>
    </div>
  `;
}

function renderTabBagian(s) {
  return `
    <div class="sb-section-title">Sistematika Utama Laporan</div>
    <label class="sb-check-row"><input type="checkbox" data-bind="sections.cover" data-target-section="#sec-cover" ${s.sections.cover ? 'checked' : ''}/> Cover &amp; Lembar Pengesahan</label>
    <label class="sb-check-row"><input type="checkbox" data-bind="sections.ringkasan" data-target-section="#sec-ringkasan" ${s.sections.ringkasan ? 'checked' : ''}/> Ringkasan Eksekutif (Terpisah)</label>
    <label class="sb-check-row"><input type="checkbox" data-bind="sections.bab1" data-target-section="#sec-bab1" ${s.sections.bab1 ? 'checked' : ''}/> Bab I: Pendahuluan &amp; Dasar Hukum</label>
    <label class="sb-check-row"><input type="checkbox" data-bind="sections.bab2" data-target-section="#sec-bab2" ${s.sections.bab2 ? 'checked' : ''}/> Bab II: Hasil Capaian Indikator Mutu</label>
    <label class="sb-check-row sub-indent"><input type="checkbox" data-bind="sub.tabelBulanan" data-target-section="#sec-bab2-bulanan" ${s.sub.tabelBulanan ? 'checked' : ''}/> Tabel Rincian Bulanan</label>
    <label class="sb-check-row sub-indent"><input type="checkbox" data-bind="sub.tabelRekap" data-target-section="#sec-bab2-rekap" ${s.sub.tabelRekap ? 'checked' : ''}/> Tabel Rekap TW/Tahunan</label>
    <label class="sb-check-row sub-indent"><input type="checkbox" data-bind="sub.grafikCapaian" data-target-section="#sec-bab2" ${s.sub.grafikCapaian ? 'checked' : ''}/> Grafik Batang Capaian (SVG)</label>
    <label class="sb-check-row"><input type="checkbox" data-bind="sections.bab3" data-target-section="#sec-bab3" ${s.sections.bab3 ? 'checked' : ''}/> Bab III: Risiko (HVA/HRA/MR) &amp; 3 ICRA</label>
    <label class="sb-check-row"><input type="checkbox" data-bind="sections.bab4" data-target-section="#sec-bab4" ${s.sections.bab4 ? 'checked' : ''}/> Bab IV: SKM, KP &amp; Audit Internal/PPI</label>
    <label class="sb-check-row"><input type="checkbox" data-bind="sections.bab5" data-target-section="#sec-bab5" ${s.sections.bab5 ? 'checked' : ''}/> Bab V: Matriks Analisis, RTL/TL &amp; RTM</label>
    <label class="sb-check-row"><input type="checkbox" data-bind="sections.bab6" data-target-section="#sec-bab6" ${s.sections.bab6 ? 'checked' : ''}/> Bab VI: Penutup &amp; Saran</label>

    <div class="sb-section-title">Lampiran Wajib Akreditasi</div>
    <label class="sb-check-row"><input type="checkbox" data-bind="lampiran.l1Validasi" data-target-section="#sec-lamp1" ${s.lampiran.l1Validasi ? 'checked' : ''}/> Lamp. 1: Profil &amp; Bukti Validasi Indikator</label>
    <label class="sb-check-row"><input type="checkbox" data-bind="lampiran.l2Verifikasi" data-target-section="#sec-lamp2" ${s.lampiran.l2Verifikasi ? 'checked' : ''}/> Lamp. 2: Log Verifikasi Capaian Ketua Mutu</label>
    <label class="sb-check-row"><input type="checkbox" data-bind="lampiran.l3IcraMon" data-target-section="#sec-lamp3" ${s.lampiran.l3IcraMon ? 'checked' : ''}/> Lamp. 3: Log Pemantauan Harian ICRA</label>
    <label class="sb-check-row"><input type="checkbox" data-bind="lampiran.l4DriveIndex" data-target-section="#sec-lamp4" ${s.lampiran.l4DriveIndex ? 'checked' : ''}/> Lamp. 4: Indeks Bukti Telusur Drive</label>

    <div class="alert alert-info" style="margin-top:14px;font-size:12px">
      <strong>Tip Sunting Langsung:</strong> Klik langsung paragraf narasi mana pun pada halaman pratinjau di sebelah kanan untuk menyunting teks secara manual, lalu klik <b>Simpan Draf</b>.
    </div>
  `;
}

function renderTabAI(bundle) {
  const pf = bundle.pre_flight || {};
  return `
    <div class="sb-section-title">Pre-Flight Check Data (${bundle.period})</div>
    <div class="alert ${pf.is_ready_for_final_lock ? 'alert-info' : 'alert-warn'}" style="font-size:12.5px;margin-bottom:12px">
      Capaian Terverifikasi Ketua Mutu: <b>${pf.valid_entries || 0}/${pf.total_entries || 0} (${pf.valid_percent || 0}%)</b>.<br/>
      ${pf.is_ready_for_final_lock ? 'Seluruh data sudah VALID dan siap disahkan.' : 'Disarankan menyelesaikan verifikasi sebelum mengunci laporan final.'}
    </div>

    <div class="sb-section-title">Asisten AI Laporan (Gemini + Fallback)</div>
    <p style="font-size:12.5px;color:var(--text-muted);margin-top:0">
      AI membaca angka hasil hitung deterministik periode <b>${bundle.period}</b> dan rujukan CSV akreditasi untuk menyusun narasi bahasa Indonesia baku ilmiah.
    </p>
    <div class="form-stack">
      <button type="button" class="btn btn-accent btn-sm" data-ai-task="full_report_draft">
        ✨ Susun Seluruh Narasi Laporan Sekaligus
      </button>
      <button type="button" class="btn btn-outline btn-sm" data-ai-task="executive_summary">
        1. Susun Ringkasan Eksekutif
      </button>
      <button type="button" class="btn btn-outline btn-sm" data-ai-task="bab5_analysis">
        2. Analisis Tren, Risiko &amp; RTL (Bab II–V)
      </button>
      <button type="button" class="btn btn-outline btn-sm" data-ai-task="conclusion">
        3. Rumuskan Kesimpulan &amp; Saran RTM
      </button>
    </div>
  `;
}

function escAttr(s) {
  return String(s ?? '').replace(/"/g, '&quot;');
}
