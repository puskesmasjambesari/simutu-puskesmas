import { apiClient } from '../core/api-client.js';
import { snapshotCache } from '../core/snapshot-cache.js';
import { calcEngine } from '../core/calc-engine.js';
import { draftDB } from '../core/draft-db.js';
import { showToast } from '../core/store.js';
import { openRtlDrawer } from '../components/rtl-drawer.js';

const BULAN_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

let state = {
  tab: 'bulanan', // 'bulanan' | 'triwulanan'
  filterModul: 'ALL',
  filterKlaster: 'ALL',
  activeMonth: new Date().getMonth() + 1,
  activeTw: 'TW' + Math.ceil((new Date().getMonth() + 1) / 3)
};

export default {
  id: 'mod-indikator',
  async mount(container, ctx) {
    state.activeTw = ['TW1', 'TW2', 'TW3', 'TW4', 'TAHUNAN'].includes(ctx.period) ? ctx.period : 'TW1';
    if (ctx.params.get('modul')) state.filterModul = ctx.params.get('modul');
    if (ctx.user.role === 'PJ_KLASTER' && ctx.user.scope_klaster_tim) {
      state.filterKlaster = ctx.user.scope_klaster_tim;
    }

    container.innerHTML = `
      <div class="module-sticky-toolbar">
        <div>
          <h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Pemantauan Indikator Mutu (${ctx.year})</h2>
          <small style="color:var(--text-muted)">INM · IMPP · IMPEL Klaster ILP · 6 SKP · Indikator PPI · Surveilans Bundles HAIs</small>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button id="ind-tab-bulanan" class="btn btn-primary btn-sm">📅 Input Bulanan</button>
          <button id="ind-tab-tw" class="btn btn-outline btn-sm">📊 Rekap Triwulanan &amp; Tahunan</button>
          <button id="ind-btn-refresh" class="btn btn-outline btn-sm">↻ Sinkron Server</button>
        </div>
      </div>

      <div class="card" style="padding:12px 16px">
        <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end">
          <div class="form-group" style="min-width:160px">
            <label>Filter Modul</label>
            <select id="ind-f-modul">
              <option value="ALL">Semua Modul</option>
              <option value="INM">INM (6 Wajib Nasional)</option>
              <option value="IMPP">IMPP (Prioritas Puskesmas)</option>
              <option value="IMPEL">IMPEL (Klaster ILP)</option>
              <option value="SKP">6 SKP (Keselamatan Pasien)</option>
              <option value="PPI">Indikator Mutu PPI</option>
              <option value="HAIS">Surveilans Bundles HAIs</option>
            </select>
          </div>
          <div class="form-group" style="min-width:170px">
            <label>Filter Klaster ILP</label>
            <select id="ind-f-klaster">
              <option value="ALL">Semua Klaster</option>
              <option value="K1">K1 — Manajemen</option>
              <option value="K2">K2 — Ibu &amp; Anak</option>
              <option value="K3">K3 — Dewasa &amp; Lansia</option>
              <option value="K4">K4 — P2 &amp; Kesling</option>
              <option value="K5">K5 — Lintas Klaster</option>
              <option value="LINTAS_KLASTER">Lintas Klaster / Umum</option>
            </select>
          </div>
          <div id="ind-period-picker" class="form-group" style="min-width:185px"></div>
          <div id="ind-extra-action" style="margin-left:auto"></div>
        </div>
      </div>

      <div id="ind-stage"></div>
    `;

    document.getElementById('ind-f-modul').value = state.filterModul;
    document.getElementById('ind-f-klaster').value = state.filterKlaster;

    await snapshotCache.load(ctx.year, false);

    const rerender = () => renderCurrentTab(ctx, rerender);

    document.getElementById('ind-tab-bulanan').onclick = () => { state.tab = 'bulanan'; rerender(); };
    document.getElementById('ind-tab-tw').onclick = () => { state.tab = 'triwulanan'; rerender(); };
    document.getElementById('ind-f-modul').onchange = (e) => { state.filterModul = e.target.value; rerender(); };
    document.getElementById('ind-f-klaster').onchange = (e) => { state.filterKlaster = e.target.value; rerender(); };
    document.getElementById('ind-btn-refresh').onclick = async () => {
      showToast('Menyinkronkan snapshot terbaru...', 'ok', 1500);
      await snapshotCache.load(ctx.year, true);
      rerender();
      showToast('Data indikator tersinkron.', 'ok', 1500);
    };

    rerender();
  }
};

function getFilteredIndicators(year) {
  const allPen = snapshotCache.getTable('penetapan', year).filter(p => p.status_aktif === 'YA');
  return allPen.filter(p => {
    const okM = state.filterModul === 'ALL' || p.modul === state.filterModul;
    const okK = state.filterKlaster === 'ALL' || p.kode_klaster_ilp === state.filterKlaster;
    return okM && okK;
  });
}

function renderCurrentTab(ctx, rerender) {
  document.getElementById('ind-tab-bulanan').className = `btn btn-sm ${state.tab === 'bulanan' ? 'btn-primary' : 'btn-outline'}`;
  document.getElementById('ind-tab-tw').className = `btn btn-sm ${state.tab === 'triwulanan' ? 'btn-primary' : 'btn-outline'}`;

  const picker = document.getElementById('ind-period-picker');
  const extra = document.getElementById('ind-extra-action');

  if (state.tab === 'bulanan') {
    picker.innerHTML = `
      <label>Bulan Penginputan</label>
      <select id="ind-sel-month">
        ${BULAN_NAMES.map((nm, i) => `<option value="${i + 1}" ${state.activeMonth === i + 1 ? 'selected' : ''}>${i + 1}. ${nm} (TW${Math.ceil((i + 1) / 3)})</option>`).join('')}
      </select>
    `;
    extra.innerHTML = '';
    document.getElementById('ind-sel-month').onchange = (e) => {
      state.activeMonth = Number(e.target.value);
      renderMonthlyInputTable(ctx, rerender);
    };
    renderMonthlyInputTable(ctx, rerender);
  } else {
    picker.innerHTML = `
      <label>Periode Rekapitulasi</label>
      <select id="ind-sel-tw">
        <option value="TW1" ${state.activeTw === 'TW1' ? 'selected' : ''}>Triwulan I (Jan–Mar)</option>
        <option value="TW2" ${state.activeTw === 'TW2' ? 'selected' : ''}>Triwulan II (Apr–Jun)</option>
        <option value="TW3" ${state.activeTw === 'TW3' ? 'selected' : ''}>Triwulan III (Jul–Sep)</option>
        <option value="TW4" ${state.activeTw === 'TW4' ? 'selected' : ''}>Triwulan IV (Okt–Des)</option>
        <option value="TAHUNAN" ${state.activeTw === 'TAHUNAN' ? 'selected' : ''}>Tahunan (Jan–Des)</option>
      </select>
    `;
    extra.innerHTML = `
      <a href="#/report-studio?period=${encodeURIComponent(state.activeTw)}" class="btn btn-accent btn-sm">
        🖨️ Generate Laporan Lengkap ${state.activeTw}
      </a>
    `;
    document.getElementById('ind-sel-tw').onchange = (e) => {
      state.activeTw = e.target.value;
      renderCurrentTab(ctx, rerender);
    };
    renderQuarterlyRecapTable(ctx, rerender);
  }
}

/* ==================== TAB 1: INPUT CAPAIAN BULANAN (INSTAN + AI CATATAN) ==================== */
async function renderMonthlyInputTable(ctx, rerender) {
  const stage = document.getElementById('ind-stage');
  const indicators = getFilteredIndicators(ctx.year);
  const capaianAll = snapshotCache.getTable('capaian', ctx.year);
  const locks = snapshotCache.getTable('period_lock', ctx.year);

  const twCode = 'TW' + Math.ceil(state.activeMonth / 3);
  const isTwLocked = locks.some(l => l.periode_kode === twCode && l.status_kunci === 'LOCKED');
  const isKetuaOrAdmin = ['SUPER_ADMIN', 'KETUA_MUTU'].includes(ctx.user.role);
  const canWrite = !ctx.isReadOnly && (!isTwLocked || isKetuaOrAdmin);

  if (!indicators.length) {
    stage.innerHTML = `
      <div class="card">
        <div class="alert alert-info">
          Belum ada indikator aktif untuk filter ini pada tahun ${ctx.year}.
          Tetapkan indikator terlebih dahulu di <a href="#/wizard"><b>Wizard Penetapan Awal</b></a>.
        </div>
      </div>
    `;
    return;
  }

  const draftKey = `draft_cap_${ctx.year}_M${state.activeMonth}`;
  const localDraft = (await draftDB.load(draftKey))?.data || {};

  stage.innerHTML = `
    ${isTwLocked ? `
      <div class="alert alert-warn" style="margin-bottom:12px">
        <strong>Periode ${twCode} berstatus LOCKED.</strong>
        ${isKetuaOrAdmin ? 'Anda tetap dapat melakukan perubahan atau membuka kuncinya dari Beranda / Admin.' : 'Hubungi Ketua Mutu apabila perlu membuka kunci periode untuk revisi.'}
      </div>
    ` : ''}

    <div class="card">
      <div class="card-header">
        <h3>Input Capaian Bulan ${BULAN_NAMES[state.activeMonth - 1]} ${ctx.year} (${twCode}) — ${indicators.length} Indikator</h3>
        <span class="badge badge-info">Instan via Snapshot · Klik ⤢ pada Catatan untuk Layar Lebar &amp; AI</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th style="min-width:230px">Indikator, Siklus &amp; Target</th>
              <th style="width:100px">Numerator</th>
              <th style="width:100px">Denominator</th>
              <th style="width:115px">Hasil &amp; Status</th>
              <th style="min-width:190px">Catatan / Evaluasi &amp; Bukti Drive</th>
              <th style="width:125px">Verifikasi Ketua</th>
              <th style="width:135px">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${indicators.map((ind, idx) => {
              const siklus = ind.status_siklus || 'AKTIF';
              const siklusClosed = siklus !== 'AKTIF';
              const gateLocked = ind.perlu_validasi === 'YA' && ind.status_validasi_awal !== 'VALID_AKTIF';
              const existing = capaianAll.find(c => String(c.id_penetapan) === String(ind.id_penetapan) && Number(c.bulan) === state.activeMonth);
              const d = localDraft[ind.id_penetapan] || {};
              const num = d.numerator !== undefined ? d.numerator : (existing?.numerator ?? '');
              const den = d.denominator !== undefined ? d.denominator : (existing?.denominator ?? (ind.satuan === 'Indeks' ? 1 : ''));
              const cat = d.catatan_input !== undefined ? d.catatan_input : (existing?.catatan_input ?? '');
              const bukti = d.bukti_drive_ref !== undefined ? d.bukti_drive_ref : (existing?.bukti_drive_ref ?? '');

              const calcVal = (num !== '' && den !== '') ? calcEngine.calcIndicatorValue(num, den, ind.satuan) : null;
              const met = calcVal !== null ? calcEngine.isTargetMet(calcVal, ind.target_nilai, ind.operator_target) : null;
              const rowDisabled = !canWrite || gateLocked || siklusClosed;

              return `
                <tr data-idx="${idx}" data-id="${ind.id_penetapan}" style="${gateLocked ? 'background:#fffbeb' : siklusClosed ? 'background:#f8fafc;opacity:0.85' : ''}">
                  <td>
                    <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:3px">
                      <span class="badge ${modulBadgeClass(ind.modul)}">${ind.modul}</span>
                      <span class="badge badge-dark">${ind.kode_klaster_ilp}</span>
                      ${siklusClosed ? `<span class="badge badge-dark">${siklus}</span>` : ''}
                      ${ind.perlu_validasi === 'YA' ? `<span class="badge ${gateLocked ? 'badge-warn' : 'badge-ok'}">${gateLocked ? '🔒 Perlu Validasi' : '✓ Tervalidasi'}</span>` : ''}
                    </div>
                    <strong>${escapeHtml(ind.judul_indikator)}</strong><br/>
                    <small style="color:var(--text-muted)">Target: <b>${ind.operator_target} ${ind.target_nilai}${ind.satuan}</b> · EP: ${ind.kode_ep || '-'}</small>
                    ${existing?.status_verifikasi === 'TIDAK_VALID' ? `
                      <div class="alert alert-danger" style="margin-top:6px;padding:6px 8px;font-size:12px">
                        <strong>Masukan Revisi Ketua Mutu:</strong> ${escapeHtml(existing.catatan_verifikasi_ketua || '-')}
                      </div>
                    ` : ''}
                  </td>
                  <td><input type="number" step="0.01" class="inp-num" value="${num}" placeholder="Num" style="width:90px" ${rowDisabled ? 'disabled' : ''} /></td>
                  <td><input type="number" step="0.01" class="inp-den" value="${den}" placeholder="Den" style="width:90px" ${rowDisabled ? 'disabled' : ''} /></td>
                  <td class="cell-result">${renderCalcCell(calcVal, met, ind.satuan)}</td>
                  <td>
                    <textarea class="inp-cat" rows="2" placeholder="Catatan capaian / kendala bulan ini..." style="width:100%;font-size:12px" ${rowDisabled ? 'disabled' : ''}>${escapeHtml(cat)}</textarea>
                    <div style="display:flex;gap:4px;align-items:center;margin-top:4px">
                      <input type="url" class="inp-bukti" value="${escapeHtml(bukti)}" placeholder="URL bukti Drive" style="flex:1;font-size:11.5px;padding:4px 6px" ${rowDisabled ? 'disabled' : ''} />
                      <label class="btn btn-outline btn-xs" style="margin:0;${rowDisabled ? 'pointer-events:none;opacity:.5' : ''}" title="Unggah bukti PDF/Gambar ke Drive (maks 4MB)">
                        📎<input type="file" class="inp-file hidden" accept=".pdf,.png,.jpg,.jpeg,.xlsx,.csv" ${rowDisabled ? 'disabled' : ''} />
                      </label>
                    </div>
                  </td>
                  <td>
                    ${gateLocked
                      ? '<span class="badge badge-warn">Terkunci Validasi</span>'
                      : siklusClosed
                      ? `<span class="badge badge-dark">${siklus}</span>`
                      : (existing ? renderVerifBadge(existing.status_verifikasi, existing.revisi_ke) : '<span style="color:var(--text-muted);font-size:12px">Belum diinput</span>')}
                  </td>
                  <td>
                    <div style="display:flex;flex-direction:column;gap:5px">
                      <button type="button" class="btn btn-primary btn-xs btn-save-cap" ${rowDisabled ? 'disabled' : ''}>💾 Simpan</button>
                      <button type="button" class="btn btn-accent btn-xs btn-ai-cat" ${rowDisabled ? 'disabled' : ''}>✨ Catatan AI</button>
                      <button type="button" class="btn btn-outline-danger btn-xs btn-open-rtl ${met === false ? '' : 'hidden'}">+ Analisis &amp; RTL</button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  stage.querySelectorAll('tbody tr').forEach(tr => {
    const ind = indicators[Number(tr.dataset.idx)];
    const numEl = tr.querySelector('.inp-num');
    const denEl = tr.querySelector('.inp-den');
    const catEl = tr.querySelector('.inp-cat');
    const buktiEl = tr.querySelector('.inp-bukti');
    const resCell = tr.querySelector('.cell-result');
    const rtlBtn = tr.querySelector('.btn-open-rtl');

    const updateLive = () => {
      const val = (numEl.value !== '' && denEl.value !== '')
        ? calcEngine.calcIndicatorValue(numEl.value, denEl.value, ind.satuan)
        : null;
      const met = val !== null ? calcEngine.isTargetMet(val, ind.target_nilai, ind.operator_target) : null;
      resCell.innerHTML = renderCalcCell(val, met, ind.satuan);
      rtlBtn.classList.toggle('hidden', met !== false);

      localDraft[ind.id_penetapan] = {
        numerator: numEl.value, denominator: denEl.value,
        catatan_input: catEl.value, bukti_drive_ref: buktiEl.value
      };
      draftDB.save(draftKey, localDraft).catch(() => {});
    };

    [numEl, denEl, catEl, buktiEl].forEach(el => el.addEventListener('input', updateLive));

    // Bantuan AI untuk Catatan Analisis Singkat Bulanan
    tr.querySelector('.btn-ai-cat').onclick = async (e) => {
      const btn = e.currentTarget;
      const val = (numEl.value !== '' && denEl.value !== '')
        ? calcEngine.calcIndicatorValue(numEl.value, denEl.value, ind.satuan)
        : null;
      btn.disabled = true; btn.textContent = 'AI...';
      const r = await apiClient.generateAI({
        task_type: 'field_assist',
        context_data: {
          nama_kolom: 'Catatan Analisis Capaian Bulanan Indikator Mutu',
          indikator: ind.judul_indikator,
          bulan: BULAN_NAMES[state.activeMonth - 1],
          numerator: numEl.value, denominator: denEl.value,
          capaian: val, target: `${ind.operator_target} ${ind.target_nilai}${ind.satuan}`,
          instruksi: 'Buat 2 kalimat ringkas objektif mengenai capaian bulan ini dan fokus pemantauan.'
        }
      });
      btn.disabled = false; btn.textContent = '✨ Catatan AI';
      if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
      catEl.value = r.data?.teks || r.data?.raw_text || '';
      updateLive();
      showToast(`Catatan diisi oleh AI (${r.provider}).`, 'ok', 1800);
    };

    // Upload Bukti ke Google Drive
    tr.querySelector('.inp-file').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 4 * 1024 * 1024) return showToast('Ukuran berkas maksimal 4 MB.', 'warn');
      showToast('Mengunggah bukti ke Google Drive...', 'ok', 2000);
      const base64 = await fileToBase64(file);
      const ext = (file.name.split('.').pop() || 'pdf').toLowerCase();
      const folderMap = {
        INM: '02_INM_IMPP_IMPEL_ILP/INM', IMPP: '02_INM_IMPP_IMPEL_ILP/IMPP',
        IMPEL: '02_INM_IMPP_IMPEL_ILP/IMPEL_KLASTER_1_s_d_5', SKP: '07_KP_PROGRAM_UMUM',
        PPI: '08_PPI/INDIKATOR_PPI', HAIS: '08_PPI/SURVEILANS_HAIS'
      };
      const upRes = await apiClient.uploadEvidence({
        year: ctx.year, periode: `${twCode}_B${String(state.activeMonth).padStart(2, '0')}`,
        modul: ind.modul, kode_ep: ind.kode_ep || 'EP', ref_id: ind.kode_indikator_csv || ind.id_penetapan,
        folder_path: folderMap[ind.modul] || '02_INM_IMPP_IMPEL_ILP',
        base64_data: base64, mime_type: file.type || 'application/octet-stream', ext
      });
      if (!upRes.ok) return showToast(upRes.error || 'Gagal mengunggah bukti.', 'err');
      buktiEl.value = upRes.web_url;
      updateLive();
      showToast(`Bukti terunggah: ${upRes.file_name}`, 'ok');
    });

    // Simpan ke T_Capaian_Bulanan + Patch Instan ke Snapshot Cache
    tr.querySelector('.btn-save-cap').onclick = async () => {
      if (numEl.value === '' || denEl.value === '') return showToast('Isi Numerator dan Denominator terlebih dahulu.', 'warn');
      const val = calcEngine.calcIndicatorValue(numEl.value, denEl.value, ind.satuan);
      if (val === null) return showToast('Denominator harus lebih dari 0.', 'warn');
      if (ind.satuan === '%' && Number(numEl.value) > Number(denEl.value)) {
        if (!confirm('Numerator lebih besar dari Denominator (>100%). Tetap simpan?')) return;
      }

      const met = calcEngine.isTargetMet(val, ind.target_nilai, ind.operator_target);
      const saveBtn = tr.querySelector('.btn-save-cap');
      saveBtn.disabled = true; saveBtn.textContent = 'Menyimpan...';

      const idCap = `CAP-${ctx.year}-${ind.id_penetapan}-B${String(state.activeMonth).padStart(2, '0')}`;
      const res = await apiClient.saveModul('capaian', {
        id_capaian: idCap, id_penetapan: ind.id_penetapan, modul: ind.modul,
        kode_klaster_ilp: ind.kode_klaster_ilp, bulan: state.activeMonth, triwulan: twCode,
        numerator: Number(numEl.value), denominator: Number(denEl.value),
        nilai_capaian: val, status_target: met ? 'TERCAPAI' : 'TIDAK',
        catatan_input: catEl.value.trim(), bukti_drive_ref: buktiEl.value.trim()
      }, ctx.year);

      saveBtn.disabled = false; saveBtn.textContent = '💾 Simpan';
      if (!res.ok) return showToast(res.error || 'Gagal menyimpan capaian.', 'err');

      snapshotCache.patchRecord('capaian', res.record, ctx.year);
      delete localDraft[ind.id_penetapan];
      await draftDB.save(draftKey, localDraft).catch(() => {});
      showToast(`Capaian "${ind.judul_indikator}" tersimpan instan.`, 'ok');
      rerender();
    };

    rtlBtn.onclick = () => {
      const val = calcEngine.calcIndicatorValue(numEl.value, denEl.value, ind.satuan);
      openRtlDrawer({
        source_modul: ind.modul, source_ref_id: ind.id_penetapan,
        kode_klaster_ilp: ind.kode_klaster_ilp, periode_asal: twCode,
        masalah_ringkas: `Capaian ${ind.judul_indikator} bulan ${BULAN_NAMES[state.activeMonth - 1]} (${val}${ind.satuan}) belum mencapai target (${ind.operator_target} ${ind.target_nilai}${ind.satuan}).`,
        context_angka: {
          indikator: ind.judul_indikator, bulan: BULAN_NAMES[state.activeMonth - 1],
          numerator: Number(numEl.value), denominator: Number(denEl.value),
          capaian: val, target: `${ind.operator_target} ${ind.target_nilai}${ind.satuan}`
        },
        kode_ep: ind.kode_ep || ''
      });
    };
  });
}

/* ==================== TAB 2: REKAPITULASI TRIWULANAN & TAHUNAN ==================== */
function renderQuarterlyRecapTable(ctx, rerender) {
  const stage = document.getElementById('ind-stage');
  const indicators = getFilteredIndicators(ctx.year);
  const capaianAll = snapshotCache.getTable('capaian', ctx.year);
  const months = {
    TW1: [1, 2, 3], TW2: [4, 5, 6], TW3: [7, 8, 9], TW4: [10, 11, 12],
    TAHUNAN: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
  }[state.activeTw] || [1, 2, 3];

  if (!indicators.length) {
    stage.innerHTML = '<div class="card"><p style="margin:0;color:var(--text-muted)">Tidak ada indikator untuk filter ini.</p></div>';
    return;
  }

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>Rekapitulasi Capaian ${state.activeTw} (${ctx.year})</h3>
        <span class="badge badge-info">Tabel Rekap Terpisah · Siap Cetak di Report Studio</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Modul / Klaster</th>
              <th style="min-width:200px">Indikator Mutu</th>
              <th>Target</th>
              ${months.map(m => `<th>${BULAN_NAMES[m - 1].slice(0, 3)}</th>`).join('')}
              <th>Rekap ${state.activeTw}</th>
              <th>Verifikasi</th>
              <th>RTL</th>
            </tr>
          </thead>
          <tbody>
            ${indicators.map((ind, idx) => {
              const rows = months.map(m => capaianAll.find(c => String(c.id_penetapan) === String(ind.id_penetapan) && Number(c.bulan) === m));
              const filled = rows.filter(Boolean);
              const validCount = filled.filter(c => c.status_verifikasi === 'VALID').length;

              let recapVal = null;
              if (filled.length) {
                if (ind.satuan === 'Indeks') {
                  recapVal = Math.round((filled.reduce((s, r) => s + Number(r.nilai_capaian || 0), 0) / filled.length) * 100) / 100;
                } else {
                  const sumN = filled.reduce((s, r) => s + Number(r.numerator || 0), 0);
                  const sumD = filled.reduce((s, r) => s + Number(r.denominator || 0), 0);
                  recapVal = calcEngine.calcIndicatorValue(sumN, sumD, ind.satuan);
                }
              }
              const met = recapVal !== null ? calcEngine.isTargetMet(recapVal, ind.target_nilai, ind.operator_target) : null;

              return `
                <tr>
                  <td>
                    <span class="badge ${modulBadgeClass(ind.modul)}">${ind.modul}</span><br/>
                    <small>${ind.kode_klaster_ilp} ${ind.status_siklus && ind.status_siklus !== 'AKTIF' ? `· ${ind.status_siklus}` : ''}</small>
                  </td>
                  <td><strong>${escapeHtml(ind.judul_indikator)}</strong></td>
                  <td>${ind.operator_target} ${ind.target_nilai}${ind.satuan}</td>
                  ${rows.map(r => `<td>${r ? `<b>${r.nilai_capaian}</b>${ind.satuan}` : '<span style="color:#94a3b8">-</span>'}</td>`).join('')}
                  <td>${renderCalcCell(recapVal, met, ind.satuan)}</td>
                  <td><span class="badge ${filled.length && validCount === filled.length ? 'badge-ok' : 'badge-warn'}">${validCount}/${filled.length} Valid</span></td>
                  <td>
                    ${met === false ? `<button class="btn btn-outline-danger btn-xs btn-tw-rtl" data-idx="${idx}" data-val="${recapVal}">+ RTL ${state.activeTw}</button>` : '-'}
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  stage.querySelectorAll('.btn-tw-rtl').forEach(btn => {
    btn.onclick = () => {
      const ind = indicators[Number(btn.dataset.idx)];
      const val = btn.dataset.val;
      openRtlDrawer({
        source_modul: ind.modul, source_ref_id: ind.id_penetapan,
        kode_klaster_ilp: ind.kode_klaster_ilp, periode_asal: state.activeTw,
        masalah_ringkas: `Rekap capaian ${state.activeTw} indikator "${ind.judul_indikator}" (${val}${ind.satuan}) belum mencapai target (${ind.operator_target} ${ind.target_nilai}${ind.satuan}).`,
        context_angka: { indikator: ind.judul_indikator, periode: state.activeTw, capaian: Number(val), target: `${ind.operator_target} ${ind.target_nilai}${ind.satuan}` },
        kode_ep: ind.kode_ep || '',
        onSaved: () => rerender()
      });
    };
  });
}

function renderCalcCell(val, met, satuan) {
  if (val === null) return '<span style="color:#94a3b8">-</span>';
  return `<strong>${val}${satuan}</strong><br/><span class="badge ${met ? 'badge-ok' : 'badge-danger'}">${met ? 'Tercapai' : 'Di Bawah Target'}</span>`;
}
function renderVerifBadge(status, rev = 0) {
  if (status === 'VALID') return '<span class="badge badge-ok">✓ Valid</span>';
  if (status === 'TIDAK_VALID') return `<span class="badge badge-danger">✗ Tidak Valid (Rev-${rev})</span>`;
  return `<span class="badge badge-info">⏳ Menunggu (Rev-${rev})</span>`;
}
function modulBadgeClass(mod) {
  const m = String(mod || '').toLowerCase();
  return m === 'hais' ? 'badge-ppi' : `badge-${m}`;
}
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
