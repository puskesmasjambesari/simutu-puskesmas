import { APP_CONFIG } from '../../config/app.config.js';
import { rbac } from '../core/rbac.js';
import { calcEngine } from '../core/calc-engine.js';
import { escapeHtml } from '../core/store.js';
import { buildKopSuratHTML } from '../components/kop-surat.js';
import { buildIndicatorBarChartSVG } from '../components/svg-charts.js';

const BULAN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
const PERIOD_MONTHS = {
  TW1: [1, 2, 3], TW2: [4, 5, 6], TW3: [7, 8, 9], TW4: [10, 11, 12],
  TAHUNAN: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
};
const PERIOD_TITLES = {
  TW1: 'TRIWULAN I (JANUARI – MARET)',
  TW2: 'TRIWULAN II (APRIL – JUNI)',
  TW3: 'TRIWULAN III (JULI – SEPTEMBER)',
  TW4: 'TRIWULAN IV (OKTOBER – DESEMBER)',
  TAHUNAN: 'TAHUNAN (JANUARI – DESEMBER)'
};

/* ==================== DASAR HUKUM LENGKAP TANPA SINGKATAN ==================== */
const FULL_LEGAL_BASIS = [
  { scopes: ['ALL', 'TIM_KP', 'TIM_PPI', 'TIM_MFK', 'TIM_K3', 'TIM_MR', 'TIM_SKM', 'TIM_AUDIT', 'K1', 'K2', 'K3', 'K4', 'K5'], text: 'Undang-Undang Nomor 17 Tahun 2023 tentang Kesehatan.' },
  { scopes: ['ALL', 'TIM_KP', 'TIM_PPI', 'TIM_MFK', 'TIM_K3', 'TIM_MR', 'TIM_SKM', 'TIM_AUDIT', 'K1', 'K2', 'K3', 'K4', 'K5'], text: 'Peraturan Menteri Kesehatan Nomor 19 Tahun 2024 tentang Penyelenggaraan Pusat Kesehatan Masyarakat.' },
  { scopes: ['ALL', 'TIM_KP', 'TIM_PPI', 'TIM_SKM', 'K1', 'K2', 'K3', 'K4', 'K5'], text: 'Peraturan Menteri Kesehatan Nomor 30 Tahun 2022 tentang Indikator Nasional Mutu Pelayanan Kesehatan Tempat Praktik Mandiri Dokter dan Dokter Gigi, Klinik, Pusat Kesehatan Masyarakat, Rumah Sakit, Laboratorium Kesehatan, dan Unit Transfusi Darah.' },
  { scopes: ['ALL', 'TIM_KP', 'TIM_PPI', 'TIM_MFK', 'TIM_K3', 'TIM_MR', 'TIM_SKM', 'TIM_AUDIT', 'K1', 'K2', 'K3', 'K4', 'K5'], text: 'Peraturan Menteri Kesehatan Nomor 34 Tahun 2022 tentang Akreditasi Pusat Kesehatan Masyarakat, Klinik, Laboratorium Kesehatan, Unit Transfusi Darah, Tempat Praktik Mandiri Dokter, dan Tempat Praktik Mandiri Dokter Gigi.' },
  { scopes: ['ALL', 'TIM_PPI', 'TIM_MFK', 'K4', 'K5'], text: 'Peraturan Menteri Kesehatan Nomor 27 Tahun 2017 tentang Pedoman Pencegahan dan Pengendalian Infeksi di Fasilitas Pelayanan Kesehatan.' },
  { scopes: ['ALL', 'TIM_KP', 'K2', 'K3', 'K5'], text: 'Peraturan Menteri Kesehatan Nomor 11 Tahun 2017 tentang Keselamatan Pasien.' },
  { scopes: ['ALL', 'TIM_K3', 'TIM_MFK', 'K1'], text: 'Peraturan Menteri Kesehatan Nomor 52 Tahun 2018 tentang Keselamatan dan Kesehatan Kerja di Fasilitas Pelayanan Kesehatan.' },
  { scopes: ['ALL', 'TIM_SKM', 'K1'], text: 'Peraturan Menteri Pendayagunaan Aparatur Negara dan Reformasi Birokrasi Nomor 14 Tahun 2017 tentang Pedoman Penyusunan Survei Kepuasan Masyarakat Unit Penyelenggara Pelayanan Publik.' },
  { scopes: ['ALL', 'TIM_KP', 'TIM_PPI', 'TIM_MFK', 'TIM_K3', 'TIM_MR', 'TIM_SKM', 'TIM_AUDIT', 'K1', 'K2', 'K3', 'K4', 'K5'], text: 'Keputusan Menteri Kesehatan Nomor HK.01.07/MENKES/165/2023 tentang Standar Akreditasi Pusat Kesehatan Masyarakat.' },
  { scopes: ['ALL', 'TIM_KP', 'TIM_PPI', 'TIM_MFK', 'TIM_K3', 'TIM_MR', 'TIM_SKM', 'TIM_AUDIT', 'K1', 'K2', 'K3', 'K4', 'K5'], text: 'Keputusan Direktur Jenderal Pelayanan Kesehatan Nomor HK.02.02/D/4871/2023 tentang Instrumen Survei Akreditasi Pusat Kesehatan Masyarakat.' }
];

/* ==================== BREAKDOWN LAPORAN PER TIM & KESELURUHAN (ZERO OVERLAP) ==================== */
export const REPORT_SCOPES = {
  ALL:       { code: 'ALL',       label: 'Keseluruhan Puskesmas (Ketua Mutu)', title: 'LAPORAN PELAKSANAAN PROGRAM MUTU, KESELAMATAN PASIEN, MANAJEMEN RISIKO, PENCEGAHAN DAN PENGENDALIAN INFEKSI, DAN AUDIT INTERNAL', signLeftRole: 'Ketua Mutu', chapters: { bab2: true, bab3: true, bab4: true, bab5: true } },
  TIM_KP:    { code: 'TIM_KP',    label: 'Tim Keselamatan Pasien (KP)', title: 'LAPORAN PELAKSANAAN PROGRAM KESELAMATAN PASIEN (6 SKP, 7 STANDAR, 7 LANGKAH, SURVEI BUDAYA MUTU, DAN REKAPITULASI IKP)', signLeftRole: 'Ketua Tim Keselamatan Pasien', chapters: { bab2: true, bab3: false, bab4: true, bab5: true } },
  TIM_PPI:   { code: 'TIM_PPI',   label: 'Tim Pencegahan & Pengendalian Infeksi (PPI)', title: 'LAPORAN PELAKSANAAN PROGRAM PENCEGAHAN DAN PENGENDALIAN INFEKSI (INDIKATOR PPI, SURVEILANS HAIs, 3 ICRA, DAN AUDIT PPI)', signLeftRole: 'Ketua Tim PPI', chapters: { bab2: true, bab3: true, bab4: true, bab5: true } },
  TIM_MFK:   { code: 'TIM_MFK',   label: 'Tim Manajemen Fasilitas & Keselamatan (MFK / HVA)', title: 'LAPORAN MANAJEMEN FASILITAS DAN KESELAMATAN (HAZARD VULNERABILITY ANALYSIS / HVA)', signLeftRole: 'Ketua Tim MFK', chapters: { bab2: false, bab3: true, bab4: false, bab5: true } },
  TIM_K3:    { code: 'TIM_K3',    label: 'Tim Keselamatan & Kesehatan Kerja (K3 / HRA)', title: 'LAPORAN PELAKSANAAN KESELAMATAN DAN KESEHATAN KERJA (HAZARD AND RISK ASSESSMENT / HRA)', signLeftRole: 'Ketua Tim K3', chapters: { bab2: false, bab3: true, bab4: false, bab5: true } },
  TIM_MR:    { code: 'TIM_MR',    label: 'Tim Manajemen Risiko (MR)', title: 'LAPORAN PELAKSANAAN MANAJEMEN RISIKO DAN PEMANTAUAN PROFIL RISIKO PUSKESMAS', signLeftRole: 'Ketua Tim Manajemen Risiko', chapters: { bab2: false, bab3: true, bab4: false, bab5: true } },
  TIM_SKM:   { code: 'TIM_SKM',   label: 'Tim Survei Kepuasan Masyarakat (SKM)', title: 'LAPORAN HASIL SURVEI KEPUASAN MASYARAKAT (SKM 9 UNSUR) DAN TINDAK LANJUT PERBAIKAN', signLeftRole: 'Ketua Tim SKM', chapters: { bab2: true, bab3: false, bab4: true, bab5: true } },
  TIM_AUDIT: { code: 'TIM_AUDIT', label: 'Tim Audit Internal', title: 'LAPORAN PELAKSANAAN AUDIT INTERNAL DAN PEMANTAUAN TINDAK LANJUT TEMUAN', signLeftRole: 'Ketua Tim Audit Internal', chapters: { bab2: false, bab3: false, bab4: true, bab5: true } },
  K1:        { code: 'K1',        label: 'Klaster 1: Manajemen', title: 'LAPORAN CAPAIAN MUTU PELAYANAN KLASTER 1 (MANAJEMEN)', signLeftRole: 'Penanggung Jawab Klaster 1', chapters: { bab2: true, bab3: false, bab4: false, bab5: true } },
  K2:        { code: 'K2',        label: 'Klaster 2: Ibu & Anak', title: 'LAPORAN CAPAIAN MUTU PELAYANAN KLASTER 2 (KESEHATAN IBU DAN ANAK)', signLeftRole: 'Penanggung Jawab Klaster 2', chapters: { bab2: true, bab3: false, bab4: false, bab5: true } },
  K3:        { code: 'K3',        label: 'Klaster 3: Dewasa & Lansia', title: 'LAPORAN CAPAIAN MUTU PELAYANAN KLASTER 3 (DEWASA DAN LANJUT USIA)', signLeftRole: 'Penanggung Jawab Klaster 3', chapters: { bab2: true, bab3: false, bab4: false, bab5: true } },
  K4:        { code: 'K4',        label: 'Klaster 4: P2 & Kesling', title: 'LAPORAN CAPAIAN MUTU PELAYANAN KLASTER 4 (PENANGGULANGAN PENYAKIT MENULAR DAN KESLING)', signLeftRole: 'Penanggung Jawab Klaster 4', chapters: { bab2: true, bab3: false, bab4: false, bab5: true } },
  K5:        { code: 'K5',        label: 'Klaster 5: Lintas Klaster', title: 'LAPORAN CAPAIAN MUTU PELAYANAN LINTAS KLASTER', signLeftRole: 'Penanggung Jawab Lintas Klaster', chapters: { bab2: true, bab3: false, bab4: false, bab5: true } }
};

export function getAllowedScopesForUser(user) {
  if (rbac.isGlobalViewer()) {
    return Object.keys(REPORT_SCOPES).map(function (k) { return REPORT_SCOPES[k]; });
  }
  const u = (user && user.unit_tim) || '';
  if (REPORT_SCOPES[u]) return [REPORT_SCOPES[u]];
  return [REPORT_SCOPES.K1];
}

/**
 * Merakit paket laporan instan langsung dari snapshot syncEngine + filter ketat unit_tim
 */
export function buildScopedBundleFromSnapshot(snap, year, period, scopeCode) {
  const t = (snap && snap.tables) || {};
  const months = PERIOD_MONTHS[period] || [1, 2, 3];
  const isAll = scopeCode === 'ALL';
  const isKlaster = ['K1', 'K2', 'K3', 'K4', 'K5'].includes(scopeCode);

  const pen = (t.penetapan || []).filter(function (p) {
    if (p.status_aktif !== 'YA') return false;
    if (isAll) return true;
    if (scopeCode === 'TIM_KP') return p.modul === 'SKP' || p.unit_tim === 'TIM_KP';
    if (scopeCode === 'TIM_PPI') return ['PPI', 'HAIS'].includes(p.modul) || p.unit_tim === 'TIM_PPI';
    if (scopeCode === 'TIM_SKM') return p.kode_indikator_csv === 'INM-06' || p.unit_tim === 'TIM_SKM';
    if (isKlaster) return p.unit_tim === scopeCode || p.kode_klaster_ilp === scopeCode;
    return false;
  });
  const penIds = new Set(pen.map(function (p) { return String(p.id_penetapan); }));

  const cap = (t.capaian || []).filter(function (c) {
    return months.includes(Number(c.bulan)) && (isAll || penIds.has(String(c.id_penetapan)));
  });

  const risiko = (t.risiko || []).filter(function (r) {
    if (isAll) return true;
    if (scopeCode === 'TIM_MFK') return r.modul === 'HVA_MFK';
    if (scopeCode === 'TIM_K3') return r.modul === 'HRA_K3';
    if (scopeCode === 'TIM_MR') return r.modul === 'PROFI_MR';
    return false;
  });

  const icra = (t.icra || []).filter(function () {
    return isAll || scopeCode === 'TIM_PPI';
  });
  const icraIds = new Set(icra.map(function (i) { return String(i.id_icra); }));
  const icraMon = (t.icra_monitoring || []).filter(function (m) { return icraIds.has(String(m.id_icra)); });

  const audit = (t.audit || []).filter(function (a) {
    const pOk = period === 'TAHUNAN' || a.periode_tw === period;
    if (!pOk) return false;
    if (isAll) return true;
    if (scopeCode === 'TIM_AUDIT') return a.modul === 'AUDIT_INTERNAL';
    if (scopeCode === 'TIM_PPI') return a.modul === 'AUDIT_PPI';
    return false;
  });

  const skm = (t.skm || []).filter(function () { return isAll || scopeCode === 'TIM_SKM'; });

  const kp = (t.kp_program || []).filter(function (k) {
    const pOk = period === 'TAHUNAN' || k.periode_tw === period || !k.periode_tw;
    return pOk && (isAll || scopeCode === 'TIM_KP');
  });

  const rtl = (t.rtl || []).filter(function (r) {
    return isAll || r.unit_tim === scopeCode || (isKlaster && r.kode_klaster_ilp === scopeCode);
  });
  const rtlIds = new Set(rtl.map(function (r) { return String(r.id_rtl); }));

  const rtm = (t.rtm || []).filter(function (m) {
    const pOk = period === 'TAHUNAN' || m.periode_rtm === period;
    return pOk && (isAll || m.unit_tim === scopeCode || rtlIds.has(String(m.id_rtl_terkait)));
  });

  const totalCap = cap.length;
  const validCap = cap.filter(function (c) { return c.status_verifikasi === 'VALID'; }).length;
  const lockRec = (t.period_lock || []).find(function (l) { return l.periode_kode === period; }) || { periode_kode: period, status_kunci: 'OPEN' };
  const draftKey = 'LAP-' + year + '-' + period + '-' + scopeCode;
  const savedDraft = (t.report_drafts || []).find(function (d) { return d.id_draft === draftKey; }) || null;

  return {
    year: String(year),
    period: period,
    scopeCode: scopeCode,
    config: snap.config || [],
    period_lock: lockRec,
    saved_draft: savedDraft,
    pre_flight: {
      total_entries: totalCap,
      valid_entries: validCap,
      unverified_entries: totalCap - validCap,
      valid_percent: totalCap > 0 ? Math.round((validCap / totalCap) * 100) : 100,
      is_ready_for_final_lock: (totalCap - validCap) === 0
    },
    data: {
      penetapan: pen, capaian_bulanan: cap, risiko: risiko, icra: icra,
      icra_monitoring: icraMon, audit: audit, skm: skm, kp_program: kp, rtl: rtl, rtm: rtm
    }
  };
}

export function computeBundleMetrics(bundle, onlyValid = false) {
  const months = PERIOD_MONTHS[bundle.period] || [1, 2, 3];
  const pen = bundle.data.penetapan || [];
  const rawCap = bundle.data.capaian_bulanan || [];
  const capSrc = onlyValid ? rawCap.filter(function (c) { return c.status_verifikasi === 'VALID'; }) : rawCap;

  const recapRows = pen.map(function (ind) {
    const monthly = months.map(function (m) {
      return capSrc.find(function (c) { return String(c.id_penetapan) === String(ind.id_penetapan) && Number(c.bulan) === m; }) || null;
    });
    const filled = monthly.filter(Boolean);
    const validCount = filled.filter(function (c) { return c.status_verifikasi === 'VALID'; }).length;

    let recapVal = null;
    if (filled.length) {
      if (ind.satuan === 'Indeks') {
        recapVal = Math.round((filled.reduce(function (s, r) { return s + Number(r.nilai_capaian || 0); }, 0) / filled.length) * 100) / 100;
      } else {
        recapVal = calcEngine.calcIndicatorValue(
          filled.reduce(function (s, r) { return s + Number(r.numerator || 0); }, 0),
          filled.reduce(function (s, r) { return s + Number(r.denominator || 0); }, 0),
          ind.satuan
        );
      }
    }
    const met = recapVal !== null ? calcEngine.isTargetMet(recapVal, ind.target_nilai, ind.operator_target) : null;
    return {
      id: ind.id_penetapan, modul: ind.modul, unitTim: ind.unit_tim || ind.kode_klaster_ilp,
      klaster: ind.kode_klaster_ilp, judul: ind.judul_indikator,
      operator: ind.operator_target, target: ind.target_nilai, satuan: ind.satuan,
      kodeEp: ind.kode_ep, siklus: ind.status_siklus || 'AKTIF',
      monthly: monthly, filledCount: filled.length, validCount: validCount, recapVal: recapVal, met: met
    };
  });
  return { months: months, recapRows: recapRows };
}

export function buildReportPagesHTML({ bundle, scopeCode, settings, narratives, computed }) {
  const cfg = {};
  (bundle.config || []).forEach(function (c) { cfg[c.config_key] = c.nilai; });

  const scopeMeta = REPORT_SCOPES[scopeCode] || REPORT_SCOPES.ALL;
  const s = settings, n = narratives, d = bundle.data;
  const months = computed.months, recapRows = computed.recapRows;
  const orientFor = function (pref) { return s.orientMode === 'hybrid' ? pref : s.orientMode; };
  const kopHtml = s.showKop ? buildKopSuratHTML(cfg) : '';

  const draftNotice = !bundle.pre_flight.is_ready_for_final_lock
    ? '<div class="doc-draft-watermark">PRATINJAU DRAF (' + escapeHtml(scopeMeta.label) + ') — ' + bundle.pre_flight.unverified_entries + ' entri capaian belum berstatus VALID dari Ketua Mutu (' + bundle.pre_flight.valid_percent + '% terverifikasi).</div>'
    : '';

  const pages = [];
  const pushPage = function (orient, innerHtml) {
    const resOrient = orientFor(orient);
    pages.push(
      '<div class="zoom-sizer"><section class="report-page" data-size="' + s.paperSize + '" data-orient="' + resOrient + '" ' +
      'style="--report-font:\'' + s.fontFamily + '\',sans-serif;--report-size:' + s.fontSize + 'pt;--report-margin:' + s.marginMm + 'mm">' +
      '<span class="report-page-orient-pill no-print">' + s.paperSize + ' · ' + (resOrient === 'landscape' ? 'Lanskap' : 'Potret') + '</span>' +
      innerHtml + '</section></div>'
    );
  };

  const leftTitle = scopeCode === 'ALL' ? 'Ketua Mutu' : scopeMeta.signLeftRole;
  const rightTitle = scopeCode === 'ALL' ? ('Kepala ' + (cfg.NAMA_PUSKESMAS || 'UPTD Puskesmas Jambesari')) : 'Mengetahui, Ketua Mutu / Kepala Puskesmas';

  // 1. COVER RESMI DENGAN LAMBANG BONDOWOSO
  if (s.sections.cover) {
    pushPage('portrait', [
      '<div class="doc-cover" id="sec-cover">',
      '  <div>',
      kopHtml,
      '    <div style="margin-top:22px">',
      '      <div class="doc-cover-title">' + escapeHtml(scopeMeta.title) + '</div>',
      '      <div class="doc-cover-sub">PERIODE ' + escapeHtml(PERIOD_TITLES[bundle.period] || bundle.period) + ' TAHUN ' + bundle.year + '</div>',
      scopeCode !== 'ALL' ? '      <div style="margin-top:6px;font-size:11pt;font-weight:700;color:#334155">UNIT PENYUSUN: ' + escapeHtml(scopeMeta.label.toUpperCase()) + '</div>' : '',
      s.docNumber ? '      <div style="margin-top:8px;font-size:10.5pt">Nomor Dokumen: <b>' + escapeHtml(s.docNumber) + '</b></div>' : '',
      '    </div>',
      '    <img src="' + APP_CONFIG.LOGO_PATH + '" alt="Lambang Kabupaten Bondowoso" class="doc-cover-logo" />',
      '  </div>',
      '  <div>',
      '    <p style="font-size:11pt;margin:0 0 18px"><strong>DISUSUN OLEH:</strong><br/>' + escapeHtml((scopeCode === 'ALL' ? 'TIM MUTU ' : (scopeMeta.label.toUpperCase() + ' — ')) + (cfg.NAMA_PUSKESMAS || 'UPTD PUSKESMAS JAMBESARI')) + '<br/>TAHUN ANGGARAN ' + bundle.year + '</p>',
      '    <div class="doc-sign-grid" id="sec-pengesahan">',
      '      <div>Disusun oleh,<br/>' + escapeHtml(leftTitle) + '<br/><br/><br/><br/><u><strong>' + escapeHtml(s.signLeftName) + '</strong></u><br/><small>NIP. ' + escapeHtml(s.signLeftNip) + '</small></div>',
      '      <div>Disahkan pada ' + escapeHtml(s.reportDate) + '<br/>' + escapeHtml(rightTitle) + '<br/><br/><br/><br/><u><strong>' + escapeHtml(s.signRightName) + '</strong></u><br/><small>NIP. ' + escapeHtml(s.signRightNip) + '</small></div>',
      '    </div>',
      '  </div>',
      '</div>'
    ].join('\n'));
  }

  // 2. RINGKASAN EKSEKUTIF & BAB I (DASAR HUKUM LENGKAP)
  if (s.sections.ringkasan || s.sections.bab1) {
    const metInd = recapRows.filter(function (r) { return r.met === true; }).length;
    const highRisk = (d.risiko || []).filter(function (r) { return ['HIGH', 'EXTREME'].includes(r.grading); }).length;
    const openRtl = (d.rtl || []).filter(function (r) { return r.status_tl !== 'CLOSED'; }).length;
    let html = draftNotice + kopHtml;

    if (s.sections.ringkasan) {
      html += '<div id="sec-ringkasan"><div class="doc-chapter-title">RINGKASAN EKSEKUTIF</div>' +
        '<div class="doc-kpi-strip">' +
        '<div class="doc-kpi-box"><small>Indikator Tercapai</small><strong>' + metInd + ' / ' + recapRows.length + '</strong></div>' +
        '<div class="doc-kpi-box"><small>Verifikasi Ketua Mutu</small><strong>' + bundle.pre_flight.valid_percent + '%</strong></div>' +
        '<div class="doc-kpi-box"><small>Risiko Tinggi / ICRA</small><strong>' + highRisk + ' / ' + (d.icra || []).length + '</strong></div>' +
        '<div class="doc-kpi-box"><small>RTL/TL Terbuka</small><strong>' + openRtl + ' Item</strong></div>' +
        '</div><div class="doc-editable" contenteditable="true" data-narrative-key="ringkasan_eksekutif">' + escapeHtml(n.ringkasan_eksekutif) + '</div></div>';
    }

    if (s.sections.bab1) {
      const legalItems = FULL_LEGAL_BASIS.filter(function (it) { return it.scopes.includes(scopeCode); });
      const pbStyle = (s.autoPageBreak && s.sections.ringkasan) ? 'page-break-before:always;break-before:page' : '';
      html += '<div id="sec-bab1" style="' + pbStyle + '"><div class="doc-chapter-title">BAB I. PENDAHULUAN</div>' +
        '<div class="doc-sub-title">1.1 Latar Belakang dan Tujuan Pelaporan</div>' +
        '<div class="doc-editable" contenteditable="true" data-narrative-key="pendahuluan">' + escapeHtml(n.pendahuluan) + '</div>' +
        '<div class="doc-sub-title">1.2 Dasar Hukum</div>' +
        '<ol style="margin:4px 0 8px;padding-left:20px;font-size:10pt;line-height:1.45">' +
        legalItems.map(function (it) { return '<li style="margin-bottom:3px">' + escapeHtml(it.text) + '</li>'; }).join('') +
        '</ol></div>';
    }
    pushPage('portrait', html);
  }

  // 3. BAB II CAPAIAN INDIKATOR (LANSKAP AUTO)
  if (s.sections.bab2 && scopeMeta.chapters.bab2) {
    let b2 = '<div id="sec-bab2"><div class="doc-chapter-title">BAB II. HASIL CAPAIAN INDIKATOR MUTU (' + escapeHtml(PERIOD_TITLES[bundle.period] || bundle.period) + ' ' + bundle.year + ')</div>';
    if (s.sub.tabelBulanan) {
      const mH = months.map(function (m) { return '<th class="ctr">' + BULAN_SHORT[m - 1] + '</th>'; }).join('');
      const rows = recapRows.length === 0
        ? '<tr><td colspan="' + (5 + months.length) + '">Belum ada indikator ditetapkan pada cakupan ini.</td></tr>'
        : recapRows.map(function (r, i) {
            return '<tr><td class="ctr">' + (i + 1) + '</td><td><b>' + escapeHtml(r.modul) + '</b></td><td class="ctr">' + escapeHtml(r.klaster) + '</td><td>' + escapeHtml(r.judul) + (r.siklus !== 'AKTIF' ? ' <small><b>[' + escapeHtml(r.siklus) + ']</b></small>' : '') + '</td><td class="ctr">' + escapeHtml(r.operator + ' ' + r.target + r.satuan) + '</td>' +
              r.monthly.map(function (m) { return '<td class="ctr">' + (m ? (m.nilai_capaian + r.satuan) : '-') + '</td>'; }).join('') + '</tr>';
          }).join('');
      b2 += '<div class="doc-sub-title" id="sec-bab2-bulanan">2.1 Tabel Rincian Capaian Bulanan</div><table class="doc-table"><thead><tr><th>No</th><th>Modul</th><th>Klaster</th><th>Indikator Mutu</th><th>Target</th>' + mH + '</tr></thead><tbody>' + rows + '</tbody></table>';
    }
    if (s.sub.tabelRekap) {
      const rows = recapRows.map(function (r, i) {
        const stTxt = r.met === null ? 'Belum Diinput' : (r.met ? '<b style="color:#15803d">Tercapai</b>' : '<b style="color:#b91c1c">Belum Tercapai</b>');
        return '<tr><td class="ctr">' + (i + 1) + '</td><td><b>' + escapeHtml(r.modul) + '</b> (' + escapeHtml(r.klaster) + ')</td><td>' + escapeHtml(r.judul) + '</td><td class="ctr">' + escapeHtml(r.operator + ' ' + r.target + r.satuan) + '</td><td class="ctr"><b>' + (r.recapVal !== null ? (r.recapVal + r.satuan) : '-') + '</b></td><td class="ctr">' + stTxt + '</td><td class="ctr">' + r.validCount + '/' + r.filledCount + ' Valid</td></tr>';
      }).join('');
      b2 += '<div class="doc-sub-title" id="sec-bab2-rekap">2.2 Tabel Rekapitulasi ' + bundle.period + ' dan Verifikasi Ketua Mutu</div><table class="doc-table"><thead><tr><th>No</th><th>Modul/Klaster</th><th>Indikator</th><th class="ctr">Target</th><th class="ctr">Rekap</th><th class="ctr">Status</th><th class="ctr">Verifikasi</th></tr></thead><tbody>' + (rows || '<tr><td colspan="7">Belum ada data.</td></tr>') + '</tbody></table>';
    }
    if (s.sub.grafikCapaian && recapRows.length) {
      b2 += buildIndicatorBarChartSVG(recapRows.map(function (r) {
        return { label: '[' + r.modul + '] ' + r.judul, recapVal: r.recapVal, target: r.target, satuan: r.satuan, met: r.met };
      }), 'Grafik Perbandingan Capaian ' + bundle.period + ' terhadap Target');
    }
    b2 += '<div class="doc-sub-title">2.3 Analisis Narasi Capaian Indikator</div><div class="doc-editable" contenteditable="true" data-narrative-key="analisis_capaian">' + escapeHtml(n.analisis_capaian) + '</div></div>';
    pushPage('landscape', b2);
  }

  // 4. BAB III RISIKO & 3 ICRA (LANSKAP AUTO)
  if (s.sections.bab3 && scopeMeta.chapters.bab3) {
    const risiko = d.risiko || [], icra = d.icra || [];
    let b3 = '<div id="sec-bab3"><div class="doc-chapter-title">BAB III. MANAJEMEN RISIKO DAN PENGKAJIAN RISIKO INFEKSI (ICRA)</div>';
    if (risiko.length || ['ALL', 'TIM_MFK', 'TIM_K3', 'TIM_MR'].includes(scopeCode)) {
      const rRows = risiko.length === 0 ? '<tr><td colspan="6">Belum ada register risiko pada cakupan ini.</td></tr>'
        : risiko.map(function (r) {
            return '<tr><td><b>' + escapeHtml(r.modul) + '</b></td><td>' + escapeHtml(r.unit_klaster) + '</td><td>' + escapeHtml(r.deskripsi_risiko) + '</td><td class="ctr"><b>' + escapeHtml(r.skor_total) + '</b> (' + escapeHtml(r.grading) + ')</td><td>' + escapeHtml(r.rencana_mitigasi) + '<br/><small>TW1:' + escapeHtml(r.progres_tw1 || '-') + ' | TW2:' + escapeHtml(r.progres_tw2 || '-') + ' | TW3:' + escapeHtml(r.progres_tw3 || '-') + ' | TW4:' + escapeHtml(r.progres_tw4 || '-') + '</small></td><td class="ctr">' + escapeHtml(r.status_verifikasi || '-') + '</td></tr>';
          }).join('');
      b3 += '<div class="doc-sub-title">3.1 Register dan Progres Mitigasi Risiko (' + risiko.length + ' Item)</div><table class="doc-table"><thead><tr><th>Modul</th><th>Unit</th><th>Deskripsi Risiko</th><th class="ctr">Skor/Grading</th><th>Mitigasi &amp; Progres</th><th class="ctr">Verifikasi</th></tr></thead><tbody>' + rRows + '</tbody></table>';
    }
    if (icra.length || ['ALL', 'TIM_PPI'].includes(scopeCode)) {
      const iRows = icra.length === 0 ? '<tr><td colspan="6">Nihil data ICRA pada periode ini.</td></tr>'
        : icra.map(function (i) {
            return '<tr><td><b>ICRA ' + escapeHtml(i.jenis_icra) + '</b></td><td>' + escapeHtml(i.judul_atau_proyek) + '</td><td>' + escapeHtml(i.unit_lokasi) + '</td><td class="ctr"><b>' + escapeHtml(i.kelas_kewaspadaan ? ('Kelas ' + i.kelas_kewaspadaan) : (i.skor_total || (i.jumlah_kasus + ' kasus'))) + '</b></td><td>' + escapeHtml(i.strategi_mitigasi_isolasi) + '</td><td class="ctr">' + escapeHtml(i.status_icra) + '</td></tr>';
          }).join('');
      b3 += '<div class="doc-sub-title">3.2 Rekapitulasi 3 Jenis ICRA PPI (Program, Konstruksi, dan Outbreak)</div><table class="doc-table"><thead><tr><th>Jenis</th><th>Risiko / Proyek / KLB</th><th>Lokasi</th><th class="ctr">Skor/Kelas</th><th>Strategi Mitigasi</th><th class="ctr">Status</th></tr></thead><tbody>' + iRows + '</tbody></table>';
    }
    b3 += '<div class="doc-editable" contenteditable="true" data-narrative-key="analisis_risiko_icra">' + escapeHtml(n.analisis_risiko_icra) + '</div></div>';
    pushPage('landscape', b3);
  }

  // 5. BAB IV SKM, KESELAMATAN PASIEN (7 STD/7 LGK/BUDAYA/IKP NARATIF+RTL+TL) & AUDIT
  if (s.sections.bab4 && scopeMeta.chapters.bab4) {
    const skm = d.skm || [], kp = d.kp_program || [], audit = d.audit || [];
    let b4 = '<div id="sec-bab4"><div class="doc-chapter-title">BAB IV. EVALUASI SKM, KESELAMATAN PASIEN, DAN AUDIT</div>';
    if (skm.length || ['ALL', 'TIM_SKM'].includes(scopeCode)) {
      const sRows = skm.length === 0 ? '<tr><td colspan="6">Belum ada data SKM.</td></tr>'
        : skm.map(function (x) { return '<tr><td>' + escapeHtml(x.periode) + '</td><td>' + escapeHtml(x.klaster_layanan) + '</td><td class="ctr">' + escapeHtml(x.jumlah_responden) + '</td><td class="ctr"><b>' + escapeHtml(x.nilai_ikm) + '</b></td><td class="ctr"><b>' + escapeHtml(x.mutu_pelayanan) + '</b></td><td>' + escapeHtml(x.unsur_terendah_json) + '</td></tr>'; }).join('');
      b4 += '<div class="doc-sub-title">4.1 Hasil Survei Kepuasan Masyarakat (SKM 9 Unsur)</div><table class="doc-table"><thead><tr><th>Periode</th><th>Layanan</th><th class="ctr">n</th><th class="ctr">IKM</th><th class="ctr">Mutu</th><th>3 Unsur Terendah</th></tr></thead><tbody>' + sRows + '</tbody></table>';
    }
    if (kp.length || ['ALL', 'TIM_KP'].includes(scopeCode)) {
      const kRows = kp.length === 0 ? '<tr><td colspan="5">Belum ada evaluasi / rekap KP.</td></tr>'
        : kp.map(function (k) {
            return '<tr><td><b>' + escapeHtml(k.komponen) + '</b><br/><small>' + escapeHtml(k.periode_tw) + '</small></td><td><b>' + escapeHtml(k.judul_item || k.kode_item_csv) + '</b><br/><small>Nilai/Jml: ' + escapeHtml(k.skor_atau_jumlah) + ' (' + escapeHtml(k.status_implementasi) + ')</small></td><td>' + escapeHtml(k.hasil_evaluasi_naratif || '-') + '</td><td><b>RTL:</b> ' + escapeHtml(k.rencana_tl || '-') + '<br/><b>TL:</b> ' + escapeHtml(k.realisasi_tl || '-') + '</td><td class="ctr">' + escapeHtml(k.status_tl || 'OPEN') + '</td></tr>';
          }).join('');
      b4 += '<div class="doc-sub-title">4.2 Evaluasi 7 Standar, 7 Langkah, Rekap Survei Budaya Mutu, dan Rekap IKP</div><table class="doc-table"><thead><tr><th>Komponen</th><th>Item / Skor</th><th>Hasil Evaluasi Naratif</th><th>RTL dan Realisasi TL</th><th class="ctr">Status TL</th></tr></thead><tbody>' + kRows + '</tbody></table>';
    }
    if (audit.length || ['ALL', 'TIM_AUDIT', 'TIM_PPI'].includes(scopeCode)) {
      const aRows = audit.length === 0 ? '<tr><td colspan="5">Belum ada temuan audit.</td></tr>'
        : audit.map(function (a) { return '<tr><td><b>' + escapeHtml(a.modul) + '</b> (' + escapeHtml(a.periode_tw) + ')</td><td>' + escapeHtml(a.unit_klaster_sasaran) + '</td><td>' + escapeHtml(a.kriteria_audit) + ' — <i>' + escapeHtml(a.kondisi_fakta) + '</i></td><td class="ctr"><b>' + escapeHtml(a.kategori_temuan) + '</b></td><td class="ctr">' + escapeHtml(a.status_temuan) + '</td></tr>'; }).join('');
      b4 += '<div class="doc-sub-title">4.3 Rekapitulasi Temuan Audit</div><table class="doc-table"><thead><tr><th>Modul/TW</th><th>Sasaran</th><th>Kriteria &amp; Fakta</th><th class="ctr">Kategori</th><th class="ctr">Status</th></tr></thead><tbody>' + aRows + '</tbody></table>';
    }
    b4 += '<div class="doc-editable" contenteditable="true" data-narrative-key="analisis_skm_kp_audit">' + escapeHtml(n.analisis_skm_kp_audit) + '</div></div>';
    pushPage('portrait', b4);
  }

  // 6. BAB V MATRIKS RTL/TL & RTM (LANSKAP AUTO)
  if (s.sections.bab5) {
    const rtls = d.rtl || [], rtms = d.rtm || [];
    const rtlRows = rtls.length === 0 ? '<tr><td colspan="7">Belum ada matriks RTL/TL.</td></tr>'
      : rtls.map(function (r, i) {
          return '<tr><td class="ctr">' + (i + 1) + '</td><td><b>' + escapeHtml(r.source_modul) + '</b><br/>' + escapeHtml(r.unit_tim || r.kode_klaster_ilp) + '</td><td>' + escapeHtml(r.periode_asal) + ' → ' + escapeHtml(r.periode_target_tl) + '</td><td><b>' + escapeHtml(r.masalah_ringkas) + '</b><br/><small>Akar: ' + escapeHtml(r.akar_masalah) + '</small></td><td>' + escapeHtml(r.rencana_tl) + '<br/><small>Indikator: ' + escapeHtml(r.indikator_keberhasilan) + '</small></td><td>' + escapeHtml(r.realisasi_tl || '-') + '</td><td class="ctr"><b>' + escapeHtml(r.status_tl) + '</b></td></tr>';
        }).join('');
    const rtmRows = rtms.length === 0 ? '<tr><td colspan="6">Belum ada keputusan RTM periode ini.</td></tr>'
      : rtms.map(function (m, i) {
          return '<tr><td class="ctr">' + (i + 1) + '</td><td>' + escapeHtml(m.sumber_modul) + '</td><td>' + escapeHtml(m.ringkasan_masalah) + '</td><td>' + escapeHtml(m.keputusan_manajemen || '-') + '</td><td>' + escapeHtml(m.kebutuhan_sumber_daya || '-') + '</td><td>' + escapeHtml(m.pj_keputusan || '-') + '<br/>' + escapeHtml(m.batas_waktu || '-') + '</td></tr>';
        }).join('');
    pushPage('landscape',
      '<div id="sec-bab5"><div class="doc-chapter-title">BAB V. MATRIKS ANALISIS, RTL, REALISASI TL, DAN HASIL RTM</div>' +
      '<div class="doc-sub-title">5.1 Estafet Analisis Akar Masalah, RTL, dan Realisasi TL</div><table class="doc-table"><thead><tr><th>No</th><th>Modul/Unit</th><th>Periode</th><th>Masalah &amp; Akar</th><th>RTL &amp; Indikator</th><th>Realisasi TL</th><th class="ctr">Status</th></tr></thead><tbody>' + rtlRows + '</tbody></table>' +
      '<div class="doc-sub-title">5.2 Keputusan Rapat Tinjauan Manajemen (RTM)</div><table class="doc-table"><thead><tr><th>No</th><th>Sumber</th><th>Bahasan</th><th>Keputusan Manajemen</th><th>Sumber Daya</th><th>PJ &amp; Tenggat</th></tr></thead><tbody>' + rtmRows + '</tbody></table></div>'
    );
  }

  // 7. BAB VI PENUTUP
  if (s.sections.bab6) {
    pushPage('portrait', [
      '<div id="sec-bab6">',
      '  <div class="doc-chapter-title">BAB VI. PENUTUP</div>',
      '  <div class="doc-sub-title">6.1 Kesimpulan</div>',
      '  <div class="doc-editable" contenteditable="true" data-narrative-key="kesimpulan">' + escapeHtml(n.kesimpulan) + '</div>',
      '  <div class="doc-sub-title">6.2 Saran dan Rekomendasi Prioritas</div>',
      '  <div class="doc-editable" contenteditable="true" data-narrative-key="saran_manajemen">' + escapeHtml(n.saran_manajemen) + '</div>',
      '  <div class="doc-sign-grid" style="margin-top:34px">',
      '    <div>Disusun oleh,<br/>' + escapeHtml(leftTitle) + '<br/><br/><br/><br/><u><strong>' + escapeHtml(s.signLeftName) + '</strong></u><br/><small>NIP. ' + escapeHtml(s.signLeftNip) + '</small></div>',
      '    <div>' + escapeHtml(s.reportDate) + '<br/>' + escapeHtml(rightTitle) + '<br/><br/><br/><br/><u><strong>' + escapeHtml(s.signRightName) + '</strong></u><br/><small>NIP. ' + escapeHtml(s.signRightNip) + '</small></div>',
      '  </div>',
      '</div>'
    ].join('\n'));
  }

  // 8. LAMPIRAN 1–4
  if (s.lampiran.l1Validasi && (d.penetapan || []).length) {
    const rows = d.penetapan.map(function (p, i) {
      return '<tr><td class="ctr">' + (i + 1) + '</td><td><b>' + escapeHtml(p.modul) + '</b> (' + escapeHtml(p.unit_tim) + ')</td><td><b>' + escapeHtml(p.judul_indikator) + '</b><br/><small>' + escapeHtml(p.definisi_operasional || '-') + '</small></td><td class="ctr">' + escapeHtml(p.status_siklus || 'AKTIF') + '</td><td class="ctr">' + escapeHtml(p.perlu_validasi + ' (' + p.status_validasi_awal + ')') + '</td><td>' + escapeHtml(p.catatan_validasi_ketua || '-') + '</td></tr>';
    }).join('');
    pushPage('landscape', '<div id="sec-lamp1"><div class="doc-chapter-title">LAMPIRAN 1. PROFIL INDIKATOR DAN LEMBAR VALIDASI KETUA MUTU</div><table class="doc-table"><thead><tr><th>No</th><th>Modul/Unit</th><th>Indikator &amp; Definisi Operasional</th><th class="ctr">Siklus</th><th class="ctr">Validasi</th><th>Catatan Ketua</th></tr></thead><tbody>' + rows + '</tbody></table></div>');
  }
  if (s.lampiran.l2Verifikasi && (d.capaian_bulanan || []).length) {
    const rows = d.capaian_bulanan.map(function (c) {
      return '<tr><td><small>' + escapeHtml(c.id_capaian) + '</small></td><td>' + escapeHtml(c.modul) + ' / Bln ' + escapeHtml(c.bulan) + '</td><td class="ctr">' + escapeHtml(c.numerator + '/' + c.denominator + ' → ') + '<b>' + escapeHtml(c.nilai_capaian) + '</b></td><td class="ctr"><b>' + escapeHtml(c.status_verifikasi) + '</b></td><td class="ctr">' + escapeHtml(c.revisi_ke || 0) + '</td><td>' + escapeHtml(c.catatan_verifikasi_ketua || '-') + '</td></tr>';
    }).join('');
    pushPage('landscape', '<div id="sec-lamp2"><div class="doc-chapter-title">LAMPIRAN 2. LOG VERIFIKASI CAPAIAN KETUA MUTU (' + bundle.period + ')</div><table class="doc-table"><thead><tr><th>ID</th><th>Modul/Bln</th><th class="ctr">Hasil</th><th class="ctr">Verifikasi</th><th class="ctr">Rev</th><th>Masukan Ketua</th></tr></thead><tbody>' + rows + '</tbody></table></div>');
  }
  if (s.lampiran.l3IcraMon && (d.icra_monitoring || []).length) {
    const rows = d.icra_monitoring.map(function (m) {
      return '<tr><td><small>' + escapeHtml(m.id_icra) + '</small></td><td>' + escapeHtml(m.tanggal_pantau) + '</td><td>' + escapeHtml(m.item_checklist) + '</td><td class="ctr"><b>' + escapeHtml(m.status_patuh) + '</b></td><td>' + escapeHtml(m.catatan_lapangan || '-') + '</td></tr>';
    }).join('');
    pushPage('portrait', '<div id="sec-lamp3"><div class="doc-chapter-title">LAMPIRAN 3. LOG PEMANTAUAN HARIAN ICRA</div><table class="doc-table"><thead><tr><th>ID ICRA</th><th>Tanggal</th><th>Item Checklist</th><th class="ctr">Status</th><th>Catatan</th></tr></thead><tbody>' + rows + '</tbody></table></div>');
  }
  if (s.lampiran.l4DriveIndex) {
    const links = (d.capaian_bulanan || []).filter(function (x) { return x.bukti_drive_ref; }).map(function (x) { return { mod: x.modul, ref: x.id_capaian, url: x.bukti_drive_ref }; })
      .concat((d.rtl || []).filter(function (x) { return x.bukti_tl_drive_ref; }).map(function (x) { return { mod: 'RTL_' + x.source_modul, ref: x.id_rtl, url: x.bukti_tl_drive_ref }; }));
    const rows = links.length === 0 ? '<tr><td colspan="4">Belum ada tautan bukti Google Drive pada periode ini.</td></tr>'
      : links.map(function (l, i) { return '<tr><td class="ctr">' + (i + 1) + '</td><td><b>' + escapeHtml(l.mod) + '</b></td><td><small>' + escapeHtml(l.ref) + '</small></td><td style="word-break:break-all"><a href="' + escapeHtml(l.url) + '" target="_blank">' + escapeHtml(l.url) + '</a></td></tr>'; }).join('');
    pushPage('portrait', '<div id="sec-lamp4"><div class="doc-chapter-title">LAMPIRAN 4. INDEKS BUKTI TELUSUR GOOGLE DRIVE</div><table class="doc-table"><thead><tr><th>No</th><th>Modul</th><th>Ref</th><th>Tautan Bukti Drive</th></tr></thead><tbody>' + rows + '</tbody></table></div>');
  }

  return pages.join('\n');
}
