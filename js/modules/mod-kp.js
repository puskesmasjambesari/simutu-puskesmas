import { apiClient } from '../core/api-client.js';
import { rbac } from '../core/rbac.js';
import { syncEngine } from '../core/sync-engine.js';
import { calcEngine } from '../core/calc-engine.js';
import { showToast, escapeHtml } from '../core/store.js';
import { openRtlDrawer } from '../components/rtl-drawer.js';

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

let hostEl = null;
let activePeriode = 'TW1';

function renderKpModule(ctx) {
  if (!hostEl) return;
  const mode = ctx.mode || '7_STANDAR';
  const titles = {
    '7_STANDAR': 'Evaluasi 7 Standar Keselamatan Pasien — Tim KP',
    '7_LANGKAH': 'Evaluasi 7 Langkah Menuju Keselamatan Pasien — Tim KP',
    'REKAP_BUDAYA': 'Rekapitulasi Hasil Survei Budaya Mutu & KP — Tim KP',
    'REKAP_IKP': 'Rekapitulasi & Pelaporan Insiden Keselamatan Pasien (IKP) — Tim KP'
  };

  const pOpts = ['TW1', 'TW2', 'TW3', 'TW4', 'TAHUNAN'].map(function (p) {
    return '<option value="' + p + '"' + (activePeriode === p ? ' selected' : '') + '>' + p + '</option>';
  }).join('');

  hostEl.innerHTML = [
    '<div class="module-sticky-toolbar">',
    '  <div><h2 style="margin:0;font-size:18px;color:var(--brand-navy)">' + escapeHtml(titles[mode] || 'Tim KP') + ' (' + ctx.year + ')</h2>',
    '  <small style="color:var(--text-muted)">Eksklusif Unit: <b>TIM_KP</b> · Evaluasi Naratif, RTL, TL &amp; AI · Klik ⤢ pada textarea untuk layar lebar</small></div>',
    '  <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">',
    '    <select id="kp-per-sel" class="select-compact" style="color:var(--text-main);background:#fff;border-color:var(--border-color)">' + pOpts + '</select>',
    '    <a href="#/report-studio?period=' + encodeURIComponent(activePeriode) + '" class="btn btn-accent btn-sm">🖨️ Laporan Tim KP</a>',
    '  </div>',
    '</div>',
    '<div id="kp-body"></div>'
  ].join('\n');

  document.getElementById('kp-per-sel').onchange = function (e) {
    activePeriode = e.target.value;
    renderKpModule(ctx);
  };

  const body = document.getElementById('kp-body');
  if (mode === '7_STANDAR' || mode === '7_LANGKAH') render7Items(body, ctx, mode);
  else if (mode === 'REKAP_BUDAYA') renderRekapBudaya(body, ctx);
  else renderRekapIkp(body, ctx);
}

/* ==================== 7 STANDAR & 7 LANGKAH KP ==================== */
function render7Items(body, ctx, komponen) {
  const isStd = komponen === '7_STANDAR';
  const csvItems = (ctx.csvData.auditSkmKp || []).filter(function (r) {
    return r.modul === (isStd ? 'KP_7STANDAR' : 'KP_7LANGKAH');
  });
  const items = csvItems.length >= 7 ? csvItems.slice(0, 7) : (isStd ? DEFAULT_7_STANDAR : DEFAULT_7_LANGKAH);
  const allKp = syncEngine.getTable('kp_program', ctx.year);
  const canWrite = rbac.canWriteUnit('TIM_KP');
  const dis = canWrite ? '' : 'disabled';

  const statuses = items.map(function (it) {
    const f = allKp.find(function (r) { return r.komponen === komponen && r.kode_item_csv === it.kode_item && r.periode_tw === activePeriode; });
    return (f && f.status_implementasi) || 'SEBAGIAN';
  });
  const scorePct = calcEngine.calcAuditScore(statuses);

  const cardsHtml = items.map(function (it, idx) {
    const f = allKp.find(function (r) { return r.komponen === komponen && r.kode_item_csv === it.kode_item && r.periode_tw === activePeriode; });
    const stImp = (f && f.status_implementasi) || 'SEBAGIAN';
    const stTl = (f && f.status_tl) || 'OPEN';
    const borderCol = stImp === 'YA' ? '#15803d' : stImp === 'TIDAK' ? '#b91c1c' : '#d97706';
    const verBadge = f ? renderVerifBadge(f.status_verifikasi) : '<span class="badge badge-dark">Belum Disimpan</span>';
    const revBox = (f && f.status_verifikasi === 'TIDAK_VALID')
      ? '<div class="alert alert-danger" style="margin-bottom:8px;padding:6px 8px;font-size:12px"><b>Masukan Revisi Ketua:</b> ' + escapeHtml(f.catatan_verifikasi_ketua || '-') + '</div>'
      : '';

    const impOpts = ['YA', 'SEBAGIAN', 'TIDAK'].map(function (v) {
      const lb = v === 'YA' ? 'YA (Terpenuhi · 10)' : v === 'SEBAGIAN' ? 'SEBAGIAN (5)' : 'TIDAK (0)';
      return '<option value="' + v + '"' + (stImp === v ? ' selected' : '') + '>' + lb + '</option>';
    }).join('');

    const tlOpts = ['OPEN', 'IN_PROGRESS', 'CLOSED'].map(function (v) {
      return '<option value="' + v + '"' + (stTl === v ? ' selected' : '') + '>TL: ' + v + '</option>';
    }).join('');

    return [
      '<div class="card kp-card-item" data-idx="' + idx + '" style="margin:0;border-left:4px solid ' + borderCol + '">',
      '  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;margin-bottom:8px">',
      '    <div><span class="badge badge-skp">' + escapeHtml(it.kode_item) + '</span> ' + verBadge + '<strong style="display:block;margin-top:4px">' + (idx + 1) + '. ' + escapeHtml(it.uraian_parameter) + '</strong></div>',
      '    <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center">',
      '      <select class="kp-imp" style="padding:4px 7px;border:1px solid var(--border-color);border-radius:6px;font-size:12px" ' + dis + '>' + impOpts + '</select>',
      '      <select class="kp-stl" style="padding:4px 7px;border:1px solid var(--border-color);border-radius:6px;font-size:12px" ' + dis + '>' + tlOpts + '</select>',
      '      <button type="button" class="btn btn-accent btn-xs btn-kp-ai" ' + dis + '>✨ AI</button>',
      '      <button type="button" class="btn btn-primary btn-xs btn-kp-one" ' + dis + '>💾 Simpan</button>',
      '      <button type="button" class="btn btn-outline-danger btn-xs btn-kp-rtl">+ Matriks RTL</button>',
      '    </div>',
      '  </div>',
      revBox,
      '  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:10px">',
      '    <div class="form-group"><label>Hasil Evaluasi Naratif (' + activePeriode + ')</label><textarea class="kp-eval" rows="2" placeholder="Hasil evaluasi implementasi..." ' + dis + '>' + escapeHtml((f && f.hasil_evaluasi_naratif) || '') + '</textarea></div>',
      '    <div class="form-group"><label>Rencana Tindak Lanjut (RTL)</label><textarea class="kp-rtl" rows="2" placeholder="Rencana perbaikan..." ' + dis + '>' + escapeHtml((f && f.rencana_tl) || '') + '</textarea></div>',
      '    <div class="form-group"><label>Realisasi Tindak Lanjut (TL)</label><textarea class="kp-tl" rows="2" placeholder="Realisasi pelaksanaan TL..." ' + dis + '>' + escapeHtml((f && f.realisasi_tl) || '') + '</textarea></div>',
      '  </div>',
      '</div>'
    ].join('\n');
  }).join('\n');

  body.innerHTML = [
    '<div class="card">',
    '  <div class="card-header">',
    '    <h3>Daftar 7 Item Evaluasi (' + activePeriode + ')</h3>',
    '    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">',
    '      <span class="badge ' + (scorePct >= 80 ? 'badge-ok' : 'badge-warn') + '">Skor Implementasi: ' + scorePct + '%</span>',
    '      <button type="button" id="kp-batch-btn" class="btn btn-primary btn-sm" ' + dis + '>⚡ Simpan Semua 7 Item (Batch 1× Klik)</button>',
    '    </div>',
    '  </div>',
    '  <div class="form-stack">' + cardsHtml + '</div>',
    '</div>'
  ].join('\n');

  const cardToRec = function (card) {
    const it = items[Number(card.dataset.idx)];
    const stImp = card.querySelector('.kp-imp').value;
    return {
      id_kp_prog: 'KP-' + ctx.year + '-' + activePeriode + '-' + it.kode_item,
      komponen: komponen, unit_tim: 'TIM_KP', periode_tw: activePeriode,
      kode_item_csv: it.kode_item, judul_item: it.uraian_parameter,
      skor_atau_jumlah: stImp === 'YA' ? 10 : stImp === 'SEBAGIAN' ? 5 : 0,
      status_implementasi: stImp,
      hasil_evaluasi_naratif: card.querySelector('.kp-eval').value.trim(),
      rencana_tl: card.querySelector('.kp-rtl').value.trim(),
      realisasi_tl: card.querySelector('.kp-tl').value.trim(),
      status_tl: card.querySelector('.kp-stl').value
    };
  };

  document.getElementById('kp-batch-btn').onclick = async function (e) {
    const btn = e.currentTarget;
    btn.disabled = true; btn.textContent = 'Menyimpan 7 item...';
    const recs = Array.from(body.querySelectorAll('.kp-card-item')).map(cardToRec);
    const r = await apiClient.saveBatch('kp_program', recs, ctx.year);
    btn.disabled = false; btn.textContent = '⚡ Simpan Semua 7 Item (Batch 1× Klik)';
    if (!r.ok) return showToast(r.error || 'Gagal menyimpan.', 'err');
    syncEngine.applySavedBatch('kp_program', r.records || recs, r.db_version, ctx.year);
    showToast('7 item ' + komponen + ' tersimpan instan.', 'ok');
    renderKpModule(ctx);
  };

  body.querySelectorAll('.kp-card-item').forEach(function (card) {
    const it = items[Number(card.dataset.idx)];
    card.querySelector('.btn-kp-ai').onclick = async function (e) {
      const btn = e.currentTarget;
      btn.disabled = true; btn.textContent = 'AI...';
      const r = await apiClient.generateAI({
        task_type: 'kp_eval',
        context_data: {
          komponen: komponen, periode: activePeriode, item: it.uraian_parameter,
          status_implementasi: card.querySelector('.kp-imp').value,
          catatan_awal: card.querySelector('.kp-eval').value.trim()
        }
      });
      btn.disabled = false; btn.textContent = '✨ AI';
      if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
      if (r.data && r.data.hasil_evaluasi_naratif) card.querySelector('.kp-eval').value = r.data.hasil_evaluasi_naratif;
      if (r.data && r.data.rencana_tl) card.querySelector('.kp-rtl').value = r.data.rencana_tl;
      if (r.data && r.data.realisasi_tl) card.querySelector('.kp-tl').value = r.data.realisasi_tl;
      showToast('Evaluasi, RTL & TL diisi AI (' + r.provider + ').', 'ok', 1800);
    };

    card.querySelector('.btn-kp-one').onclick = async function (e) {
      const btn = e.currentTarget;
      btn.disabled = true; btn.textContent = '...';
      const rec = cardToRec(card);
      const r = await apiClient.saveRecord('kp_program', rec, ctx.year);
      btn.disabled = false; btn.textContent = '💾 Simpan';
      if (!r.ok) return showToast(r.error || 'Gagal menyimpan.', 'err');
      syncEngine.applySavedRecord('kp_program', r.record, r.db_version, ctx.year);
      showToast(it.kode_item + ' tersimpan instan.', 'ok', 1800);
      renderKpModule(ctx);
    };

    card.querySelector('.btn-kp-rtl').onclick = function () {
      openRtlDrawer({
        source_modul: komponen, unit_tim: 'TIM_KP',
        source_ref_id: 'KP-' + ctx.year + '-' + activePeriode + '-' + it.kode_item,
        kode_klaster_ilp: 'K1', periode_asal: activePeriode,
        masalah_ringkas: '[' + it.kode_item + '] ' + it.uraian_parameter + ' — ' + card.querySelector('.kp-eval').value.trim()
      });
    };
  });
}

/* ==================== REKAP SURVEI BUDAYA MUTU (TIM KP) ==================== */
function renderRekapBudaya(body, ctx) {
  const history = syncEngine.getTable('kp_program', ctx.year).filter(function (r) { return r.komponen === 'REKAP_BUDAYA'; });
  const cur = history.find(function (r) { return r.periode_tw === activePeriode; }) || null;
  let meta = { jumlah_responden: 40, dimensi_skor: BUDAYA_DIMENSI.map(function () { return 80; }) };
  if (cur && cur.ringkasan_anonim_json) {
    try { meta = Object.assign({}, meta, JSON.parse(cur.ringkasan_anonim_json)); } catch (_) {}
  }
  const canWrite = rbac.canWriteUnit('TIM_KP');
  const dis = canWrite ? '' : 'disabled';

  const dimInputs = BUDAYA_DIMENSI.map(function (nm, i) {
    const val = (meta.dimensi_skor && meta.dimensi_skor[i] !== undefined) ? meta.dimensi_skor[i] : 80;
    return '<div class="form-group"><label style="font-size:12px">D' + (i + 1) + '. ' + escapeHtml(nm) + ' (%)</label><input type="number" class="bdy-dim" min="0" max="100" step="0.1" value="' + val + '" required ' + dis + ' /></div>';
  }).join('');

  const stlOpts = ['OPEN', 'IN_PROGRESS', 'CLOSED'].map(function (st) {
    return '<option value="' + st + '"' + (((cur && cur.status_tl) || 'OPEN') === st ? ' selected' : '') + '>' + st + '</option>';
  }).join('');

  const histRows = history.length === 0
    ? '<tr><td colspan="5" style="color:var(--text-muted)">Belum ada rekap survei budaya tersimpan.</td></tr>'
    : history.map(function (h) {
        return '<tr><td><b>' + escapeHtml(h.periode_tw) + '</b></td><td><b>' + escapeHtml(h.skor_atau_jumlah) + '%</b></td><td><small>' + escapeHtml(h.hasil_evaluasi_naratif || '-') + '</small></td><td><small><b>RTL:</b> ' + escapeHtml(h.rencana_tl || '-') + '<br/><b>TL:</b> ' + escapeHtml(h.realisasi_tl || '-') + '</small></td><td><span class="badge badge-warn">' + escapeHtml(h.status_tl || 'OPEN') + '</span><br/>' + renderVerifBadge(h.status_verifikasi) + '</td></tr>';
      }).join('');

  body.innerHTML = [
    '<div class="card">',
    '  <div class="card-header"><h3>Rekapitulasi Survei Budaya Mutu &amp; KP (' + activePeriode + ')</h3>',
    '  <div style="display:flex;gap:8px;align-items:center"><span id="bdy-avg" class="badge badge-info">Skor: -</span><button type="button" id="bdy-ai" class="btn btn-accent btn-sm" ' + dis + '>✨ Susun Evaluasi, RTL &amp; TL (AI)</button></div></div>',
    '  <form id="bdy-form" class="form-stack">',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Jumlah Responden Staf (n)</label><input type="number" id="bdy-n" name="jumlah_responden" min="1" value="' + (meta.jumlah_responden || 40) + '" required ' + dis + ' /></div>',
    '      <div class="form-group"><label>Status TL &amp; URL Bukti Drive</label><div style="display:flex;gap:6px"><select name="status_tl" style="width:130px" ' + dis + '>' + stlOpts + '</select><input type="url" name="bukti_drive_ref" value="' + escapeHtml((cur && cur.bukti_drive_ref) || '') + '" placeholder="URL bukti Drive" style="flex:1" ' + dis + ' /></div></div>',
    '    </div>',
    '    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:8px;background:var(--bg-muted);padding:12px;border-radius:8px">' + dimInputs + '</div>',
    '    <div id="bdy-hl" class="alert alert-info"></div>',
    '    <div class="form-group"><label>Hasil Evaluasi Naratif Survei Budaya Mutu</label><textarea id="bdy-eval" name="hasil_evaluasi_naratif" rows="3" required ' + dis + '>' + escapeHtml((cur && cur.hasil_evaluasi_naratif) || '') + '</textarea></div>',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Rencana Tindak Lanjut (RTL)</label><textarea id="bdy-rtl" name="rencana_tl" rows="3" required ' + dis + '>' + escapeHtml((cur && cur.rencana_tl) || '') + '</textarea></div>',
    '      <div class="form-group"><label>Realisasi Tindak Lanjut (TL)</label><textarea id="bdy-tl" name="realisasi_tl" rows="3" ' + dis + '>' + escapeHtml((cur && cur.realisasi_tl) || '') + '</textarea></div>',
    '    </div>',
    '    <div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" id="bdy-to-rtl" class="btn btn-outline-danger btn-sm">+ Kirim ke Matriks RTL</button><button type="submit" class="btn btn-primary btn-sm" ' + dis + '>💾 Simpan Rekap Budaya</button></div>',
    '  </form>',
    '</div>',
    '<div class="card"><div class="card-header"><h3>Riwayat Rekap Budaya Mutu (' + history.length + ')</h3></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Periode</th><th>Skor (%)</th><th>Evaluasi Naratif</th><th>RTL &amp; TL</th><th>Status</th></tr></thead><tbody>' + histRows + '</tbody></table></div></div>'
  ].join('\n');

  const calc = function () {
    const scores = Array.from(body.querySelectorAll('.bdy-dim')).map(function (el) { return Number(el.value || 0); });
    const avg = Math.round((scores.reduce(function (a, b) { return a + b; }, 0) / scores.length) * 100) / 100;
    const ranked = scores.map(function (v, i) { return { nama: 'D' + (i + 1) + ' (' + BUDAYA_DIMENSI[i] + ')', skor: v }; })
      .sort(function (a, b) { return a.skor - b.skor; });
    const low3 = ranked.slice(0, 3);
    const high1 = ranked[ranked.length - 1];
    const b = document.getElementById('bdy-avg');
    b.className = 'badge ' + (avg >= 75 ? 'badge-ok' : avg >= 60 ? 'badge-warn' : 'badge-danger');
    b.textContent = 'Rata-rata Positif: ' + avg + '%';
    document.getElementById('bdy-hl').innerHTML = '<strong>Terkuat:</strong> ' + escapeHtml(high1.nama) + ' (' + high1.skor + '%) · <strong>3 Terlemah:</strong> ' + low3.map(function (x) { return '<span class="badge badge-warn" style="margin-right:4px">' + escapeHtml(x.nama) + ': ' + x.skor + '%</span>'; }).join('');
    return { scores: scores, avg: avg, low3: low3, high1: high1 };
  };
  body.querySelectorAll('.bdy-dim').forEach(function (el) { el.addEventListener('input', calc); });
  calc();

  document.getElementById('bdy-ai').onclick = async function (e) {
    const btn = e.currentTarget; const c = calc();
    btn.disabled = true; btn.textContent = 'AI menyusun...';
    const r = await apiClient.generateAI({
      task_type: 'kp_eval',
      context_data: { komponen: 'REKAP_SURVEI_BUDAYA_MUTU', periode: activePeriode, responden: Number(document.getElementById('bdy-n').value || 0), rata_rata: c.avg, terkuat: c.high1, tiga_terlemah: c.low3 }
    });
    btn.disabled = false; btn.textContent = '✨ Susun Evaluasi, RTL & TL (AI)';
    if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
    if (r.data && r.data.hasil_evaluasi_naratif) document.getElementById('bdy-eval').value = r.data.hasil_evaluasi_naratif;
    if (r.data && r.data.rencana_tl) document.getElementById('bdy-rtl').value = r.data.rencana_tl;
    if (r.data && r.data.realisasi_tl) document.getElementById('bdy-tl').value = r.data.realisasi_tl;
    showToast('Evaluasi, RTL & TL diisi AI (' + r.provider + ').', 'ok');
  };

  document.getElementById('bdy-to-rtl').onclick = function () {
    const c = calc();
    openRtlDrawer({
      source_modul: 'BUDAYA_KP', unit_tim: 'TIM_KP', source_ref_id: 'KP-BDY-' + ctx.year + '-' + activePeriode,
      kode_klaster_ilp: 'K1', periode_asal: activePeriode,
      masalah_ringkas: 'Survei Budaya Mutu ' + activePeriode + ' (' + c.avg + '%): fokus perbaikan 3 dimensi terlemah.'
    });
  };

  document.getElementById('bdy-form').onsubmit = async function (e) {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const c = calc();
    const rec = {
      id_kp_prog: 'KP-BDY-' + ctx.year + '-' + activePeriode, komponen: 'REKAP_BUDAYA', unit_tim: 'TIM_KP',
      periode_tw: activePeriode, kode_item_csv: 'BUDAYA-KP', judul_item: 'Rekap Survei Budaya Mutu (' + activePeriode + ')',
      skor_atau_jumlah: c.avg, status_implementasi: c.avg >= 75 ? 'BAIK' : c.avg >= 60 ? 'CUKUP' : 'PERLU_PERBAIKAN',
      ringkasan_anonim_json: JSON.stringify({ jumlah_responden: Number(fd.jumlah_responden || 0), dimensi_skor: c.scores, terlemah: c.low3 }),
      hasil_evaluasi_naratif: fd.hasil_evaluasi_naratif.trim(), rencana_tl: fd.rencana_tl.trim(),
      realisasi_tl: fd.realisasi_tl.trim(), status_tl: fd.status_tl, bukti_drive_ref: fd.bukti_drive_ref || ''
    };
    const r = await apiClient.saveRecord('kp_program', rec, ctx.year);
    if (!r.ok) return showToast(r.error || 'Gagal menyimpan.', 'err');
    syncEngine.applySavedRecord('kp_program', r.record, r.db_version, ctx.year);
    showToast('Rekap Survei Budaya Mutu tersimpan instan.', 'ok');
    renderKpModule(ctx);
  };
}

/* ==================== REKAP LAPORAN IKP (TIM KP) ==================== */
function renderRekapIkp(body, ctx) {
  const history = syncEngine.getTable('kp_program', ctx.year).filter(function (r) { return r.komponen === 'REKAP_IKP'; });
  const cur = history.find(function (r) { return r.periode_tw === activePeriode; }) || null;
  let meta = { kpcs: 0, knc: 0, ktc: 0, ktd: 0, sentinel: 0, biru: 0, hijau: 0, kuning: 0, merah: 0, ringkasan_rca: '' };
  if (cur && cur.ringkasan_anonim_json) {
    try { meta = Object.assign({}, meta, JSON.parse(cur.ringkasan_anonim_json)); } catch (_) {}
  }
  const canWrite = rbac.canWriteUnit('TIM_KP');
  const dis = canWrite ? '' : 'disabled';

  const stlOpts = ['OPEN', 'IN_PROGRESS', 'CLOSED'].map(function (st) {
    return '<option value="' + st + '"' + (((cur && cur.status_tl) || 'OPEN') === st ? ' selected' : '') + '>' + st + '</option>';
  }).join('');

  const histRows = history.length === 0
    ? '<tr><td colspan="5" style="color:var(--text-muted)">Belum ada rekap laporan IKP tersimpan.</td></tr>'
    : history.map(function (h) {
        let d = {};
        try { d = JSON.parse(h.ringkasan_anonim_json || '{}'); } catch (_) {}
        return '<tr><td><b>' + escapeHtml(h.periode_tw) + '</b></td><td><b>' + escapeHtml(h.skor_atau_jumlah) + ' kasus</b><br/><small>KPCS:' + (d.kpcs || 0) + ' KNC:' + (d.knc || 0) + ' KTC:' + (d.ktc || 0) + ' KTD:' + (d.ktd || 0) + ' Sent:' + (d.sentinel || 0) + '</small></td><td><small>' + escapeHtml(h.hasil_evaluasi_naratif || '-') + '</small></td><td><small><b>RTL:</b> ' + escapeHtml(h.rencana_tl || '-') + '<br/><b>TL:</b> ' + escapeHtml(h.realisasi_tl || '-') + '</small></td><td><span class="badge badge-warn">' + escapeHtml(h.status_tl || 'OPEN') + '</span><br/>' + renderVerifBadge(h.status_verifikasi) + '</td></tr>';
      }).join('');

  body.innerHTML = [
    '<div class="card">',
    '  <div class="card-header"><h3>Rekapitulasi Laporan Insiden Keselamatan Pasien (IKP — ' + activePeriode + ')</h3>',
    '  <div style="display:flex;gap:8px;align-items:center"><span id="ikp-tot" class="badge badge-ok">Nihil (0)</span><button type="button" id="ikp-ai" class="btn btn-accent btn-sm" ' + dis + '>✨ Susun Evaluasi, RTL &amp; TL (AI)</button></div></div>',
    '  <form id="ikp-form" class="form-stack">',
    '    <div style="background:var(--bg-muted);padding:12px;border-radius:8px">',
    '      <strong style="font-size:12px;color:var(--brand-navy);display:block;margin-bottom:6px">Jumlah Insiden per Jenis (' + activePeriode + ')</strong>',
    '      <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:10px">',
    '        <div class="form-group"><label>KPCS</label><input type="number" class="ikp-cnt" name="kpcs" min="0" value="' + (meta.kpcs || 0) + '" ' + dis + ' /></div>',
    '        <div class="form-group"><label>KNC</label><input type="number" class="ikp-cnt" name="knc" min="0" value="' + (meta.knc || 0) + '" ' + dis + ' /></div>',
    '        <div class="form-group"><label>KTC</label><input type="number" class="ikp-cnt" name="ktc" min="0" value="' + (meta.ktc || 0) + '" ' + dis + ' /></div>',
    '        <div class="form-group"><label>KTD</label><input type="number" class="ikp-cnt" name="ktd" min="0" value="' + (meta.ktd || 0) + '" ' + dis + ' /></div>',
    '        <div class="form-group"><label>SENTINEL</label><input type="number" class="ikp-cnt" name="sentinel" min="0" value="' + (meta.sentinel || 0) + '" ' + dis + ' /></div>',
    '      </div>',
    '      <strong style="font-size:12px;color:var(--brand-navy);display:block;margin-bottom:6px">Distribusi Grading Warna Risiko</strong>',
    '      <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:8px">',
    '        <div class="form-group"><label style="color:#1d4ed8">Biru</label><input type="number" name="biru" min="0" value="' + (meta.biru || 0) + '" ' + dis + ' /></div>',
    '        <div class="form-group"><label style="color:#15803d">Hijau</label><input type="number" name="hijau" min="0" value="' + (meta.hijau || 0) + '" ' + dis + ' /></div>',
    '        <div class="form-group"><label style="color:#b45309">Kuning (RCA)</label><input type="number" name="kuning" min="0" value="' + (meta.kuning || 0) + '" ' + dis + ' /></div>',
    '        <div class="form-group"><label style="color:#b91c1c">Merah (RCA)</label><input type="number" name="merah" min="0" value="' + (meta.merah || 0) + '" ' + dis + ' /></div>',
    '      </div>',
    '    </div>',
    '    <div class="form-group"><label>Ringkasan Investigasi Sederhana / RCA (Anonim)</label><textarea id="ikp-rca" name="ringkasan_rca" rows="2" ' + dis + '>' + escapeHtml(meta.ringkasan_rca || '') + '</textarea></div>',
    '    <div class="form-group"><label>Hasil Evaluasi Naratif Pelaporan IKP</label><textarea id="ikp-eval" name="hasil_evaluasi_naratif" rows="3" required ' + dis + '>' + escapeHtml((cur && cur.hasil_evaluasi_naratif) || '') + '</textarea></div>',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Rencana Tindak Lanjut (RTL)</label><textarea id="ikp-rtl" name="rencana_tl" rows="3" required ' + dis + '>' + escapeHtml((cur && cur.rencana_tl) || '') + '</textarea></div>',
    '      <div class="form-group"><label>Realisasi Tindak Lanjut (TL)</label><textarea id="ikp-tl" name="realisasi_tl" rows="3" ' + dis + '>' + escapeHtml((cur && cur.realisasi_tl) || '') + '</textarea></div>',
    '    </div>',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Status TL</label><select name="status_tl" ' + dis + '>' + stlOpts + '</select></div>',
    '      <div class="form-group"><label>URL Bukti e-Report / Drive</label><input type="url" name="bukti_drive_ref" value="' + escapeHtml((cur && cur.bukti_drive_ref) || '') + '" ' + dis + ' /></div>',
    '    </div>',
    '    <div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" id="ikp-to-rtl" class="btn btn-outline-danger btn-sm">+ Kirim ke Matriks RTL</button><button type="submit" class="btn btn-primary btn-sm" ' + dis + '>💾 Simpan Rekap IKP</button></div>',
    '  </form>',
    '</div>',
    '<div class="card"><div class="card-header"><h3>Riwayat Rekap Laporan IKP (' + history.length + ')</h3></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Periode</th><th>Total &amp; Rincian</th><th>Evaluasi Naratif</th><th>RTL &amp; TL</th><th>Status</th></tr></thead><tbody>' + histRows + '</tbody></table></div></div>'
  ].join('\n');

  const updTot = function () {
    const f = document.getElementById('ikp-form');
    const tot = ['kpcs', 'knc', 'ktc', 'ktd', 'sentinel'].reduce(function (s, k) { return s + Number(f.querySelector('[name="' + k + '"]').value || 0); }, 0);
    const b = document.getElementById('ikp-tot');
    b.className = 'badge ' + (tot === 0 ? 'badge-ok' : 'badge-danger');
    b.textContent = tot === 0 ? 'Nihil Insiden (0)' : ('Total: ' + tot + ' Kasus');
    return tot;
  };
  body.querySelectorAll('.ikp-cnt').forEach(function (el) { el.addEventListener('input', updTot); });
  updTot();

  document.getElementById('ikp-ai').onclick = async function (e) {
    const btn = e.currentTarget;
    const fd = Object.fromEntries(new FormData(document.getElementById('ikp-form')).entries());
    const tot = updTot();
    btn.disabled = true; btn.textContent = 'AI menyusun...';
    const r = await apiClient.generateAI({
      task_type: 'kp_eval',
      context_data: { komponen: 'REKAP_LAPORAN_IKP', periode: activePeriode, total: tot, rincian: fd }
    });
    btn.disabled = false; btn.textContent = '✨ Susun Evaluasi, RTL & TL (AI)';
    if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
    if (r.data && r.data.hasil_evaluasi_naratif) document.getElementById('ikp-eval').value = r.data.hasil_evaluasi_naratif;
    if (r.data && r.data.rencana_tl) document.getElementById('ikp-rtl').value = r.data.rencana_tl;
    if (r.data && r.data.realisasi_tl) document.getElementById('ikp-tl').value = r.data.realisasi_tl;
    showToast('Evaluasi, RTL & TL IKP diisi AI (' + r.provider + ').', 'ok');
  };

  document.getElementById('ikp-to-rtl').onclick = function () {
    openRtlDrawer({
      source_modul: 'REKAP_IKP', unit_tim: 'TIM_KP', source_ref_id: 'KP-IKP-' + ctx.year + '-' + activePeriode,
      kode_klaster_ilp: 'K5', periode_asal: activePeriode,
      masalah_ringkas: 'Rekap IKP ' + activePeriode + ' (' + updTot() + ' kasus): ' + document.getElementById('ikp-eval').value.trim()
    });
  };

  document.getElementById('ikp-form').onsubmit = async function (e) {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const tot = updTot();
    const rec = {
      id_kp_prog: 'KP-IKP-' + ctx.year + '-' + activePeriode, komponen: 'REKAP_IKP', unit_tim: 'TIM_KP',
      periode_tw: activePeriode, kode_item_csv: 'IKP-REKAP', judul_item: 'Rekap Laporan IKP (' + activePeriode + ')',
      skor_atau_jumlah: tot, status_implementasi: tot === 0 ? 'NIHIL_INSIDEN' : 'TERLAPOR_DITINDAKLANJUTI',
      ringkasan_anonim_json: JSON.stringify({
        kpcs: Number(fd.kpcs || 0), knc: Number(fd.knc || 0), ktc: Number(fd.ktc || 0),
        ktd: Number(fd.ktd || 0), sentinel: Number(fd.sentinel || 0),
        biru: Number(fd.biru || 0), hijau: Number(fd.hijau || 0), kuning: Number(fd.kuning || 0), merah: Number(fd.merah || 0),
        ringkasan_rca: fd.ringkasan_rca || ''
      }),
      hasil_evaluasi_naratif: fd.hasil_evaluasi_naratif.trim(), rencana_tl: fd.rencana_tl.trim(),
      realisasi_tl: fd.realisasi_tl.trim(), status_tl: fd.status_tl, bukti_drive_ref: fd.bukti_drive_ref || ''
    };
    const r = await apiClient.saveRecord('kp_program', rec, ctx.year);
    if (!r.ok) return showToast(r.error || 'Gagal menyimpan.', 'err');
    syncEngine.applySavedRecord('kp_program', r.record, r.db_version, ctx.year);
    showToast('Rekap Laporan IKP tersimpan instan.', 'ok');
    renderKpModule(ctx);
  };
}

function renderVerifBadge(st) {
  if (st === 'VALID') return '<span class="badge badge-ok">✓ Valid</span>';
  if (st === 'TIDAK_VALID') return '<span class="badge badge-danger">✗ Revisi</span>';
  return '<span class="badge badge-info">⏳ Menunggu</span>';
}

export default {
  id: 'mod-kp',
  async mount(container, ctx) {
    hostEl = container;
    activePeriode = ['TW1', 'TW2', 'TW3', 'TW4', 'TAHUNAN'].includes(ctx.period) ? ctx.period : 'TW1';
    await syncEngine.loadYear(ctx.year, false);
    renderKpModule(ctx);
  },
  onSync(ctx) { renderKpModule(ctx); },
  unmount() { hostEl = null; }
};
