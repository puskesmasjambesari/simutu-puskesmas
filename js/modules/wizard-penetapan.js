import { apiClient } from '../core/api-client.js';
import { store, showToast } from '../core/store.js';

let currentStep = 1;
let existingPenetapan = [];

export default {
  id: 'wizard-penetapan',
  async mount(container, ctx) {
    currentStep = 1;
    container.innerHTML = `
      <div class="module-sticky-toolbar">
        <div>
          <h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Wizard Penetapan Awal Tahun (${ctx.year})</h2>
          <small style="color:var(--text-muted)">Penetapan INM, IMPP, IMPEL Klaster ILP, 6 SKP, PPI/HAIs, Baseline Risiko/ICRA Program &amp; Cetak SK</small>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap" id="wiz-step-pills"></div>
      </div>
      <div id="wiz-stage"><div class="card">Memuat data penetapan tahun ${ctx.year}...</div></div>
    `;

    const res = await apiClient.getModul('penetapan', ctx.year);
    existingPenetapan = res.ok ? (res.rows || []) : [];

    const renderStep = () => {
      renderStepPills(renderStep);
      const stage = document.getElementById('wiz-stage');
      if (!stage) return;
      if (currentStep === 1) renderStep1Wajib(stage, ctx, renderStep);
      else if (currentStep === 2) renderStep2ImppImpel(stage, ctx, renderStep);
      else if (currentStep === 3) renderStep3BaselineRiskIcra(stage, ctx, renderStep);
      else if (currentStep === 4) renderStep4Schedule(stage, ctx, renderStep);
      else renderStep5SummaryAndSK(stage, ctx);
    };

    renderStep();
  }
};

function renderStepPills(onChange) {
  const labels = [
    '1. Wajib (INM/SKP/PPI/HAIs)',
    '2. IMPP & IMPEL ILP',
    '3. Risiko & ICRA Program',
    '4. Jadwal Audit/SKM/RTM',
    '5. Pengesahan & Cetak SK'
  ];
  const host = document.getElementById('wiz-step-pills');
  host.innerHTML = labels.map((lb, idx) => `
    <button type="button" class="btn btn-xs ${currentStep === idx + 1 ? 'btn-primary' : 'btn-outline'}" data-s="${idx + 1}">${lb}</button>
  `).join('');
  host.querySelectorAll('button').forEach(b => {
    b.onclick = () => { currentStep = Number(b.dataset.s); onChange(); };
  });
}

/* ==================== LANGKAH 1: INDIKATOR WAJIB ==================== */
function renderStep1Wajib(stage, ctx, refresh) {
  const wajibCsv = (ctx.csvData.indikator || []).filter(i => ['INM', 'SKP', 'PPI', 'HAIS'].includes(i.modul));
  const users = store.get('usersDirectory') || [];

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>Langkah 1 — Verifikasi Indikator Wajib (INM, 6 SKP, PPI &amp; Bundles HAIs)</h3>
        <button id="wiz-s1-save-all" class="btn btn-primary btn-sm" ${ctx.isReadOnly ? 'disabled' : ''}>
          💾 Simpan Indikator Terpilih ke DB
        </button>
      </div>
      <div class="alert alert-info" style="margin-bottom:12px">
        Jika opsi <strong>Perlu Validasi Ketua Mutu = YA</strong> dipilih, indikator akan masuk antrean Gerbang Validasi Ketua Tim Mutu sebelum PJ dapat menginput capaian bulanan.
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Aktif</th>
              <th>Modul &amp; Kode</th>
              <th>Nama Indikator &amp; EP</th>
              <th>Target</th>
              <th>PJ Penginput</th>
              <th>Perlu Validasi Ketua?</th>
              <th>Status Saat Ini</th>
            </tr>
          </thead>
          <tbody>
            ${wajibCsv.map((item, idx) => {
              const saved = existingPenetapan.find(p => p.kode_indikator_csv === item.kode_indikator);
              const checked = saved ? saved.status_aktif === 'YA' : true;
              const perluVal = saved ? saved.perlu_validasi : (item.default_perlu_validasi || 'TIDAK');
              const pj = saved ? saved.pj_user_key : (users[0]?.user_key || '');
              return `
                <tr data-idx="${idx}">
                  <td><input type="checkbox" class="s1-chk" ${checked ? 'checked' : ''} ${ctx.isReadOnly ? 'disabled' : ''} /></td>
                  <td>
                    <span class="badge badge-${item.modul.toLowerCase() === 'hais' ? 'ppi' : item.modul.toLowerCase()}">${item.modul}</span><br/>
                    <small>${item.kode_indikator}</small>
                  </td>
                  <td>
                    <strong>${escapeHtml(item.nama_indikator)}</strong><br/>
                    <small style="color:var(--text-muted)">EP: ${item.kode_ep_list} · ${item.sumber_regulasi}</small>
                  </td>
                  <td>
                    <input type="number" step="0.01" class="s1-target" style="width:74px" value="${saved ? saved.target_nilai : item.target_default}" ${ctx.isReadOnly ? 'disabled' : ''} />
                    <small>${item.operator} ${item.satuan}</small>
                  </td>
                  <td>
                    <select class="s1-pj" ${ctx.isReadOnly ? 'disabled' : ''}>
                      ${users.map(u => `<option value="${u.user_key}" ${u.user_key === pj ? 'selected' : ''}>${u.nama_lengkap} (${u.scope_klaster_tim})</option>`).join('')}
                    </select>
                  </td>
                  <td>
                    <select class="s1-val" ${ctx.isReadOnly ? 'disabled' : ''}>
                      <option value="YA" ${perluVal === 'YA' ? 'selected' : ''}>YA (Wajib Validasi)</option>
                      <option value="TIDAK" ${perluVal !== 'YA' ? 'selected' : ''}>TIDAK (Langsung Aktif)</option>
                    </select>
                  </td>
                  <td>${renderValidBadge(saved?.status_validasi_awal)}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
      <div style="margin-top:12px;display:flex;justify-content:flex-end">
        <button id="wiz-next-2" class="btn btn-primary btn-sm">Lanjut ke Langkah 2 (IMPP &amp; IMPEL ILP) →</button>
      </div>
    </div>
  `;

  document.getElementById('wiz-next-2').onclick = () => { currentStep = 2; refresh(); };
  document.getElementById('wiz-s1-save-all').onclick = async () => {
    const btn = document.getElementById('wiz-s1-save-all');
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';
    let savedCount = 0;

    const rows = stage.querySelectorAll('tbody tr');
    for (const tr of rows) {
      const idx = Number(tr.dataset.idx);
      const item = wajibCsv[idx];
      const isAktif = tr.querySelector('.s1-chk').checked;
      if (!isAktif) continue;

      const existing = existingPenetapan.find(p => p.kode_indikator_csv === item.kode_indikator);
      const perluVal = tr.querySelector('.s1-val').value;
      const rec = {
        id_penetapan: existing?.id_penetapan || `PEN-${ctx.year}-${item.kode_indikator}`,
        tahun: ctx.year,
        modul: item.modul,
        kode_klaster_ilp: item.klaster_default || 'LINTAS_KLASTER',
        kode_indikator_csv: item.kode_indikator,
        judul_indikator: item.nama_indikator,
        definisi_operasional: item.definisi_operasional,
        rumus_numerator: item.rumus_numerator,
        rumus_denominator: item.rumus_denominator,
        target_nilai: tr.querySelector('.s1-target').value,
        satuan: item.satuan,
        operator_target: item.operator,
        frekuensi_input: item.frekuensi_input || 'BULANAN',
        pj_user_key: tr.querySelector('.s1-pj').value,
        kode_ep: item.kode_ep_list,
        no_sk: existing?.no_sk || '',
        status_aktif: 'YA',
        perlu_validasi: perluVal,
        alasan_validasi: item.kriteria_validasi_kmk || '',
        status_validasi_awal: existing?.status_validasi_awal === 'VALID_AKTIF'
          ? 'VALID_AKTIF'
          : (perluVal === 'YA' ? 'MENUNGGU_VALIDASI' : 'TIDAK_PERLU')
      };

      const r = await apiClient.saveModul('penetapan', rec, ctx.year);
      if (r.ok) savedCount++;
    }

    const latest = await apiClient.getModul('penetapan', ctx.year, 'all', true);
    if (latest.ok) existingPenetapan = latest.rows || [];
    btn.disabled = false;
    btn.textContent = '💾 Simpan Indikator Terpilih ke DB';
    showToast(`${savedCount} indikator wajib berhasil ditetapkan.`, 'ok');
    refresh();
  };
}

/* ==================== LANGKAH 2: IMPP & IMPEL PER KLASTER ILP ==================== */
function renderStep2ImppImpel(stage, ctx, refresh) {
  const klasterList = ctx.csvData.klaster || [];
  const presetImppImpel = (ctx.csvData.indikator || []).filter(i => ['IMPP', 'IMPEL'].includes(i.modul));
  const savedImppImpel = existingPenetapan.filter(p => ['IMPP', 'IMPEL'].includes(p.modul));
  const users = store.get('usersDirectory') || [];

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>Langkah 2 — Tambah / Tetapkan IMPP &amp; IMPEL per Klaster ILP (K1–K5)</h3>
        <button id="wiz-import-preset-ilp" class="btn btn-outline btn-sm" ${ctx.isReadOnly ? 'disabled' : ''}>
          ⚡ Muat Preset CSV IMPP &amp; IMPEL (${presetImppImpel.length} item)
        </button>
      </div>

      <form id="form-add-impp-impel" class="form-stack" style="margin-bottom:16px;padding:12px;background:var(--bg-muted);border-radius:8px">
        <div class="form-grid-2">
          <div class="form-group">
            <label>Jenis Indikator</label>
            <select name="modul" required ${ctx.isReadOnly ? 'disabled' : ''}>
              <option value="IMPEL">IMPEL (Indikator Mutu Pelayanan Klaster ILP)</option>
              <option value="IMPP">IMPP (Indikator Mutu Prioritas Puskesmas)</option>
            </select>
          </div>
          <div class="form-group">
            <label>Klaster ILP</label>
            <select name="kode_klaster_ilp" required ${ctx.isReadOnly ? 'disabled' : ''}>
              ${(klasterList.length ? klasterList : [
                { kode_klaster: 'K1', nama_klaster: 'Klaster 1: Manajemen' },
                { kode_klaster: 'K2', nama_klaster: 'Klaster 2: Ibu & Anak' },
                { kode_klaster: 'K3', nama_klaster: 'Klaster 3: Dewasa & Lansia' },
                { kode_klaster: 'K4', nama_klaster: 'Klaster 4: P2 & Kesling' },
                { kode_klaster: 'K5', nama_klaster: 'Lintas Klaster' }
              ]).map(k => `<option value="${k.kode_klaster}">${k.kode_klaster} — ${k.nama_klaster}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Judul Indikator Mutu</label>
          <input type="text" name="judul_indikator" required placeholder="Contoh: Kelengkapan pengisian rekam medis rawat jalan <= 24 jam" ${ctx.isReadOnly ? 'disabled' : ''} />
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label>Rumus Numerator</label>
            <input type="text" name="rumus_numerator" required ${ctx.isReadOnly ? 'disabled' : ''} />
          </div>
          <div class="form-group">
            <label>Rumus Denominator</label>
            <input type="text" name="rumus_denominator" required ${ctx.isReadOnly ? 'disabled' : ''} />
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label>Target, Operator &amp; Satuan</label>
            <div style="display:flex;gap:6px">
              <select name="operator_target" style="width:70px"><option value=">=">&ge;</option><option value="<=">&le;</option></select>
              <input type="number" step="0.01" name="target_nilai" value="90" required />
              <select name="satuan" style="width:85px"><option value="%">%</option><option value="‰">‰</option><option value="Indeks">Indeks</option></select>
            </div>
          </div>
          <div class="form-group">
            <label>Opsi Gerbang Validasi Awal Ketua Tim Mutu</label>
            <select name="perlu_validasi" ${ctx.isReadOnly ? 'disabled' : ''}>
              <option value="YA">YA — Harus Divalidasi Ketua Tim Mutu Dahulu</option>
              <option value="TIDAK">TIDAK — Langsung Dapat Diinput PJ</option>
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label>PJ Penginput</label>
            <select name="pj_user_key">
              ${users.map(u => `<option value="${u.user_key}">${u.nama_lengkap} (${u.scope_klaster_tim})</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Alasan Validasi / Kode EP Akreditasi</label>
            <input type="text" name="kode_ep" value="5.1.2.a" placeholder="Contoh: 5.1.2.a|5.1.3.a" />
          </div>
        </div>
        <button type="submit" class="btn btn-primary btn-sm" ${ctx.isReadOnly ? 'disabled' : ''}>+ Tambah Indikator IMPP/IMPEL</button>
      </form>

      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th>Modul</th><th>Klaster ILP</th><th>Judul Indikator</th><th>Target</th><th>Perlu Validasi?</th><th>Status Validasi</th></tr>
          </thead>
          <tbody>
            ${savedImppImpel.length === 0 ? `<tr><td colspan="6" style="color:var(--text-muted)">Belum ada IMPP/IMPEL ditetapkan. Klik "Muat Preset CSV" atau tambahkan di atas.</td></tr>` :
              savedImppImpel.map(p => `
                <tr>
                  <td><span class="badge badge-${p.modul.toLowerCase()}">${p.modul}</span></td>
                  <td><b>${p.kode_klaster_ilp}</b></td>
                  <td>${escapeHtml(p.judul_indikator)}</td>
                  <td>${p.operator_target} ${p.target_nilai}${p.satuan}</td>
                  <td><b>${p.perlu_validasi}</b></td>
                  <td>${renderValidBadge(p.status_validasi_awal)}</td>
                </tr>
              `).join('')}
          </tbody>
        </table>
      </div>
      <div style="margin-top:12px;display:flex;justify-content:space-between">
        <button id="wiz-back-1" class="btn btn-outline btn-sm">← Langkah 1</button>
        <button id="wiz-next-3" class="btn btn-primary btn-sm">Lanjut ke Langkah 3 (Baseline Risiko &amp; ICRA Program) →</button>
      </div>
    </div>
  `;

  document.getElementById('wiz-back-1').onclick = () => { currentStep = 1; refresh(); };
  document.getElementById('wiz-next-3').onclick = () => { currentStep = 3; refresh(); };

  document.getElementById('wiz-import-preset-ilp').onclick = async () => {
    let okCount = 0;
    for (const item of presetImppImpel) {
      const rec = {
        id_penetapan: `PEN-${ctx.year}-${item.kode_indikator}`,
        tahun: ctx.year,
        modul: item.modul,
        kode_klaster_ilp: item.klaster_default || 'K1',
        kode_indikator_csv: item.kode_indikator,
        judul_indikator: item.nama_indikator,
        definisi_operasional: item.definisi_operasional,
        rumus_numerator: item.rumus_numerator,
        rumus_denominator: item.rumus_denominator,
        target_nilai: item.target_default,
        satuan: item.satuan,
        operator_target: item.operator,
        frekuensi_input: item.frekuensi_input || 'BULANAN',
        pj_user_key: users[0]?.user_key || 'USR-KMUTU',
        kode_ep: item.kode_ep_list,
        status_aktif: 'YA',
        perlu_validasi: item.default_perlu_validasi || 'TIDAK',
        alasan_validasi: item.kriteria_validasi_kmk || ''
      };
      const r = await apiClient.saveModul('penetapan', rec, ctx.year);
      if (r.ok) okCount++;
    }
    const latest = await apiClient.getModul('penetapan', ctx.year, 'all', true);
    if (latest.ok) existingPenetapan = latest.rows || [];
    showToast(`${okCount} preset IMPP & IMPEL berhasil dimuat.`, 'ok');
    refresh();
  };

  document.getElementById('form-add-impp-impel').onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const rec = {
      ...fd,
      tahun: ctx.year,
      frekuensi_input: 'BULANAN',
      status_aktif: 'YA',
      alasan_validasi: fd.perlu_validasi === 'YA' ? 'Indikator Baru Awal Tahun' : ''
    };
    const r = await apiClient.saveModul('penetapan', rec, ctx.year);
    if (!r.ok) return showToast(r.error || 'Gagal menambah indikator.', 'err');
    const latest = await apiClient.getModul('penetapan', ctx.year, 'all', true);
    if (latest.ok) existingPenetapan = latest.rows || [];
    showToast('Indikator IMPP/IMPEL ditambahkan.', 'ok');
    refresh();
  };
}

/* ==================== LANGKAH 3: BASELINE HVA/HRA/MR & ICRA PROGRAM PPI ==================== */
function renderStep3BaselineRiskIcra(stage, ctx, refresh) {
  const risikoCsv = ctx.csvData.risiko || [];
  const icraProgCsv = (ctx.csvData.icra || []).filter(i => i.tipe_rekord === 'PROGRAM');

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>Langkah 3 — Inisialisasi Baseline Awal Tahun (HVA MFK, HRA K3, Profil Risiko MR, &amp; ICRA Program PPI)</h3>
      </div>
      <p style="margin-top:0;color:var(--text-muted)">
        Klik tombol di bawah untuk mengimpor pustaka bahaya standar dari CSV ke database tahun <b>${ctx.year}</b> sehingga Tim MFK, Tim K3, Tim MR, dan Tim PPI tinggal melakukan skoring &amp; mitigasi.
      </p>
      <div class="form-grid-2">
        <div class="card" style="margin:0">
          <h4>HVA MFK, HRA K3 &amp; Profil Risiko MR</h4>
          <p style="font-size:13px;color:var(--text-muted)">Tersedia <b>${risikoCsv.length}</b> item pustaka risiko standar di CSV.</p>
          <button id="wiz-seed-risk" class="btn btn-primary btn-sm" ${ctx.isReadOnly ? 'disabled' : ''}>
            ⚡ Inisialisasi Register Risiko Awal Tahun
          </button>
        </div>
        <div class="card" style="margin:0">
          <h4>ICRA Program PPI (Awal Tahun)</h4>
          <p style="font-size:13px;color:var(--text-muted)">Tersedia <b>${icraProgCsv.length}</b> item risiko infeksi program PPI di CSV.</p>
          <button id="wiz-seed-icra" class="btn btn-primary btn-sm" ${ctx.isReadOnly ? 'disabled' : ''}>
            ⚡ Inisialisasi ICRA Program PPI Awal Tahun
          </button>
        </div>
      </div>
      <div style="margin-top:16px;display:flex;justify-content:space-between">
        <button id="wiz-back-2" class="btn btn-outline btn-sm">← Langkah 2</button>
        <button id="wiz-next-4" class="btn btn-primary btn-sm">Lanjut ke Langkah 4 (Jadwal Audit/SKM/RTM) →</button>
      </div>
    </div>
  `;

  document.getElementById('wiz-back-2').onclick = () => { currentStep = 2; refresh(); };
  document.getElementById('wiz-next-4').onclick = () => { currentStep = 4; refresh(); };

  document.getElementById('wiz-seed-risk').onclick = async () => {
    const btn = document.getElementById('wiz-seed-risk');
    btn.disabled = true; btn.textContent = 'Mengimpor...';
    let ok = 0;
    for (const r of risikoCsv) {
      const res = await apiClient.saveModul('risiko', {
        id_risiko: `RSK-${ctx.year}-${r.kode_risiko}`,
        modul: r.modul,
        kode_risiko_csv: r.kode_risiko,
        kategori_bahaya: r.kategori_bahaya,
        unit_klaster: r.unit_klaster_default,
        deskripsi_risiko: r.deskripsi_risiko_default,
        skor_probabilitas: 2,
        skor_dampak: 2,
        skor_kesiapan: 2,
        skor_total: r.modul === 'HVA_MFK' ? 44 : 4,
        grading: r.modul === 'HVA_MFK' ? 'HIGH' : 'LOW',
        rencana_mitigasi: r.mitigasi_referensi,
        ambang_carryover: r.ambang_carryover || 12,
        origin_year: ctx.year
      }, ctx.year);
      if (res.ok) ok++;
    }
    btn.disabled = false; btn.textContent = '⚡ Inisialisasi Register Risiko Awal Tahun';
    showToast(`${ok} item baseline HVA/HRA/MR siap dinilai oleh masing-masing tim.`, 'ok');
  };

  document.getElementById('wiz-seed-icra').onclick = async () => {
    const btn = document.getElementById('wiz-seed-icra');
    btn.disabled = true; btn.textContent = 'Mengimpor...';
    let ok = 0;
    for (const ic of icraProgCsv) {
      const res = await apiClient.saveModul('icra', {
        id_icra: `ICRA-${ctx.year}-${ic.kode_icra}`,
        jenis_icra: 'PROGRAM',
        kode_icra_csv: ic.kode_icra,
        judul_atau_proyek: `${ic.kategori_atau_kunci} — ${ic.parameter_matriks}`,
        unit_lokasi: 'Seluruh Unit Layanan',
        tanggal_mulai: `${ctx.year}-01-02`,
        skor_probabilitas: 3,
        skor_dampak: 3,
        skor_sistem: 2,
        skor_total: 18,
        peringkat_prioritas: 'PRIORITAS_UTAMA',
        strategi_mitigasi_isolasi: ic.uraian_risiko_atau_persyaratan,
        status_icra: 'AKTIF',
        origin_year: ctx.year
      }, ctx.year);
      if (res.ok) ok++;
    }
    btn.disabled = false; btn.textContent = '⚡ Inisialisasi ICRA Program PPI Awal Tahun';
    showToast(`${ok} item ICRA Program PPI awal tahun berhasil dibuat.`, 'ok');
  };
}

/* ==================== LANGKAH 4: JADWAL AUDIT, SKM, BUDAYA KP & RTM ==================== */
function renderStep4Schedule(stage, ctx, refresh) {
  stage.innerHTML = `
    <div class="card">
      <div class="card-header"><h3>Langkah 4 — Rencana Jadwal Audit Internal, SKM, Budaya KP &amp; RTM (${ctx.year})</h3></div>
      <form id="wiz-sched-form" class="form-stack">
        <div class="form-grid-2">
          <div class="form-group">
            <label>Frekuensi RTM</label>
            <select name="rtm_freq">
              <option value="TRIWULANAN">Setiap Triwulan (TW1, TW2, TW3, TW4)</option>
              <option value="SEMESTERAN">Setiap 6 Bulan (Semester I &amp; II)</option>
            </select>
          </div>
          <div class="form-group">
            <label>Jadwal Audit Internal</label>
            <input type="text" name="audit_sched" value="Semester I (Juni) &amp; Semester II (November)" />
          </div>
          <div class="form-group">
            <label>Jadwal Survei Kepuasan Masyarakat (SKM)</label>
            <input type="text" name="skm_sched" value="Semester I (Mei) &amp; Semester II (November)" />
          </div>
          <div class="form-group">
            <label>Jadwal Survei Budaya Keselamatan Pasien</label>
            <input type="text" name="budaya_sched" value="Minimal 1x Setahun (Bulan Oktober)" />
          </div>
        </div>
        <div style="display:flex;justify-content:space-between;margin-top:8px">
          <button type="button" id="wiz-back-3" class="btn btn-outline btn-sm">← Langkah 3</button>
          <button type="submit" class="btn btn-primary btn-sm">Simpan Jadwal &amp; Lanjut ke Pengesahan SK →</button>
        </div>
      </form>
    </div>
  `;
  document.getElementById('wiz-back-3').onclick = () => { currentStep = 3; refresh(); };
  document.getElementById('wiz-sched-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    await apiClient.saveModul('report_drafts', {
      id_draft: `JADWAL-${ctx.year}`,
      periode_kode: 'AWAL_TAHUN',
      settings_json: JSON.stringify(fd),
      status_laporan: 'ACTIVE'
    }, ctx.year);
    showToast('Jadwal tahunan Audit, SKM, Budaya KP & RTM tersimpan.', 'ok');
    currentStep = 5;
    refresh();
  };
}

/* ==================== LANGKAH 5: RINGKASAN & CETAK DRAF SK PENETAPAN ==================== */
function renderStep5SummaryAndSK(stage, ctx) {
  const cfg = store.get('configMap') || {};
  const activeList = existingPenetapan.filter(p => p.status_aktif === 'YA');
  const waitVal = activeList.filter(p => p.perlu_validasi === 'YA' && p.status_validasi_awal !== 'VALID_AKTIF');

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>Langkah 5 — Rekap Penetapan Awal Tahun &amp; Cetak SK Indikator (${ctx.year})</h3>
        <button id="btn-print-sk" class="btn btn-accent btn-sm">🖨️ Cetak Draf SK &amp; Lampiran Indikator</button>
      </div>
      ${waitVal.length ? `
        <div class="alert alert-warn" style="margin-bottom:12px">
          Ada <b>${waitVal.length}</b> indikator bertanda <i>Perlu Validasi = YA</i> yang masih menunggu pengesahan Ketua Tim Mutu di menu
          <a href="#/validasi-ketua"><b>Validasi &amp; Verifikasi Ketua</b></a> sebelum dapat diinput capaian bulanannya.
        </div>
      ` : '<div class="alert alert-info" style="margin-bottom:12px">Seluruh indikator siap digunakan oleh PJ Klaster &amp; Tim Mutu.</div>'}

      <div id="sk-print-area" style="background:#fff;padding:20px;border:1px solid var(--border-subtle);border-radius:8px">
        <div style="text-align:center;border-bottom:2px solid #000;padding-bottom:8px;margin-bottom:14px">
          <div style="font-weight:700">${escapeHtml(cfg.KABUPATEN || 'PEMERINTAH KABUPATEN')}</div>
          <div style="font-weight:700">${escapeHtml(cfg.DINAS || 'DINAS KESEHATAN')}</div>
          <div style="font-size:17px;font-weight:800">${escapeHtml(cfg.NAMA_PUSKESMAS || 'UPTD PUSKESMAS')}</div>
          <div style="font-size:12px">${escapeHtml(cfg.ALAMAT || '')}</div>
        </div>
        <div style="text-align:center;margin-bottom:14px">
          <strong>KEPUTUSAN KEPALA ${escapeHtml(cfg.NAMA_PUSKESMAS || 'PUSKESMAS')}</strong><br/>
          <strong>TENTANG PENETAPAN INDIKATOR MUTU, PROFIL INDIKATOR, DAN PROGRAM MUTU TAHUN ${ctx.year}</strong>
        </div>
        <table class="data-table">
          <thead>
            <tr><th>No</th><th>Modul</th><th>Klaster</th><th>Indikator Mutu</th><th>Target</th><th>Validasi Awal</th><th>EP</th></tr>
          </thead>
          <tbody>
            ${activeList.map((p, i) => `
              <tr>
                <td>${i + 1}</td>
                <td><b>${p.modul}</b></td>
                <td>${p.kode_klaster_ilp}</td>
                <td>${escapeHtml(p.judul_indikator)}</td>
                <td>${p.operator_target} ${p.target_nilai}${p.satuan}</td>
                <td>${p.perlu_validasi} (${p.status_validasi_awal})</td>
                <td>${p.kode_ep}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div style="display:flex;justify-content:space-between;margin-top:32px;text-align:center">
          <div style="width:45%">
            Mengetahui,<br/>Ketua Tim Mutu<br/><br/><br/><br/>
            <u><strong>${escapeHtml(cfg.NAMA_KETUA_MUTU || 'Ketua Tim Mutu')}</strong></u><br/>
            NIP. ${escapeHtml(cfg.NIP_KETUA_MUTU || '-')}
          </div>
          <div style="width:45%">
            Ditetapkan pada Januari ${ctx.year}<br/>Kepala ${escapeHtml(cfg.NAMA_PUSKESMAS || 'Puskesmas')}<br/><br/><br/><br/>
            <u><strong>${escapeHtml(cfg.NAMA_KAPUS || 'Kepala Puskesmas')}</strong></u><br/>
            NIP. ${escapeHtml(cfg.NIP_KAPUS || '-')}
          </div>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-print-sk').onclick = () => {
    const html = document.getElementById('sk-print-area').innerHTML;
    const win = window.open('', '_blank', 'width=960,height=720');
    win.document.write(`<html><head><title>SK Penetapan Mutu ${ctx.year}</title><style>body{font-family:Calibri,sans-serif;font-size:12pt;padding:20px}table{width:100%;border-collapse:collapse;font-size:10.5pt}th,td{border:1px solid #333;padding:6px;text-align:left}</style></head><body>${html}</body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };
}

function renderValidBadge(st) {
  if (!st) return '<span class="badge badge-dark">Belum Disimpan</span>';
  if (st === 'VALID_AKTIF' || st === 'TIDAK_PERLU') return `<span class="badge badge-ok">✓ ${st}</span>`;
  if (st === 'DITOLAK_REVISI') return '<span class="badge badge-danger">✗ Ditolak/Revisi</span>';
  return '<span class="badge badge-warn">⏳ Menunggu Validasi</span>';
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}
