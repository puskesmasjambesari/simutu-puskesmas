import { apiClient } from '../core/api-client.js';
import { snapshotCache } from '../core/snapshot-cache.js';
import { store, showToast } from '../core/store.js';

let currentStep = 1;

export default {
  id: 'wizard-penetapan',
  async mount(container, ctx) {
    currentStep = 1;
    container.innerHTML = `
      <div class="module-sticky-toolbar">
        <div>
          <h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Penetapan Awal Tahun &amp; Siklus Indikator (${ctx.year})</h2>
          <small style="color:var(--text-muted)">Default tanpa validasi (hanya indikator baru/penting/regulasi baru) · Batch Save Cepat · Ubah/Selesai/Ganti</small>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap" id="wiz-step-pills"></div>
      </div>
      <div id="wiz-stage"></div>
    `;

    await snapshotCache.load(ctx.year, false);

    const renderStep = () => {
      renderStepPills(renderStep);
      const stage = document.getElementById('wiz-stage');
      if (!stage) return;
      if (currentStep === 1) renderStep1Wajib(stage, ctx, renderStep);
      else if (currentStep === 2) renderStep2ImppImpel(stage, ctx, renderStep);
      else if (currentStep === 3) renderStep3BaselineRiskIcra(stage, ctx, renderStep);
      else if (currentStep === 4) renderStep4Lifecycle(stage, ctx, renderStep);
      else renderStep5SKAndSchedule(stage, ctx);
    };

    renderStep();
  }
};

function renderStepPills(onChange) {
  const labels = [
    '1. Wajib (INM/SKP/PPI/HAIs)',
    '2. IMPP & IMPEL ILP',
    '3. Risiko & ICRA Program',
    '4. Ubah / Selesai / Ganti Indikator',
    '5. Jadwal & Cetak SK'
  ];
  const host = document.getElementById('wiz-step-pills');
  host.innerHTML = labels.map((lb, idx) => `
    <button type="button" class="btn btn-xs ${currentStep === idx + 1 ? 'btn-primary' : 'btn-outline'}" data-s="${idx + 1}">${lb}</button>
  `).join('');
  host.querySelectorAll('button').forEach(b => {
    b.onclick = () => { currentStep = Number(b.dataset.s); onChange(); };
  });
}

/* ==================== LANGKAH 1: INDIKATOR WAJIB (DEFAULT TIDAK PERLU VALIDASI + BATCH 1x KLIK) ==================== */
function renderStep1Wajib(stage, ctx, refresh) {
  const existingPen = snapshotCache.getTable('penetapan', ctx.year);
  const wajibCsv = (ctx.csvData.indikator || []).filter(i => ['INM', 'SKP', 'PPI', 'HAIS'].includes(i.modul));
  const users = store.get('usersDirectory') || [];

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>Langkah 1 — Penetapan Indikator Wajib Awal Tahun (INM, 6 SKP, PPI &amp; HAIs)</h3>
        <button id="wiz-s1-save-all" class="btn btn-primary btn-sm" ${ctx.isReadOnly ? 'disabled' : ''}>
          ⚡ Simpan Semua Terpilih (1× Klik Batch)
        </button>
      </div>
      <div class="alert alert-info" style="margin-bottom:12px">
        Secara <strong>default seluruh indikator TIDAK perlu validasi</strong> agar langsung aktif. Ubah ke <b>YA</b> hanya untuk indikator baru, dianggap penting, atau mengalami perubahan regulasi.
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Aktif</th><th>Modul &amp; Kode</th><th>Indikator &amp; EP</th><th>Target</th>
              <th>PJ Penginput</th><th>Perlu Validasi Ketua?</th><th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${wajibCsv.map((item, idx) => {
              const saved = existingPen.find(p => p.kode_indikator_csv === item.kode_indikator);
              const checked = saved ? saved.status_aktif === 'YA' : true;
              // DEFAULT TIDAK PERLU VALIDASI kecuali sudah pernah disetel YA
              const perluVal = saved ? (saved.perlu_validasi || 'TIDAK') : 'TIDAK';
              const pj = saved ? saved.pj_user_key : (users[0]?.user_key || '');
              return `
                <tr data-idx="${idx}">
                  <td><input type="checkbox" class="s1-chk" ${checked ? 'checked' : ''} ${ctx.isReadOnly ? 'disabled' : ''} /></td>
                  <td><span class="badge badge-${item.modul.toLowerCase() === 'hais' ? 'ppi' : item.modul.toLowerCase()}">${item.modul}</span><br/><small>${item.kode_indikator}</small></td>
                  <td><strong>${escapeHtml(item.nama_indikator)}</strong><br/><small style="color:var(--text-muted)">EP: ${item.kode_ep_list}</small></td>
                  <td>
                    <input type="number" step="0.01" class="s1-target" style="width:74px" value="${saved ? saved.target_nilai : item.target_default}" ${ctx.isReadOnly ? 'disabled' : ''} />
                    <small>${item.operator} ${item.satuan}</small>
                  </td>
                  <td>
                    <select class="s1-pj" ${ctx.isReadOnly ? 'disabled' : ''}>
                      ${users.map(u => `<option value="${u.user_key}" ${u.user_key === pj ? 'selected' : ''}>${u.nama_lengkap}</option>`).join('')}
                    </select>
                  </td>
                  <td>
                    <select class="s1-val" ${ctx.isReadOnly ? 'disabled' : ''}>
                      <option value="TIDAK" ${perluVal !== 'YA' ? 'selected' : ''}>TIDAK (Langsung Aktif)</option>
                      <option value="YA" ${perluVal === 'YA' ? 'selected' : ''}>YA (Indikator Baru/Penting)</option>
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
    btn.disabled = true; btn.textContent = 'Menyimpan batch...';

    const batchRecords = [];
    stage.querySelectorAll('tbody tr').forEach(tr => {
      if (!tr.querySelector('.s1-chk').checked) return;
      const item = wajibCsv[Number(tr.dataset.idx)];
      const existing = existingPen.find(p => p.kode_indikator_csv === item.kode_indikator);
      const perluVal = tr.querySelector('.s1-val').value;

      batchRecords.push({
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
        status_aktif: 'YA',
        status_siklus: existing?.status_siklus || 'AKTIF',
        perlu_validasi: perluVal,
        alasan_validasi: perluVal === 'YA' ? (item.kriteria_validasi_kmk || 'Indikator Baru/Penting') : '',
        status_validasi_awal: perluVal === 'TIDAK'
          ? 'TIDAK_PERLU'
          : (existing?.status_validasi_awal === 'VALID_AKTIF' ? 'VALID_AKTIF' : 'MENUNGGU_VALIDASI')
      });
    });

    const r = await apiClient.saveBatch('penetapan', batchRecords, ctx.year);
    btn.disabled = false; btn.textContent = '⚡ Simpan Semua Terpilih (1× Klik Batch)';
    if (!r.ok) return showToast(r.error || 'Gagal menyimpan batch.', 'err');

    snapshotCache.patchMany('penetapan', r.records || batchRecords, ctx.year);
    showToast(`${r.count || batchRecords.length} indikator wajib ditetapkan dalam 1× simpan.`, 'ok');
    refresh();
  };
}

/* ==================== LANGKAH 2: IMPP & IMPEL ILP (DEFAULT TIDAK VALIDASI + AI DO/RUMUS) ==================== */
function renderStep2ImppImpel(stage, ctx, refresh) {
  const existingPen = snapshotCache.getTable('penetapan', ctx.year);
  const klasterList = ctx.csvData.klaster || [];
  const presetImppImpel = (ctx.csvData.indikator || []).filter(i => ['IMPP', 'IMPEL'].includes(i.modul));
  const savedImppImpel = existingPen.filter(p => ['IMPP', 'IMPEL'].includes(p.modul));
  const users = store.get('usersDirectory') || [];

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>Langkah 2 — Penetapan Awal IMPP &amp; IMPEL per Klaster ILP (K1–K5)</h3>
        <button id="wiz-import-preset-ilp" class="btn btn-outline btn-sm" ${ctx.isReadOnly ? 'disabled' : ''}>
          ⚡ Muat Preset CSV IMPP &amp; IMPEL (${presetImppImpel.length} item · Batch)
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
          <div style="display:flex;justify-content:space-between;align-items:center">
            <label>Judul Indikator Mutu</label>
            <button type="button" id="btn-ind-ai" class="btn btn-accent btn-xs" ${ctx.isReadOnly ? 'disabled' : ''}>✨ Bantu Susun DO &amp; Rumus (AI)</button>
          </div>
          <input id="ind-add-judul" type="text" name="judul_indikator" required placeholder="Ketik judul lalu klik ✨ AI untuk mengisi DO &amp; rumus otomatis..." ${ctx.isReadOnly ? 'disabled' : ''} />
        </div>
        <div class="form-group">
          <label>Definisi Operasional</label>
          <textarea id="ind-add-do" name="definisi_operasional" rows="2" ${ctx.isReadOnly ? 'disabled' : ''}></textarea>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label>Rumus Numerator</label><input id="ind-add-num" type="text" name="rumus_numerator" required ${ctx.isReadOnly ? 'disabled' : ''} /></div>
          <div class="form-group"><label>Rumus Denominator</label><input id="ind-add-den" type="text" name="rumus_denominator" required ${ctx.isReadOnly ? 'disabled' : ''} /></div>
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
            <label>Perlu Validasi Ketua Mutu? (Default: TIDAK)</label>
            <select name="perlu_validasi" ${ctx.isReadOnly ? 'disabled' : ''}>
              <option value="TIDAK" selected>TIDAK — Langsung Aktif</option>
              <option value="YA">YA — Hanya Indikator Baru / Penting / Perubahan Regulasi</option>
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label>PJ Penginput</label>
            <select name="pj_user_key">${users.map(u => `<option value="${u.user_key}">${u.nama_lengkap}</option>`).join('')}</select>
          </div>
          <div class="form-group"><label>Kode EP Akreditasi</label><input type="text" name="kode_ep" value="5.1.2.a" /></div>
        </div>
        <button type="submit" class="btn btn-primary btn-sm" ${ctx.isReadOnly ? 'disabled' : ''}>+ Tambah Indikator IMPP/IMPEL</button>
      </form>

      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Modul</th><th>Klaster</th><th>Judul Indikator</th><th>Target</th><th>Perlu Validasi</th><th>Siklus</th></tr></thead>
          <tbody>
            ${savedImppImpel.length === 0 ? '<tr><td colspan="6" style="color:var(--text-muted)">Belum ada IMPP/IMPEL ditetapkan.</td></tr>' :
              savedImppImpel.map(p => `
                <tr>
                  <td><span class="badge badge-${p.modul.toLowerCase()}">${p.modul}</span></td>
                  <td><b>${p.kode_klaster_ilp}</b></td>
                  <td>${escapeHtml(p.judul_indikator)}</td>
                  <td>${p.operator_target} ${p.target_nilai}${p.satuan}</td>
                  <td>${p.perlu_validasi} (${renderValidBadge(p.status_validasi_awal)})</td>
                  <td><span class="badge ${p.status_siklus === 'AKTIF' || !p.status_siklus ? 'badge-ok' : 'badge-dark'}">${p.status_siklus || 'AKTIF'}</span></td>
                </tr>
              `).join('')}
          </tbody>
        </table>
      </div>
      <div style="margin-top:12px;display:flex;justify-content:space-between">
        <button id="wiz-back-1" class="btn btn-outline btn-sm">← Langkah 1</button>
        <button id="wiz-next-3" class="btn btn-primary btn-sm">Lanjut ke Langkah 3 (Risiko &amp; ICRA Program) →</button>
      </div>
    </div>
  `;

  document.getElementById('wiz-back-1').onclick = () => { currentStep = 1; refresh(); };
  document.getElementById('wiz-next-3').onclick = () => { currentStep = 3; refresh(); };

  // Bantuan AI untuk Definisi Operasional & Rumus Numerator/Denominator
  document.getElementById('btn-ind-ai').onclick = async () => {
    const judul = document.getElementById('ind-add-judul').value.trim();
    if (!judul) return showToast('Ketik judul indikator terlebih dahulu.', 'warn');
    const btn = document.getElementById('btn-ind-ai');
    btn.disabled = true; btn.textContent = 'AI menyusun...';
    const r = await apiClient.generateAI({
      task_type: 'indicator_assist',
      context_data: { judul_indikator: judul, standar: 'KMK 165/2023 & ILP Permenkes 19/2024' }
    });
    btn.disabled = false; btn.textContent = '✨ Bantu Susun DO & Rumus (AI)';
    if (!r.ok) return showToast(r.error || 'AI gagal.', 'err');
    if (r.data?.definisi_operasional) document.getElementById('ind-add-do').value = r.data.definisi_operasional;
    if (r.data?.rumus_numerator) document.getElementById('ind-add-num').value = r.data.rumus_numerator;
    if (r.data?.rumus_denominator) document.getElementById('ind-add-den').value = r.data.rumus_denominator;
    showToast(`DO & rumus diisi oleh AI (${r.provider}).`, 'ok');
  };

  document.getElementById('wiz-import-preset-ilp').onclick = async () => {
    const batch = presetImppImpel.map(item => ({
      id_penetapan: `PEN-${ctx.year}-${item.kode_indikator}`,
      tahun: ctx.year, modul: item.modul, kode_klaster_ilp: item.klaster_default || 'K1',
      kode_indikator_csv: item.kode_indikator, judul_indikator: item.nama_indikator,
      definisi_operasional: item.definisi_operasional, rumus_numerator: item.rumus_numerator,
      rumus_denominator: item.rumus_denominator, target_nilai: item.target_default,
      satuan: item.satuan, operator_target: item.operator, frekuensi_input: item.frekuensi_input || 'BULANAN',
      pj_user_key: users[0]?.user_key || 'USR-KMUTU', kode_ep: item.kode_ep_list,
      status_aktif: 'YA', status_siklus: 'AKTIF', perlu_validasi: 'TIDAK', status_validasi_awal: 'TIDAK_PERLU'
    }));
    const r = await apiClient.saveBatch('penetapan', batch, ctx.year);
    if (!r.ok) return showToast(r.error || 'Gagal memuat preset.', 'err');
    snapshotCache.patchMany('penetapan', r.records || batch, ctx.year);
    showToast(`${r.count || batch.length} preset IMPP & IMPEL dimuat dalam 1× simpan.`, 'ok');
    refresh();
  };

  document.getElementById('form-add-impp-impel').onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const r = await apiClient.saveModul('penetapan', {
      ...fd, tahun: ctx.year, frekuensi_input: 'BULANAN', status_aktif: 'YA', status_siklus: 'AKTIF',
      status_validasi_awal: fd.perlu_validasi === 'YA' ? 'MENUNGGU_VALIDASI' : 'TIDAK_PERLU',
      alasan_validasi: fd.perlu_validasi === 'YA' ? 'Indikator Baru/Penting' : ''
    }, ctx.year);
    if (!r.ok) return showToast(r.error || 'Gagal menambah indikator.', 'err');
    snapshotCache.patchRecord('penetapan', r.record, ctx.year);
    showToast('Indikator IMPP/IMPEL berhasil ditambahkan.', 'ok');
    refresh();
  };
}

/* ==================== LANGKAH 3: BASELINE RISIKO & ICRA PROGRAM (1x BATCH) ==================== */
function renderStep3BaselineRiskIcra(stage, ctx, refresh) {
  const risikoCsv = ctx.csvData.risiko || [];
  const icraProgCsv = (ctx.csvData.icra || []).filter(i => i.tipe_rekord === 'PROGRAM');

  stage.innerHTML = `
    <div class="card">
      <div class="card-header"><h3>Langkah 3 — Baseline Awal Tahun HVA, HRA, Profil Risiko MR &amp; ICRA Program PPI (Batch Cepat)</h3></div>
      <div class="form-grid-2">
        <div class="card" style="margin:0">
          <h4>HVA MFK, HRA K3 &amp; Profil Risiko MR</h4>
          <p style="font-size:13px;color:var(--text-muted)">Tersedia <b>${risikoCsv.length}</b> item pustaka risiko di CSV.</p>
          <button id="wiz-seed-risk" class="btn btn-primary btn-sm" ${ctx.isReadOnly ? 'disabled' : ''}>⚡ Impor Batch Register Risiko (1× Klik)</button>
        </div>
        <div class="card" style="margin:0">
          <h4>ICRA Program PPI Awal Tahun</h4>
          <p style="font-size:13px;color:var(--text-muted)">Tersedia <b>${icraProgCsv.length}</b> item risiko ICRA Program di CSV.</p>
          <button id="wiz-seed-icra" class="btn btn-primary btn-sm" ${ctx.isReadOnly ? 'disabled' : ''}>⚡ Impor Batch ICRA Program (1× Klik)</button>
        </div>
      </div>
      <div style="margin-top:16px;display:flex;justify-content:space-between">
        <button id="wiz-back-2" class="btn btn-outline btn-sm">← Langkah 2</button>
        <button id="wiz-next-4" class="btn btn-primary btn-sm">Lanjut ke Langkah 4 (Kelola Perubahan Indikator) →</button>
      </div>
    </div>
  `;

  document.getElementById('wiz-back-2').onclick = () => { currentStep = 2; refresh(); };
  document.getElementById('wiz-next-4').onclick = () => { currentStep = 4; refresh(); };

  document.getElementById('wiz-seed-risk').onclick = async (e) => {
    const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'Mengimpor batch...';
    const batch = risikoCsv.map(r => ({
      id_risiko: `RSK-${ctx.year}-${r.kode_risiko}`, modul: r.modul, kode_risiko_csv: r.kode_risiko,
      kategori_bahaya: r.kategori_bahaya, unit_klaster: r.unit_klaster_default,
      deskripsi_risiko: r.deskripsi_risiko_default, skor_probabilitas: 2, skor_dampak: 2, skor_kesiapan: 2,
      skor_total: r.modul === 'HVA_MFK' ? 44 : 4, grading: r.modul === 'HVA_MFK' ? 'HIGH' : 'LOW',
      rencana_mitigasi: r.mitigasi_referensi, ambang_carryover: r.ambang_carryover || 12, origin_year: ctx.year
    }));
    const res = await apiClient.saveBatch('risiko', batch, ctx.year);
    btn.disabled = false; btn.textContent = '⚡ Impor Batch Register Risiko (1× Klik)';
    if (!res.ok) return showToast(res.error || 'Gagal impor risiko.', 'err');
    snapshotCache.patchMany('risiko', res.records || batch, ctx.year);
    showToast(`${res.count || batch.length} item risiko berhasil diimpor.`, 'ok');
  };

  document.getElementById('wiz-seed-icra').onclick = async (e) => {
    const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'Mengimpor batch...';
    const batch = icraProgCsv.map(ic => ({
      id_icra: `ICRA-${ctx.year}-${ic.kode_icra}`, jenis_icra: 'PROGRAM', kode_icra_csv: ic.kode_icra,
      judul_atau_proyek: `${ic.kategori_atau_kunci} — ${ic.parameter_matriks}`,
      unit_lokasi: 'Seluruh Unit Layanan', tanggal_mulai: `${ctx.year}-01-02`,
      skor_probabilitas: 3, skor_dampak: 3, skor_sistem: 2, skor_total: 18,
      peringkat_prioritas: 'PRIORITAS_UTAMA', strategi_mitigasi_isolasi: ic.uraian_risiko_atau_persyaratan,
      status_icra: 'AKTIF', origin_year: ctx.year
    }));
    const res = await apiClient.saveBatch('icra', batch, ctx.year);
    btn.disabled = false; btn.textContent = '⚡ Impor Batch ICRA Program (1× Klik)';
    if (!res.ok) return showToast(res.error || 'Gagal impor ICRA.', 'err');
    snapshotCache.patchMany('icra', res.records || batch, ctx.year);
    showToast(`${res.count || batch.length} item ICRA Program berhasil diimpor.`, 'ok');
  };
}

/* ==================== LANGKAH 4: KELOLA PERUBAHAN / SELESAI / GANTI INDIKATOR DI TENGAH TAHUN ==================== */
function renderStep4Lifecycle(stage, ctx, refresh) {
  const list = snapshotCache.getTable('penetapan', ctx.year).filter(p => p.status_aktif === 'YA');

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>Langkah 4 — Kelola Siklus Indikator Berjalan (Ubah / Nyatakan Selesai / Ganti Indikator Baru)</h3>
      </div>
      <div class="alert alert-info" style="margin-bottom:12px">
        Indikator mutu ditetapkan di awal tahun. Apabila di tengah tahun target sudah tercapai konsisten atau terjadi perubahan kebijakan, gunakan tombol di bawah untuk <b>Mengubah Target/Profil</b>, <b>Menyatakan Selesai</b>, atau <b>Menggantinya dengan Indikator Baru</b> (riwayat capaian sebelumnya tetap aman di laporan tahunan).
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th>Modul / Klaster</th><th>Judul Indikator &amp; Target</th><th>Status Siklus</th><th>Riwayat Perubahan</th><th>Aksi Siklus Hidup</th></tr>
          </thead>
          <tbody>
            ${list.length === 0 ? '<tr><td colspan="5" style="color:var(--text-muted)">Belum ada indikator ditetapkan.</td></tr>' :
              list.map((p, idx) => {
                const st = p.status_siklus || 'AKTIF';
                return `
                  <tr>
                    <td><span class="badge badge-inm">${p.modul}</span><br/><small>${p.kode_klaster_ilp}</small></td>
                    <td><strong>${escapeHtml(p.judul_indikator)}</strong><br/><small>Target: ${p.operator_target} ${p.target_nilai}${p.satuan} · Validasi: ${p.perlu_validasi}</small></td>
                    <td><span class="badge ${st === 'AKTIF' ? 'badge-ok' : st === 'SELESAI' ? 'badge-info' : 'badge-dark'}">${st}</span></td>
                    <td><small>${p.tanggal_efektif_ubah ? `${p.tanggal_efektif_ubah}: ` : ''}${escapeHtml(p.alasan_perubahan || '-')}</small></td>
                    <td style="display:flex;gap:4px;flex-wrap:wrap">
                      <button class="btn btn-outline btn-xs lc-edit" data-idx="${idx}" ${ctx.isReadOnly ? 'disabled' : ''}>✎ Ubah</button>
                      ${st === 'AKTIF' ? `
                        <button class="btn btn-primary btn-xs lc-done" data-idx="${idx}" ${ctx.isReadOnly ? 'disabled' : ''}>✓ Selesai</button>
                        <button class="btn btn-accent btn-xs lc-replace" data-idx="${idx}" ${ctx.isReadOnly ? 'disabled' : ''}>⇄ Ganti Baru</button>
                      ` : ''}
                    </td>
                  </tr>
                `;
              }).join('')}
          </tbody>
        </table>
      </div>
      <div style="margin-top:12px;display:flex;justify-content:space-between">
        <button id="wiz-back-3" class="btn btn-outline btn-sm">← Langkah 3</button>
        <button id="wiz-next-5" class="btn btn-primary btn-sm">Lanjut ke Langkah 5 (Jadwal &amp; Cetak SK) →</button>
      </div>
    </div>
  `;

  document.getElementById('wiz-back-3').onclick = () => { currentStep = 3; refresh(); };
  document.getElementById('wiz-next-5').onclick = () => { currentStep = 5; refresh(); };

  stage.querySelectorAll('.lc-done').forEach(b => {
    b.onclick = async () => {
      const ind = list[Number(b.dataset.idx)];
      const alasan = prompt(`Alasan menyatakan indikator "${ind.judul_indikator}" SELESAI:`, 'Target tercapai konsisten >= 3 bulan berturut-turut');
      if (alasan === null) return;
      const r = await apiClient.updateIndicatorLifecycle({
        year: ctx.year, id_penetapan: ind.id_penetapan, mode: 'SELESAI', alasan_perubahan: alasan
      });
      if (!r.ok) return showToast(r.error || 'Gagal memperbarui status.', 'err');
      snapshotCache.patchRecord('penetapan', r.updated, ctx.year);
      showToast('Indikator dinyatakan SELESAI (tetap tersimpan di laporan).', 'ok');
      refresh();
    };
  });

  stage.querySelectorAll('.lc-edit').forEach(b => {
    b.onclick = () => openLifecycleModal('EDIT', list[Number(b.dataset.idx)], ctx, refresh);
  });

  stage.querySelectorAll('.lc-replace').forEach(b => {
    b.onclick = () => openLifecycleModal('GANTI', list[Number(b.dataset.idx)], ctx, refresh);
  });
}

function openLifecycleModal(mode, ind, ctx, refresh) {
  const root = document.getElementById('modal-root');
  const isReplace = mode === 'GANTI';
  root.innerHTML = `
    <div class="modal-box">
      <div class="card-header">
        <h3>${isReplace ? '⇄ Ganti Indikator di Tengah Tahun' : '✎ Ubah Profil / Target Indikator'}</h3>
        <button id="lc-close" class="btn btn-outline btn-xs">Tutup</button>
      </div>
      <div class="alert alert-info" style="margin-bottom:10px">
        Indikator asal: <b>${escapeHtml(ind.judul_indikator)}</b> (${ind.modul} / ${ind.kode_klaster_ilp})
      </div>
      <form id="lc-form" class="form-stack">
        <div class="form-group">
          <label>${isReplace ? 'Judul Indikator Pengganti Baru' : 'Judul Indikator'}</label>
          <input type="text" name="judul_indikator" required value="${isReplace ? '' : escapeHtml(ind.judul_indikator)}" />
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label>Target &amp; Operator</label>
            <div style="display:flex;gap:6px">
              <select name="operator_target" style="width:70px">
                <option value=">=" ${ind.operator_target === '>=' ? 'selected' : ''}>&ge;</option>
                <option value="<=" ${ind.operator_target === '<=' ? 'selected' : ''}>&le;</option>
              </select>
              <input type="number" step="0.01" name="target_nilai" value="${ind.target_nilai}" required />
              <input type="text" name="satuan" value="${ind.satuan}" style="width:68px" required />
            </div>
          </div>
          <div class="form-group">
            <label>Perlu Validasi Ketua Mutu?</label>
            <select name="perlu_validasi">
              <option value="TIDAK" ${!isReplace && ind.perlu_validasi !== 'YA' ? 'selected' : ''}>TIDAK</option>
              <option value="YA" ${isReplace || ind.perlu_validasi === 'YA' ? 'selected' : ''}>YA (Indikator Baru / Perubahan Penting)</option>
            </select>
          </div>
        </div>
        <div class="form-group"><label>Rumus Numerator</label><input type="text" name="rumus_numerator" value="${isReplace ? '' : escapeHtml(ind.rumus_numerator)}" required /></div>
        <div class="form-group"><label>Rumus Denominator</label><input type="text" name="rumus_denominator" value="${isReplace ? '' : escapeHtml(ind.rumus_denominator)}" required /></div>
        <div class="form-group"><label>Alasan Perubahan / Penggantian</label><textarea name="alasan_perubahan" rows="2" required placeholder="Contoh: Penyesuaian regulasi terbaru / target indikator lama sudah tercapai konsisten..."></textarea></div>
        <div style="display:flex;justify-content:flex-end;gap:8px">
          <button type="button" id="lc-cancel" class="btn btn-outline btn-sm">Batal</button>
          <button type="submit" class="btn btn-primary btn-sm">💾 Simpan Perubahan</button>
        </div>
      </form>
    </div>
  `;
  root.classList.remove('hidden');
  const close = () => { root.classList.add('hidden'); root.innerHTML = ''; };
  document.getElementById('lc-close').onclick = close;
  document.getElementById('lc-cancel').onclick = close;

  document.getElementById('lc-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const payload = isReplace
      ? {
          year: ctx.year, id_penetapan: ind.id_penetapan, mode: 'GANTI',
          alasan_perubahan: fd.alasan_perubahan,
          replacement: {
            modul: ind.modul, kode_klaster_ilp: ind.kode_klaster_ilp, kode_ep: ind.kode_ep, pj_user_key: ind.pj_user_key,
            judul_indikator: fd.judul_indikator, operator_target: fd.operator_target,
            target_nilai: fd.target_nilai, satuan: fd.satuan,
            rumus_numerator: fd.rumus_numerator, rumus_denominator: fd.rumus_denominator,
            perlu_validasi: fd.perlu_validasi, frekuensi_input: ind.frekuensi_input || 'BULANAN'
          }
        }
      : {
          year: ctx.year, id_penetapan: ind.id_penetapan, mode: 'EDIT',
          alasan_perubahan: fd.alasan_perubahan, reset_validation: fd.perlu_validasi === 'YA',
          changes: {
            judul_indikator: fd.judul_indikator, operator_target: fd.operator_target,
            target_nilai: fd.target_nilai, satuan: fd.satuan,
            rumus_numerator: fd.rumus_numerator, rumus_denominator: fd.rumus_denominator,
            perlu_validasi: fd.perlu_validasi
          }
        };

    const r = await apiClient.updateIndicatorLifecycle(payload);
    if (!r.ok) return showToast(r.error || 'Gagal menyimpan perubahan indikator.', 'err');
    if (r.updated) snapshotCache.patchRecord('penetapan', r.updated, ctx.year);
    if (r.replacement) snapshotCache.patchRecord('penetapan', r.replacement, ctx.year);
    showToast(isReplace ? 'Indikator lama ditandai DIGANTI & indikator baru aktif.' : 'Profil indikator diperbarui.', 'ok');
    close();
    refresh();
  };
}

/* ==================== LANGKAH 5: JADWAL & CETAK SK PENETAPAN ==================== */
function renderStep5SKAndSchedule(stage, ctx) {
  const cfg = store.get('configMap') || {};
  const list = snapshotCache.getTable('penetapan', ctx.year).filter(p => p.status_aktif === 'YA');

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>Langkah 5 — Rekap Penetapan Awal Tahun &amp; Cetak Draf SK (${ctx.year})</h3>
        <button id="btn-print-sk" class="btn btn-accent btn-sm">🖨️ Cetak Draf SK &amp; Lampiran Indikator</button>
      </div>
      <div id="sk-print-area" style="background:#fff;padding:20px;border:1px solid var(--border-subtle);border-radius:8px">
        <div style="text-align:center;border-bottom:2px solid #000;padding-bottom:8px;margin-bottom:14px">
          <div style="font-weight:700">${escapeHtml(cfg.KABUPATEN || '')} — ${escapeHtml(cfg.DINAS || '')}</div>
          <div style="font-size:17px;font-weight:800">${escapeHtml(cfg.NAMA_PUSKESMAS || 'UPTD PUSKESMAS')}</div>
          <div style="font-size:12px">${escapeHtml(cfg.ALAMAT || '')}</div>
        </div>
        <div style="text-align:center;margin-bottom:14px">
          <strong>KEPUTUSAN KEPALA ${escapeHtml(cfg.NAMA_PUSKESMAS || 'PUSKESMAS')}</strong><br/>
          <strong>TENTANG PENETAPAN INDIKATOR MUTU DAN PROGRAM MUTU TAHUN ${ctx.year}</strong>
        </div>
        <table class="data-table">
          <thead><tr><th>No</th><th>Modul</th><th>Klaster</th><th>Indikator Mutu</th><th>Target</th><th>Siklus</th><th>Validasi</th></tr></thead>
          <tbody>
            ${list.map((p, i) => `
              <tr>
                <td>${i + 1}</td><td><b>${p.modul}</b></td><td>${p.kode_klaster_ilp}</td>
                <td>${escapeHtml(p.judul_indikator)}</td><td>${p.operator_target} ${p.target_nilai}${p.satuan}</td>
                <td>${p.status_siklus || 'AKTIF'}</td><td>${p.perlu_validasi} (${p.status_validasi_awal})</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        <div style="display:flex;justify-content:space-between;margin-top:30px;text-align:center">
          <div style="width:45%">Mengetahui,<br/>Ketua Mutu<br/><br/><br/><br/><u><strong>${escapeHtml(cfg.NAMA_KETUA_MUTU || '')}</strong></u><br/>NIP. ${escapeHtml(cfg.NIP_KETUA_MUTU || '-')}</div>
          <div style="width:45%">Ditetapkan pada ${ctx.year}<br/>Kepala ${escapeHtml(cfg.NAMA_PUSKESMAS || '')}<br/><br/><br/><br/><u><strong>${escapeHtml(cfg.NAMA_KAPUS || '')}</strong></u><br/>NIP. ${escapeHtml(cfg.NIP_KAPUS || '-')}</div>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-print-sk').onclick = () => {
    const html = document.getElementById('sk-print-area').innerHTML;
    const win = window.open('', '_blank', 'width=960,height=720');
    win.document.write(`<html><head><title>SK Penetapan Mutu ${ctx.year}</title><style>body{font-family:Calibri,sans-serif;font-size:11.5pt;padding:20px}table{width:100%;border-collapse:collapse;font-size:10pt}th,td{border:1px solid #333;padding:6px;text-align:left}</style></head><body>${html}</body></html>`);
    win.document.close(); win.focus(); win.print();
  };
}

function renderValidBadge(st) {
  if (!st) return '<span class="badge badge-dark">Belum Disimpan</span>';
  if (st === 'VALID_AKTIF' || st === 'TIDAK_PERLU') return `<span class="badge badge-ok">✓ ${st}</span>`;
  if (st === 'DITOLAK_REVISI') return '<span class="badge badge-danger">✗ Revisi</span>';
  return '<span class="badge badge-warn">⏳ Menunggu Validasi</span>';
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
