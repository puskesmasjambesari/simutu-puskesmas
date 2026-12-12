import { calcEngine } from '../core/calc-engine.js';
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

/* ==================== DAFTAR DASAR HUKUM LENGKAP (TANPA SINGKATAN) ==================== */
const FULL_LEGAL_BASIS = [
  { id: 'UU_17_2023', scopes: ['ALL', 'K1', 'K2', 'K3', 'K4', 'K5', 'PPI', 'KP', 'MFK', 'K3_TIM', 'MR', 'SKM', 'AUDIT'], text: 'Undang-Undang Nomor 17 Tahun 2023 tentang Kesehatan.' },
  { id: 'PMK_19_2024', scopes: ['ALL', 'K1', 'K2', 'K3', 'K4', 'K5', 'PPI', 'KP', 'MFK', 'K3_TIM', 'MR', 'SKM', 'AUDIT'], text: 'Peraturan Menteri Kesehatan Nomor 19 Tahun 2024 tentang Penyelenggaraan Pusat Kesehatan Masyarakat.' },
  { id: 'PMK_30_2022', scopes: ['ALL', 'K1', 'K2', 'K3', 'K4', 'K5', 'PPI', 'KP', 'SKM'], text: 'Peraturan Menteri Kesehatan Nomor 30 Tahun 2022 tentang Indikator Nasional Mutu Pelayanan Kesehatan Tempat Praktik Mandiri Dokter dan Dokter Gigi, Klinik, Pusat Kesehatan Masyarakat, Rumah Sakit, Laboratorium Kesehatan, dan Unit Transfusi Darah.' },
  { id: 'PMK_34_2022', scopes: ['ALL', 'K1', 'K2', 'K3', 'K4', 'K5', 'PPI', 'KP', 'MFK', 'K3_TIM', 'MR', 'SKM', 'AUDIT'], text: 'Peraturan Menteri Kesehatan Nomor 34 Tahun 2022 tentang Akreditasi Pusat Kesehatan Masyarakat, Klinik, Laboratorium Kesehatan, Unit Transfusi Darah, Tempat Praktik Mandiri Dokter, dan Tempat Praktik Mandiri Dokter Gigi.' },
  { id: 'PMK_27_2017', scopes: ['ALL', 'PPI', 'MFK', 'K4', 'K5'], text: 'Peraturan Menteri Kesehatan Nomor 27 Tahun 2017 tentang Pedoman Pencegahan dan Pengendalian Infeksi di Fasilitas Pelayanan Kesehatan.' },
  { id: 'PMK_11_2017', scopes: ['ALL', 'KP', 'K2', 'K3', 'K5'], text: 'Peraturan Menteri Kesehatan Nomor 11 Tahun 2017 tentang Keselamatan Pasien.' },
  { id: 'PMK_52_2018', scopes: ['ALL', 'K3_TIM', 'MFK', 'K1'], text: 'Peraturan Menteri Kesehatan Nomor 52 Tahun 2018 tentang Keselamatan dan Kesehatan Kerja di Fasilitas Pelayanan Kesehatan.' },
  { id: 'PERMENPAN_14_2017', scopes: ['ALL', 'SKM', 'K1'], text: 'Peraturan Menteri Pendayagunaan Aparatur Negara dan Reformasi Birokrasi Nomor 14 Tahun 2017 tentang Pedoman Penyusunan Survei Kepuasan Masyarakat Unit Penyelenggara Pelayanan Publik.' },
  { id: 'KMK_165_2023', scopes: ['ALL', 'K1', 'K2', 'K3', 'K4', 'K5', 'PPI', 'KP', 'MFK', 'K3_TIM', 'MR', 'SKM', 'AUDIT'], text: 'Keputusan Menteri Kesehatan Nomor HK.01.07/MENKES/165/2023 tentang Standar Akreditasi Pusat Kesehatan Masyarakat.' },
  { id: 'KEPDIRJEN_4871_2023', scopes: ['ALL', 'K1', 'K2', 'K3', 'K4', 'K5', 'PPI', 'KP', 'MFK', 'K3_TIM', 'MR', 'SKM', 'AUDIT'], text: 'Keputusan Direktur Jenderal Pelayanan Kesehatan Nomor HK.02.02/D/4871/2023 tentang Instrumen Survei Akreditasi Pusat Kesehatan Masyarakat.' }
];

/* ==================== DEFINISI BREAKDOWN LAPORAN PER TIM & KESELURUHAN ==================== */
export const REPORT_SCOPES = {
  ALL:    { code: 'ALL',    label: 'Keseluruhan Puskesmas (Ketua Mutu)', title: 'LAPORAN PELAKSANAAN PROGRAM MUTU, KESELAMATAN PASIEN, MANAJEMEN RISIKO, PPI, DAN AUDIT INTERNAL', signLeftRole: 'Ketua Mutu', chapters: { bab2: true, bab3: true, bab4: true, bab5: true } },
  PPI:    { code: 'PPI',    label: 'Tim PPI (PPI, HAIs, 3 ICRA & Audit PPI)', title: 'LAPORAN PELAKSANAAN PROGRAM PENCEGAHAN DAN PENGENDALIAN INFEKSI (PPI), SURVEILANS HAIs, DAN ICRA', signLeftRole: 'Ketua Tim PPI', chapters: { bab2: true, bab3: true, bab4: true, bab5: true } },
  KP:     { code: 'KP',     label: 'Tim Keselamatan Pasien (6 SKP, 7 Std, 7 Lgk, Budaya & IKP)', title: 'LAPORAN PELAKSANAAN PROGRAM KESELAMATAN PASIEN (6 SKP, 7 STANDAR, 7 LANGKAH, BUDAYA MUTU, DAN IKP)', signLeftRole: 'Ketua Tim Keselamatan Pasien', chapters: { bab2: true, bab3: false, bab4: true, bab5: true } },
  MFK:    { code: 'MFK',    label: 'Tim MFK (HVA & ICRA Konstruksi)', title: 'LAPORAN MANAJEMEN FASILITAS DAN KESELAMATAN (HVA DAN PENGENDALIAN RISIKO FASILITAS)', signLeftRole: 'Ketua Tim MFK', chapters: { bab2: false, bab3: true, bab4: false, bab5: true } },
  K3_TIM: { code: 'K3_TIM', label: 'Tim K3 (HRA Keselamatan & Kesehatan Kerja)', title: 'LAPORAN PELAKSANAAN PROGRAM KESELAMATAN DAN KESEHATAN KERJA (K3 / HRA)', signLeftRole: 'Ketua Tim K3', chapters: { bab2: false, bab3: true, bab4: false, bab5: true } },
  MR:     { code: 'MR',     label: 'Tim Manajemen Risiko (Profil Risiko)', title: 'LAPORAN PELAKSANAAN MANAJEMEN RISIKO DAN PEMANTAUAN PROFIL RISIKO PUSKESMAS', signLeftRole: 'Ketua Tim Manajemen Risiko', chapters: { bab2: false, bab3: true, bab4: false, bab5: true } },
  SKM:    { code: 'SKM',    label: 'Tim SKM (Survei Kepuasan Masyarakat & INM-06)', title: 'LAPORAN HASIL SURVEI KEPUASAN MASYARAKAT (SKM 9 UNSUR) DAN TINDAK LANJUT PERBAIKAN', signLeftRole: 'Ketua Tim SKM', chapters: { bab2: true, bab3: false, bab4: true, bab5: true } },
  AUDIT:  { code: 'AUDIT',  label: 'Tim Audit Internal', title: 'LAPORAN PELAKSANAAN AUDIT INTERNAL DAN PEMANTAUAN TINDAK LANJUT TEMUAN', signLeftRole: 'Ketua Tim Audit Internal', chapters: { bab2: false, bab3: false, bab4: true, bab5: true } },
  K1:     { code: 'K1',     label: 'Klaster 1: Manajemen (IMPEL K1)', title: 'LAPORAN CAPAIAN MUTU PELAYANAN KLASTER 1 (MANAJEMEN)', signLeftRole: 'Penanggung Jawab Klaster 1', chapters: { bab2: true, bab3: true, bab4: true, bab5: true } },
  K2:     { code: 'K2',     label: 'Klaster 2: Ibu & Anak (IMPEL K2)', title: 'LAPORAN CAPAIAN MUTU PELAYANAN KLASTER 2 (KESEHATAN IBU DAN ANAK)', signLeftRole: 'Penanggung Jawab Klaster 2', chapters: { bab2: true, bab3: true, bab4: true, bab5: true } },
  K3:     { code: 'K3',     label: 'Klaster 3: Dewasa & Lansia (IMPEL K3)', title: 'LAPORAN CAPAIAN MUTU PELAYANAN KLASTER 3 (DEWASA DAN LANJUT USIA)', signLeftRole: 'Penanggung Jawab Klaster 3', chapters: { bab2: true, bab3: true, bab4: true, bab5: true } },
  K4:     { code: 'K4',     label: 'Klaster 4: P2 & Kesling (IMPEL K4)', title: 'LAPORAN CAPAIAN MUTU PELAYANAN KLASTER 4 (PENANGGULANGAN PENYAKIT MENULAR & KESLING)', signLeftRole: 'Penanggung Jawab Klaster 4', chapters: { bab2: true, bab3: true, bab4: true, bab5: true } },
  K5:     { code: 'K5',     label: 'Lintas Klaster (IMPEL K5)', title: 'LAPORAN CAPAIAN MUTU PELAYANAN LINTAS KLASTER', signLeftRole: 'Penanggung Jawab Lintas Klaster', chapters: { bab2: true, bab3: true, bab4: true, bab5: true } }
};

/**
 * Menentukan cakupan laporan yang boleh diakses berdasarkan peran & lingkup tim user
 */
export function getAllowedScopesForUser(user) {
  const role = user?.role || '';
  const userScope = user?.scope_klaster_tim || 'ALL';
  const allKeys = Object.keys(REPORT_SCOPES);
  const teamOnlyKeys = allKeys.filter(k => k !== 'ALL');

  // Ketua Mutu, Super Admin, & Kepala Puskesmas dapat membuat laporan keseluruhan maupun breakdown per tim
  if (['SUPER_ADMIN', 'KETUA_MUTU', 'KAPUS'].includes(role)) {
    return allKeys.map(k => REPORT_SCOPES[k]);
  }
  // Ketua Tim Mutu / Anggota Tim Mutu dibatasi ke laporan per tim (sesuai scope-nya; bila scope ALL, pilih salah satu tim)
  if (userScope && userScope !== 'ALL' && REPORT_SCOPES[userScope]) {
    return [REPORT_SCOPES[userScope]];
  }
  return teamOnlyKeys.map(k => REPORT_SCOPES[k]);
}

/**
 * Menyaring seluruh data bundle sesuai scope laporan (Keseluruhan vs Per Tim/Klaster)
 */
export function filterBundleByScope(bundle, scopeCode = 'ALL') {
  if (!bundle || scopeCode === 'ALL') return bundle;
  const d = bundle.data || {};
  const isKlaster = ['K1', 'K2', 'K3', 'K4', 'K5'].includes(scopeCode);

  const matchInd = (p) => {
    if (scopeCode === 'PPI') return ['PPI', 'HAIS'].includes(p.modul) || ['INM-01', 'INM-02'].includes(p.kode_indikator_csv);
    if (scopeCode === 'KP') return p.modul === 'SKP' || p.kode_indikator_csv === 'INM-03';
    if (scopeCode === 'SKM') return p.kode_indikator_csv === 'INM-06';
    if (isKlaster) return p.kode_klaster_ilp === scopeCode;
    return false;
  };

  const filteredPen = (d.penetapan || []).filter(matchInd);
  const penIds = new Set(filteredPen.map(p => String(p.id_penetapan)));
  const filteredCap = (d.capaian_bulanan || []).filter(c => penIds.has(String(c.id_penetapan)));

  const filteredRisk = (d.risiko || []).filter(r => {
    if (scopeCode === 'MFK') return r.modul === 'HVA_MFK';
    if (scopeCode === 'K3_TIM') return r.modul === 'HRA_K3';
    if (scopeCode === 'MR') return r.modul === 'PROFI_MR';
    if (isKlaster) return r.unit_klaster === scopeCode;
    return false;
  });

  const filteredIcra = (d.icra || []).filter(i => {
    if (scopeCode === 'PPI') return true;
    if (scopeCode === 'MFK') return i.jenis_icra === 'KONSTRUKSI';
    if (scopeCode === 'K4') return i.jenis_icra === 'OUTBREAK';
    return false;
  });
  const icraIds = new Set(filteredIcra.map(i => String(i.id_icra)));
  const filteredIcraMon = (d.icra_monitoring || []).filter(m => icraIds.has(String(m.id_icra)));

  const filteredAudit = (d.audit || []).filter(a => {
    if (scopeCode === 'AUDIT') return a.modul === 'AUDIT_INTERNAL';
    if (scopeCode === 'PPI') return a.modul === 'AUDIT_PPI';
    if (isKlaster) return a.unit_klaster_sasaran === scopeCode;
    return false;
  });

  const filteredSkm = (d.skm || []).filter(s => {
    if (scopeCode === 'SKM') return true;
    if (isKlaster) return s.klaster_layanan === scopeCode || s.klaster_layanan === 'PUSKESMAS_TOTAL';
    return false;
  });

  const filteredKp = scopeCode === 'KP' ? (d.kp_program || []) : [];

  const scopeModules = {
    PPI: ['PPI', 'HAIS', 'ICRA_PROGRAM', 'ICRA_KONSTRUKSI', 'ICRA_OUTBREAK', 'AUDIT_PPI'],
    KP: ['SKP', '7_STANDAR', '7_LANGKAH', 'BUDAYA_KP', 'REKAP_IKP'],
    MFK: ['HVA_MFK', 'ICRA_KONSTRUKSI'],
    K3_TIM: ['HRA_K3'],
    MR: ['PROFI_MR'],
    SKM: ['SKM'],
    AUDIT: ['AUDIT_INTERNAL']
  };
  const filteredRtl = (d.rtl || []).filter(r => {
    if (isKlaster) return r.kode_klaster_ilp === scopeCode;
    return (scopeModules[scopeCode] || []).includes(r.source_modul);
  });
  const rtlIds = new Set(filteredRtl.map(r => String(r.id_rtl)));
  const filteredRtm = (d.rtm || []).filter(m => rtlIds.has(String(m.id_rtl_terkait)) || (scopeModules[scopeCode] || []).includes(m.sumber_modul));

  const totalEntries = filteredCap.length;
  const validEntries = filteredCap.filter(c => c.status_verifikasi === 'VALID').length;

  return {
    ...bundle,
    pre_flight: {
      total_entries: totalEntries,
      valid_entries: validEntries,
      unverified_entries: totalEntries - validEntries,
      valid_percent: totalEntries > 0 ? Math.round((validEntries / totalEntries) * 100) : 100,
      is_ready_for_final_lock: (totalEntries - validEntries) === 0
    },
    data: {
      penetapan: filteredPen,
      capaian_bulanan: filteredCap,
      risiko: filteredRisk,
      icra: filteredIcra,
      icra_monitoring: filteredIcraMon,
      audit: filteredAudit,
      skm: filteredSkm,
      kp_program: filteredKp,
      rtl: filteredRtl,
      rtm: filteredRtm
    }
  };
}

export function computeBundleMetrics(bundle, onlyValid = false) {
  const months = PERIOD_MONTHS[bundle.period] || [1, 2, 3];
  const penetapan = (bundle.data.penetapan || []).filter(p => p.status_aktif === 'YA');
  const rawCap = bundle.data.capaian_bulanan || [];
  const capSource = onlyValid ? rawCap.filter(c => c.status_verifikasi === 'VALID') : rawCap;

  const recapRows = penetapan.map(ind => {
    const monthly = months.map(m => capSource.find(c => String(c.id_penetapan) === String(ind.id_penetapan) && Number(c.bulan) === m) || null);
    const filled = monthly.filter(Boolean);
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

    return {
      id: ind.id_penetapan, modul: ind.modul, klaster: ind.kode_klaster_ilp,
      judul: ind.judul_indikator, operator: ind.operator_target, target: ind.target_nilai,
      satuan: ind.satuan, kodeEp: ind.kode_ep, siklus: ind.status_siklus || 'AKTIF',
      perluValidasi: ind.perlu_validasi, statusValidasiAwal: ind.status_validasi_awal,
      monthly, filledCount: filled.length, validCount, recapVal, met
    };
  });

  return { months, recapRows };
}

export function buildReportPagesHTML({ bundle, scopeCode = 'ALL', settings, narratives, computed }) {
  const cfgMap = {};
  (bundle.config || []).forEach(c => { cfgMap[c.config_key] = c.nilai; });

  const scopeMeta = REPORT_SCOPES[scopeCode] || REPORT_SCOPES.ALL;
  const s = settings;
  const n = narratives;
  const d = bundle.data;
  const { months, recapRows } = computed;
  const orientFor = (preferred) => (s.orientMode === 'hybrid' ? preferred : s.orientMode);

  const kopHtml = s.showKop ? `
    <div class="doc-kop" id="sec-kop">
      <div class="kop-line1">${esc(cfgMap.KABUPATEN || 'PEMERINTAH KABUPATEN')}</div>
      <div class="kop-line2">${esc(cfgMap.DINAS || 'DINAS KESEHATAN')}</div>
      <div class="kop-pusk">${esc(cfgMap.NAMA_PUSKESMAS || 'UPTD PUSKESMAS')}</div>
      <div class="kop-addr">${esc(cfgMap.ALAMAT || '')}</div>
    </div>
  ` : '';

  const draftNotice = !bundle.pre_flight?.is_ready_for_final_lock ? `
    <div class="doc-draft-watermark">
      PRATINJAU DRAF (${esc(scopeMeta.label)}) — Masih terdapat ${bundle.pre_flight?.unverified_entries || 0} entri capaian belum berstatus VALID dari Ketua Mutu (${bundle.pre_flight?.valid_percent || 0}% terverifikasi).
    </div>
  ` : '';

  const pages = [];
  const pushPage = (orient, innerHtml) => {
    const resolvedOrient = orientFor(orient);
    pages.push(`
      <div class="zoom-sizer">
        <section class="report-page" data-size="${s.paperSize}" data-orient="${resolvedOrient}"
          style="--report-font:'${s.fontFamily}',sans-serif;--report-size:${s.fontSize}pt;--report-margin:${s.marginMm}mm">
          <span class="report-page-orient-pill no-print">${s.paperSize} · ${resolvedOrient === 'landscape' ? 'Lanskap' : 'Potret'}</span>
          ${innerHtml}
        </section>
      </div>
    `);
  };

  const leftSignTitle = scopeCode === 'ALL' ? 'Ketua Mutu' : scopeMeta.signLeftRole;
  const rightSignTitle = scopeCode === 'ALL' ? `Kepala ${cfgMap.NAMA_PUSKESMAS || 'Puskesmas'}` : 'Mengetahui, Ketua Mutu / Kepala Puskesmas';

  // ==================== 1. COVER & PENGESAHAN ====================
  if (s.sections.cover) {
    pushPage('portrait', `
      <div class="doc-cover" id="sec-cover">
        <div>
          ${kopHtml}
          <div style="margin-top:26px">
            <div class="doc-cover-title">${esc(scopeMeta.title)}</div>
            <div class="doc-cover-sub">PERIODE ${PERIOD_TITLES[bundle.period] || bundle.period} TAHUN ${bundle.year}</div>
            ${scopeCode !== 'ALL' ? `<div style="margin-top:6px;font-size:11pt;font-weight:700;color:#334155">UNIT / TIM PENYUSUN: ${esc(scopeMeta.label.toUpperCase())}</div>` : ''}
            ${s.docNumber ? `<div style="margin-top:8px;font-size:10.5pt">Nomor Dokumen: <b>${esc(s.docNumber)}</b></div>` : ''}
          </div>
          <div class="doc-cover-emblem">SM</div>
        </div>
        <div>
          <p style="font-size:11pt;margin:0 0 18px">
            <strong>DISUSUN OLEH:</strong><br/>
            ${scopeCode === 'ALL' ? `TIM MUTU ${esc(cfgMap.NAMA_PUSKESMAS || 'PUSKESMAS')}` : `${esc(scopeMeta.label.toUpperCase())} — ${esc(cfgMap.NAMA_PUSKESMAS || 'PUSKESMAS')}`}<br/>
            TAHUN ANGGARAN ${bundle.year}
          </p>
          <div class="doc-sign-grid" id="sec-pengesahan" style="margin-top:16px">
            <div>
              Disusun oleh,<br/>${esc(leftSignTitle)}<br/><br/><br/><br/>
              <u><strong>${esc(s.signLeftName || cfgMap.NAMA_KETUA_MUTU || leftSignTitle)}</strong></u><br/>
              <small>NIP. ${esc(s.signLeftNip || cfgMap.NIP_KETUA_MUTU || '-')}</small>
            </div>
            <div>
              Disahkan pada ${esc(s.reportDate)}<br/>${esc(rightSignTitle)}<br/><br/><br/><br/>
              <u><strong>${esc(s.signRightName || cfgMap.NAMA_KAPUS || 'Kepala Puskesmas')}</strong></u><br/>
              <small>NIP. ${esc(s.signRightNip || cfgMap.NIP_KAPUS || '-')}</small>
            </div>
          </div>
        </div>
      </div>
    `);
  }

  // ==================== 2. RINGKASAN EKSEKUTIF & BAB I (DASAR HUKUM LENGKAP) ====================
  let narrativePortraitHtml = draftNotice + kopHtml;
  const totalInd = recapRows.length;
  const metInd = recapRows.filter(r => r.met === true).length;
  const highRisk = (d.risiko || []).filter(r => ['HIGH', 'EXTREME'].includes(r.grading)).length;
  const openRtlCount = (d.rtl || []).filter(r => r.status_tl !== 'CLOSED').length;

  if (s.sections.ringkasan) {
    narrativePortraitHtml += `
      <div id="sec-ringkasan">
        <div class="doc-chapter-title">RINGKASAN EKSEKUTIF</div>
        <div class="doc-kpi-strip">
          <div class="doc-kpi-box"><small>Indikator Tercapai</small><strong>${metInd} / ${totalInd}</strong></div>
          <div class="doc-kpi-box"><small>Verifikasi Ketua Mutu</small><strong>${bundle.pre_flight?.valid_percent || 0}%</strong></div>
          <div class="doc-kpi-box"><small>Risiko Tinggi &amp; ICRA</small><strong>${highRisk} / ${(d.icra || []).length}</strong></div>
          <div class="doc-kpi-box"><small>RTL/TL Terbuka</small><strong>${openRtlCount} Item</strong></div>
        </div>
        <div class="doc-editable" contenteditable="true" data-narrative-key="ringkasan_eksekutif">${esc(n.ringkasan_eksekutif)}</div>
      </div>
    `;
  }

  if (s.sections.bab1) {
    // Dasar Hukum ditulis LENGKAP sesuai judul resmi tanpa singkatan
    const legalItems = FULL_LEGAL_BASIS.filter(item => item.scopes.includes(scopeCode));
    narrativePortraitHtml += `
      <div id="sec-bab1" style="${s.autoPageBreak && s.sections.ringkasan ? 'page-break-before:always;break-before:page' : ''}">
        <div class="doc-chapter-title">BAB I. PENDAHULUAN</div>
        <div class="doc-sub-title">1.1 Latar Belakang dan Tujuan Pelaporan</div>
        <div class="doc-editable" contenteditable="true" data-narrative-key="pendahuluan">${esc(n.pendahuluan)}</div>
        <div class="doc-sub-title">1.2 Dasar Hukum</div>
        <ol style="margin:4px 0 8px;padding-left:20px;font-size:10pt;line-height:1.45">
          ${legalItems.map(item => `<li style="margin-bottom:3px">${esc(item.text)}</li>`).join('')}
        </ol>
      </div>
    `;
  }

  if (s.sections.ringkasan || s.sections.bab1) {
    pushPage('portrait', narrativePortraitHtml);
  }

  // ==================== 3. BAB II CAPAIAN INDIKATOR ====================
  if (s.sections.bab2 && scopeMeta.chapters.bab2) {
    let bab2Html = `<div id="sec-bab2"><div class="doc-chapter-title">BAB II. HASIL CAPAIAN INDIKATOR MUTU (${PERIOD_TITLES[bundle.period] || bundle.period} ${bundle.year})</div>`;

    if (s.sub.tabelBulanan) {
      bab2Html += `
        <div class="doc-sub-title" id="sec-bab2-bulanan">2.1 Tabel Rincian Capaian Bulanan</div>
        <table class="doc-table">
          <thead>
            <tr>
              <th style="width:26px">No</th><th style="width:65px">Modul</th><th style="width:45px">Klaster</th>
              <th>Indikator Mutu</th><th style="width:68px">Target</th>
              ${months.map(m => `<th class="ctr">${BULAN_SHORT[m - 1]}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${recapRows.length === 0 ? `<tr><td colspan="${5 + months.length}">Tidak ada indikator pada cakupan tim ini.</td></tr>` :
              recapRows.map((r, i) => `
                <tr>
                  <td class="ctr">${i + 1}</td>
                  <td><span class="badge ${badgeCls(r.modul)}">${r.modul}</span></td>
                  <td class="ctr">${r.klaster}</td>
                  <td>${esc(r.judul)} ${r.siklus !== 'AKTIF' ? `<small><b>[${r.siklus}]</b></small>` : ''}</td>
                  <td class="ctr">${r.operator} ${r.target}${r.satuan}</td>
                  ${r.monthly.map(m => `<td class="ctr">${m ? `${m.nilai_capaian}${r.satuan}` : '-'}</td>`).join('')}
                </tr>
              `).join('')}
          </tbody>
        </table>
      `;
    }

    if (s.sub.tabelRekap) {
      bab2Html += `
        <div class="doc-sub-title" id="sec-bab2-rekap">2.2 Tabel Rekapitulasi Capaian ${bundle.period} dan Status Verifikasi</div>
        <table class="doc-table">
          <thead>
            <tr>
              <th style="width:26px">No</th><th>Modul / Klaster</th><th>Nama Indikator dan Kode EP</th>
              <th class="ctr">Target</th><th class="ctr">Rekap ${bundle.period}</th>
              <th class="ctr">Status Target</th><th class="ctr">Verifikasi Ketua</th>
            </tr>
          </thead>
          <tbody>
            ${recapRows.map((r, i) => `
              <tr>
                <td class="ctr">${i + 1}</td>
                <td><b>${r.modul}</b> (${r.klaster})</td>
                <td>${esc(r.judul)} <small style="color:#475569">[EP: ${esc(r.kodeEp)}]</small></td>
                <td class="ctr">${r.operator} ${r.target}${r.satuan}</td>
                <td class="ctr"><b>${r.recapVal !== null ? `${r.recapVal}${r.satuan}` : '-'}</b></td>
                <td class="ctr">${r.met === null ? 'Belum Diinput' : (r.met ? '<b style="color:#15803d">Tercapai</b>' : '<b style="color:#b91c1c">Di Bawah Target</b>')}</td>
                <td class="ctr">${r.validCount}/${r.filledCount} Valid</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }

    if (s.sub.grafikCapaian && recapRows.length) {
      bab2Html += buildIndicatorBarChartSVG(
        recapRows.map(r => ({ label: `[${r.modul}] ${r.judul}`, recapVal: r.recapVal, target: r.target, satuan: r.satuan, met: r.met })),
        `Grafik Perbandingan Capaian ${bundle.period} terhadap Target`
      );
    }

    bab2Html += `
      <div class="doc-sub-title">2.3 Analisis Narasi Capaian Indikator</div>
      <div class="doc-editable" contenteditable="true" data-narrative-key="analisis_capaian">${esc(n.analisis_capaian)}</div>
    </div>`;
    pushPage('landscape', bab2Html);
  }

  // ==================== 4. BAB III RISIKO & 3 JENIS ICRA ====================
  if (s.sections.bab3 && scopeMeta.chapters.bab3) {
    const risiko = d.risiko || [];
    const icra = d.icra || [];
    pushPage('landscape', `
      <div id="sec-bab3">
        <div class="doc-chapter-title">BAB III. MANAJEMEN RISIKO DAN PENGKAJIAN RISIKO INFEKSI (ICRA)</div>
        ${(risiko.length || scopeCode !== 'PPI') ? `
          <div class="doc-sub-title">3.1 Register dan Progres Mitigasi Risiko (${risiko.length} Terdaftar)</div>
          <table class="doc-table">
            <thead><tr><th>Modul</th><th>Unit/Klaster</th><th>Deskripsi Risiko</th><th class="ctr">Skor / Grading</th><th>Rencana Mitigasi dan Progres</th><th class="ctr">Verifikasi</th></tr></thead>
            <tbody>
              ${risiko.length === 0 ? '<tr><td colspan="6">Belum ada register risiko pada cakupan ini.</td></tr>' :
                risiko.map(r => `
                  <tr>
                    <td><b>${r.modul}</b></td><td>${r.unit_klaster}</td><td>${esc(r.deskripsi_risiko)}</td>
                    <td class="ctr"><b>${r.skor_total}</b> (${r.grading})</td>
                    <td>${esc(r.rencana_mitigasi)}<br/><small>TW1:${r.progres_tw1 || '-'} | TW2:${r.progres_tw2 || '-'} | TW3:${r.progres_tw3 || '-'} | TW4:${r.progres_tw4 || '-'}</small></td>
                    <td class="ctr">${r.status_verifikasi || '-'}</td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        ` : ''}

        ${(icra.length || ['ALL', 'PPI', 'MFK', 'K4'].includes(scopeCode)) ? `
          <div class="doc-sub-title">3.2 Rekapitulasi Pengkajian Risiko Infeksi (ICRA Program, Konstruksi, dan Outbreak)</div>
          <table class="doc-table">
            <thead><tr><th>Jenis ICRA</th><th>Judul Risiko / Proyek / Kejadian KLB</th><th>Lokasi</th><th class="ctr">Skor / Kelas</th><th>Strategi Mitigasi / Pengendalian</th><th class="ctr">Status</th></tr></thead>
            <tbody>
              ${icra.length === 0 ? '<tr><td colspan="6">Belum ada data ICRA pada periode ini (Nihil Outbreak / Konstruksi).</td></tr>' :
                icra.map(i => `
                  <tr>
                    <td><b>ICRA ${i.jenis_icra}</b></td><td>${esc(i.judul_atau_proyek)}</td><td>${esc(i.unit_lokasi)}</td>
                    <td class="ctr"><b>${i.kelas_kewaspadaan ? `Kelas ${i.kelas_kewaspadaan}` : (i.skor_total || (i.jumlah_kasus + ' kasus'))}</b></td>
                    <td>${esc(i.strategi_mitigasi_isolasi)}</td><td class="ctr">${i.status_icra}</td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        ` : ''}
        <div class="doc-editable" contenteditable="true" data-narrative-key="analisis_risiko_icra">${esc(n.analisis_risiko_icra)}</div>
      </div>
    `);
  }

  // ==================== 5. BAB IV SKM, KESELAMATAN PASIEN (NARATIF+RTL+TL) & AUDIT ====================
  if (s.sections.bab4 && scopeMeta.chapters.bab4) {
    const skm = d.skm || [];
    const kp = d.kp_program || [];
    const audit = d.audit || [];

    pushPage('portrait', `
      <div id="sec-bab4">
        <div class="doc-chapter-title">BAB IV. EVALUASI SKM, KESELAMATAN PASIEN, DAN AUDIT</div>

        ${(skm.length || ['ALL', 'SKM'].includes(scopeCode)) ? `
          <div class="doc-sub-title">4.1 Hasil Survei Kepuasan Masyarakat (SKM 9 Unsur)</div>
          <table class="doc-table">
            <thead><tr><th>Periode</th><th>Klaster/Layanan</th><th class="ctr">Responden</th><th class="ctr">IKM</th><th class="ctr">Mutu</th><th>3 Unsur Terendah</th></tr></thead>
            <tbody>
              ${skm.length === 0 ? '<tr><td colspan="6">Belum ada data SKM pada periode ini.</td></tr>' :
                skm.map(x => `<tr><td>${x.periode}</td><td>${x.klaster_layanan}</td><td class="ctr">${x.jumlah_responden}</td><td class="ctr"><b>${x.nilai_ikm}</b></td><td class="ctr"><b>${x.mutu_pelayanan}</b></td><td>${esc(x.unsur_terendah_json)}</td></tr>`).join('')}
            </tbody>
          </table>
        ` : ''}

        ${(kp.length || ['ALL', 'KP'].includes(scopeCode)) ? `
          <div class="doc-sub-title">4.2 Evaluasi 7 Standar, 7 Langkah, Rekap Survei Budaya Mutu, dan Rekap IKP</div>
          <table class="doc-table">
            <thead><tr><th>Komponen &amp; Periode</th><th>Item / Skor</th><th>Hasil Evaluasi Naratif</th><th>RTL dan Realisasi TL</th><th class="ctr">Status TL</th></tr></thead>
            <tbody>
              ${kp.length === 0 ? '<tr><td colspan="5">Belum ada evaluasi / rekap KP pada periode ini.</td></tr>' :
                kp.map(k => `
                  <tr>
                    <td><b>${k.komponen}</b><br/><small>${k.periode_tw}</small></td>
                    <td><b>${esc(k.judul_item || k.kode_item_csv)}</b><br/><small>Nilai/Jml: ${k.skor_atau_jumlah} (${k.status_implementasi})</small></td>
                    <td>${esc(k.hasil_evaluasi_naratif || '-')}</td>
                    <td><b>RTL:</b> ${esc(k.rencana_tl || '-')}<br/><b>TL:</b> ${esc(k.realisasi_tl || '-')}</td>
                    <td class="ctr">${k.status_tl || 'OPEN'}</td>
                  </tr>
                `).join('')}
            </tbody>
          </table>
        ` : ''}

        ${(audit.length || ['ALL', 'AUDIT', 'PPI'].includes(scopeCode)) ? `
          <div class="doc-sub-title">4.3 Rekapitulasi Temuan Audit Internal dan Audit PPI</div>
          <table class="doc-table">
            <thead><tr><th>Modul / TW</th><th>Unit Sasaran</th><th>Kriteria dan Fakta Lapangan</th><th class="ctr">Kategori</th><th class="ctr">Status</th></tr></thead>
            <tbody>
              ${audit.length === 0 ? '<tr><td colspan="5">Belum ada temuan audit pada periode ini.</td></tr>' :
                audit.map(a => `<tr><td><b>${a.modul}</b> (${a.periode_tw})</td><td>${a.unit_klaster_sasaran}</td><td>${esc(a.kriteria_audit)} — <i>${esc(a.kondisi_fakta)}</i></td><td class="ctr"><b>${a.kategori_temuan}</b></td><td class="ctr">${a.status_temuan}</td></tr>`).join('')}
            </tbody>
          </table>
        ` : ''}
        <div class="doc-editable" contenteditable="true" data-narrative-key="analisis_skm_kp_audit">${esc(n.analisis_skm_kp_audit)}</div>
      </div>
    `);
  }

  // ==================== 6. BAB V ANALISIS, RTL/TL BERKELANJUTAN & RTM ====================
  if (s.sections.bab5) {
    const rtls = d.rtl || [];
    const rtms = d.rtm || [];
    pushPage('landscape', `
      <div id="sec-bab5">
        <div class="doc-chapter-title">BAB V. MATRIKS ANALISIS, RTL, EVALUASI TL BERKELANJUTAN, DAN HASIL RTM</div>
        <div class="doc-sub-title">5.1 Estafet Analisis Akar Masalah, Rencana Tindak Lanjut (RTL), dan Realisasi TL</div>
        <table class="doc-table">
          <thead><tr><th>No</th><th>Modul/Klaster</th><th>Periode</th><th>Masalah dan Akar Masalah</th><th>RTL dan Indikator Keberhasilan</th><th>Realisasi TL</th><th class="ctr">Status</th></tr></thead>
          <tbody>
            ${rtls.length === 0 ? '<tr><td colspan="7">Belum ada matriks RTL/TL pada cakupan ini.</td></tr>' :
              rtls.map((r, i) => `
                <tr>
                  <td class="ctr">${i + 1}</td><td><b>${r.source_modul}</b><br/>${r.kode_klaster_ilp}</td>
                  <td>${r.periode_asal} → ${r.periode_target_tl}</td>
                  <td><b>${esc(r.masalah_ringkas)}</b><br/><small>Akar: ${esc(r.akar_masalah)}</small></td>
                  <td>${esc(r.rencana_tl)}<br/><small>Indikator: ${esc(r.indikator_keberhasilan)}</small></td>
                  <td>${esc(r.realisasi_tl || '-')}</td><td class="ctr"><b>${r.status_tl}</b></td>
                </tr>
              `).join('')}
          </tbody>
        </table>

        <div class="doc-sub-title">5.2 Keputusan Rapat Tinjauan Manajemen (RTM) Periode ${bundle.period}</div>
        <table class="doc-table">
          <thead><tr><th>No</th><th>Sumber</th><th>Ringkasan Bahasan</th><th>Keputusan Manajemen</th><th>Kebutuhan Sumber Daya</th><th>PJ dan Tenggat</th></tr></thead>
          <tbody>
            ${rtms.length === 0 ? '<tr><td colspan="6">Belum ada notulen keputusan RTM pada periode ini.</td></tr>' :
              rtms.map((m, i) => `<tr><td class="ctr">${i + 1}</td><td>${m.sumber_modul}</td><td>${esc(m.ringkasan_masalah)}</td><td>${esc(m.keputusan_manajemen || '-')}</td><td>${esc(m.kebutuhan_sumber_daya || '-')}</td><td>${esc(m.pj_keputusan || '-')}<br/>${m.batas_waktu || '-'}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    `);
  }

  // ==================== 7. BAB VI PENUTUP ====================
  if (s.sections.bab6) {
    pushPage('portrait', `
      <div id="sec-bab6">
        <div class="doc-chapter-title">BAB VI. PENUTUP</div>
        <div class="doc-sub-title">6.1 Kesimpulan</div>
        <div class="doc-editable" contenteditable="true" data-narrative-key="kesimpulan">${esc(n.kesimpulan)}</div>
        <div class="doc-sub-title">6.2 Saran dan Rekomendasi Prioritas</div>
        <div class="doc-editable" contenteditable="true" data-narrative-key="saran_manajemen">${esc(n.saran_manajemen)}</div>
        <div class="doc-sign-grid" style="margin-top:36px">
          <div>
            Disusun oleh,<br/>${esc(leftSignTitle)}<br/><br/><br/><br/>
            <u><strong>${esc(s.signLeftName || cfgMap.NAMA_KETUA_MUTU || leftSignTitle)}</strong></u><br/>
            <small>NIP. ${esc(s.signLeftNip || cfgMap.NIP_KETUA_MUTU || '-')}</small>
          </div>
          <div>
            ${esc(s.reportDate)}<br/>${esc(rightSignTitle)}<br/><br/><br/><br/>
            <u><strong>${esc(s.signRightName || cfgMap.NAMA_KAPUS || 'Kepala Puskesmas')}</strong></u><br/>
            <small>NIP. ${esc(s.signRightNip || cfgMap.NIP_KAPUS || '-')}</small>
          </div>
        </div>
      </div>
    `);
  }

  // ==================== 8. LAMPIRAN 1–4 ====================
  if (s.lampiran.l1Validasi && (d.penetapan || []).length) {
    const valInds = (d.penetapan || []).filter(p => p.status_aktif === 'YA');
    pushPage('landscape', `
      <div id="sec-lamp1">
        <div class="doc-chapter-title">LAMPIRAN 1. PROFIL INDIKATOR DAN LEMBAR VALIDASI KETUA MUTU</div>
        <table class="doc-table">
          <thead><tr><th>No</th><th>Modul/Klaster</th><th>Indikator dan Definisi Operasional</th><th class="ctr">Siklus</th><th class="ctr">Validasi Awal</th><th>Catatan Ketua Mutu</th></tr></thead>
          <tbody>
            ${valInds.map((p, i) => `<tr><td class="ctr">${i + 1}</td><td><b>${p.modul}</b> (${p.kode_klaster_ilp})</td><td><b>${esc(p.judul_indikator)}</b><br/><small>${esc(p.definisi_operasional || '-')}</small></td><td class="ctr">${p.status_siklus || 'AKTIF'}</td><td class="ctr">${p.perlu_validasi} (${p.status_validasi_awal})</td><td>${esc(p.catatan_validasi_ketua || '-')}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    `);
  }

  if (s.lampiran.l2Verifikasi && (d.capaian_bulanan || []).length) {
    pushPage('landscape', `
      <div id="sec-lamp2">
        <div class="doc-chapter-title">LAMPIRAN 2. LOG VERIFIKASI CAPAIAN KETUA MUTU (${bundle.period})</div>
        <table class="doc-table">
          <thead><tr><th>ID Capaian</th><th>Modul / Bulan</th><th class="ctr">Num / Den → Hasil</th><th class="ctr">Status Verifikasi</th><th class="ctr">Rev</th><th>Masukan Ketua Mutu</th><th>Verifikator</th></tr></thead>
          <tbody>
            ${d.capaian_bulanan.map(c => `<tr><td><small>${c.id_capaian}</small></td><td>${c.modul} / Bln ${c.bulan}</td><td class="ctr">${c.numerator} / ${c.denominator} → <b>${c.nilai_capaian}</b></td><td class="ctr"><b>${c.status_verifikasi}</b></td><td class="ctr">${c.revisi_ke || 0}</td><td>${esc(c.catatan_verifikasi_ketua || '-')}</td><td><small>${c.verified_by || '-'}<br/>${String(c.verified_at || '').slice(0, 10)}</small></td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    `);
  }

  if (s.lampiran.l3IcraMon && (d.icra_monitoring || []).length) {
    pushPage('portrait', `
      <div id="sec-lamp3">
        <div class="doc-chapter-title">LAMPIRAN 3. LOG PEMANTAUAN HARIAN ICRA KONSTRUKSI DAN OUTBREAK</div>
        <table class="doc-table">
          <thead><tr><th>ID ICRA</th><th>Tanggal</th><th>Item Checklist</th><th class="ctr">Status</th><th>Catatan Lapangan</th></tr></thead>
          <tbody>
            ${d.icra_monitoring.map(m => `<tr><td><small>${m.id_icra}</small></td><td>${m.tanggal_pantau}</td><td>${esc(m.item_checklist)}</td><td class="ctr"><b>${m.status_patuh}</b></td><td>${esc(m.catatan_lapangan || '-')}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    `);
  }

  if (s.lampiran.l4DriveIndex) {
    const links = [
      ...(d.capaian_bulanan || []).filter(x => x.bukti_drive_ref).map(x => ({ modul: x.modul, ref: x.id_capaian, url: x.bukti_drive_ref })),
      ...(d.rtl || []).filter(x => x.bukti_tl_drive_ref).map(x => ({ modul: 'RTL_' + x.source_modul, ref: x.id_rtl, url: x.bukti_tl_drive_ref }))
    ];
    pushPage('portrait', `
      <div id="sec-lamp4">
        <div class="doc-chapter-title">LAMPIRAN 4. INDEKS BUKTI TELUSUR GOOGLE DRIVE</div>
        <table class="doc-table">
          <thead><tr><th>No</th><th>Modul</th><th>ID Referensi</th><th>Tautan Bukti Google Drive</th></tr></thead>
          <tbody>
            ${links.length === 0 ? '<tr><td colspan="4">Belum ada tautan bukti Google Drive yang dilampirkan pada periode ini.</td></tr>' :
              links.map((l, i) => `<tr><td class="ctr">${i + 1}</td><td><b>${l.modul}</b></td><td><small>${l.ref}</small></td><td style="word-break:break-all"><a href="${esc(l.url)}" target="_blank">${esc(l.url)}</a></td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    `);
  }

  return pages.join('');
}

function badgeCls(m) {
  const k = String(m || '').toLowerCase();
  return k === 'hais' ? 'badge-ppi' : `badge-${k}`;
}
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
