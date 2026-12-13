import { apiClient } from '../core/api-client.js';
import { rbac } from '../core/rbac.js';
import { syncEngine } from '../core/sync-engine.js';
import { calcEngine } from '../core/calc-engine.js';
import { showToast, escapeHtml } from '../core/store.js';
import { openRtlDrawer } from '../components/rtl-drawer.js';

const BULAN_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

let hostEl = null;
let viewTab = 'bulanan';
let activeMonth = new Date().getMonth() + 1;
let activeTw = 'TW' + Math.ceil((new Date().getMonth() + 1) / 3);
let filterKlaster = 'ALL';

function getModeConfig(mode) {
  if (mode === 'SKP') return { title: '6 Sasaran Keselamatan Pasien (SKP) — Tim KP', modules: ['SKP'], unit: 'TIM_KP', showKlasterFilter: false };
  if (mode === 'PPI_HAIS') return { title: 'Indikator PPI & Surveilans Bundles HAIs — Tim PPI', modules: ['PPI', 'HAIS'], unit: 'TIM_PPI', showKlasterFilter: false };
  return { title: 'Indikator Mutu Klaster ILP (INM, IMPP & IMPEL)', modules: ['INM', 'IMPP', 'IMPEL'], unit: 'ILP', showKlasterFilter: true };
}

function getScopedIndicators(ctx, mCfg) {
  const allPen = syncEngine.getTable('penetapan', ctx.year).filter(p => p.status_aktif === 'YA' && mCfg.modules.includes(p.modul));
  const myUnit = ctx.user.unit_tim;
  if (mCfg.unit === 'ILP') {
    if (!rbac.isGlobalViewer() && ['K1', 'K2', 'K3', 'K4', 'K5'].includes(myUnit)) {
      return allPen.filter(p => p.kode_klaster_ilp === myUnit || p.unit_tim === myUnit);
    }
    if (filterKlaster !== 'ALL') return allPen.filter(p => p.kode_klaster_ilp === filterKlaster);
  }
  return allPen;
}

function renderIndikator(ctx) {
  if (!hostEl) return;
  const mCfg = getModeConfig(ctx.mode);
  const indicators = getScopedIndicators(ctx, mCfg);
  const capaianAll = syncEngine.getTable('capaian', ctx.year);
  const locks = syncEngine.getTable('period_lock', ctx.year);
  const isGlobal = rbac.isGlobalViewer();

  const klasterPickerHtml = (mCfg.showKlasterFilter && isGlobal)
    ? '<div class="form-group" style="min-width:170px"><label>Filter Klaster ILP</label><select id="ind-f-kl">' +
      ['ALL', 'K1', 'K2', 'K3', 'K4', 'K5', 'LINTAS_KLASTER'].map(k =>
        '<option value="' + k + '"' + (filterKlaster === k ? ' selected' : '') + '>' + (k === 'ALL' ? 'Semua Klaster' : k) + '</option>'
      ).join('') + '</select></div>'
    : '';

  const periodPickerHtml = viewTab === 'bulanan'
    ? '<div class="form-group" style="min-width:185px"><label>Bulan Penginputan</label><select id="ind-sel-m">' +
      BULAN_NAMES.map((nm, i) => '<option value="' + (i + 1) + '"' + (activeMonth === i + 1 ? ' selected' : '') + '>' + (i + 1) + '. ' + nm + ' (TW' + Math.ceil((i + 1) / 3) + ')</option>').join('') +
      '</select></div>'
    : '<div class="form-group" style="min-width:185px"><label>Periode Rekapitulasi</label><select id="ind-sel-tw">' +
      ['TW1', 'TW2', 'TW3', 'TW4', 'TAHUNAN'].map(p => '<option value="' + p + '"' + (activeTw === p ? ' selected' : '') + '>' + p + '</option>').join('') +
      '</select></div>';

  const bodyHtml = viewTab === 'bulanan'
    ? buildMonthlyTableHtml(ctx, mCfg, indicators, capaianAll, locks)
    : buildRecapTableHtml(ctx, indicators, capaianAll);

  hostEl.innerHTML = [
    '<div class="module-sticky-toolbar">',
    '  <div><h2 style="margin:0;font-size:18px;color:var(--brand-navy)">' + escapeHtml(mCfg.title) + ' (' + ctx.year + ')</h2>',
    '  <small style="color:var(--text-muted)">Akses ketat sesuai unit · Simpan langsung memperbarui tampilan &amp; Spreadsheet</small></div>',
    '  <div style="display:flex;gap:6px;flex-wrap:wrap">',
    '    <button type="button" id="ind-t-bln" class="btn btn-sm ' + (viewTab === 'bulanan' ? 'btn-primary' : 'btn-outline') + '">📅 Input Bulanan</button>',
    '    <button type="button" id="ind-t-tw" class="btn btn-sm ' + (viewTab === 'triwulanan' ? 'btn-primary' : 'btn-outline') + '">📊 Rekap TW/Tahunan</button>',
    '    <a href="#/report-studio?period=' + encodeURIComponent(activeTw) + '" class="btn btn-accent btn-sm">🖨️ Report Studio</a>',
    '  </div>',
    '</div>',
    '<div class="card" style="padding:12px 16px"><div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end">' + klasterPickerHtml + periodPickerHtml + '</div></div>',
    bodyHtml
  ].join('\n');

  document.getElementById('ind-t-bln').onclick = () => { viewTab = 'bulanan'; renderIndikator(ctx); };
  document.getElementById('ind-t-tw').onclick = () => { viewTab = 'triwulanan'; renderIndikator(ctx); };
  const klSel = document.getElementById('ind-f-kl');
  if (klSel) klSel.onchange = (e) => { filterKlaster = e.target.value; renderIndikator(ctx); };
  const mSel = document.getElementById('ind-sel-m');
  if (mSel) mSel.onchange = (e) => { activeMonth = Number(e.target.value); renderIndikator(ctx); };
  const twSel = document.getElementById('ind-sel-tw');
  if (twSel) twSel.onchange = (e) => { activeTw = e.target.value; renderIndikator(ctx); };

  if (viewTab === 'bulanan') bindMonthlyEvents(ctx, mCfg, indicators);
  else bindRecapEvents(ctx, indicators);
}

function buildMonthlyTableHtml(ctx, mCfg, indicators, capaianAll, locks) {
  const twCode = 'TW' + Math.ceil(activeMonth / 3);
  const isLocked = locks.some(l => l.periode_kode === twCode && l.status_kunci === 'LOCKED');
  const isKetua = rbac.isKetuaMutuOrAdmin();

  if (!indicators.length) {
    return '<div class="card"><div class="alert alert-info">Belum ada indikator ditetapkan untuk unit ini pada tahun ' + ctx.year + '. Tetapkan terlebih dahulu di <a href="#/wizard"><b>Penetapan Awal</b></a>.</div></div>';
  }

  const rowsHtml = indicators.map((ind, idx) => {
    const targetUnit = ind.unit_tim || (mCfg.unit === 'ILP' ? ind.kode_klaster_ilp : mCfg.unit);
    const canWriteRow = rbac.canWriteUnit(targetUnit) && (!isLocked || isKetua);
    const siklus = ind.status_siklus || 'AKTIF';
    const closed = siklus !== 'AKTIF';
    const gateLocked = ind.perlu_validasi === 'YA' && ind.status_validasi_awal !== 'VALID_AKTIF';
    const rowDis = (!canWriteRow || closed || gateLocked) ? 'disabled' : '';

    const ex = capaianAll.find(c => String(c.id_penetapan) === String(ind.id_penetapan) && Number(c.bulan) === activeMonth);
    const num = ex ? ex.numerator : '';
    const den = ex ? ex.denominator : (ind.satuan === 'Indeks' ? 1 : '');
    const cat = ex ? (ex.catatan_input || '') : '';
    const bukti = ex ? (ex.bukti_drive_ref || '') : '';
    const val = (num !== '' && den !== '') ? calcEngine.calcIndicatorValue(num, den, ind.satuan) : null;
    const met = val !== null ? calcEngine.isTargetMet(val, ind.target_nilai, ind.operator_target) : null;

    const revAlert = (ex && ex.status_verifikasi === 'TIDAK_VALID')
      ? '<div class="alert alert-danger" style="margin-top:5px;padding:5px 7px;font-size:11.5px"><b>Revisi Ketua:</b> ' + escapeHtml(ex.catatan_verifikasi_ketua || '-') + '</div>'
      : '';
    const verifHtml = gateLocked
      ? '<span class="badge badge-warn">Terkunci Validasi</span>'
      : closed
      ? '<span class="badge badge-dark">' + escapeHtml(siklus) + '</span>'
      : ex
      ? '<span class="badge ' + (ex.status_verifikasi === 'VALID' ? 'badge-ok' : ex.status_verifikasi === 'TIDAK_VALID' ? 'badge-danger' : 'badge-info') + '">' + escapeHtml(ex.status_verifikasi) + '</span>'
      : '<small style="color:var(--text-muted)">Belum diinput</small>';

    return '<tr data-idx="' + idx + '">' +
      '<td><span class="badge badge-' + (ind.modul === 'HAIS' ? 'ppi' : ind.modul.toLowerCase()) + '">' + escapeHtml(ind.modul) + '</span> <span class="badge badge-dark">' + escapeHtml(ind.kode_klaster_ilp) + '</span><br/><strong>' + escapeHtml(ind.judul_indikator) + '</strong><br/><small style="color:var(--text-muted)">Target: ' + escapeHtml(ind.operator_target) + ' ' + escapeHtml(ind.target_nilai) + escapeHtml(ind.satuan) + '</small>' + revAlert + '</td>' +
      '<td><input type="number" step="0.01" class="inp-num" value="' + num + '" style="width:88px" ' + rowDis + ' /></td>' +
      '<td><input type="number" step="0.01" class="inp-den" value="' + den + '" style="width:88px" ' + rowDis + ' /></td>' +
      '<td class="cell-res">' + renderCalcCell(val, met, ind.satuan) + '</td>' +
      '<td><textarea class="inp-cat" rows="2" placeholder="Catatan capaian..." ' + rowDis + '>' + escapeHtml(cat) + '</textarea><input type="url" class="inp-bukti" value="' + escapeHtml(bukti) + '" placeholder="URL bukti Drive" style="margin-top:4px;font-size:11.5px" ' + rowDis + ' /></td>' +
      '<td>' + verifHtml + '</td>' +
      '<td style="display:flex;flex-direction:column;gap:4px">' +
        '<button type="button" class="btn btn-primary btn-xs btn-save-cap" ' + rowDis + '>💾 Simpan</button>' +
        '<button type="button" class="btn btn-accent btn-xs btn-ai-cap" ' + rowDis + '>✨ Catatan AI</button>' +
        '<button type="button" class="btn btn-outline-danger btn-xs btn-open-rtl ' + (met === false ? '' : 'hidden') + '">+ RTL</button>' +
      '</td></tr>';
  }).join('');

  return (isLocked ? '<div class="alert alert-warn" style="margin-bottom:10px">Periode <b>' + twCode + '</b> sedang berstatus LOCKED.</div>' : '') +
    '<div class="card"><div class="card-header"><h3>Input Bulan ' + BULAN_NAMES[activeMonth - 1] + ' ' + ctx.year + ' (' + twCode + ')</h3></div>' +
    '<div class="table-wrap"><table class="data-table"><thead><tr><th>Indikator &amp; Target</th><th>Num</th><th>Den</th><th>Hasil</th><th>Catatan &amp; Bukti</th><th>Verifikasi</th><th>Aksi</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div></div>';
}

function bindMonthlyEvents(ctx, mCfg, indicators) {
  const twCode = 'TW' + Math.ceil(activeMonth / 3);
  hostEl.querySelectorAll('tbody tr').forEach(tr => {
    const ind = indicators[Number(tr.dataset.idx)];
    const numEl = tr.querySelector('.inp-num');
    const denEl = tr.querySelector('.inp-den');
    const catEl = tr.querySelector('.inp-cat');
    const buktiEl = tr.querySelector('.inp-bukti');
    const resCell = tr.querySelector('.cell-res');
    const rtlBtn = tr.querySelector('.btn-open-rtl');

    const updateLive = () => {
      const val = (numEl.value !== '' && denEl.value !== '') ? calcEngine.calcIndicatorValue(numEl.value, denEl.value, ind.satuan) : null;
      const met = val !== null ? calcEngine.isTargetMet(val, ind.target_nilai, ind.operator_target) : null;
      resCell.innerHTML = renderCalcCell(val, met, ind.satuan);
      rtlBtn.classList.toggle('hidden', met !== false);
    };
    numEl.addEventListener('input', updateLive);
    denEl.addEventListener('input', updateLive);

    tr.querySelector('.btn-ai-cap').onclick = async (e) => {
      const btn = e.currentTarget;
      const val = (numEl.value !== '' && denEl.value !== '') ? calcEngine.calcIndicatorValue(numEl.value, denEl.value, ind.satuan) : null;
      btn.disabled = true; btn.textContent = 'AI...';
      const r = await apiClient.generateAI({
        task_type: 'field_assist',
        context_data: { nama_kolom: 'Catatan Analisis Capaian Bulanan', indikator: ind.judul_indikator, bulan: BULAN_NAMES[activeMonth - 1], capaian: val, target: ind.operator_target + ' ' + ind.target_nilai + ind.satuan }
      });
      btn.disabled = false; btn.textContent = '✨ Catatan AI';
      if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
      catEl.value = (r.data && (r.data.teks || r.data.raw_text)) || '';
    };

    tr.querySelector('.btn-save-cap').onclick = async (e) => {
      if (numEl.value === '' || denEl.value === '') return showToast('Isi Numerator dan Denominator dahulu.', 'warn');
      const val = calcEngine.calcIndicatorValue(numEl.value, denEl.value, ind.satuan);
      if (val === null) return showToast('Denominator harus lebih dari 0.', 'warn');
      const met = calcEngine.isTargetMet(val, ind.target_nilai, ind.operator_target);

      const btn = e.currentTarget;
      btn.disabled = true; btn.textContent = '...';
      const rec = {
        id_capaian: 'CAP-' + ctx.year + '-' + ind.id_penetapan + '-B' + String(activeMonth).padStart(2, '0'),
        id_penetapan: ind.id_penetapan, modul: ind.modul,
        unit_tim: ind.unit_tim || (mCfg.unit === 'ILP' ? ind.kode_klaster_ilp : mCfg.unit),
        kode_klaster_ilp: ind.kode_klaster_ilp, bulan: activeMonth, triwulan: twCode,
        numerator: Number(numEl.value), denominator: Number(denEl.value),
        nilai_capaian: val, status_target: met ? 'TERCAPAI' : 'TIDAK',
        catatan_input: catEl.value.trim(), bukti_drive_ref: buktiEl.value.trim()
      };
      const res = await apiClient.saveRecord('capaian', rec, ctx.year);
      btn.disabled = false; btn.textContent = '💾 Simpan';
      if (!res.ok) return showToast(res.error || 'Gagal menyimpan.', 'err');

      syncEngine.applySavedRecord('capaian', res.record, res.db_version, ctx.year);
      showToast('Capaian tersimpan & terbarui seketika.', 'ok');
      renderIndikator(ctx);
    };

    rtlBtn.onclick = () => {
      const val = calcEngine.calcIndicatorValue(numEl.value, denEl.value, ind.satuan);
      openRtlDrawer({
        source_modul: ind.modul, unit_tim: ind.unit_tim || ctx.user.unit_tim,
        source_ref_id: ind.id_penetapan, kode_klaster_ilp: ind.kode_klaster_ilp, periode_asal: twCode,
        masalah_ringkas: 'Capaian ' + ind.judul_indikator + ' bulan ' + BULAN_NAMES[activeMonth - 1] + ' (' + val + ind.satuan + ') belum mencapai target (' + ind.operator_target + ' ' + ind.target_nilai + ind.satuan + ').',
        context_angka: { capaian: val, target: ind.target_nilai }
      });
    };
  });
}

function buildRecapTableHtml(ctx, indicators, capaianAll) {
  const months = ({ TW1: [1, 2, 3], TW2: [4, 5, 6], TW3: [7, 8, 9], TW4: [10, 11, 12], TAHUNAN: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] })[activeTw] || [1, 2, 3];
  const mHdrs = months.map(m => '<th>' + BULAN_NAMES[m - 1].slice(0, 3) + '</th>').join('');
  const rowsHtml = indicators.map((ind, idx) => {
    const mRows = months.map(m => capaianAll.find(c => String(c.id_penetapan) === String(ind.id_penetapan) && Number(c.bulan) === m));
    const filled = mRows.filter(Boolean);
    const validCnt = filled.filter(c => c.status_verifikasi === 'VALID').length;
    let recapVal = null;
    if (filled.length) {
      if (ind.satuan === 'Indeks') recapVal = Math.round((filled.reduce((s, r) => s + Number(r.nilai_capaian || 0), 0) / filled.length) * 100) / 100;
      else recapVal = calcEngine.calcIndicatorValue(filled.reduce((s, r) => s + Number(r.numerator || 0), 0), filled.reduce((s, r) => s + Number(r.denominator || 0), 0), ind.satuan);
    }
    const met = recapVal !== null ? calcEngine.isTargetMet(recapVal, ind.target_nilai, ind.operator_target) : null;
    return '<tr>' +
      '<td><span class="badge badge-' + (ind.modul === 'HAIS' ? 'ppi' : ind.modul.toLowerCase()) + '">' + escapeHtml(ind.modul) + '</span><br/><small>' + escapeHtml(ind.kode_klaster_ilp) + '</small></td>' +
      '<td><strong>' + escapeHtml(ind.judul_indikator) + '</strong></td>' +
      '<td>' + escapeHtml(ind.operator_target) + ' ' + escapeHtml(ind.target_nilai) + escapeHtml(ind.satuan) + '</td>' +
      mRows.map(r => '<td>' + (r ? '<b>' + r.nilai_capaian + '</b>' + ind.satuan : '-') + '</td>').join('') +
      '<td>' + renderCalcCell(recapVal, met, ind.satuan) + '</td>' +
      '<td><span class="badge ' + (filled.length && validCnt === filled.length ? 'badge-ok' : 'badge-warn') + '">' + validCnt + '/' + filled.length + ' Valid</span></td>' +
      '<td>' + (met === false ? '<button type="button" class="btn btn-outline-danger btn-xs btn-tw-rtl" data-idx="' + idx + '" data-val="' + recapVal + '">+ RTL</button>' : '-') + '</td></tr>';
  }).join('');

  return '<div class="card"><div class="card-header"><h3>Rekapitulasi ' + activeTw + ' (' + ctx.year + ')</h3></div>' +
    '<div class="table-wrap"><table class="data-table"><thead><tr><th>Modul</th><th>Indikator</th><th>Target</th>' + mHdrs + '<th>Rekap</th><th>Verifikasi</th><th>RTL</th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div></div>';
}

function bindRecapEvents(ctx, indicators) {
  hostEl.querySelectorAll('.btn-tw-rtl').forEach(btn => {
    btn.onclick = () => {
      const ind = indicators[Number(btn.dataset.idx)];
      openRtlDrawer({
        source_modul: ind.modul, unit_tim: ind.unit_tim || ctx.user.unit_tim,
        source_ref_id: ind.id_penetapan, kode_klaster_ilp: ind.kode_klaster_ilp, periode_asal: activeTw,
        masalah_ringkas: 'Rekap ' + activeTw + ' indikator "' + ind.judul_indikator + '" (' + btn.dataset.val + ind.satuan + ') belum mencapai target.'
      });
    };
  });
}

function renderCalcCell(val, met, satuan) {
  if (val === null) return '<span style="color:#94a3b8">-</span>';
  return '<strong>' + val + escapeHtml(satuan) + '</strong><br/><span class="badge ' + (met ? 'badge-ok' : 'badge-danger') + '">' + (met ? 'Tercapai' : 'Belum') + '</span>';
}

export default {
  id: 'mod-indikator',
  async mount(container, ctx) {
    hostEl = container;
    activeTw = ['TW1', 'TW2', 'TW3', 'TW4', 'TAHUNAN'].includes(ctx.period) ? ctx.period : 'TW1';
    await syncEngine.loadYear(ctx.year, false);
    renderIndikator(ctx);
  },
  onSync(ctx) { renderIndikator(ctx); },
  unmount() { hostEl = null; }
};
