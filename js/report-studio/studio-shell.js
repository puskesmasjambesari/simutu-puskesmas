import { apiClient } from '../core/api-client.js';
import { authGuard } from '../core/auth-guard.js';
import { snapshotCache } from '../core/snapshot-cache.js';
import { store, showToast } from '../core/store.js';
import {
  REPORT_SCOPES, getAllowedScopesForUser, filterBundleByScope,
  computeBundleMetrics, buildReportPagesHTML
} from './studio-builder.js';
import { renderStudioSidebar } from './studio-sidebar.js';
import { applyPreviewZoom, focusPreviewSection } from './studio-preview.js';
import { generateReportAINarrative } from './studio-ai.js';
import { injectDynamicPageRule, triggerHybridPrint, exportReportToExcel, exportRecapToCSV } from './print-exporter.js';

let resizeHandler = null;

function createDefaultSettings(cfgMap, user, scopeCode) {
  const todayId = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const isAll = scopeCode === 'ALL';
  return {
    paperSize: 'A4', orientMode: 'hybrid', fontFamily: 'Calibri', fontSize: 11, marginMm: 18,
    showKop: true, onlyVerifiedData: false, autoPageBreak: false,
    docNumber: '', reportDate: todayId,
    signLeftName: isAll ? (cfgMap.NAMA_KETUA_MUTU || 'Ketua Mutu') : (user?.nama_lengkap || 'Ketua Tim'),
    signLeftNip: isAll ? (cfgMap.NIP_KETUA_MUTU || '-') : (user?.nip || '-'),
    signRightName: isAll ? (cfgMap.NAMA_KAPUS || 'Kepala Puskesmas') : (cfgMap.NAMA_KETUA_MUTU || cfgMap.NAMA_KAPUS || 'Ketua Mutu'),
    signRightNip: isAll ? (cfgMap.NIP_KAPUS || '-') : (cfgMap.NIP_KETUA_MUTU || cfgMap.NIP_KAPUS || '-'),
    sections: { cover: true, ringkasan: true, bab1: true, bab2: true, bab3: true, bab4: true, bab5: true, bab6: true },
    sub: { tabelBulanan: true, tabelRekap: true, grafikCapaian: true },
    lampiran: { l1Validasi: true, l2Verifikasi: true, l3IcraMon: true, l4DriveIndex: true }
  };
}

function createDefaultNarratives(year, period, puskName, scopeMeta) {
  const labelUnit = scopeMeta.code === 'ALL' ? puskName : `${scopeMeta.label} pada ${puskName}`;
  return {
    ringkasan_eksekutif: `Laporan pelaksanaan kegiatan mutu ${labelUnit} periode ${period} tahun ${year} ini menyajikan rekapitulasi capaian, hasil evaluasi, serta rencana tindak lanjut sebagai bahan Rapat Tinjauan Manajemen (RTM). Klik tab ✨ AI di sidebar kiri untuk menyusun narasi otomatis berbasis data terverifikasi.`,
    pendahuluan: `Peningkatan mutu pelayanan kesehatan yang berkesinambungan pada ${labelUnit} dilaksanakan sesuai standar akreditasi Pusat Kesehatan Masyarakat dan penyelenggaraan Integrasi Layanan Primer. Laporan periode ${period} tahun ${year} ini disusun untuk mendokumentasikan capaian, analisis kesenjangan, mitigasi risiko, dan progres tindak lanjut perbaikan.`,
    analisis_capaian: `Capaian indikator mutu pada periode ${period} dibandingkan terhadap target yang ditetapkan pada awal tahun. Indikator yang belum mencapai target dianalisis akar masalahnya dan disusun Rencana Tindak Lanjut (RTL) pada Bab V.`,
    analisis_risiko_icra: `Pengendalian risiko fasilitas, keselamatan kerja, manajemen risiko klinis/operasional, serta pengkajian risiko infeksi (ICRA) dilaksanakan secara proaktif dan dipantau berkala setiap triwulan.`,
    analisis_skm_kp_audit: `Evaluasi kepuasan masyarakat, keselamatan pasien (7 Standar, 7 Langkah, Budaya Mutu, dan rekap IKP), serta hasil audit menjadi masukan utama perbaikan mutu berkelanjutan.`,
    kesimpulan: `Pelaksanaan program mutu pada ${labelUnit} periode ${period} tahun ${year} telah berjalan sesuai rencana kerja tahunan dengan pemantauan berjenjang oleh Ketua Mutu.`,
    saran_manajemen: `1. Menuntaskan seluruh Rencana Tindak Lanjut (RTL) berstatus OPEN dan IN_PROGRESS sebelum periode pelaporan berikutnya.\n2. Menjadikan temuan prioritas dan risiko tinggi sebagai agenda keputusan Rapat Tinjauan Manajemen (RTM).`
  };
}

export default {
  id: 'report-studio',
  async mount(container, ctx) {
    let activePeriod = ctx.params.get('period') || ctx.period || 'TW1';
    if (!['TW1', 'TW2', 'TW3', 'TW4', 'TAHUNAN'].includes(activePeriod)) activePeriod = 'TW1';

    const allowedScopes = getAllowedScopesForUser(ctx.user);
    let activeScope = allowedScopes[0]?.code || 'ALL';
    let zoomMode = '100';
    let sidebarTab = 'tampilan';
    let rawBundle = null;
    let scopedBundle = null;
    let computed = null;
    let settings = createDefaultSettings(store.get('configMap') || {}, ctx.user, activeScope);
    let narratives = createDefaultNarratives(ctx.year, activePeriod, store.get('configMap')?.NAMA_PUSKESMAS || 'Puskesmas', REPORT_SCOPES[activeScope]);

    container.innerHTML = `
      <div class="studio-wrapper">
        <div class="studio-toolbar no-print">
          <div class="studio-toolbar-group">
            <button id="st-toggle-sb" class="btn btn-outline btn-xs" title="Lipat/Buka Sidebar Pengaturan">☰ Pengaturan</button>
            <select id="st-scope-sel" class="select-compact" style="color:var(--text-main);background:#eff6ff;border-color:#93c5fd;font-weight:700;max-width:240px" title="Cakupan Laporan (Keseluruhan vs Per Tim)">
              ${allowedScopes.map(sc => `<option value="${sc.code}">${sc.label}</option>`).join('')}
            </select>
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
              <button id="st-btn-lock" class="btn btn-danger btn-xs">🔒 Kunci / Buka</button>
            ` : ''}
            <button id="st-btn-print" class="btn btn-primary btn-sm">🖨️ Print / Simpan PDF</button>
          </div>
        </div>

        <div id="studio-body" class="studio-body">
          <aside id="studio-sidebar" class="studio-sidebar no-print"></aside>
          <div id="studio-preview-stage" class="preview-stage">
            <div id="report-paper-stack" class="paper-stack">
              <div class="card" style="max-width:520px">Menarik paket data laporan ${activePeriod} (${ctx.year})...</div>
            </div>
          </div>
        </div>
      </div>
    `;

    const periodSel = document.getElementById('st-period-sel');
    const scopeSel = document.getElementById('st-scope-sel');
    periodSel.value = activePeriod;
    scopeSel.value = activeScope;

    const applyScopeAndRender = (focusTarget = '') => {
      if (!rawBundle) return;
      scopedBundle = filterBundleByScope(rawBundle, activeScope);
      computed = computeBundleMetrics(scopedBundle, settings.onlyVerifiedData);
      injectDynamicPageRule(settings.paperSize, settings.marginMm);

      const pf = scopedBundle.pre_flight || {};
      const isLocked = rawBundle.period_lock?.status_kunci === 'LOCKED';
      const badge = document.getElementById('st-preflight-badge');
      badge.className = `badge ${pf.is_ready_for_final_lock ? 'badge-ok' : 'badge-warn'}`;
      badge.textContent = `${pf.valid_percent || 0}% Valid · ${isLocked ? 'LOCKED' : 'OPEN'}`;

      const lockBtn = document.getElementById('st-btn-lock');
      if (lockBtn) {
        lockBtn.className = `btn btn-xs ${isLocked ? 'btn-success' : 'btn-danger'}`;
        lockBtn.textContent = isLocked ? `🔓 Buka Kunci ${activePeriod}` : `🔒 Kunci ${activePeriod}`;
      }

      const stack = document.getElementById('report-paper-stack');
      stack.innerHTML = buildReportPagesHTML({
        bundle: scopedBundle,
        scopeCode: activeScope,
        settings,
        narratives,
        computed
      });

      stack.querySelectorAll('.doc-editable[data-narrative-key]').forEach(el => {
        el.addEventListener('input', () => { narratives[el.dataset.narrativeKey] = el.innerText; });
      });

      applyPreviewZoom(zoomMode);
      if (focusTarget) focusPreviewSection(focusTarget);
    };

    const rerenderSidebar = () => {
      if (!scopedBundle) return;
      renderStudioSidebar(document.getElementById('studio-sidebar'), {
        activeTab: sidebarTab,
        settings,
        bundle: scopedBundle,
        onTabChange: (tab) => { sidebarTab = tab; rerenderSidebar(); },
        onSettingChange: (path, val, targetSec) => {
          setNestedValue(settings, path, val);
          applyScopeAndRender(targetSec);
        },
        onRunAI: async (taskType, btnEl) => {
          const orig = btnEl.textContent;
          btnEl.disabled = true; btnEl.textContent = 'AI sedang menyusun...';
          const res = await generateReportAINarrative(taskType, scopedBundle, computed);
          btnEl.disabled = false; btnEl.textContent = orig;
          if (!res.ok) return showToast(res.error || 'Gagal memanggil AI.', 'err');

          const d = res.data || {};
          if (d.ringkasan_eksekutif) narratives.ringkasan_eksekutif = d.ringkasan_eksekutif;
          if (d.analisis_capaian || d.analisis_tren) narratives.analisis_capaian = d.analisis_capaian || d.analisis_tren;
          if (d.analisis_risiko_icra) narratives.analisis_risiko_icra = d.analisis_risiko_icra;
          if (d.analisis_skm_kp_audit) narratives.analisis_skm_kp_audit = d.analisis_skm_kp_audit;
          if (d.kesimpulan) narratives.kesimpulan = d.kesimpulan;
          if (d.saran_manajemen || d.saran_rtm) {
            const arr = d.saran_manajemen || d.saran_rtm;
            narratives.saran_manajemen = Array.isArray(arr) ? arr.map((x, i) => `${i + 1}. ${x}`).join('\n') : arr;
          }
          showToast(`Narasi laporan ${REPORT_SCOPES[activeScope].label} disusun oleh AI (${res.provider}).`, 'ok');
          applyScopeAndRender('#sec-ringkasan');
        }
      });
    };

    const loadBundle = async (periodCode, fresh = false) => {
      activePeriod = periodCode;
      document.getElementById('report-paper-stack').innerHTML = `<div class="card">Memuat data laporan ${periodCode} (${ctx.year})...</div>`;

      const res = await apiClient.getReportBundle(periodCode, ctx.year, fresh);
      if (!res.ok) {
        document.getElementById('report-paper-stack').innerHTML = `<div class="card"><div class="alert alert-danger">${res.error || 'Gagal memuat bundle.'}</div></div>`;
        return;
      }

      rawBundle = res;
      const cfgMap = {};
      (rawBundle.config || []).forEach(c => { cfgMap[c.config_key] = c.nilai; });
      settings = createDefaultSettings(cfgMap, ctx.user, activeScope);
      narratives = createDefaultNarratives(ctx.year, periodCode, cfgMap.NAMA_PUSKESMAS || 'Puskesmas', REPORT_SCOPES[activeScope]);

      if (rawBundle.saved_draft && activeScope === 'ALL') {
        try { settings = deepMerge(settings, JSON.parse(rawBundle.saved_draft.settings_json || '{}')); } catch (_) {}
        try { narratives = { ...narratives, ...JSON.parse(rawBundle.saved_draft.ai_narratives_json || '{}') }; } catch (_) {}
      }

      applyScopeAndRender();
      rerenderSidebar();
    };

    // Event Controls
    document.getElementById('st-toggle-sb').onclick = () => {
      document.getElementById('studio-body').classList.toggle('sidebar-collapsed');
      setTimeout(() => applyPreviewZoom(zoomMode), 220);
    };

    periodSel.onchange = (e) => loadBundle(e.target.value, false);

    scopeSel.onchange = (e) => {
      activeScope = e.target.value;
      const cfgMap = {};
      (rawBundle?.config || []).forEach(c => { cfgMap[c.config_key] = c.nilai; });
      settings = createDefaultSettings(cfgMap, ctx.user, activeScope);
      narratives = createDefaultNarratives(ctx.year, activePeriod, cfgMap.NAMA_PUSKESMAS || 'Puskesmas', REPORT_SCOPES[activeScope]);
      applyScopeAndRender('#sec-cover');
      rerenderSidebar();
    };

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
      if (!rawBundle) return;
      const res = await apiClient.saveModul('report_drafts', {
        id_draft: `LAP-${ctx.year}-${activePeriod}-${activeScope}`,
        periode_kode: activeScope === 'ALL' ? activePeriod : `${activePeriod}_${activeScope}`,
        settings_json: JSON.stringify(settings),
        ai_narratives_json: JSON.stringify(narratives),
        status_laporan: rawBundle.period_lock?.status_kunci === 'LOCKED' ? 'FINAL' : 'DRAFT'
      }, ctx.year);
      if (!res.ok) return showToast(res.error || 'Gagal menyimpan draf.', 'err');
      showToast(`Draf laporan ${REPORT_SCOPES[activeScope].label} (${activePeriod}) tersimpan.`, 'ok');
    };

    document.getElementById('st-btn-csv').onclick = () => {
      if (computed) exportRecapToCSV(computed.recapRows, ctx.year, `${activePeriod}_${activeScope}`);
    };
    document.getElementById('st-btn-xls').onclick = () => exportReportToExcel(ctx.year, `${activePeriod}_${activeScope}`);
    document.getElementById('st-btn-print').onclick = () => triggerHybridPrint(settings);

    const lockBtn = document.getElementById('st-btn-lock');
    if (lockBtn) {
      lockBtn.onclick = async () => {
        if (!rawBundle) return;
        const isLocked = rawBundle.period_lock?.status_kunci === 'LOCKED';
        const nextState = isLocked ? 'OPEN' : 'LOCKED';
        const alasan = prompt(`Alasan mengubah status ${activePeriod} menjadi ${nextState}:`, isLocked ? 'Dibuka kembali untuk revisi laporan' : `Pengesahan Final Laporan ${activePeriod}`);
        if (alasan === null) return;

        const r = await apiClient.lockPeriod({ year: ctx.year, periode_kode: activePeriod, status_kunci: nextState, alasan_revisi: alasan });
        if (!r.ok) return showToast(r.error || 'Gagal memperbarui status kunci.', 'err');
        snapshotCache.patchRecord('period_lock', r.lock, ctx.year);
        rawBundle.period_lock = r.lock;
        showToast(`Periode ${activePeriod} kini berstatus ${nextState}.`, 'ok');
        applyScopeAndRender();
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
