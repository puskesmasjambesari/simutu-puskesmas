import { apiClient } from '../core/api-client.js';
import { snapshotCache } from '../core/snapshot-cache.js';
import { calcEngine } from '../core/calc-engine.js';
import { showToast } from '../core/store.js';
import { openRtlDrawer } from '../components/rtl-drawer.js';

// Fallback 7 Standar & 7 Langkah lengkap (Permenkes 11/2017) bila CSV belum memuat penuh
const DEFAULT_7_STANDAR = [
  { kode_item: 'KP-S1', uraian_parameter: 'Standar 1 — Hak Pasien dan Keluarga dalam Pelayanan Kesehatan' },
  { kode_item: 'KP-S2', uraian_parameter: 'Standar 2 — Mendidik Pasien dan Keluarga tentang Peran Keselamatan Pasien' },
  { kode_item: 'KP-S3', uraian_parameter: 'Standar 3 — Keselamatan Pasien dalam Kesinambungan Pelayanan & Rujukan' },
  { kode_item: 'KP-S4', uraian_parameter: 'Standar 4 — Penggunaan Metode Peningkatan Kinerja untuk Evaluasi & Program KP' },
  { kode_item: 'KP-S5', uraian_parameter: 'Standar 5 — Peran Kepemimpinan dalam Meningkatkan Keselamatan Pasien' },
  { kode_item: 'KP-S6', uraian_parameter: 'Standar 6 — Mendidik Staf tentang Keselamatan Pasien' },
  { kode_item: 'KP-S7', uraian_parameter: 'Standar 7 — Komunikasi sebagai Kunci bagi Staf untuk Mencapai Keselamatan Pasien' }
];

const DEFAULT_7_LANGKAH = [
  { kode_item: 'KP-L1', uraian_parameter: 'Langkah 1 — Bangun Kesadaran akan Nilai Keselamatan Pasien (Just Culture)' },
  { kode_item: 'KP-L2', uraian_parameter: 'Langkah 2 — Pimpin dan Dukung Staf dalam Penerapan Keselamatan Pasien' },
  { kode_item: 'KP-L3', uraian_parameter: 'Langkah 3 — Integrasikan Aktivitas Pengelolaan Risiko Klinis & Profil Risiko' },
  { kode_item: 'KP-L4', uraian_parameter: 'Langkah 4 — Kembangkan Sistem Pelaporan IKP Internal & Eksternal' },
  { kode_item: 'KP-L5', uraian_parameter: 'Langkah 5 — Libatkan dan Berkomunikasi dengan Pasien & Keluarga (Open Disclosure)' },
  { kode_item: 'KP-L6', uraian_parameter: 'Langkah 6 — Belajar dan Berbagi Pengalaman tentang Keselamatan Pasien (RCA/Investigasi)' },
  { kode_item: 'KP-L7', uraian_parameter: 'Langkah 7 — Cegah Cedera melalui Implementasi Sistem Keselamatan Pasien' }
];

const BUDAYA_DIMENSI = [
  'Kerja sama dalam unit', 'Harapan & tindakan pimpinan', 'Pembelajaran organisasi',
  'Dukungan manajemen KP', 'Persepsi keseluruhan KP', 'Umpan balik komunikasi kesalahan',
  'Keterbukaan komunikasi', 'Frekuensi pelaporan insiden', 'Kerja sama lintas klaster/unit',
  'Kecukupan staf', 'Serah terima & transisi', 'Respons non-punitif terhadap kesalahan'
];

let kpTab = '7_STANDAR'; // '7_STANDAR' | '7_LANGKAH' | 'REKAP_BUDAYA' | 'REKAP_IKP'
let kpPeriode = 'TW1';

export default {
  id: 'mod-kp-program',
  async mount(container, ctx) {
    kpPeriode = ['TW1', 'TW2', 'TW3', 'TW4', 'TAHUNAN'].includes(ctx.period) ? ctx.period : 'TW1';

    container.innerHTML = `
      <div class="module-sticky-toolbar">
        <div>
          <h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Rekapitulasi &amp; Evaluasi Keselamatan Pasien (${ctx.year})</h2>
          <small style="color:var(--text-muted)">7 Standar · 7 Langkah · Rekap Survei Budaya Mutu · Rekap Laporan IKP (Naratif, RTL, TL &amp; AI)</small>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          <select id="kp-periode-sel" class="select-compact" style="color:var(--text-main);background:#fff;border-color:var(--border-color)">
            <option value="TW1">Triwulan I (TW1)</option>
            <option value="TW2">Triwulan II (TW2)</option>
            <option value="TW3">Triwulan III (TW3)</option>
            <option value="TW4">Triwulan IV (TW4)</option>
            <option value="TAHUNAN">Tahunan</option>
          </select>
          <a href="#/indikator?modul=SKP" class="btn btn-outline btn-xs">→ 6 SKP</a>
          <button id="kp-sync" class="btn btn-outline btn-xs">↻ Sinkron</button>
        </div>
      </div>

      <div style="display:flex;gap:6px;margin-bottom:14px;flex-wrap:wrap">
        <button id="kpt-std" class="btn btn-primary btn-sm">1. Evaluasi 7 Standar KP</button>
        <button id="kpt-lgk" class="btn btn-outline btn-sm">2. Evaluasi 7 Langkah KP</button>
        <button id="kpt-bdy" class="btn btn-outline btn-sm">3. Rekap Survei Budaya Mutu</button>
        <button id="kpt-ikp" class="btn btn-outline btn-sm">4. Rekap Laporan IKP</button>
      </div>

      <div id="kp-stage"></div>
    `;

    document.getElementById('kp-periode-sel').value = kpPeriode;
    await snapshotCache.load(ctx.year, false);

    const rerender = () => renderActiveTab(ctx, rerender);

    document.getElementById('kp-periode-sel').onchange = (e) => { kpPeriode = e.target.value; rerender(); };
    document.getElementById('kpt-std').onclick = () => { kpTab = '7_STANDAR'; rerender(); };
    document.getElementById('kpt-lgk').onclick = () => { kpTab = '7_LANGKAH'; rerender(); };
    document.getElementById('kpt-bdy').onclick = () => { kpTab = 'REKAP_BUDAYA'; rerender(); };
    document.getElementById('kpt-ikp').onclick = () => { kpTab = 'REKAP_IKP'; rerender(); };
    document.getElementById('kp-sync').onclick = async () => {
      await snapshotCache.load(ctx.year, true);
      rerender();
      showToast('Data Keselamatan Pasien disinkronkan.', 'ok', 1500);
    };

    rerender();
  }
};

function renderActiveTab(ctx, rerender) {
  document.getElementById('kpt-std').className = `btn btn-sm ${kpTab === '7_STANDAR' ? 'btn-primary' : 'btn-outline'}`;
  document.getElementById('kpt-lgk').className = `btn btn-sm ${kpTab === '7_LANGKAH' ? 'btn-primary' : 'btn-outline'}`;
  document.getElementById('kpt-bdy').className = `btn btn-sm ${kpTab === 'REKAP_BUDAYA' ? 'btn-primary' : 'btn-outline'}`;
  document.getElementById('kpt-ikp').className = `btn btn-sm ${kpTab === 'REKAP_IKP' ? 'btn-primary' : 'btn-outline'}`;

  if (kpTab === '7_STANDAR' || kpTab === '7_LANGKAH') {
    renderChecklist7Tab(ctx, kpTab, rerender);
  } else if (kpTab === 'REKAP_BUDAYA') {
    renderRekapBudayaTab(ctx, rerender);
  } else {
    renderRekapIkpTab(ctx, rerender);
  }
}

/* ==================== TAB 1 & 2: 7 STANDAR & 7 LANGKAH KP (NARATIF + RTL + TL + AI + BATCH) ==================== */
function renderChecklist7Tab(ctx, komponen, rerender) {
  const stage = document.getElementById('kp-stage');
  const isStandar = komponen === '7_STANDAR';
  const csvKey = isStandar ? 'KP_7STANDAR' : 'KP_7LANGKAH';
  const csvItems = (ctx.csvData.auditSkmKp || []).filter(r => r.modul === csvKey);
  const items = csvItems.length >= 7 ? csvItems.slice(0, 7) : (isStandar ? DEFAULT_7_STANDAR : DEFAULT_7_LANGKAH);

  const allKp = snapshotCache.getTable('kp_program', ctx.year);
  const dis = ctx.isReadOnly;

  const currentStatuses = items.map(it => {
    const found = allKp.find(r => r.komponen === komponen && r.kode_item_csv === it.kode_item && r.periode_tw === kpPeriode);
    return found?.status_implementasi || 'SEBAGIAN';
  });
  const scorePct = calcEngine.calcAuditScore(currentStatuses);

  stage.innerHTML = `
    <div class="card">
      <div class="card-header" style="flex-wrap:wrap">
        <div>
          <h3>${isStandar ? 'Evaluasi 7 Standar Keselamatan Pasien' : 'Evaluasi 7 Langkah Menuju Keselamatan Pasien'} — ${kpPeriode} (${ctx.year})</h3>
          <small style="color:var(--text-muted)">Isi hasil evaluasi naratif, RTL &amp; TL per item (klik ⤢ di pojok textarea untuk layar lebar)</small>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <span class="badge ${scorePct >= 80 ? 'badge-ok' : 'badge-warn'}">Skor Implementasi: ${scorePct}%</span>
          <button id="kp-batch-save" class="btn btn-primary btn-sm" ${dis ? 'disabled' : ''}>⚡ Simpan Semua 7 Item (Batch 1× Klik)</button>
        </div>
      </div>

      <div class="form-stack">
        ${items.map((it, idx) => {
          const found = allKp.find(r => r.komponen === komponen && r.kode_item_csv === it.kode_item && r.periode_tw === kpPeriode);
          const statusImp = found?.status_implementasi || 'SEBAGIAN';
          const statusTl = found?.status_tl || 'OPEN';
          return `
            <div class="card kp-item-card" data-idx="${idx}" data-kode="${it.kode_item}" style="margin:0;border-left:4px solid ${statusImp === 'YA' ? '#15803d' : statusImp === 'TIDAK' ? '#b91c1c' : '#d97706'}">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:8px">
                <div>
                  <span class="badge badge-skp">${it.kode_item}</span>
                  ${found ? renderVerifBadge(found.status_verifikasi) : '<span class="badge badge-dark">Belum Disimpan</span>'}
                  <strong style="display:block;margin-top:4px">${idx + 1}. ${escapeHtml(it.uraian_parameter)}</strong>
                </div>
                <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">
                  <select class="kp-status-imp" style="padding:5px 8px;border:1px solid var(--border-color);border-radius:6px;font-size:12.5px" ${dis ? 'disabled' : ''}>
                    <option value="YA" ${statusImp === 'YA' ? 'selected' : ''}>YA (Terpenuhi Penuh · 10)</option>
                    <option value="SEBAGIAN" ${statusImp === 'SEBAGIAN' ? 'selected' : ''}>SEBAGIAN (5)</option>
                    <option value="TIDAK" ${statusImp === 'TIDAK' ? 'selected' : ''}>TIDAK (0)</option>
                  </select>
                  <select class="kp-status-tl" style="padding:5px 8px;border:1px solid var(--border-color);border-radius:6px;font-size:12.5px" ${dis ? 'disabled' : ''}>
                    ${['OPEN', 'IN_PROGRESS', 'CLOSED'].map(st => `<option value="${st}" ${statusTl === st ? 'selected' : ''}>TL: ${st}</option>`).join('')}
                  </select>
                  <button type="button" class="btn btn-accent btn-xs btn-kp-ai" ${dis ? 'disabled' : ''}>✨ Susun AI</button>
                  <button type="button" class="btn btn-primary btn-xs btn-kp-one" ${dis ? 'disabled' : ''}>💾 Simpan</button>
                  <button type="button" class="btn btn-outline-danger btn-xs btn-kp-rtl">+ Matriks RTL/RTM</button>
                </div>
              </div>

              ${found?.status_verifikasi === 'TIDAK_VALID' ? `
                <div class="alert alert-danger" style="margin-bottom:8px;padding:6px 8px;font-size:12px">
                  <strong>Masukan Revisi Ketua Mutu:</strong> ${escapeHtml(found.catatan_verifikasi_ketua || '-')}
                </div>
              ` : ''}

              <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px">
                <div class="form-group">
                  <label>Hasil Evaluasi Naratif (${kpPeriode})</label>
                  <textarea class="kp-eval" rows="2" placeholder="Uraikan hasil evaluasi implementasi di Puskesmas..." ${dis ? 'disabled' : ''}>${escapeHtml(found?.hasil_evaluasi_naratif || '')}</textarea>
                </div>
                <div class="form-group">
                  <label>Rencana Tindak Lanjut (RTL)</label>
                  <textarea class="kp-rtl" rows="2" placeholder="Rencana perbaikan / penguatan standar..." ${dis ? 'disabled' : ''}>${escapeHtml(found?.rencana_tl || '')}</textarea>
                </div>
                <div class="form-group">
                  <label>Realisasi Tindak Lanjut (TL)</label>
                  <textarea class="kp-tl" rows="2" placeholder="Realisasi pelaksanaan &amp; bukti tindak lanjut..." ${dis ? 'disabled' : ''}>${escapeHtml(found?.realisasi_tl || '')}</textarea>
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  const buildRecordFromCard = (card) => {
    const idx = Number(card.dataset.idx);
    const it = items[idx];
    const stImp = card.querySelector('.kp-status-imp').value;
    const pts = stImp === 'YA' ? 10 : stImp === 'SEBAGIAN' ? 5 : 0;
    return {
      id_kp_prog: `KP-${ctx.year}-${kpPeriode}-${it.kode_item}`,
      komponen,
      periode_tw: kpPeriode,
      kode_item_csv: it.kode_item,
      judul_item: it.uraian_parameter,
      skor_atau_jumlah: pts,
      status_implementasi: stImp,
      hasil_evaluasi_naratif: card.querySelector('.kp-eval').value.trim(),
      rencana_tl: card.querySelector('.kp-rtl').value.trim(),
      realisasi_tl: card.querySelector('.kp-tl').value.trim(),
      status_tl: card.querySelector('.kp-status-tl').value
    };
  };

  // Simpan Batch 7 Item Sekaligus (1× Request GAS)
  document.getElementById('kp-batch-save').onclick = async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true; btn.textContent = 'Menyimpan 7 item...';
    const records = Array.from(stage.querySelectorAll('.kp-item-card')).map(buildRecordFromCard);
    const r = await apiClient.saveBatch('kp_program', records, ctx.year);
    btn.disabled = false; btn.textContent = '⚡ Simpan Semua 7 Item (Batch 1× Klik)';
    if (!r.ok) return showToast(r.error || 'Gagal menyimpan batch.', 'err');
    snapshotCache.patchMany('kp_program', r.records || records, ctx.year);
    showToast(`7 item ${komponen.replace('_', ' ')} (${kpPeriode}) tersimpan instan.`, 'ok');
    rerender();
  };

  stage.querySelectorAll('.kp-item-card').forEach(card => {
    const idx = Number(card.dataset.idx);
    const it = items[idx];

    // Bantuan AI mengisi Evaluasi Naratif + RTL + TL sekaligus
    card.querySelector('.btn-kp-ai').onclick = async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true; btn.textContent = 'AI...';
      const r = await apiClient.generateAI({
        task_type: 'kp_eval',
        context_data: {
          komponen, periode: kpPeriode, item: it.uraian_parameter,
          status_implementasi: card.querySelector('.kp-status-imp').value,
          catatan_awal: card.querySelector('.kp-eval').value.trim()
        }
      });
      btn.disabled = false; btn.textContent = '✨ Susun AI';
      if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
      if (r.data?.hasil_evaluasi_naratif) card.querySelector('.kp-eval').value = r.data.hasil_evaluasi_naratif;
      if (r.data?.rencana_tl) card.querySelector('.kp-rtl').value = r.data.rencana_tl;
      if (r.data?.realisasi_tl) card.querySelector('.kp-tl').value = r.data.realisasi_tl;
      showToast(`Evaluasi, RTL & TL ${it.kode_item} diisi oleh AI (${r.provider}).`, 'ok', 2000);
    };

    // Simpan Satuan
    card.querySelector('.btn-kp-one').onclick = async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true; btn.textContent = '...';
      const rec = buildRecordFromCard(card);
      const r = await apiClient.saveModul('kp_program', rec, ctx.year);
      btn.disabled = false; btn.textContent = '💾 Simpan';
      if (!r.ok) return showToast(r.error || 'Gagal menyimpan.', 'err');
      snapshotCache.patchRecord('kp_program', r.record, ctx.year);
      showToast(`${it.kode_item} tersimpan instan.`, 'ok', 1800);
      rerender();
    };

    // Kirim ke Matriks RTL/RTM Terpadu
    card.querySelector('.btn-kp-rtl').onclick = () => {
      openRtlDrawer({
        source_modul: komponen,
        source_ref_id: `KP-${ctx.year}-${kpPeriode}-${it.kode_item}`,
        kode_klaster_ilp: 'K1',
        periode_asal: kpPeriode,
        masalah_ringkas: `[${it.kode_item}] ${it.uraian_parameter} — Status: ${card.querySelector('.kp-status-imp').value}. ${card.querySelector('.kp-eval').value.trim()}`,
        kode_ep: '5.4.2.a'
      });
    };
  });
}

/* ==================== TAB 3: REKAP HASIL SURVEI BUDAYA MUTU / KP (TIM MUTU) ==================== */
function renderRekapBudayaTab(ctx, rerender) {
  const stage = document.getElementById('kp-stage');
  const allKp = snapshotCache.getTable('kp_program', ctx.year);
  const history = allKp.filter(r => r.komponen === 'REKAP_BUDAYA' || r.komponen === 'AGREGAT_BUDAYA');
  const current = history.find(r => r.periode_tw === kpPeriode) || null;
  let meta = { jumlah_responden: 40, dimensi_skor: BUDAYA_DIMENSI.map(() => 80), dimensi_terlemah: '', dimensi_terkuat: '' };
  if (current?.ringkasan_anonim_json) {
    try { meta = { ...meta, ...JSON.parse(current.ringkasan_anonim_json) }; } catch (_) {}
  }
  const dis = ctx.isReadOnly;

  stage.innerHTML = `
    <div class="card">
      <div class="card-header" style="flex-wrap:wrap">
        <div>
          <h3>Rekapitulasi Hasil Survei Budaya Mutu &amp; Keselamatan Pasien — ${kpPeriode} (${ctx.year})</h3>
          <small style="color:var(--text-muted)">Diinput oleh Tim Mutu/KP berdasarkan hasil rekap kuesioner staf · Lengkap Evaluasi Naratif, RTL &amp; TL</small>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <span id="bdy-avg-badge" class="badge badge-info">Skor Positif: -</span>
          <button type="button" id="btn-bdy-ai" class="btn btn-accent btn-sm" ${dis ? 'disabled' : ''}>✨ Susun Evaluasi, RTL &amp; TL (AI)</button>
        </div>
      </div>

      ${current?.status_verifikasi === 'TIDAK_VALID' ? `
        <div class="alert alert-danger" style="margin-bottom:12px">
          <strong>Masukan Revisi Ketua Mutu:</strong> ${escapeHtml(current.catatan_verifikasi_ketua || '-')}
        </div>
      ` : ''}

      <form id="form-rekap-budaya" class="form-stack">
        <div class="form-grid-2">
          <div class="form-group">
            <label>Jumlah Responden Staf (n)</label>
            <input type="number" id="bdy-n" name="jumlah_responden" min="1" value="${meta.jumlah_responden || 40}" required ${dis ? 'disabled' : ''} />
          </div>
          <div class="form-group">
            <label>Status Tindak Lanjut &amp; Tautan Bukti Rekap Drive</label>
            <div style="display:flex;gap:6px">
              <select name="status_tl" style="width:140px" ${dis ? 'disabled' : ''}>
                ${['OPEN', 'IN_PROGRESS', 'CLOSED'].map(st => `<option value="${st}" ${(current?.status_tl || 'OPEN') === st ? 'selected' : ''}>${st}</option>`).join('')}
              </select>
              <input type="url" name="bukti_drive_ref" value="${escapeHtml(current?.bukti_drive_ref || '')}" placeholder="URL bukti rekap Drive (opsional)" style="flex:1" ${dis ? 'disabled' : ''} />
            </div>
          </div>
        </div>

        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:8px;background:var(--bg-muted);padding:12px;border-radius:8px">
          ${BUDAYA_DIMENSI.map((dim, i) => `
            <div class="form-group">
              <label style="font-size:12px">D${i + 1}. ${dim} (%)</label>
              <input type="number" class="bdy-dim" min="0" max="100" step="0.1" value="${meta.dimensi_skor?.[i] ?? 80}" required ${dis ? 'disabled' : ''} />
            </div>
          `).join('')}
        </div>

        <div id="bdy-highlight-box" class="alert alert-info"></div>

        <div class="form-group">
          <label>Hasil Evaluasi Naratif Survei Budaya Mutu (${kpPeriode})</label>
          <textarea id="bdy-eval" name="hasil_evaluasi_naratif" rows="3" required placeholder="Uraikan capaian budaya keselamatan, dimensi kuat, dan area perbaikan..." ${dis ? 'disabled' : ''}>${escapeHtml(current?.hasil_evaluasi_naratif || '')}</textarea>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label>Rencana Tindak Lanjut (RTL)</label>
            <textarea id="bdy-rtl" name="rencana_tl" rows="3" required ${dis ? 'disabled' : ''}>${escapeHtml(current?.rencana_tl || '')}</textarea>
          </div>
          <div class="form-group">
            <label>Realisasi Tindak Lanjut (TL)</label>
            <textarea id="bdy-tl" name="realisasi_tl" rows="3" ${dis ? 'disabled' : ''}>${escapeHtml(current?.realisasi_tl || '')}</textarea>
          </div>
        </div>

        <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">
          <button type="button" id="btn-bdy-to-rtm" class="btn btn-outline-danger btn-sm">+ Kirim ke Matriks RTL/RTM</button>
          <button type="submit" class="btn btn-primary btn-sm" ${dis ? 'disabled' : ''}>💾 Simpan Rekap Survei Budaya Mutu</button>
        </div>
      </form>
    </div>

    <div class="card">
      <div class="card-header"><h3>Riwayat Rekap Survei Budaya Mutu (${history.length} Periode)</h3></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Periode</th><th>Skor Positif (%)</th><th>Evaluasi Naratif</th><th>RTL &amp; TL</th><th>Status / Verifikasi</th></tr></thead>
          <tbody>
            ${history.length === 0 ? '<tr><td colspan="5" style="color:var(--text-muted)">Belum ada rekap survei budaya tersimpan.</td></tr>' :
              history.map(h => `
                <tr>
                  <td><b>${h.periode_tw}</b></td>
                  <td><b>${h.skor_atau_jumlah}%</b></td>
                  <td><small>${escapeHtml(h.hasil_evaluasi_naratif || '-')}</small></td>
                  <td><small><b>RTL:</b> ${escapeHtml(h.rencana_tl || '-')}<br/><b>TL:</b> ${escapeHtml(h.realisasi_tl || '-')}</small></td>
                  <td><span class="badge badge-warn">${h.status_tl || 'OPEN'}</span><br/>${renderVerifBadge(h.status_verifikasi)}</td>
                </tr>
              `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const calcBudaya = () => {
    const scores = Array.from(stage.querySelectorAll('.bdy-dim')).map(el => Number(el.value || 0));
    const avg = Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100;
    const ranked = scores.map((v, i) => ({ nama: `D${i + 1} (${BUDAYA_DIMENSI[i]})`, skor: v })).sort((a, b) => a.skor - b.skor);
    const low3 = ranked.slice(0, 3);
    const high1 = ranked[ranked.length - 1];
    const badge = document.getElementById('bdy-avg-badge');
    badge.className = `badge ${avg >= 75 ? 'badge-ok' : avg >= 60 ? 'badge-warn' : 'badge-danger'}`;
    badge.textContent = `Rata-rata Positif: ${avg}%`;
    document.getElementById('bdy-highlight-box').innerHTML =
      `<strong>Dimensi Terkuat:</strong> ${high1.nama} (${high1.skor}%) · <strong>3 Dimensi Terlemah (Prioritas RTL):</strong> ` +
      low3.map(x => `<span class="badge badge-warn" style="margin-right:4px">${x.nama}: ${x.skor}%</span>`).join('');
    return { scores, avg, low3, high1 };
  };

  stage.querySelectorAll('.bdy-dim').forEach(el => el.addEventListener('input', calcBudaya));
  const initCalc = calcBudaya();

  document.getElementById('btn-bdy-ai').onclick = async (e) => {
    const btn = e.currentTarget;
    const c = calcBudaya();
    btn.disabled = true; btn.textContent = 'AI menyusun...';
    const r = await apiClient.generateAI({
      task_type: 'kp_eval',
      context_data: {
        komponen: 'REKAP_SURVEI_BUDAYA_MUTU_KP',
        periode: kpPeriode,
        jumlah_responden: Number(document.getElementById('bdy-n').value || 0),
        rata_rata_positif_persen: c.avg,
        dimensi_terkuat: c.high1,
        tiga_dimensi_terlemah: c.low3
      }
    });
    btn.disabled = false; btn.textContent = '✨ Susun Evaluasi, RTL & TL (AI)';
    if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
    if (r.data?.hasil_evaluasi_naratif) document.getElementById('bdy-eval').value = r.data.hasil_evaluasi_naratif;
    if (r.data?.rencana_tl) document.getElementById('bdy-rtl').value = r.data.rencana_tl;
    if (r.data?.realisasi_tl) document.getElementById('bdy-tl').value = r.data.realisasi_tl;
    showToast(`Evaluasi, RTL & TL Budaya Mutu diisi AI (${r.provider}).`, 'ok');
  };

  document.getElementById('btn-bdy-to-rtm').onclick = () => {
    const c = calcBudaya();
    openRtlDrawer({
      source_modul: 'BUDAYA_KP',
      source_ref_id: `KP-BDY-${ctx.year}-${kpPeriode}`,
      kode_klaster_ilp: 'K1',
      periode_asal: kpPeriode,
      masalah_ringkas: `Rekap Survei Budaya Mutu ${kpPeriode} (Skor ${c.avg}%): 3 dimensi terlemah ${c.low3.map(x => `${x.nama} ${x.skor}%`).join(', ')}.`,
      context_angka: { rata_rata_positif: c.avg, terlemah: c.low3 },
      kode_ep: '5.4.2.a'
    });
  };

  document.getElementById('form-rekap-budaya').onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const c = calcBudaya();
    const rec = {
      id_kp_prog: `KP-BDY-${ctx.year}-${kpPeriode}`,
      komponen: 'REKAP_BUDAYA',
      periode_tw: kpPeriode,
      kode_item_csv: 'BUDAYA-KP',
      judul_item: `Rekap Survei Budaya Mutu & KP (${kpPeriode})`,
      skor_atau_jumlah: c.avg,
      status_implementasi: c.avg >= 75 ? 'BAIK' : c.avg >= 60 ? 'CUKUP' : 'PERLU_PERBAIKAN',
      ringkasan_anonim_json: JSON.stringify({
        jumlah_responden: Number(fd.jumlah_responden || 0),
        dimensi_skor: c.scores,
        dimensi_terlemah: c.low3,
        dimensi_terkuat: c.high1
      }),
      hasil_evaluasi_naratif: fd.hasil_evaluasi_naratif.trim(),
      rencana_tl: fd.rencana_tl.trim(),
      realisasi_tl: fd.realisasi_tl.trim(),
      status_tl: fd.status_tl,
      bukti_drive_ref: fd.bukti_drive_ref || ''
    };
    const r = await apiClient.saveModul('kp_program', rec, ctx.year);
    if (!r.ok) return showToast(r.error || 'Gagal menyimpan rekap budaya.', 'err');
    snapshotCache.patchRecord('kp_program', r.record, ctx.year);
    showToast(`Rekap Survei Budaya Mutu (${kpPeriode}) tersimpan instan.`, 'ok');
    rerender();
  };
}

/* ==================== TAB 4: REKAP LAPORAN INSIDEN KESELAMATAN PASIEN (IKP) OLEH TIM MUTU ==================== */
function renderRekapIkpTab(ctx, rerender) {
  const stage = document.getElementById('kp-stage');
  const allKp = snapshotCache.getTable('kp_program', ctx.year);
  const history = allKp.filter(r => r.komponen === 'REKAP_IKP' || r.komponen === 'AGREGAT_IKP');
  const current = history.find(r => r.periode_tw === kpPeriode) || null;
  let meta = { ktd: 0, knc: 0, ktc: 0, kpcs: 0, sentinel: 0, biru: 0, hijau: 0, kuning: 0, merah: 0, ringkasan_rca: '' };
  if (current?.ringkasan_anonim_json) {
    try { meta = { ...meta, ...JSON.parse(current.ringkasan_anonim_json) }; } catch (_) {}
  }
  const dis = ctx.isReadOnly;

  stage.innerHTML = `
    <div class="card">
      <div class="card-header" style="flex-wrap:wrap">
        <div>
          <h3>Rekapitulasi &amp; Pelaporan Insiden Keselamatan Pasien (IKP) — ${kpPeriode} (${ctx.year})</h3>
          <small style="color:var(--text-muted)">Rekapitulasi resmi Tim Mutu/KP (tanpa identitas pasien/staf) · Lengkap Evaluasi, Investigasi/RCA, RTL &amp; TL</small>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <span id="ikp-tot-badge" class="badge badge-info">Total Insiden: 0</span>
          <button type="button" id="btn-ikp-ai" class="btn btn-accent btn-sm" ${dis ? 'disabled' : ''}>✨ Susun Evaluasi, RTL &amp; TL (AI)</button>
        </div>
      </div>

      ${current?.status_verifikasi === 'TIDAK_VALID' ? `
        <div class="alert alert-danger" style="margin-bottom:12px">
          <strong>Masukan Revisi Ketua Mutu:</strong> ${escapeHtml(current.catatan_verifikasi_ketua || '-')}
        </div>
      ` : ''}

      <form id="form-rekap-ikp" class="form-stack">
        <div style="background:var(--bg-muted);padding:12px;border-radius:8px">
          <strong style="font-size:12.5px;color:var(--brand-navy);display:block;margin-bottom:8px">Jumlah Kejadian Menurut Jenis Insiden (${kpPeriode})</strong>
          <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:12px">
            <div class="form-group"><label>KPC / KPCS</label><input type="number" class="ikp-cnt" name="kpcs" min="0" value="${meta.kpcs || 0}" ${dis ? 'disabled' : ''} /></div>
            <div class="form-group"><label>KNC</label><input type="number" class="ikp-cnt" name="knc" min="0" value="${meta.knc || 0}" ${dis ? 'disabled' : ''} /></div>
            <div class="form-group"><label>KTC</label><input type="number" class="ikp-cnt" name="ktc" min="0" value="${meta.ktc || 0}" ${dis ? 'disabled' : ''} /></div>
            <div class="form-group"><label>KTD</label><input type="number" class="ikp-cnt" name="ktd" min="0" value="${meta.ktd || 0}" ${dis ? 'disabled' : ''} /></div>
            <div class="form-group"><label>SENTINEL</label><input type="number" class="ikp-cnt" name="sentinel" min="0" value="${meta.sentinel || 0}" ${dis ? 'disabled' : ''} /></div>
          </div>

          <strong style="font-size:12.5px;color:var(--brand-navy);display:block;margin-bottom:8px">Distribusi Grading Risiko Warna (Pita Risiko)</strong>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">
            <div class="form-group"><label style="color:#1d4ed8">Biru (Rendah)</label><input type="number" name="biru" min="0" value="${meta.biru || 0}" ${dis ? 'disabled' : ''} /></div>
            <div class="form-group"><label style="color:#15803d">Hijau (Moderat)</label><input type="number" name="hijau" min="0" value="${meta.hijau || 0}" ${dis ? 'disabled' : ''} /></div>
            <div class="form-group"><label style="color:#b45309">Kuning (Tinggi · RCA)</label><input type="number" name="kuning" min="0" value="${meta.kuning || 0}" ${dis ? 'disabled' : ''} /></div>
            <div class="form-group"><label style="color:#b91c1c">Merah (Ekstrem · RCA)</label><input type="number" name="merah" min="0" value="${meta.merah || 0}" ${dis ? 'disabled' : ''} /></div>
          </div>
        </div>

        <div class="form-group">
          <label>Ringkasan Investigasi Sederhana / RCA &amp; Pembelajaran Sistem (Anonim)</label>
          <textarea id="ikp-rca" name="ringkasan_rca" rows="2" placeholder="Ringkasan hasil investigasi / RCA apabila ada insiden (atau tulis Nihil Insiden)..." ${dis ? 'disabled' : ''}>${escapeHtml(meta.ringkasan_rca || '')}</textarea>
        </div>

        <div class="form-group">
          <label>Hasil Evaluasi Naratif Pelaporan IKP (${kpPeriode})</label>
          <textarea id="ikp-eval" name="hasil_evaluasi_naratif" rows="3" required placeholder="Evaluasi tren pelaporan IKP, ketepatan waktu pelaporan <=2x24 jam, dan budaya lapor..." ${dis ? 'disabled' : ''}>${escapeHtml(current?.hasil_evaluasi_naratif || '')}</textarea>
        </div>

        <div class="form-grid-2">
          <div class="form-group">
            <label>Rencana Tindak Lanjut (RTL)</label>
            <textarea id="ikp-rtl" name="rencana_tl" rows="3" required ${dis ? 'disabled' : ''}>${escapeHtml(current?.rencana_tl || '')}</textarea>
          </div>
          <div class="form-group">
            <label>Realisasi Tindak Lanjut (TL)</label>
            <textarea id="ikp-tl" name="realisasi_tl" rows="3" ${dis ? 'disabled' : ''}>${escapeHtml(current?.realisasi_tl || '')}</textarea>
          </div>
        </div>

        <div class="form-grid-2">
          <div class="form-group">
            <label>Status TL</label>
            <select name="status_tl" ${dis ? 'disabled' : ''}>
              ${['OPEN', 'IN_PROGRESS', 'CLOSED'].map(st => `<option value="${st}" ${(current?.status_tl || 'OPEN') === st ? 'selected' : ''}>${st}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Tautan Bukti Laporan / e-Report IKP (Opsional)</label>
            <input type="url" name="bukti_drive_ref" value="${escapeHtml(current?.bukti_drive_ref || '')}" placeholder="https://drive.google.com/..." ${dis ? 'disabled' : ''} />
          </div>
        </div>

        <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">
          <button type="button" id="btn-ikp-to-rtm" class="btn btn-outline-danger btn-sm">+ Kirim ke Matriks RTL/RTM</button>
          <button type="submit" class="btn btn-primary btn-sm" ${dis ? 'disabled' : ''}>💾 Simpan Rekap Laporan IKP</button>
        </div>
      </form>
    </div>

    <div class="card">
      <div class="card-header"><h3>Riwayat Rekapitulasi IKP per Periode (${history.length} Periode)</h3></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Periode</th><th>Total &amp; Rincian</th><th>Evaluasi Naratif</th><th>RTL &amp; TL</th><th>Status / Verifikasi</th></tr></thead>
          <tbody>
            ${history.length === 0 ? '<tr><td colspan="5" style="color:var(--text-muted)">Belum ada rekap IKP tersimpan.</td></tr>' :
              history.map(h => {
                let d = {};
                try { d = JSON.parse(h.ringkasan_anonim_json || '{}'); } catch (_) {}
                return `
                  <tr>
                    <td><b>${h.periode_tw}</b></td>
                    <td><b>${h.skor_atau_jumlah} kasus</b><br/><small>KPCS:${d.kpcs || 0} KNC:${d.knc || 0} KTC:${d.ktc || 0} KTD:${d.ktd || 0} Sent:${d.sentinel || 0}</small></td>
                    <td><small>${escapeHtml(h.hasil_evaluasi_naratif || '-')}</small></td>
                    <td><small><b>RTL:</b> ${escapeHtml(h.rencana_tl || '-')}<br/><b>TL:</b> ${escapeHtml(h.realisasi_tl || '-')}</small></td>
                    <td><span class="badge badge-warn">${h.status_tl || 'OPEN'}</span><br/>${renderVerifBadge(h.status_verifikasi)}</td>
                  </tr>
                `;
              }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const updateTotal = () => {
    const f = document.getElementById('form-rekap-ikp');
    const tot = ['kpcs', 'knc', 'ktc', 'ktd', 'sentinel'].reduce((s, k) => s + Number(f.querySelector(`[name="${k}"]`).value || 0), 0);
    const b = document.getElementById('ikp-tot-badge');
    b.className = `badge ${tot === 0 ? 'badge-ok' : 'badge-danger'}`;
    b.textContent = tot === 0 ? 'Nihil Insiden (0)' : `Total Insiden: ${tot} Kasus`;
    return tot;
  };
  stage.querySelectorAll('.ikp-cnt').forEach(el => el.addEventListener('input', updateTotal));
  updateTotal();

  document.getElementById('btn-ikp-ai').onclick = async (e) => {
    const btn = e.currentTarget;
    const fd = Object.fromEntries(new FormData(document.getElementById('form-rekap-ikp')).entries());
    const tot = updateTotal();
    btn.disabled = true; btn.textContent = 'AI menyusun...';
    const r = await apiClient.generateAI({
      task_type: 'kp_eval',
      context_data: {
        komponen: 'REKAP_LAPORAN_IKP_PUSKESMAS',
        periode: kpPeriode,
        total_insiden: tot,
        rincian_jenis: { kpcs: fd.kpcs, knc: fd.knc, ktc: fd.ktc, ktd: fd.ktd, sentinel: fd.sentinel },
        grading_warna: { biru: fd.biru, hijau: fd.hijau, kuning: fd.kuning, merah: fd.merah },
        ringkasan_rca: fd.ringkasan_rca || (tot === 0 ? 'Nihil insiden pada periode berjalan; tetap dorong budaya pelaporan non-punitif.' : '')
      }
    });
    btn.disabled = false; btn.textContent = '✨ Susun Evaluasi, RTL & TL (AI)';
    if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
    if (r.data?.hasil_evaluasi_naratif) document.getElementById('ikp-eval').value = r.data.hasil_evaluasi_naratif;
    if (r.data?.rencana_tl) document.getElementById('ikp-rtl').value = r.data.rencana_tl;
    if (r.data?.realisasi_tl) document.getElementById('ikp-tl').value = r.data.realisasi_tl;
    showToast(`Evaluasi, RTL & TL IKP diisi AI (${r.provider}).`, 'ok');
  };

  document.getElementById('btn-ikp-to-rtm').onclick = () => {
    const tot = updateTotal();
    openRtlDrawer({
      source_modul: 'REKAP_IKP',
      source_ref_id: `KP-IKP-${ctx.year}-${kpPeriode}`,
      kode_klaster_ilp: 'K5',
      periode_asal: kpPeriode,
      masalah_ringkas: `Rekap IKP ${kpPeriode} (${tot} kasus): ${document.getElementById('ikp-eval').value.trim()}`,
      context_angka: { total_insiden: tot },
      kode_ep: '5.4.1.a'
    });
  };

  document.getElementById('form-rekap-ikp').onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const tot = updateTotal();
    const summaryObj = {
      kpcs: Number(fd.kpcs || 0), knc: Number(fd.knc || 0), ktc: Number(fd.ktc || 0),
      ktd: Number(fd.ktd || 0), sentinel: Number(fd.sentinel || 0),
      biru: Number(fd.biru || 0), hijau: Number(fd.hijau || 0),
      kuning: Number(fd.kuning || 0), merah: Number(fd.merah || 0),
      ringkasan_rca: fd.ringkasan_rca || ''
    };
    const rec = {
      id_kp_prog: `KP-IKP-${ctx.year}-${kpPeriode}`,
      komponen: 'REKAP_IKP',
      periode_tw: kpPeriode,
      kode_item_csv: 'IKP-REKAP',
      judul_item: `Rekapitulasi Laporan IKP (${kpPeriode})`,
      skor_atau_jumlah: tot,
      status_implementasi: tot === 0 ? 'NIHIL_INSIDEN' : 'TERLAPOR_DITINDAKLANJUTI',
      ringkasan_anonim_json: JSON.stringify(summaryObj),
      hasil_evaluasi_naratif: fd.hasil_evaluasi_naratif.trim(),
      rencana_tl: fd.rencana_tl.trim(),
      realisasi_tl: fd.realisasi_tl.trim(),
      status_tl: fd.status_tl,
      bukti_drive_ref: fd.bukti_drive_ref || ''
    };
    const r = await apiClient.saveModul('kp_program', rec, ctx.year);
    if (!r.ok) return showToast(r.error || 'Gagal menyimpan rekap IKP.', 'err');
    snapshotCache.patchRecord('kp_program', r.record, ctx.year);
    showToast(`Rekap Laporan IKP (${kpPeriode}) tersimpan instan.`, 'ok');
    rerender();
  };
}

function renderVerifBadge(status) {
  if (status === 'VALID') return '<span class="badge badge-ok">✓ Valid</span>';
  if (status === 'TIDAK_VALID') return '<span class="badge badge-danger">✗ Revisi</span>';
  return '<span class="badge badge-info">⏳ Menunggu</span>';
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
