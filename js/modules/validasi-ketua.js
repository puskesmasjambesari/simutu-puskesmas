import { apiClient } from '../core/api-client.js';
import { showToast } from '../core/store.js';

let activeTab = 'validasi-indikator';

export default {
  id: 'validasi-ketua',
  async mount(container, ctx) {
    container.innerHTML = `
      <div class="module-sticky-toolbar">
        <div>
          <h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Gerbang Validasi &amp; Verifikasi Ketua Tim Mutu</h2>
          <small style="color:var(--text-muted)">Kendali mutu penetapan indikator awal dan verifikasi setiap entry/edit capaian (${ctx.year})</small>
        </div>
        <div style="display:flex;gap:8px">
          <button id="vk-tab-1" class="btn btn-primary btn-sm">Gerbang 1: Validasi Indikator</button>
          <button id="vk-tab-2" class="btn btn-outline btn-sm">Gerbang 2: Verifikasi Capaian &amp; Laporan</button>
        </div>
      </div>
      <div id="vk-stage"><div class="card">Memuat antrean validasi &amp; verifikasi...</div></div>
    `;

    const switchTab = async (tab) => {
      activeTab = tab;
      document.getElementById('vk-tab-1').className = `btn btn-sm ${tab === 'validasi-indikator' ? 'btn-primary' : 'btn-outline'}`;
      document.getElementById('vk-tab-2').className = `btn btn-sm ${tab === 'verifikasi-capaian' ? 'btn-primary' : 'btn-outline'}`;
      if (tab === 'validasi-indikator') await renderGate1Indicators(ctx);
      else await renderGate2Entries(ctx);
    };

    document.getElementById('vk-tab-1').onclick = () => switchTab('validasi-indikator');
    document.getElementById('vk-tab-2').onclick = () => switchTab('verifikasi-capaian');
    await switchTab(activeTab);
  }
};

/* ==================== GERBANG 1: VALIDASI INDIKATOR AWAL ==================== */
async function renderGate1Indicators(ctx) {
  const stage = document.getElementById('vk-stage');
  stage.innerHTML = '<div class="card">Memuat daftar indikator memerlukan validasi...</div>';

  const res = await apiClient.getModul('penetapan', ctx.year, 'all', true);
  if (!res.ok) {
    stage.innerHTML = `<div class="card"><div class="alert alert-danger">${res.error}</div></div>`;
    return;
  }

  const list = (res.rows || []).filter(p => p.perlu_validasi === 'YA');
  if (!list.length) {
    stage.innerHTML = `<div class="card"><p style="margin:0;color:var(--text-muted)">Belum ada indikator dengan opsi <b>Perlu Validasi = YA</b> pada tahun ${ctx.year}.</p></div>`;
    return;
  }

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>Daftar Indikator Wajib Validasi Ketua Tim Mutu (${list.length} item)</h3>
        <span class="badge badge-info">Kriteria 5.1.3 KMK 165/2023</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Modul / Klaster</th>
              <th>Indikator &amp; Alasan Validasi</th>
              <th>Status</th>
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
                  <small style="color:var(--text-muted)">Target: ${p.operator_target} ${p.target_nilai}${p.satuan} · ${escapeHtml(p.alasan_validasi || '-')}</small>
                </td>
                <td>
                  <span class="badge ${p.status_validasi_awal === 'VALID_AKTIF' ? 'badge-ok' : p.status_validasi_awal === 'DITOLAK_REVISI' ? 'badge-danger' : 'badge-warn'}">
                    ${p.status_validasi_awal}
                  </span>
                </td>
                <td>
                  <input type="number" class="g1-pct" min="0" max="100" step="0.1" style="width:82px;margin-bottom:4px" placeholder="% cocok" value="${p.nilai_kesesuaian_validasi || 100}" ${ctx.isReadOnly ? 'disabled' : ''} />
                  <textarea class="g1-note" rows="2" placeholder="Catatan validasi / alasan perbaikan..." ${ctx.isReadOnly ? 'disabled' : ''}>${escapeHtml(p.catatan_validasi_ketua || '')}</textarea>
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
    const sendDecision = async (status) => {
      const pct = tr.querySelector('.g1-pct').value;
      const note = tr.querySelector('.g1-note').value.trim();
      if (status === 'DITOLAK_REVISI' && note.length < 10) {
        return showToast('Isi catatan perbaikan minimal 10 karakter saat menolak validasi.', 'warn');
      }
      const r = await apiClient.validateIndicator({
        year: ctx.year,
        id_penetapan: item.id_penetapan,
        status_validasi_awal: status,
        nilai_kesesuaian_validasi: pct,
        catatan_ketua: note
      });
      if (!r.ok) return showToast(r.error || 'Gagal menyimpan validasi.', 'err');
      showToast(`Indikator ${item.judul_indikator} disetel: ${status}.`, 'ok');
      renderGate1Indicators(ctx);
    };
    tr.querySelector('.g1-approve').onclick = () => sendDecision('VALID_AKTIF');
    tr.querySelector('.g1-reject').onclick = () => sendDecision('DITOLAK_REVISI');
  });
}

/* ==================== GERBANG 2: VERIFIKASI ENTRY/EDIT CAPAIAN & LAPORAN ==================== */
async function renderGate2Entries(ctx) {
  const stage = document.getElementById('vk-stage');
  stage.innerHTML = '<div class="card">Memuat kotak masuk verifikasi capaian lintas modul...</div>';

  const targets = [
    { res: 'capaian', sheet: 'T_Capaian_Bulanan', pk: 'id_capaian', label: 'Capaian Indikator' },
    { res: 'risiko', sheet: 'T_Risiko_MFK_K3_MR', pk: 'id_risiko', label: 'Risiko HVA/HRA/MR' },
    { res: 'icra', sheet: 'T_ICRA_PPI', pk: 'id_icra', label: 'ICRA PPI' },
    { res: 'audit', sheet: 'T_Audit_Internal_PPI', pk: 'id_audit', label: 'Audit Internal/PPI' },
    { res: 'skm', sheet: 'T_SKM_Rekap', pk: 'id_skm', label: 'SKM 9 Unsur' },
    { res: 'kp_program', sheet: 'T_KP_Program', pk: 'id_kp_prog', label: 'Program KP / Agregat' },
    { res: 'rtl', sheet: 'T_Analisis_RTL_TL', pk: 'id_rtl', label: 'Analisis & RTL/TL' }
  ];

  const allResponses = await Promise.all(targets.map(t => apiClient.getModul(t.res, ctx.year, 'all', true)));
  const queue = [];

  allResponses.forEach((resp, idx) => {
    const meta = targets[idx];
    if (!resp.ok) return;
    (resp.rows || []).forEach(row => {
      queue.push({
        sheet_target: meta.sheet,
        label_modul: meta.label,
        record_id: row[meta.pk],
        ringkasan: summarizeRow(meta.sheet, row),
        status: row.status_verifikasi || 'MENUNGGU_VERIFIKASI',
        revisi_ke: row.revisi_ke || 0,
        catatan: row.catatan_verifikasi_ketua || '',
        updated_by: row.updated_by || '-',
        updated_at: String(row.updated_at || '').slice(0, 16).replace('T', ' ')
      });
    });
  });

  // Urutkan yang MENUNGGU_VERIFIKASI & TIDAK_VALID paling atas
  const order = { MENUNGGU_VERIFIKASI: 0, TIDAK_VALID: 1, VALID: 2 };
  queue.sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9));

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>Kotak Masuk Verifikasi Capaian &amp; Laporan (${queue.filter(q => q.status === 'MENUNGGU_VERIFIKASI').length} Menunggu)</h3>
      </div>
      ${queue.length === 0 ? '<p style="margin:0;color:var(--text-muted)">Belum ada data entry capaian pada tahun berjalan.</p>' : `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Modul &amp; ID</th>
                <th>Ringkasan Data</th>
                <th>Penginput / Revisi</th>
                <th>Status</th>
                <th>Masukan Ketua Tim Mutu (Wajib bila Tidak Valid)</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${queue.map((q, i) => `
                <tr data-i="${i}">
                  <td>
                    <span class="badge badge-info">${q.label_modul}</span><br/>
                    <small>${q.record_id}</small>
                  </td>
                  <td>${escapeHtml(q.ringkasan)}</td>
                  <td>${escapeHtml(q.updated_by)}<br/><small>${q.updated_at} · Rev-${q.revisi_ke}</small></td>
                  <td>
                    <span class="badge ${q.status === 'VALID' ? 'badge-ok' : q.status === 'TIDAK_VALID' ? 'badge-danger' : 'badge-warn'}">${q.status}</span>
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

  stage.querySelectorAll('tbody tr').forEach(tr => {
    const q = queue[Number(tr.dataset.i)];
    const decide = async (status) => {
      const note = tr.querySelector('.g2-note').value.trim();
      if (status === 'TIDAK_VALID' && note.length < 10) {
        return showToast('Wajib isi masukan perbaikan minimal 10 karakter untuk status TIDAK_VALID.', 'warn');
      }
      const r = await apiClient.verifyEntry({
        year: ctx.year,
        sheet_target: q.sheet_target,
        record_id: q.record_id,
        status_verifikasi: status,
        catatan_ketua: note
      });
      if (!r.ok) return showToast(r.error || 'Gagal menyimpan verifikasi.', 'err');
      showToast(`Record ${q.record_id} diverifikasi sebagai ${status}.`, 'ok');
      renderGate2Entries(ctx);
    };
    tr.querySelector('.g2-valid').onclick = () => decide('VALID');
    tr.querySelector('.g2-invalid').onclick = () => decide('TIDAK_VALID');
  });
}

function summarizeRow(sheet, r) {
  if (sheet === 'T_Capaian_Bulanan') return `[${r.modul} · Bln ${r.bulan}/${r.triwulan}] Num: ${r.numerator}, Den: ${r.denominator} → Capaian: ${r.nilai_capaian} (${r.status_target})`;
  if (sheet === 'T_Risiko_MFK_K3_MR') return `[${r.modul}] ${r.deskripsi_risiko} (Skor: ${r.skor_total} / ${r.grading})`;
  if (sheet === 'T_ICRA_PPI') return `[ICRA ${r.jenis_icra}] ${r.judul_atau_proyek} (${r.kelas_kewaspadaan ? 'Kelas ' + r.kelas_kewaspadaan : 'Skor ' + r.skor_total})`;
  if (sheet === 'T_Audit_Internal_PPI') return `[${r.modul} ${r.periode_tw}] ${r.unit_klaster_sasaran} — ${r.kategori_temuan}: ${r.kondisi_fakta}`;
  if (sheet === 'T_SKM_Rekap') return `[SKM ${r.periode}] ${r.klaster_layanan} — IKM: ${r.nilai_ikm} (Mutu ${r.mutu_pelayanan}, n=${r.jumlah_responden})`;
  if (sheet === 'T_KP_Program') return `[${r.komponen} ${r.periode_tw}] Skor/Jml: ${r.skor_atau_jumlah} (${r.status_implementasi})`;
  if (sheet === 'T_Analisis_RTL_TL') return `[RTL ${r.source_modul}] ${r.masalah_ringkas} → Status TL: ${r.status_tl}`;
  return JSON.stringify(r).slice(0, 100);
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}
