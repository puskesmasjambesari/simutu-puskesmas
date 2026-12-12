import { apiClient } from '../core/api-client.js';
import { snapshotCache } from '../core/snapshot-cache.js';
import { calcEngine } from '../core/calc-engine.js';
import { store, showToast } from '../core/store.js';
import { openRtlDrawer } from '../components/rtl-drawer.js';

let icraTab = 'PROGRAM'; // 'PROGRAM' | 'KONSTRUKSI' | 'OUTBREAK'

export default {
  id: 'mod-icra-ppi',
  async mount(container, ctx) {
    container.innerHTML = `
      <div class="module-sticky-toolbar">
        <div>
          <h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Modul PPI &amp; 3 Jenis ICRA (${ctx.year})</h2>
          <small style="color:var(--text-muted)">ICRA Program Awal Tahun · ICRA Konstruksi (Kelas I–IV &amp; PCRA Permit) · ICRA Outbreak Infeksi</small>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <a href="#/indikator?modul=PPI" class="btn btn-outline btn-xs">→ Indikator PPI</a>
          <a href="#/indikator?modul=HAIS" class="btn btn-outline btn-xs">→ Bundles HAIs</a>
          <a href="#/audit" class="btn btn-outline btn-xs">→ Audit PPI</a>
          <button id="icra-sync" class="btn btn-outline btn-xs">↻ Sinkron</button>
        </div>
      </div>

      <div style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap">
        <button id="ic-tab-prg" class="btn btn-primary btn-sm">1. ICRA Program PPI (Awal Tahun)</button>
        <button id="ic-tab-kon" class="btn btn-outline btn-sm">2. ICRA Konstruksi (Pra-Renovasi)</button>
        <button id="ic-tab-otb" class="btn btn-outline btn-sm">3. ICRA Outbreak Infeksi (KLB)</button>
      </div>

      <div id="icra-stage"></div>
    `;

    await snapshotCache.load(ctx.year, false);
    const rerender = () => renderTab(ctx, rerender);

    document.getElementById('ic-tab-prg').onclick = () => { icraTab = 'PROGRAM'; rerender(); };
    document.getElementById('ic-tab-kon').onclick = () => { icraTab = 'KONSTRUKSI'; rerender(); };
    document.getElementById('ic-tab-otb').onclick = () => { icraTab = 'OUTBREAK'; rerender(); };
    document.getElementById('icra-sync').onclick = async () => {
      await snapshotCache.load(ctx.year, true);
      rerender();
      showToast('Data ICRA disinkronkan.', 'ok', 1500);
    };

    rerender();
  }
};

function renderTab(ctx, rerender) {
  document.getElementById('ic-tab-prg').className = `btn btn-sm ${icraTab === 'PROGRAM' ? 'btn-primary' : 'btn-outline'}`;
  document.getElementById('ic-tab-kon').className = `btn btn-sm ${icraTab === 'KONSTRUKSI' ? 'btn-primary' : 'btn-outline'}`;
  document.getElementById('ic-tab-otb').className = `btn btn-sm ${icraTab === 'OUTBREAK' ? 'btn-primary' : 'btn-outline'}`;

  if (icraTab === 'PROGRAM') renderIcraProgram(ctx, rerender);
  else if (icraTab === 'KONSTRUKSI') renderIcraKonstruksi(ctx, rerender);
  else renderIcraOutbreak(ctx, rerender);
}

/* ==================== TAB 1: ICRA PROGRAM PPI ==================== */
function renderIcraProgram(ctx, rerender) {
  const stage = document.getElementById('icra-stage');
  const csvProg = (ctx.csvData.icra || []).filter(r => r.tipe_rekord === 'PROGRAM');
  const list = snapshotCache.getTable('icra', ctx.year)
    .filter(r => r.jenis_icra === 'PROGRAM')
    .sort((a, b) => Number(b.skor_total || 0) - Number(a.skor_total || 0));
  const dis = ctx.isReadOnly;

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>Form ICRA Program PPI (${ctx.year})</h3>
        <button type="button" id="btn-ai-icra-prg" class="btn btn-accent btn-sm" ${dis ? 'disabled' : ''}>✨ Bantu Strategi Mitigasi (AI)</button>
      </div>
      <form id="form-icra-prg" class="form-stack">
        <input type="hidden" name="id_icra" value="" />
        <div class="form-grid-2">
          <div class="form-group">
            <label>Preset Pustaka CSV (Opsional)</label>
            <select id="prg-preset" ${dis ? 'disabled' : ''}>
              <option value="">-- Input Manual / Pilih Preset --</option>
              ${csvProg.map((c, i) => `<option value="${i}">${c.kode_icra} — ${c.kategori_atau_kunci}: ${c.parameter_matriks}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Unit / Ruang Terkait</label>
            <input type="text" id="prg-unit" name="unit_lokasi" required value="Seluruh Unit Layanan" ${dis ? 'disabled' : ''} />
          </div>
        </div>
        <div class="form-group">
          <label>Judul Risiko Infeksi Program PPI</label>
          <input type="text" id="prg-judul" name="judul_atau_proyek" required ${dis ? 'disabled' : ''} />
        </div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;align-items:end">
          <div class="form-group"><label>Probabilitas (1–5)</label><input type="number" id="prg-p" name="skor_probabilitas" min="1" max="5" value="3" required ${dis ? 'disabled' : ''} /></div>
          <div class="form-group"><label>Dampak (1–5)</label><input type="number" id="prg-d" name="skor_dampak" min="1" max="5" value="3" required ${dis ? 'disabled' : ''} /></div>
          <div class="form-group"><label>Sistem Ada (1–5)</label><input type="number" id="prg-s" name="skor_sistem" min="1" max="5" value="2" required ${dis ? 'disabled' : ''} /></div>
          <div class="alert alert-info" id="prg-score-preview" style="margin:0;padding:8px;text-align:center">Skor: <b>18</b> (PRIORITAS_UTAMA)</div>
        </div>
        <div class="form-group">
          <label>Strategi Mitigasi &amp; Program Pengendalian PPI</label>
          <textarea id="prg-mit" name="strategi_mitigasi_isolasi" rows="2" required ${dis ? 'disabled' : ''}></textarea>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end">
          <button type="reset" class="btn btn-outline btn-sm">Reset</button>
          <button type="submit" class="btn btn-primary btn-sm" ${dis ? 'disabled' : ''}>💾 Simpan ICRA Program</button>
        </div>
      </form>
    </div>

    <div class="card">
      <div class="card-header"><h3>Peringkat Prioritas ICRA Program PPI (${list.length} Risiko)</h3></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Rank</th><th>Risiko &amp; Lokasi</th><th>P×D×S = Skor</th><th>Strategi Mitigasi</th><th>Verifikasi</th><th>Aksi</th></tr></thead>
          <tbody>
            ${list.length === 0 ? '<tr><td colspan="6" style="color:var(--text-muted)">Belum ada data ICRA Program.</td></tr>' :
              list.map((r, i) => `
                <tr>
                  <td><strong>#${i + 1}</strong></td>
                  <td><strong>${escapeHtml(r.judul_atau_proyek)}</strong><br/><small>${escapeHtml(r.unit_lokasi)}</small>${renderInvalidNote(r)}</td>
                  <td>${r.skor_probabilitas}×${r.skor_dampak}×${r.skor_sistem} = <b>${r.skor_total}</b><br/><span class="badge ${Number(r.skor_total) >= 12 ? 'badge-danger' : 'badge-warn'}">${r.peringkat_prioritas}</span></td>
                  <td>${escapeHtml(r.strategi_mitigasi_isolasi)}</td>
                  <td>${renderVerifBadge(r.status_verifikasi)}</td>
                  <td style="display:flex;flex-direction:column;gap:4px">
                    <button class="btn btn-outline btn-xs btn-edit-prg" data-i="${i}" ${dis ? 'disabled' : ''}>✎ Edit</button>
                    <button class="btn btn-outline-danger btn-xs btn-rtl-prg" data-i="${i}">+ RTL</button>
                  </td>
                </tr>
              `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const updatePrgScore = () => {
    const res = calcEngine.calcIcraProgram(document.getElementById('prg-p').value, document.getElementById('prg-d').value, document.getElementById('prg-s').value);
    document.getElementById('prg-score-preview').innerHTML = `Skor: <b>${res.score}</b> (${res.priority})`;
  };
  ['prg-p', 'prg-d', 'prg-s'].forEach(id => document.getElementById(id).addEventListener('input', updatePrgScore));

  document.getElementById('prg-preset').onchange = (e) => {
    const item = csvProg[Number(e.target.value)];
    if (!item) return;
    document.getElementById('prg-judul').value = `${item.kategori_atau_kunci} — ${item.parameter_matriks}`;
    document.getElementById('prg-mit').value = item.uraian_risiko_atau_persyaratan;
  };

  document.getElementById('btn-ai-icra-prg').onclick = async (e) => {
    const btn = e.currentTarget;
    const judul = document.getElementById('prg-judul').value.trim();
    if (!judul) return showToast('Isi judul risiko ICRA Program terlebih dahulu.', 'warn');
    btn.disabled = true; btn.textContent = 'AI menyusun...';
    const r = await apiClient.generateAI({
      task_type: 'icra_assist',
      context_data: { jenis_icra: 'PROGRAM', judul, lokasi: document.getElementById('prg-unit').value }
    });
    btn.disabled = false; btn.textContent = '✨ Bantu Strategi Mitigasi (AI)';
    if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
    document.getElementById('prg-mit').value = r.data?.strategi_mitigasi_isolasi || r.data?.teks || '';
    showToast(`Strategi mitigasi disusun AI (${r.provider}).`, 'ok');
  };

  document.getElementById('form-icra-prg').onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const calc = calcEngine.calcIcraProgram(fd.skor_probabilitas, fd.skor_dampak, fd.skor_sistem);
    const res = await apiClient.saveModul('icra', {
      ...fd, jenis_icra: 'PROGRAM', skor_total: calc.score,
      peringkat_prioritas: calc.priority, status_icra: 'AKTIF', origin_year: ctx.year
    }, ctx.year);
    if (!res.ok) return showToast(res.error || 'Gagal menyimpan.', 'err');
    snapshotCache.patchRecord('icra', res.record, ctx.year);
    showToast('ICRA Program PPI tersimpan instan.', 'ok');
    rerender();
  };

  stage.querySelectorAll('.btn-edit-prg').forEach(b => {
    b.onclick = () => {
      const r = list[Number(b.dataset.i)];
      const f = document.getElementById('form-icra-prg');
      f.querySelector('[name="id_icra"]').value = r.id_icra;
      f.querySelector('[name="judul_atau_proyek"]').value = r.judul_atau_proyek;
      f.querySelector('[name="unit_lokasi"]').value = r.unit_lokasi;
      f.querySelector('[name="skor_probabilitas"]').value = r.skor_probabilitas;
      f.querySelector('[name="skor_dampak"]').value = r.skor_dampak;
      f.querySelector('[name="skor_sistem"]').value = r.skor_sistem;
      f.querySelector('[name="strategi_mitigasi_isolasi"]').value = r.strategi_mitigasi_isolasi;
      updatePrgScore();
      f.scrollIntoView({ behavior: 'smooth' });
    };
  });

  stage.querySelectorAll('.btn-rtl-prg').forEach(b => {
    b.onclick = () => {
      const r = list[Number(b.dataset.i)];
      openRtlDrawer({
        source_modul: 'ICRA_PROGRAM', source_ref_id: r.id_icra, kode_klaster_ilp: 'K5',
        masalah_ringkas: `Risiko ICRA Program PPI: ${r.judul_atau_proyek} (Skor ${r.skor_total} - ${r.peringkat_prioritas}).`,
        context_angka: { skor: r.skor_total, prioritas: r.peringkat_prioritas }, kode_ep: '5.5.2.a'
      });
    };
  });
}

/* ==================== TAB 2: ICRA KONSTRUKSI ==================== */
function renderIcraKonstruksi(ctx, rerender) {
  const stage = document.getElementById('icra-stage');
  const csvIcra = ctx.csvData.icra || [];
  const list = snapshotCache.getTable('icra', ctx.year).filter(r => r.jenis_icra === 'KONSTRUKSI');
  const monRows = snapshotCache.getTable('icra_monitoring', ctx.year);
  const dis = ctx.isReadOnly;

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>Pengkajian ICRA Konstruksi / Renovasi (Otomatis Matriks Kelas I–IV)</h3>
        <button type="button" id="btn-ai-icra-kon" class="btn btn-accent btn-sm" ${dis ? 'disabled' : ''}>✨ Lengkapi Syarat Pengendalian (AI)</button>
      </div>
      <form id="form-icra-kon" class="form-stack">
        <input type="hidden" name="id_icra" value="" />
        <div class="form-grid-2">
          <div class="form-group"><label>Nama Pekerjaan Konstruksi / Renovasi</label><input id="kon-judul" type="text" name="judul_atau_proyek" required placeholder="Contoh: Renovasi Plafon Ruang Bersalin (VK)" ${dis ? 'disabled' : ''} /></div>
          <div class="form-group"><label>Lokasi / Ruang Terdampak</label><input id="kon-lok" type="text" name="unit_lokasi" required placeholder="Contoh: Ruang VK / Laboratorium / UGD" ${dis ? 'disabled' : ''} /></div>
          <div class="form-group"><label>Tanggal Mulai</label><input type="date" name="tanggal_mulai" required value="${new Date().toISOString().slice(0, 10)}" ${dis ? 'disabled' : ''} /></div>
          <div class="form-group"><label>Estimasi Selesai</label><input type="date" name="tanggal_selesai" required ${dis ? 'disabled' : ''} /></div>
          <div class="form-group">
            <label>Kelompok Risiko Pasien</label>
            <select id="kon-risiko" name="kelompok_risiko_pasien" ${dis ? 'disabled' : ''}>
              <option value="RENDAH">Rendah (Area kantor, gudang non-pasien)</option>
              <option value="SEDANG">Sedang (Rawat jalan umum, pendaftaran, RM)</option>
              <option value="TINGGI" selected>Tinggi (UGD, Lab, Farmasi, Poli Gigi, Rawat Inap, KIA)</option>
              <option value="SANGAT_TINGGI">Sangat Tinggi (VK/Bersalin, CSSD, Isolasi TB/Airborne)</option>
            </select>
          </div>
          <div class="form-group">
            <label>Tipe Aktivitas Konstruksi</label>
            <select id="kon-tipe" name="tipe_konstruksi" ${dis ? 'disabled' : ''}>
              <option value="TIPE_A">Tipe A — Inspeksi / perbaikan ringan tanpa debu</option>
              <option value="TIPE_B">Tipe B — Skala kecil, durasi singkat, debu terbatas</option>
              <option value="TIPE_C" selected>Tipe C — Debu sedang-tinggi / bongkar plafon-dinding</option>
              <option value="TIPE_D">Tipe D — Konstruksi / renovasi besar jangka panjang</option>
            </select>
          </div>
        </div>

        <div id="kon-matrix-result" class="alert alert-warn"></div>

        <div class="form-grid-2">
          <div class="form-group"><label>Nomor Izin Kerja (PCRA Permit)</label><input type="text" name="no_izin_kerja_pcra" placeholder="Contoh: PCRA/01/PPI/${ctx.year}" ${dis ? 'disabled' : ''} /></div>
          <div class="form-group"><label>Status Proyek</label><select name="status_icra" ${dis ? 'disabled' : ''}><option value="AKTIF">AKTIF</option><option value="SELESAI">SELESAI</option></select></div>
        </div>
        <div class="form-group">
          <label>Persyaratan Pengendalian Infeksi Wajib</label>
          <textarea id="kon-syarat" name="strategi_mitigasi_isolasi" rows="3" required ${dis ? 'disabled' : ''}></textarea>
        </div>
        <div style="display:flex;justify-content:flex-end">
          <button type="submit" class="btn btn-primary btn-sm" ${dis ? 'disabled' : ''}>💾 Simpan ICRA Konstruksi</button>
        </div>
      </form>
    </div>

    <div class="card">
      <div class="card-header"><h3>Daftar Proyek ICRA Konstruksi (${list.length} Proyek)</h3></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Proyek &amp; Lokasi</th><th>Periode</th><th>Matriks → Kelas</th><th>Status &amp; Pantauan</th><th>Verifikasi</th><th>Aksi</th></tr></thead>
          <tbody>
            ${list.length === 0 ? '<tr><td colspan="6" style="color:var(--text-muted)">Belum ada pekerjaan konstruksi tercatat.</td></tr>' :
              list.map((r, i) => {
                const logs = monRows.filter(m => m.id_icra === r.id_icra);
                return `
                  <tr>
                    <td><strong>${escapeHtml(r.judul_atau_proyek)}</strong><br/><small>${escapeHtml(r.unit_lokasi)} · Izin: ${escapeHtml(r.no_izin_kerja_pcra || '-')}</small>${renderInvalidNote(r)}</td>
                    <td><small>${r.tanggal_mulai || '-'} s.d.<br/>${r.tanggal_selesai || '-'}</small></td>
                    <td><small>${r.kelompok_risiko_pasien} × ${r.tipe_konstruksi}</small><br/><span class="badge ${['III', 'IV'].includes(r.kelas_kewaspadaan) ? 'badge-danger' : 'badge-warn'}">KELAS ${r.kelas_kewaspadaan}</span></td>
                    <td><span class="badge ${r.status_icra === 'AKTIF' ? 'badge-info' : 'badge-ok'}">${r.status_icra}</span><br/><small>${logs.length} log pantauan</small></td>
                    <td>${renderVerifBadge(r.status_verifikasi)}</td>
                    <td style="display:flex;flex-direction:column;gap:4px">
                      <button class="btn btn-accent btn-xs btn-print-pcra" data-i="${i}">🖨️ Cetak Izin PCRA</button>
                      <button class="btn btn-primary btn-xs btn-mon-kon" data-i="${i}">📋 Pantau Harian</button>
                      <button class="btn btn-outline-danger btn-xs btn-rtl-kon" data-i="${i}">+ RTL</button>
                    </td>
                  </tr>
                `;
              }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const syncKonMatrix = () => {
    const out = calcEngine.lookupIcraKonstruksi(document.getElementById('kon-risiko').value, document.getElementById('kon-tipe').value, csvIcra);
    document.getElementById('kon-matrix-result').className = `alert ${out.wajibIzin ? 'alert-danger' : 'alert-info'}`;
    document.getElementById('kon-matrix-result').innerHTML = `<strong>Hasil Matriks Otomatis: KELAS ${out.kelas}</strong> — ${escapeHtml(out.ketentuanIzin)}`;
    document.getElementById('kon-syarat').value = out.persyaratan;
    return out;
  };
  document.getElementById('kon-risiko').onchange = syncKonMatrix;
  document.getElementById('kon-tipe').onchange = syncKonMatrix;
  syncKonMatrix();

  document.getElementById('btn-ai-icra-kon').onclick = async (e) => {
    const btn = e.currentTarget;
    const out = calcEngine.lookupIcraKonstruksi(document.getElementById('kon-risiko').value, document.getElementById('kon-tipe').value, csvIcra);
    btn.disabled = true; btn.textContent = 'AI menyusun...';
    const r = await apiClient.generateAI({
      task_type: 'icra_assist',
      context_data: {
        jenis_icra: 'KONSTRUKSI', kelas: out.kelas,
        proyek: document.getElementById('kon-judul').value || 'Renovasi ruang pelayanan',
        lokasi: document.getElementById('kon-lok').value || 'Area layanan Puskesmas',
        syarat_dasar: document.getElementById('kon-syarat').value
      }
    });
    btn.disabled = false; btn.textContent = '✨ Lengkapi Syarat Pengendalian (AI)';
    if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
    document.getElementById('kon-syarat').value = r.data?.strategi_mitigasi_isolasi || r.data?.teks || '';
    showToast(`Persyaratan ICRA Konstruksi dilengkapi AI (${r.provider}).`, 'ok');
  };

  document.getElementById('form-icra-kon').onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const out = calcEngine.lookupIcraKonstruksi(fd.kelompok_risiko_pasien, fd.tipe_konstruksi, csvIcra);
    const res = await apiClient.saveModul('icra', {
      ...fd, jenis_icra: 'KONSTRUKSI', kelas_kewaspadaan: out.kelas,
      peringkat_prioritas: `KELAS_${out.kelas}`, origin_year: ctx.year
    }, ctx.year);
    if (!res.ok) return showToast(res.error || 'Gagal menyimpan.', 'err');
    snapshotCache.patchRecord('icra', res.record, ctx.year);
    showToast(`ICRA Konstruksi (Kelas ${out.kelas}) tersimpan instan.`, 'ok');
    rerender();
  };

  stage.querySelectorAll('.btn-print-pcra').forEach(b => b.onclick = () => printPcraPermit(list[Number(b.dataset.i)], ctx.year));
  stage.querySelectorAll('.btn-mon-kon').forEach(b => b.onclick = () => openMonitoringModal(list[Number(b.dataset.i)], ctx, rerender, [
    'Partisi kedap debu lantai-plafon terpasang rapat',
    'Jalur ventilasi/AC ke ruang layanan tertutup',
    'Jalur pembuangan puing tertutup & terpisah dari jalur pasien',
    'Keset lembap / pembersihan debu harian dilaksanakan'
  ]));
  stage.querySelectorAll('.btn-rtl-kon').forEach(b => b.onclick = () => {
    const r = list[Number(b.dataset.i)];
    openRtlDrawer({
      source_modul: 'ICRA_KONSTRUKSI', source_ref_id: r.id_icra, kode_klaster_ilp: 'K1',
      masalah_ringkas: `Pengendalian ICRA Konstruksi Kelas ${r.kelas_kewaspadaan}: ${r.judul_atau_proyek} (${r.unit_lokasi}).`,
      kode_ep: '5.5.2.a|1.4.2.b'
    });
  });
}

/* ==================== TAB 3: ICRA OUTBREAK INFEKSI ==================== */
function renderIcraOutbreak(ctx, rerender) {
  const stage = document.getElementById('icra-stage');
  const csvOtb = (ctx.csvData.icra || []).filter(r => r.tipe_rekord === 'OUTBREAK');
  const list = snapshotCache.getTable('icra', ctx.year).filter(r => r.jenis_icra === 'OUTBREAK');
  const activeCount = list.filter(r => r.status_icra === 'AKTIF').length;
  const dis = ctx.isReadOnly;

  stage.innerHTML = `
    ${activeCount > 0 ? `<div class="alert alert-danger" style="margin-bottom:14px"><strong>PERINGATAN KLB/OUTBREAK AKTIF:</strong> Terdapat <b>${activeCount}</b> kejadian outbreak infeksi AKTIF.</div>` : ''}

    <div class="card">
      <div class="card-header">
        <h3>Pengkajian ICRA Outbreak Infeksi (Insidental / KLB)</h3>
        <button type="button" id="btn-ai-icra-otb" class="btn btn-accent btn-sm" ${dis ? 'disabled' : ''}>✨ Bantu Protokol Isolasi &amp; Respons (AI)</button>
      </div>
      <form id="form-icra-otb" class="form-stack">
        <input type="hidden" name="id_icra" value="" />
        <div class="form-grid-2">
          <div class="form-group"><label>Judul Kejadian / Klaster Outbreak Infeksi</label><input id="otb-judul" type="text" name="judul_atau_proyek" required placeholder="Contoh: Klaster Infeksi Luka Operasi / Diare Akut" ${dis ? 'disabled' : ''} /></div>
          <div class="form-group"><label>Agen Patogen Dugaan / Rute Transmisi</label><input id="otb-agen" type="text" name="agen_patogen_dugaan" required placeholder="Contoh: Droplet / Kontak / Airborne" ${dis ? 'disabled' : ''} /></div>
          <div class="form-group"><label>Unit / Ruang Terdampak</label><input id="otb-lok" type="text" name="unit_lokasi" required ${dis ? 'disabled' : ''} /></div>
          <div class="form-group"><label>Tanggal Deteksi Awal</label><input type="date" name="tanggal_mulai" required value="${new Date().toISOString().slice(0, 10)}" ${dis ? 'disabled' : ''} /></div>
          <div class="form-group"><label>Jumlah Kasus Terdeteksi</label><input type="number" name="jumlah_kasus" min="1" value="1" required ${dis ? 'disabled' : ''} /></div>
          <div class="form-group"><label>Status KLB / Outbreak</label><select name="status_icra" ${dis ? 'disabled' : ''}><option value="AKTIF">AKTIF</option><option value="TERKENDALI">TERKENDALI</option><option value="SELESAI">SELESAI</option></select></div>
        </div>
        <div class="form-group">
          <label>Tindakan Isolasi, Kohorting &amp; Pemutusan Rantai Penularan</label>
          <textarea id="otb-mit" name="strategi_mitigasi_isolasi" rows="3" required ${dis ? 'disabled' : ''}></textarea>
        </div>
        <div style="display:flex;justify-content:flex-end">
          <button type="submit" class="btn btn-danger btn-sm" ${dis ? 'disabled' : ''}>💾 Simpan ICRA Outbreak</button>
        </div>
      </form>
    </div>

    <div class="card">
      <div class="card-header"><h3>Riwayat &amp; Pemantauan ICRA Outbreak (${list.length} Kejadian)</h3></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Kejadian &amp; Patogen</th><th>Deteksi &amp; Kasus</th><th>Tindakan Isolasi/Kohorting</th><th>Status</th><th>Verifikasi</th><th>Aksi</th></tr></thead>
          <tbody>
            ${list.length === 0 ? '<tr><td colspan="6" style="color:var(--text-muted)">Nihil kejadian outbreak infeksi pada tahun ini.</td></tr>' :
              list.map((r, i) => `
                <tr>
                  <td><strong>${escapeHtml(r.judul_atau_proyek)}</strong><br/><small>${escapeHtml(r.agen_patogen_dugaan)} · ${escapeHtml(r.unit_lokasi)}</small>${renderInvalidNote(r)}</td>
                  <td>${r.tanggal_mulai || '-'}<br/><b>${r.jumlah_kasus || 0} kasus</b></td>
                  <td>${escapeHtml(r.strategi_mitigasi_isolasi)}</td>
                  <td><span class="badge ${r.status_icra === 'AKTIF' ? 'badge-danger' : r.status_icra === 'TERKENDALI' ? 'badge-warn' : 'badge-ok'}">${r.status_icra}</span></td>
                  <td>${renderVerifBadge(r.status_verifikasi)}</td>
                  <td style="display:flex;flex-direction:column;gap:4px">
                    <button class="btn btn-primary btn-xs btn-mon-otb" data-i="${i}">📋 Log Respons KLB</button>
                    <button class="btn btn-outline-danger btn-xs btn-rtl-otb" data-i="${i}">+ RTL / RTM</button>
                  </td>
                </tr>
              `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('btn-ai-icra-otb').onclick = async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true; btn.textContent = 'AI menyusun...';
    const r = await apiClient.generateAI({
      task_type: 'icra_assist',
      context_data: {
        jenis_icra: 'OUTBREAK',
        kejadian: document.getElementById('otb-judul').value || 'Klaster infeksi pelayanan',
        patogen_transmisi: document.getElementById('otb-agen').value || 'Droplet/Kontak',
        lokasi: document.getElementById('otb-lok').value || 'Unit pelayanan'
      }
    });
    btn.disabled = false; btn.textContent = '✨ Bantu Protokol Isolasi & Respons (AI)';
    if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
    document.getElementById('otb-mit').value = r.data?.strategi_mitigasi_isolasi || r.data?.teks || '';
    showToast(`Protokol isolasi/kohorting disusun AI (${r.provider}).`, 'ok');
  };

  document.getElementById('form-icra-otb').onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const res = await apiClient.saveModul('icra', {
      ...fd, jenis_icra: 'OUTBREAK', peringkat_prioritas: 'KLB_OUTBREAK', origin_year: ctx.year
    }, ctx.year);
    if (!res.ok) return showToast(res.error || 'Gagal menyimpan.', 'err');
    snapshotCache.patchRecord('icra', res.record, ctx.year);
    showToast('ICRA Outbreak Infeksi tersimpan instan.', 'ok');
    rerender();
  };

  const otbPresets = csvOtb.map(c => `${c.kategori_atau_kunci}: ${c.uraian_risiko_atau_persyaratan}`);
  stage.querySelectorAll('.btn-mon-otb').forEach(b => b.onclick = () => openMonitoringModal(list[Number(b.dataset.i)], ctx, rerender, otbPresets));
  stage.querySelectorAll('.btn-rtl-otb').forEach(b => b.onclick = () => {
    const r = list[Number(b.dataset.i)];
    openRtlDrawer({
      source_modul: 'ICRA_OUTBREAK', source_ref_id: r.id_icra, kode_klaster_ilp: 'K4',
      masalah_ringkas: `Penanganan Outbreak Infeksi: ${r.judul_atau_proyek} (${r.jumlah_kasus} kasus di ${r.unit_lokasi}).`,
      kode_ep: '5.5.6.a'
    });
  });
}

function openMonitoringModal(icraRec, ctx, rerender, checklistSuggestions = []) {
  const root = document.getElementById('modal-root');
  const logs = snapshotCache.getTable('icra_monitoring', ctx.year).filter(m => m.id_icra === icraRec.id_icra);
  const dis = ctx.isReadOnly;

  root.innerHTML = `
    <div class="modal-box" style="max-width:660px">
      <div class="card-header">
        <div><h3>📋 Log Pemantauan ${icraRec.jenis_icra}: ${escapeHtml(icraRec.judul_atau_proyek)}</h3><small>${icraRec.id_icra}</small></div>
        <button id="mon-close" class="btn btn-outline btn-xs">Tutup</button>
      </div>
      <form id="mon-form" class="form-stack" style="margin-bottom:14px">
        <div class="form-grid-2">
          <div class="form-group"><label>Tanggal</label><input type="date" name="tanggal_pantau" required value="${new Date().toISOString().slice(0, 10)}" ${dis ? 'disabled' : ''} /></div>
          <div class="form-group"><label>Kepatuhan</label><select name="status_patuh" ${dis ? 'disabled' : ''}><option value="PATUH">PATUH</option><option value="TIDAK_PATUH">TIDAK_PATUH</option></select></div>
        </div>
        <div class="form-group">
          <label>Item Checklist</label>
          <input type="text" name="item_checklist" list="mon-suggest" required ${dis ? 'disabled' : ''} />
          <datalist id="mon-suggest">${checklistSuggestions.map(s => `<option value="${escapeHtml(s)}"></option>`).join('')}</datalist>
        </div>
        <div class="form-group"><label>Catatan Lapangan</label><textarea name="catatan_lapangan" rows="2" ${dis ? 'disabled' : ''}></textarea></div>
        <button type="submit" class="btn btn-primary btn-sm" ${dis ? 'disabled' : ''}>+ Tambah Log Pemantauan</button>
      </form>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Tanggal</th><th>Checklist</th><th>Status</th><th>Catatan</th></tr></thead>
          <tbody>
            ${logs.length === 0 ? '<tr><td colspan="4" style="color:var(--text-muted)">Belum ada log.</td></tr>' :
              logs.map(l => `<tr><td>${l.tanggal_pantau}</td><td>${escapeHtml(l.item_checklist)}</td><td><span class="badge ${l.status_patuh === 'PATUH' ? 'badge-ok' : 'badge-danger'}">${l.status_patuh}</span></td><td>${escapeHtml(l.catatan_lapangan)}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
  root.classList.remove('hidden');
  const close = () => { root.classList.add('hidden'); root.innerHTML = ''; };
  root.onclick = (e) => { if (e.target === root) close(); };
  document.getElementById('mon-close').onclick = close;

  document.getElementById('mon-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const res = await apiClient.saveModul('icra_monitoring', { ...fd, id_icra: icraRec.id_icra }, ctx.year);
    if (!res.ok) return showToast(res.error || 'Gagal menyimpan log.', 'err');
    snapshotCache.patchRecord('icra_monitoring', res.record, ctx.year);
    showToast('Log pemantauan tersimpan instan.', 'ok');
    close();
    rerender();
  };
}

function printPcraPermit(rec, year) {
  const cfg = store.get('configMap') || {};
  const win = window.open('', '_blank', 'width=900,height=700');
  win.document.write(`
    <html><head><title>Izin Kerja ICRA Konstruksi</title>
    <style>body{font-family:Calibri,sans-serif;font-size:11.5pt;padding:24px;color:#111}.kop{text-align:center;border-bottom:2px solid #000;padding-bottom:8px;margin-bottom:14px}table{width:100%;border-collapse:collapse;margin:12px 0}th,td{border:1px solid #333;padding:7px;text-align:left;vertical-align:top}th{background:#f1f5f9;width:28%}.ttd{display:flex;justify-content:space-between;margin-top:34px;text-align:center}</style></head><body>
      <div class="kop"><b>${escapeHtml(cfg.KABUPATEN || '')} — ${escapeHtml(cfg.DINAS || '')}</b><br/><span style="font-size:15pt;font-weight:800">${escapeHtml(cfg.NAMA_PUSKESMAS || 'UPTD PUSKESMAS')}</span><br/><small>${escapeHtml(cfg.ALAMAT || '')}</small></div>
      <h3 style="text-align:center;margin:8px 0">IZIN KERJA PENGENDALIAN RISIKO INFEKSI KONSTRUKSI (ICRA / PCRA PERMIT)</h3>
      <p style="text-align:center;margin:0 0 14px">Nomor: ${escapeHtml(rec.no_izin_kerja_pcra || `PCRA/${rec.id_icra}/${year}`)}</p>
      <table>
        <tr><th>Nama Proyek</th><td>${escapeHtml(rec.judul_atau_proyek)}</td></tr>
        <tr><th>Lokasi Terdampak</th><td>${escapeHtml(rec.unit_lokasi)}</td></tr>
        <tr><th>Jadwal</th><td>${rec.tanggal_mulai || '-'} s.d. ${rec.tanggal_selesai || '-'}</td></tr>
        <tr><th>Risiko Pasien × Tipe</th><td>${rec.kelompok_risiko_pasien} × ${rec.tipe_konstruksi}</td></tr>
        <tr><th>Kelas Kewaspadaan PPI</th><td><b style="font-size:13pt">KELAS ${rec.kelas_kewaspadaan}</b></td></tr>
        <tr><th>Persyaratan Wajib PPI</th><td>${escapeHtml(rec.strategi_mitigasi_isolasi)}</td></tr>
      </table>
      <div class="ttd">
        <div style="width:30%">Koordinator Tim PPI<br/><br/><br/><br/>( ................................ )</div>
        <div style="width:30%">Ketua Mutu<br/><br/><br/><br/><u><b>${escapeHtml(cfg.NAMA_KETUA_MUTU || '')}</b></u></div>
        <div style="width:30%">Menyetujui,<br/>Kepala Puskesmas<br/><br/><br/><br/><u><b>${escapeHtml(cfg.NAMA_KAPUS || '')}</b></u></div>
      </div>
    </body></html>
  `);
  win.document.close(); win.focus(); win.print();
}

function renderVerifBadge(status) {
  if (status === 'VALID') return '<span class="badge badge-ok">✓ Valid</span>';
  if (status === 'TIDAK_VALID') return '<span class="badge badge-danger">✗ Tidak Valid</span>';
  return '<span class="badge badge-info">⏳ Menunggu</span>';
}
function renderInvalidNote(r) {
  if (r.status_verifikasi !== 'TIDAK_VALID') return '';
  return `<div class="alert alert-danger" style="margin-top:4px;padding:4px 7px;font-size:11.5px"><b>Revisi Ketua:</b> ${escapeHtml(r.catatan_verifikasi_ketua || '-')}</div>`;
}
function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
