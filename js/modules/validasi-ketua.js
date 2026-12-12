import { apiClient } from '../core/api-client.js';
import { snapshotCache } from '../core/snapshot-cache.js';
import { showToast } from '../core/store.js';

let activeTab = 'validasi-indikator';
let filterStatusG2 = 'ALL'; // 'ALL' | 'MENUNGGU_VERIFIKASI' | 'TIDAK_VALID' | 'VALID'

const VERIFY_SOURCES = [
  { key: 'capaian', sheet: 'T_Capaian_Bulanan', pk: 'id_capaian', label: 'Capaian Indikator' },
  { key: 'risiko', sheet: 'T_Risiko_MFK_K3_MR', pk: 'id_risiko', label: 'Risiko HVA/HRA/MR' },
  { key: 'icra', sheet: 'T_ICRA_PPI', pk: 'id_icra', label: 'ICRA PPI' },
  { key: 'audit', sheet: 'T_Audit_Internal_PPI', pk: 'id_audit', label: 'Audit Internal/PPI' },
  { key: 'skm', sheet: 'T_SKM_Rekap', pk: 'id_skm', label: 'SKM 9 Unsur' },
  { key: 'kp_program', sheet: 'T_KP_Program', pk: 'id_kp_prog', label: 'KP (7 Std/7 Lgk/Budaya/IKP)' },
  { key: 'rtl', sheet: 'T_Analisis_RTL_TL', pk: 'id_rtl', label: 'Analisis & RTL/TL' }
];

export default {
  id: 'validasi-ketua',
  async mount(container, ctx) {
    container.innerHTML = `
      <div class="module-sticky-toolbar">
        <div>
          <h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Gerbang Validasi &amp; Verifikasi Ketua Mutu</h2>
          <small style="color:var(--text-muted)">Kendali mutu indikator bertanda perlu validasi &amp; verifikasi setiap entry/edit capaian (${ctx.year})</small>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button id="vk-tab-1" class="btn btn-primary btn-sm">Gerbang 1: Validasi Indikator</button>
          <button id="vk-tab-2" class="btn btn-outline btn-sm">Gerbang 2: Verifikasi Capaian &amp; Laporan</button>
          <button id="vk-sync" class="btn btn-outline btn-sm">↻ Sinkron Server</button>
        </div>
      </div>
      <div id="vk-stage"></div>
    `;

    await snapshotCache.load(ctx.year, false);

    const render = () => {
      document.getElementById('vk-tab-1').className = `btn btn-sm ${activeTab === 'validasi-indikator' ? 'btn-primary' : 'btn-outline'}`;
      document.getElementById('vk-tab-2').className = `btn btn-sm ${activeTab === 'verifikasi-capaian' ? 'btn-primary' : 'btn-outline'}`;
      if (activeTab === 'validasi-indikator') renderGate1(ctx, render);
      else renderGate2(ctx, render);
    };

    document.getElementById('vk-tab-1').onclick = () => { activeTab = 'validasi-indikator'; render(); };
    document.getElementById('vk-tab-2').onclick = () => { activeTab = 'verifikasi-capaian'; render(); };
    document.getElementById('vk-sync').onclick = async () => {
      showToast('Menyinkronkan data terbaru dari Google Sheets...', 'ok', 1600);
      await snapshotCache.load(ctx.year, true);
      render();
      showToast('Data terbaru berhasil dimuat.', 'ok', 1600);
    };

    render();
  }
};

/* ==================== GERBANG 1: VALIDASI INDIKATOR (HANYA YANG BERTANDA YA) ==================== */
function renderGate1(ctx, rerender) {
  const stage = document.getElementById('vk-stage');
  const allPen = snapshotCache.getTable('penetapan', ctx.year);
  const list = allPen.filter(p => String(p.perlu_validasi).toUpperCase() === 'YA');

  if (!list.length) {
    stage.innerHTML = `
      <div class="card">
        <div class="alert alert-info">
          Tidak ada indikator yang ditandai <b>Perlu Validasi = YA</b> pada tahun ${ctx.year}.
          Secara default indikator langsung aktif tanpa validasi, kecuali indikator baru, penting, atau perubahan regulasi.
        </div>
      </div>
    `;
    return;
  }

  // Urutkan yang MENUNGGU_VALIDASI paling atas
  const ord = { MENUNGGU_VALIDASI: 0, DITOLAK_REVISI: 1, VALID_AKTIF: 2 };
  list.sort((a, b) => (ord[a.status_validasi_awal] ?? 9) - (ord[b.status_validasi_awal] ?? 9));

  const waitCount = list.filter(x => x.status_validasi_awal === 'MENUNGGU_VALIDASI').length;

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>Indikator Memerlukan Validasi Ketua Mutu (${waitCount} Menunggu · ${list.length} Total)</h3>
        <span class="badge badge-info">Kriteria 5.1.3 KMK 165/2023</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Modul / Klaster</th>
              <th>Indikator &amp; Alasan Validasi</th>
              <th>Status Saat Ini</th>
              <th>Uji Kesesuaian (%) &amp; Catatan Ketua</th>
              <th>Keputusan</th>
            </tr>
          </thead>
          <tbody>
            ${list.map((p, idx) => `
              <tr data-idx="${idx}">
                <td><span class="badge badge-inm">${p.modul}</span><br/><small>${p.kode_klaster_ilp}</small></td>
                <td>
                  <strong>${escapeHtml(p.judul_indikator)}</strong><br/>
                  <small style="color:var(--text-muted)">Target: ${p.operator_target} ${p.target_nilai}${p.satuan} · ${escapeHtml(p.alasan_validasi || 'Indikator Baru/Penting')}</small>
                </td>
                <td>
                  <span class="badge ${p.status_validasi_awal === 'VALID_AKTIF' ? 'badge-ok' : p.status_validasi_awal === 'DITOLAK_REVISI' ? 'badge-danger' : 'badge-warn'}">
                    ${p.status_validasi_awal === 'VALID_AKTIF' ? '✓ VALID_AKTIF' : p.status_validasi_awal === 'DITOLAK_REVISI' ? '✗ DITOLAK_REVISI' : '⏳ MENUNGGU_VALIDASI'}
                  </span>
                  ${p.validated_at ? `<br/><small style="color:var(--text-muted)">${String(p.validated_at).slice(0, 10)}</small>` : ''}
                </td>
                <td>
                  <input type="number" class="g1-pct" min="0" max="100" step="0.1" style="width:86px;margin-bottom:4px" placeholder="% cocok" value="${p.nilai_kesesuaian_validasi || 100}" ${ctx.isReadOnly ? 'disabled' : ''} />
                  <textarea class="g1-note" rows="2" placeholder="Catatan validasi / masukan revisi..." ${ctx.isReadOnly ? 'disabled' : ''}>${escapeHtml(p.catatan_validasi_ketua || '')}</textarea>
                </td>
                <td>
                  <div style="display:flex;flex-direction:column;gap:6px">
                    <button class="btn btn-success btn-xs g1-approve" ${ctx.isReadOnly ? 'disabled' : ''}>✓ Sahkan (Aktifkan)</button>
                    <button class="btn btn-danger btn-xs g1-reject" ${ctx.isReadOnly ? 'disabled' : ''}>✗ Tolak / Revisi</button>
                  </div>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  stage.querySelectorAll('tbody tr').forEach(tr => {
    const item = list[Number(tr.dataset.idx)];
    const sendDecision = async (status, btnEl) => {
      const pct = tr.querySelector('.g1-pct').value;
      const note = tr.querySelector('.g1-note').value.trim();
      if (status === 'DITOLAK_REVISI' && note.length < 5) {
        return showToast('Isi catatan perbaikan minimal 5 karakter saat menolak validasi.', 'warn');
      }
      const origTxt = btnEl.textContent;
      btnEl.disabled = true;
      btnEl.textContent = 'Menyimpan...';

      const r = await apiClient.validateIndicator({
        year: ctx.year,
        id_penetapan: item.id_penetapan,
        status_validasi_awal: status,
        nilai_kesesuaian_validasi: pct,
        catatan_ketua: note
      });

      if (!r.ok) {
        btnEl.disabled = false;
        btnEl.textContent = origTxt;
        return showToast(r.error || 'Gagal menyimpan validasi.', 'err');
      }

      // KUNCI PERBAIKAN: langsung timpa record di RAM snapshot sehingga status langsung berubah 0 ms!
      snapshotCache.patchRecord('penetapan', r.record || {
        ...item,
        status_validasi_awal: status,
        nilai_kesesuaian_validasi: pct,
        catatan_validasi_ketua: note,
        validated_at: new Date().toISOString()
      }, ctx.year);

      showToast(`Status indikator langsung berubah menjadi ${status}.`, 'ok');
      rerender();
    };

    tr.querySelector('.g1-approve').onclick = (e) => sendDecision('VALID_AKTIF', e.currentTarget);
    tr.querySelector('.g1-reject').onclick = (e) => sendDecision('DITOLAK_REVISI', e.currentTarget);
  });
}

/* ==================== GERBANG 2: VERIFIKASI CAPAIAN & LAPORAN (INSTAN) ==================== */
function renderGate2(ctx, rerender) {
  const stage = document.getElementById('vk-stage');
  const queue = [];

  VERIFY_SOURCES.forEach(src => {
    const rows = snapshotCache.getTable(src.key, ctx.year);
    rows.forEach(row => {
      queue.push({
        table_key: src.key,
        sheet_target: src.sheet,
        label_modul: src.label,
        record_id: row[src.pk],
        raw: row,
        ringkasan: summarizeRow(src.sheet, row),
        status: row.status_verifikasi || 'MENUNGGU_VERIFIKASI',
        revisi_ke: row.revisi_ke || 0,
        catatan: row.catatan_verifikasi_ketua || '',
        updated_by: row.updated_by || '-',
        updated_at: String(row.updated_at || '').slice(0, 16).replace('T', ' ')
      });
    });
  });

  const order = { MENUNGGU_VERIFIKASI: 0, TIDAK_VALID: 1, VALID: 2 };
  queue.sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9));

  const waitCnt = queue.filter(q => q.status === 'MENUNGGU_VERIFIKASI').length;
  const invCnt = queue.filter(q => q.status === 'TIDAK_VALID').length;
  const valCnt = queue.filter(q => q.status === 'VALID').length;

  const shown = filterStatusG2 === 'ALL' ? queue : queue.filter(q => q.status === filterStatusG2);

  stage.innerHTML = `
    <div class="card">
      <div class="card-header" style="flex-wrap:wrap">
        <h3>Kotak Masuk Verifikasi Capaian &amp; Laporan</h3>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-xs ${filterStatusG2 === 'ALL' ? 'btn-primary' : 'btn-outline'} g2-flt" data-f="ALL">Semua (${queue.length})</button>
          <button class="btn btn-xs ${filterStatusG2 === 'MENUNGGU_VERIFIKASI' ? 'btn-primary' : 'btn-outline'} g2-flt" data-f="MENUNGGU_VERIFIKASI">⏳ Menunggu (${waitCnt})</button>
          <button class="btn btn-xs ${filterStatusG2 === 'TIDAK_VALID' ? 'btn-primary' : 'btn-outline'} g2-flt" data-f="TIDAK_VALID">✗ Tidak Valid (${invCnt})</button>
          <button class="btn btn-xs ${filterStatusG2 === 'VALID' ? 'btn-primary' : 'btn-outline'} g2-flt" data-f="VALID">✓ Valid (${valCnt})</button>
        </div>
      </div>

      ${shown.length === 0 ? '<p style="margin:0;color:var(--text-muted)">Tidak ada data pada filter status ini.</p>' : `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Modul &amp; ID</th>
                <th>Ringkasan Data</th>
                <th>Penginput / Revisi</th>
                <th>Status</th>
                <th>Masukan Ketua Mutu (Wajib bila Tidak Valid)</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${shown.map((q, i) => `
                <tr data-i="${i}">
                  <td><span class="badge badge-info">${q.label_modul}</span><br/><small>${q.record_id}</small></td>
                  <td>${escapeHtml(q.ringkasan)}</td>
                  <td>${escapeHtml(q.updated_by)}<br/><small>${q.updated_at} · Rev-${q.revisi_ke}</small></td>
                  <td>
                    <span class="badge ${q.status === 'VALID' ? 'badge-ok' : q.status === 'TIDAK_VALID' ? 'badge-danger' : 'badge-warn'}">
                      ${q.status === 'VALID' ? '✓ VALID' : q.status === 'TIDAK_VALID' ? '✗ TIDAK_VALID' : '⏳ MENUNGGU'}
                    </span>
                  </td>
                  <td>
                    <textarea class="g2-note" rows="2" placeholder="Tulis masukan perbaikan jika tidak valid..." ${ctx.isReadOnly ? 'disabled' : ''}>${escapeHtml(q.catatan)}</textarea>
                  </td>
                  <td>
                    <div style="display:flex;flex-direction:column;gap:6px">
                      <button class="btn btn-success btn-xs g2-valid" ${ctx.isReadOnly ? 'disabled' : ''}>✓ Valid</button>
                      <button class="btn btn-danger btn-xs g2-invalid" ${ctx.isReadOnly ? 'disabled' : ''}>✗ Tidak Valid</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `}
    </div>
  `;

  stage.querySelectorAll('.g2-flt').forEach(b => {
    b.onclick = () => { filterStatusG2 = b.dataset.f; rerender(); };
  });

  stage.querySelectorAll('tbody tr').forEach(tr => {
    const q = shown[Number(tr.dataset.i)];
    const decide = async (status, btnEl) => {
      const note = tr.querySelector('.g2-note').value.trim();
      if (status === 'TIDAK_VALID' && note.length < 5) {
        return showToast('Wajib isi masukan perbaikan minimal 5 karakter untuk status TIDAK_VALID.', 'warn');
      }
      const orig = btnEl.textContent;
      btnEl.disabled = true;
      btnEl.textContent = 'Menyimpan...';

      const r = await apiClient.verifyEntry({
        year: ctx.year,
        sheet_target: q.sheet_target,
        record_id: q.record_id,
        status_verifikasi: status,
        catatan_ketua: note
      });

      if (!r.ok) {
        btnEl.disabled = false;
        btnEl.textContent = orig;
        return showToast(r.error || 'Gagal menyimpan verifikasi.', 'err');
      }

      // Patch memori seketika sehingga status langsung berubah tanpa jeda!
      snapshotCache.patchRecord(q.table_key, r.record || {
        ...q.raw,
        status_verifikasi: status,
        catatan_verifikasi_ketua: note,
        verified_at: new Date().toISOString()
      }, ctx.year);

      showToast(`${q.record_id} diverifikasi sebagai ${status}.`, 'ok');
      rerender();
    };

    tr.querySelector('.g2-valid').onclick = (e) => decide('VALID', e.currentTarget);
    tr.querySelector('.g2-invalid').onclick = (e) => decide('TIDAK_VALID', e.currentTarget);
  });
}

function summarizeRow(sheet, r) {
  if (sheet === 'T_Capaian_Bulanan') return `[${r.modul} · Bln ${r.bulan}/${r.triwulan}] Num: ${r.numerator}, Den: ${r.denominator} → Capaian: ${r.nilai_capaian} (${r.status_target})`;
  if (sheet === 'T_Risiko_MFK_K3_MR') return `[${r.modul}] ${r.deskripsi_risiko} (Skor: ${r.skor_total} / ${r.grading})`;
  if (sheet === 'T_ICRA_PPI') return `[ICRA ${r.jenis_icra}] ${r.judul_atau_proyek} (${r.kelas_kewaspadaan ? 'Kelas ' + r.kelas_kewaspadaan : 'Skor ' + r.skor_total})`;
  if (sheet === 'T_Audit_Internal_PPI') return `[${r.modul} ${r.periode_tw}] ${r.unit_klaster_sasaran} — ${r.kategori_temuan}: ${r.kondisi_fakta}`;
  if (sheet === 'T_SKM_Rekap') return `[SKM ${r.periode}] ${r.klaster_layanan} — IKM: ${r.nilai_ikm} (Mutu ${r.mutu_pelayanan})`;
  if (sheet === 'T_KP_Program') return `[${r.komponen} ${r.periode_tw}] ${r.judul_item || r.kode_item_csv} — ${r.status_implementasi || r.skor_atau_jumlah}`;
  if (sheet === 'T_Analisis_RTL_TL') return `[RTL ${r.source_modul}] ${r.masalah_ringkas} → TL: ${r.status_tl}`;
  return JSON.stringify(r).slice(0, 100);
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
