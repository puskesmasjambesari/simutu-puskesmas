import { apiClient } from '../core/api-client.js';
import { authGuard } from '../core/auth-guard.js';
import { store, showToast } from '../core/store.js';
import { computeBundleMetrics, buildReportPagesHTML } from './studio-builder.js';
import { renderStudioSidebar } from './studio-sidebar.js';
import { applyPreviewZoom, focusPreviewSection } from './studio-preview.js';
import { generateReportAINarrative } from './studio-ai.js';
import { injectDynamicPageRule, triggerHybridPrint, exportReportToExcel, exportRecapToCSV } from './print-exporter.js';

let resizeHandler = null;

function createDefaultSettings(cfgMap) {
  const todayId = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  return {
    paperSize: 'A4',
    orientMode: 'hybrid',
    fontFamily: 'Calibri',
    fontSize: 11,
    marginMm: 18,
    showKop: true,
    onlyVerifiedData: false,
    autoPageBreak: false,
    docNumber: '',
    reportDate: todayId,
    signLeftName: cfgMap.NAMA_KETUA_MUTU || 'Ketua Tim Mutu',
    signLeftNip: cfgMap.NIP_KETUA_MUTU || '-',
    signRightName: cfgMap.NAMA_KAPUS || 'Kepala Puskesmas',
    signRightNip: cfgMap.NIP_KAPUS || '-',
    sections: { cover: true, ringkasan: true, bab1: true, bab2: true, bab3: true, bab4: true, bab5: true, bab6: true },
    sub: { tabelBulanan: true, tabelRekap: true, grafikCapaian: true },
    lampiran: { l1Validasi: true, l2Verifikasi: true, l3IcraMon: true, l4DriveIndex: true }
  };
}

function createDefaultNarratives(year, period, puskName) {
  return {
    ringkasan_eksekutif: `Laporan pelaksanaan program peningkatan mutu, keselamatan pasien, manajemen risiko, PPI, dan audit internal ${puskName} periode ${period} tahun ${year} ini merangkum capaian seluruh klaster ILP dan tim mutu sebagai bahan evaluasi Rapat Tinjauan Manajemen (RTM). Klik tombol ✨ di tab AI pada sidebar untuk menyusun ringkasan otomatis berbasis angka terverifikasi.`,
    pendahuluan: `Penyelenggaraan peningkatan mutu berkesinambungan (PDCA/PDSA) di ${puskName} dilaksanakan secara terintegrasi lintas Klaster 1 sampai dengan Lintas Klaster sesuai konsep Integrasi Layanan Primer (ILP). Laporan periode ${period} tahun ${year} ini bertujuan menyajikan hasil pemantauan objektif seluruh indikator mutu, mitigasi risiko, pengendalian infeksi (ICRA), survei kepuasan masyarakat, keselamatan pasien, serta tindak lanjut audit internal.`,
    analisis_capaian: `Capaian indikator mutu pada periode ${period} dievaluasi berdasarkan perbandingan antara realisasi terhadap target penetapan awal tahun. Indikator yang belum mencapai target telah ditindaklanjuti melalui analisis akar masalah dan rencana perbaikan pada Bab V.`,
    analisis_risiko_icra: `Pengendalian risiko fasilitas (HVA MFK), keselamatan kerja (HRA K3), profil risiko klinis/operasional (MR), serta pengkajian risiko infeksi (ICRA Program, Konstruksi, dan Outbreak) dipantau secara periodik guna meminimalkan potensi cedera pasien maupun petugas.`,
    analisis_skm_kp_audit: `Umpan balik masyarakat melalui SKM 9 unsur, implementasi 7 Standar dan 7 Langkah Keselamatan Pasien, agregat anonim IKP/Budaya KP, serta hasil Audit Internal dan Audit PPI menjadi dasar perbaikan mutu layanan secara menyeluruh.`,
    kesimpulan: `Secara umum, pelaksanaan program mutu ${puskName} pada periode ${period} tahun ${year} telah berjalan sesuai jadwal penetapan awal tahun dengan pengawasan validasi dan verifikasi berjenjang oleh Ketua Tim Mutu.`,
    saran_manajemen: `1. Menuntaskan seluruh Rencana Tindak Lanjut (RTL) berstatus OPEN/IN_PROGRESS sebelum periode berikutnya.\n2. Memastikan ketersediaan sumber daya pendukung terhadap prioritas risiko tinggi dan hasil Audit Internal pada forum RTM.`
  };
}

export default {
  id: 'report-studio',
  async mount(container, ctx) {
    let activePeriod = ctx.params.get('period') || ctx.period || 'TW1';
    if (!['TW1', 'TW2', 'TW3', 'TW4', 'TAHUNAN'].includes(activePeriod)) activePeriod = 'TW1';

    let zoomMode = '100'; // default 100% sesuai spesifikasi
    let sidebarTab = 'tampilan';
    let bundle = null;
    let computed = null;
    let settings = createDefaultSettings(store.get('configMap') || {});
    let narratives = createDefaultNarratives(ctx.year, activePeriod, store.get('configMap')?.NAMA_PUSKESMAS || 'Puskesmas');

    container.innerHTML = `
      <div class="studio-wrapper">
        <div class="studio-toolbar no-print">
          <div class="studio-toolbar-group">
            <button id="st-toggle-sb" class="btn btn-outline btn-xs" title="Tampilkan/Sembunyikan Sidebar">☰ Sidebar</button>
            <strong style="color:var(--brand-navy);font-size:14px">Report Studio</strong>
            <select id="st-period-sel" class="select-compact" style="color:var(--text-main);background:#f8fafc;border-color:var(--border-color)">
              <option value="TW1">Triwulan I (TW1)</option>
              <option value="TW2">Triwulan II (TW2)</option>
              <option value="TW3">Triwulan III (TW3)</option>
              <option value="TW4">Triwulan IV (TW4)</option>
              <option value="TAHUNAN">Tahunan (Jan–Des)</option>
            </select>
            <span id="st-preflight-badge" class="badge badge-info">Memuat...</span>
          </div>

          <div class="studio-toolbar-group">
            <span style="font-size:12px;color:var(--text-muted)">Zoom:</span>
            <button class="btn btn-outline btn-xs st-zoom-btn" data-z="fit">Fit Lebar</button>
            <button class="btn btn-outline btn-xs st-zoom-btn" data-z="75">75%</button>
            <button class="btn btn-outline btn-xs st-zoom-btn" data-z="85">85%</button>
            <button class="btn btn-primary btn-xs st-zoom-btn" data-z="100">100%</button>
          </div>

          <div class="studio-toolbar-group">
            <button id="st-btn-save" class="btn btn-outline btn-xs" ${ctx.isReadOnly ? 'disabled' : ''}>💾 Simpan Draf</button>
            <button id="st-btn-csv" class="btn btn-outline btn-xs">CSV</button>
            <button id="st-btn-xls" class="btn btn-outline btn-xs">Excel</button>
            ${authGuard.isKetuaMutuOrAdmin() && !ctx.isReadOnly ? `
              <button id="st-btn-lock" class="btn btn-danger btn-xs">🔒 Kunci Final</button>
            ` : ''}
            <button id="st-btn-print" class="btn btn-primary btn-sm">🖨️ Print / Simpan PDF</button>
          </div>
        </div>

        <div id="studio-body" class="studio-body">
          <aside id="studio-sidebar" class="studio-sidebar no-print"></aside>
          <div id="studio-preview-stage" class="preview-stage">
            <div id="report-paper-stack" class="paper-stack">
              <div class="card" style="max-width:520px">Menarik seluruh paket data laporan ${activePeriod} tahun ${ctx.year}...</div>
            </div>
          </div>
        </div>
      </div>
    `;

    const periodSel = document.getElementById('st-period-sel');
    periodSel.value = activePeriod;

    const rerenderPreview = (focusTarget = '') => {
      if (!bundle) return;
      computed = computeBundleMetrics(bundle, settings.onlyVerifiedData);
      injectDynamicPageRule(settings.paperSize, settings.marginMm);

      const stack = document.getElementById('report-paper-stack');
      stack.innerHTML = buildReportPagesHTML({
        bundle,
        settings,
        narratives,
        computed,
        csvStandar: ctx.csvData.standar || []
      });

      // Sinkronkan suntingan teks manual langsung pada halaman pratinjau
      stack.querySelectorAll('.doc-editable[data-narrative-key]').forEach(el => {
        el.addEventListener('input', () => {
          narratives[el.dataset.narrativeKey] = el.innerText;
        });
      });

      applyPreviewZoom(zoomMode);
      if (focusTarget) focusPreviewSection(focusTarget);
    };

    const rerenderSidebar = () => {
      if (!bundle) return;
      renderStudioSidebar(document.getElementById('studio-sidebar'), {
        activeTab: sidebarTab,
        settings,
        bundle,
        onTabChange: (tab) => { sidebarTab = tab; rerenderSidebar(); },
        onSettingChange: (path, val, targetSec) => {
          setNestedValue(settings, path, val);
          rerenderPreview(targetSec);
        },
        onRunAI: async (taskType, btnEl) => {
          const orig = btnEl.textContent;
          btnEl.disabled = true;
          btnEl.textContent = 'Menyusun narasi AI...';
          const res = await generateReportAINarrative(taskType, bundle, computed);
          btnEl.disabled = false;
          btnEl.textContent = orig;

          if (!res.ok) return showToast(res.error || 'Gagal memanggil AI.', 'err');
          const d = res.data || {};
          if (d.ringkasan_eksekutif) narratives.ringkasan_eksekutif = d.ringkasan_eksekutif;
          if (d.analisis_capaian) narratives.analisis_capaian = d.analisis_capaian;
          if (d.analisis_tren) narratives.analisis_capaian = d.analisis_tren;
          if (d.analisis_risiko_icra) narratives.analisis_risiko_icra = d.analisis_risiko_icra;
          if (d.analisis_skm_kp_audit) narratives.analisis_skm_kp_audit = d.analisis_skm_kp_audit;
          if (d.kesimpulan) narratives.kesimpulan = d.kesimpulan;
          if (d.saran_manajemen) {
            narratives.saran_manajemen = Array.isArray(d.saran_manajemen)
              ? d.saran_manajemen.map((x, i) => `${i + 1}. ${x}`).join('\n')
              : d.saran_manajemen;
          }
          if (d.saran_rtm && Array.isArray(d.saran_rtm)) {
            narratives.saran_manajemen = d.saran_rtm.map((x, i) => `${i + 1}. ${x}`).join('\n');
          }

          showToast(`Narasi berhasil disusun oleh AI (${res.provider}).`, 'ok');
          const targetMap = {
            executive_summary: '#sec-ringkasan',
            bab5_analysis: '#sec-bab2',
            conclusion: '#sec-bab6',
            full_report_draft: '#sec-ringkasan'
          };
          rerenderPreview(targetMap[taskType] || '#sec-ringkasan');
        }
      });
    };

    const loadBundle = async (periodCode, fresh = false) => {
      activePeriod = periodCode;
      document.getElementById('report-paper-stack').innerHTML =
        `<div class="card">Menarik paket data laporan ${periodCode} (${ctx.year})...</div>`;

      const res = await apiClient.getReportBundle(periodCode, ctx.year, fresh);
      if (!res.ok) {
        document.getElementById('report-paper-stack').innerHTML =
          `<div class="card"><div class="alert alert-danger">${res.error || 'Gagal memuat bundle laporan.'}</div></div>`;
        return;
      }

      bundle = res;
      const cfgMap = {};
      (bundle.config || []).forEach(c => { cfgMap[c.config_key] = c.nilai; });
      settings = createDefaultSettings(cfgMap);
      narratives = createDefaultNarratives(ctx.year, periodCode, cfgMap.NAMA_PUSKESMAS || 'Puskesmas');

      // Pulihkan pengaturan & draf narasi AI yang pernah disimpan di T_Report_Drafts
      if (bundle.saved_draft) {
        try {
          const savedSet = JSON.parse(bundle.saved_draft.settings_json || '{}');
          settings = deepMerge(settings, savedSet);
        } catch (_) {}
        try {
          const savedNar = JSON.parse(bundle.saved_draft.ai_narratives_json || '{}');
          narratives = { ...narratives, ...savedNar };
        } catch (_) {}
      }

      const pf = bundle.pre_flight || {};
      const badge = document.getElementById('st-preflight-badge');
      badge.className = `badge ${pf.is_ready_for_final_lock ? 'badge-ok' : 'badge-warn'}`;
      badge.textContent = `${pf.valid_percent || 0}% Valid (${bundle.period_lock?.status_kunci || 'OPEN'})`;

      rerenderSidebar();
      rerenderPreview();
    };

    // Event Toolbar
    document.getElementById('st-toggle-sb').onclick = () => {
      document.getElementById('studio-body').classList.toggle('sidebar-collapsed');
      setTimeout(() => applyPreviewZoom(zoomMode), 220);
    };

    periodSel.onchange = (e) => loadBundle(e.target.value, false);

    container.querySelectorAll('.st-zoom-btn').forEach(btn => {
      btn.onclick = () => {
        zoomMode = btn.dataset.z;
        container.querySelectorAll('.st-zoom-btn').forEach(b => {
          b.className = `btn btn-xs st-zoom-btn ${b.dataset.z === zoomMode ? 'btn-primary' : 'btn-outline'}`;
        });
        applyPreviewZoom(zoomMode);
      };
    });

    document.getElementById('st-btn-save').onclick = async () => {
      if (!bundle) return;
      const res = await apiClient.saveModul('report_drafts', {
        id_draft: `LAP-${ctx.year}-${activePeriod}`,
        periode_kode: activePeriod,
        settings_json: JSON.stringify(settings),
        ai_narratives_json: JSON.stringify(narratives),
        status_laporan: bundle.period_lock?.status_kunci === 'LOCKED' ? 'FINAL' : 'DRAFT'
      }, ctx.year);
      if (!res.ok) return showToast(res.error || 'Gagal menyimpan draf laporan.', 'err');
      showToast(`Draf pengaturan & narasi laporan ${activePeriod} tersimpan di database.`, 'ok');
    };

    document.getElementById('st-btn-csv').onclick = () => {
      if (computed) exportRecapToCSV(computed.recapRows, ctx.year, activePeriod);
    };
    document.getElementById('st-btn-xls').onclick = () => exportReportToExcel(ctx.year, activePeriod);
    document.getElementById('st-btn-print').onclick = () => triggerHybridPrint(settings);

    const lockBtn = document.getElementById('st-btn-lock');
    if (lockBtn) {
      lockBtn.onclick = async () => {
        if (!bundle) return;
        const pf = bundle.pre_flight || {};
        const warnText = pf.is_ready_for_final_lock
          ? `Sahkan dan kunci seluruh data laporan ${activePeriod} tahun ${ctx.year}?`
          : `PERINGATAN: Masih ada ${pf.unverified_entries} entri belum berstatus VALID. Tetap kunci periode ${activePeriod}?`;
        if (!confirm(warnText)) return;

        const r = await apiClient.lockPeriod({
          year: ctx.year,
          periode_kode: activePeriod,
          status_kunci: 'LOCKED',
          alasan_revisi: `Pengesahan Final Laporan ${activePeriod}`
        });
        if (!r.ok) return showToast(r.error || 'Gagal mengunci laporan.', 'err');
        showToast(`Laporan ${activePeriod} resmi dikunci (FINAL).`, 'ok');
        loadBundle(activePeriod, true);
      };
    }

    resizeHandler = () => { if (zoomMode === 'fit') applyPreviewZoom('fit'); };
    window.addEventListener('resize', resizeHandler);

    await loadBundle(activePeriod, false);
  },

  unmount() {
    if (resizeHandler) {
      window.removeEventListener('resize', resizeHandler);
      resizeHandler = null;
    }
  }
};

function setNestedValue(obj, path, value) {
  const keys = path.split('.');
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    if (!cur[keys[i]]) cur[keys[i]] = {};
    cur = cur[keys[i]];
  }
  cur[keys[keys.length - 1]] = value;
}

function deepMerge(base, override) {
  const out = { ...base };
  Object.entries(override || {}).forEach(([k, v]) => {
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object') {
      out[k] = deepMerge(base[k], v);
    } else {
      out[k] = v;
    }
  });
  return out;
}
