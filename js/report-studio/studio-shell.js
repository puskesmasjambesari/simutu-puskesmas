import { apiClient } from '../core/api-client.js';
import { rbac } from '../core/rbac.js';
import { syncEngine } from '../core/sync-engine.js';
import { store, showToast, escapeHtml } from '../core/store.js';
import {
  REPORT_SCOPES, getAllowedScopesForUser, buildScopedBundleFromSnapshot,
  computeBundleMetrics, buildReportPagesHTML
} from './studio-builder.js';
import { renderStudioSidebar } from './studio-sidebar.js';
import { applyPreviewZoom, focusPreviewSection } from './studio-preview.js';
import { generateReportAINarrative } from './studio-ai.js';
import { injectDynamicPageRule, triggerHybridPrint, exportReportToExcel, exportRecapToCSV } from './print-exporter.js';

let resizeHandler = null;
let refreshHook = null;

function createDefaultSettings(cfg, user, scopeCode) {
  const todayId = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  const isAll = scopeCode === 'ALL';
  return {
    paperSize: 'A4', orientMode: 'hybrid', fontFamily: 'Calibri', fontSize: 11, marginMm: 18,
    showKop: true, onlyVerifiedData: false, autoPageBreak: false,
    docNumber: '', reportDate: todayId,
    signLeftName: isAll ? (cfg.NAMA_KETUA_MUTU || 'Ketua Mutu') : ((user && user.nama_lengkap) || 'Ketua Tim'),
    signLeftNip: isAll ? (cfg.NIP_KETUA_MUTU || '-') : ((user && user.nip) || '-'),
    signRightName: isAll ? (cfg.NAMA_KAPUS || 'Kepala UPTD Puskesmas Jambesari') : (cfg.NAMA_KETUA_MUTU || cfg.NAMA_KAPUS || 'Ketua Mutu'),
    signRightNip: isAll ? (cfg.NIP_KAPUS || '-') : (cfg.NIP_KETUA_MUTU || cfg.NIP_KAPUS || '-'),
    sections: { cover: true, ringkasan: true, bab1: true, bab2: true, bab3: true, bab4: true, bab5: true, bab6: true },
    sub: { tabelBulanan: true, tabelRekap: true, grafikCapaian: true },
    lampiran: { l1Validasi: true, l2Verifikasi: true, l3IcraMon: true, l4DriveIndex: true }
  };
}

function createDefaultNarratives(year, period, puskName, scopeMeta) {
  const unitTxt = scopeMeta.code === 'ALL' ? puskName : (scopeMeta.label + ' pada ' + puskName);
  return {
    ringkasan_eksekutif: 'Laporan pelaksanaan kegiatan mutu ' + unitTxt + ' periode ' + period + ' tahun ' + year + ' ini menyajikan capaian, hasil evaluasi, serta rencana tindak lanjut sebagai bahan Rapat Tinjauan Manajemen (RTM). Klik tab ✨ AI di sidebar kiri untuk menyusun narasi otomatis berbasis data aktual.',
    pendahuluan: 'Peningkatan mutu pelayanan kesehatan yang berkesinambungan pada ' + unitTxt + ' dilaksanakan sesuai standar akreditasi Pusat Kesehatan Masyarakat dan penyelenggaraan Integrasi Layanan Primer. Laporan periode ' + period + ' tahun ' + year + ' disusun untuk mendokumentasikan capaian, analisis kesenjangan, mitigasi risiko, dan progres tindak lanjut perbaikan.',
    analisis_capaian: 'Capaian indikator mutu pada periode ' + period + ' dibandingkan terhadap target penetapan awal tahun. Indikator yang belum mencapai target dianalisis akar masalahnya dan disusun Rencana Tindak Lanjut (RTL) pada Bab V.',
    analisis_risiko_icra: 'Pengendalian risiko fasilitas, keselamatan kerja, manajemen risiko, serta pengkajian risiko infeksi (ICRA) dilaksanakan secara proaktif dan dipantau berkala setiap triwulan.',
    analisis_skm_kp_audit: 'Evaluasi kepuasan masyarakat, keselamatan pasien (7 Standar, 7 Langkah, Survei Budaya Mutu, dan rekapitulasi IKP), serta hasil audit menjadi masukan utama perbaikan mutu berkelanjutan.',
    kesimpulan: 'Pelaksanaan program mutu pada ' + unitTxt + ' periode ' + period + ' tahun ' + year + ' telah berjalan sesuai rencana kerja dengan pemantauan berjenjang oleh Ketua Mutu.',
    saran_manajemen: '1. Menuntaskan seluruh Rencana Tindak Lanjut (RTL) berstatus OPEN dan IN_PROGRESS sebelum periode pelaporan berikutnya.\n2. Menjadikan temuan prioritas dan risiko tinggi sebagai agenda keputusan Rapat Tinjauan Manajemen (RTM).'
  };
}

export default {
  id: 'report-studio',
  async mount(container, ctx) {
    await syncEngine.loadYear(ctx.year, false);

    let activePeriod = ctx.params.get('period') || ctx.period || 'TW1';
    if (!['TW1', 'TW2', 'TW3', 'TW4', 'TAHUNAN'].includes(activePeriod)) activePeriod = 'TW1';

    const allowedScopes = getAllowedScopesForUser(ctx.user);
    let activeScope = allowedScopes[0].code;
    let zoomMode = '100';
    let sidebarTab = 'tampilan';
    let bundle = null;
    let computed = null;
    let settings = {};
    let narratives = {};

    const scopeOpts = allowedScopes.map(function (sc) {
      return '<option value="' + sc.code + '">' + escapeHtml(sc.label) + '</option>';
    }).join('');

    const lockBtnHtml = (rbac.isKetuaMutuOrAdmin() && !ctx.isReadOnly)
      ? '<button type="button" id="st-btn-lock" class="btn btn-danger btn-xs">🔒 Kunci / Buka</button>'
      : '';

    container.innerHTML = [
      '<div class="studio-wrapper">',
      '  <div class="studio-toolbar no-print">',
      '    <div class="studio-toolbar-group">',
      '      <button type="button" id="st-toggle-sb" class="btn btn-outline btn-xs">☰ Pengaturan</button>',
      '      <select id="st-scope-sel" class="select-compact" style="color:var(--text-main);background:#eff6ff;border-color:#93c5fd;font-weight:700;max-width:245px">' + scopeOpts + '</select>',
      '      <select id="st-period-sel" class="select-compact" style="color:var(--text-main);background:#f8fafc;border-color:var(--border-color)">',
      '        <option value="TW1">Triwulan I (TW1)</option><option value="TW2">Triwulan II (TW2)</option>',
      '        <option value="TW3">Triwulan III (TW3)</option><option value="TW4">Triwulan IV (TW4)</option>',
      '        <option value="TAHUNAN">Tahunan (Jan–Des)</option>',
      '      </select>',
      '      <span id="st-pf-badge" class="badge badge-info">-</span>',
      '    </div>',
      '    <div class="studio-toolbar-group">',
      '      <span style="font-size:12px;color:var(--text-muted)">Zoom:</span>',
      '      <button type="button" class="btn btn-outline btn-xs st-zoom-btn" data-z="fit">Fit Lebar</button>',
      '      <button type="button" class="btn btn-outline btn-xs st-zoom-btn" data-z="75">75%</button>',
      '      <button type="button" class="btn btn-outline btn-xs st-zoom-btn" data-z="85">85%</button>',
      '      <button type="button" class="btn btn-primary btn-xs st-zoom-btn" data-z="100">100%</button>',
      '    </div>',
      '    <div class="studio-toolbar-group">',
      '      <button type="button" id="st-btn-save" class="btn btn-outline btn-xs" ' + (ctx.isReadOnly ? 'disabled' : '') + '>💾 Simpan Draf</button>',
      '      <button type="button" id="st-btn-csv" class="btn btn-outline btn-xs">CSV</button>',
      '      <button type="button" id="st-btn-xls" class="btn btn-outline btn-xs">Excel</button>',
      lockBtnHtml,
      '      <button type="button" id="st-btn-print" class="btn btn-primary btn-sm">🖨️ Print / Simpan PDF</button>',
      '    </div>',
      '  </div>',
      '  <div id="studio-body" class="studio-body">',
      '    <aside id="studio-sidebar" class="studio-sidebar no-print"></aside>',
      '    <div id="studio-preview-stage" class="preview-stage"><div id="report-paper-stack" class="paper-stack"></div></div>',
      '  </div>',
      '</div>'
    ].join('\n');

    document.getElementById('st-period-sel').value = activePeriod;
    document.getElementById('st-scope-sel').value = activeScope;

    const rebuildStateFromSync = function (resetDraft) {
      const snap = syncEngine.getSnapshot(ctx.year);
      bundle = buildScopedBundleFromSnapshot(snap, ctx.year, activePeriod, activeScope);
      const cfg = store.get('configMap') || {};
      const sMeta = REPORT_SCOPES[activeScope] || REPORT_SCOPES.ALL;

      if (resetDraft) {
        settings = createDefaultSettings(cfg, ctx.user, activeScope);
        narratives = createDefaultNarratives(ctx.year, activePeriod, cfg.NAMA_PUSKESMAS || 'UPTD Puskesmas Jambesari', sMeta);
        if (bundle.saved_draft) {
          try { settings = deepMerge(settings, JSON.parse(bundle.saved_draft.settings_json || '{}')); } catch (_) {}
          try { narratives = Object.assign({}, narratives, JSON.parse(bundle.saved_draft.ai_narratives_json || '{}')); } catch (_) {}
        }
      }
      renderPreview('');
      renderSidebar();
    };

    const renderPreview = function (focusTarget) {
      if (!bundle) return;
      computed = computeBundleMetrics(bundle, settings.onlyVerifiedData);
      injectDynamicPageRule(settings.paperSize, settings.marginMm);

      const pf = bundle.pre_flight;
      const isLocked = bundle.period_lock && bundle.period_lock.status_kunci === 'LOCKED';
      const badge = document.getElementById('st-pf-badge');
      badge.className = 'badge ' + (pf.is_ready_for_final_lock ? 'badge-ok' : 'badge-warn');
      badge.textContent = pf.valid_percent + '% Valid · ' + (isLocked ? 'LOCKED' : 'OPEN');

      const lkBtn = document.getElementById('st-btn-lock');
      if (lkBtn) {
        lkBtn.className = 'btn btn-xs ' + (isLocked ? 'btn-success' : 'btn-danger');
        lkBtn.textContent = isLocked ? ('🔓 Buka ' + activePeriod) : ('🔒 Kunci ' + activePeriod);
      }

      const stack = document.getElementById('report-paper-stack');
      stack.innerHTML = buildReportPagesHTML({ bundle: bundle, scopeCode: activeScope, settings: settings, narratives: narratives, computed: computed });
      stack.querySelectorAll('.doc-editable[data-narrative-key]').forEach(function (el) {
        el.addEventListener('input', function () { narratives[el.dataset.narrativeKey] = el.innerText; });
      });

      applyPreviewZoom(zoomMode);
      if (focusTarget) focusPreviewSection(focusTarget);
    };

    const renderSidebar = function () {
      if (!bundle) return;
      const sMeta = REPORT_SCOPES[activeScope] || REPORT_SCOPES.ALL;
      renderStudioSidebar(document.getElementById('studio-sidebar'), {
        activeTab: sidebarTab, settings: settings, bundle: bundle, scopeLabel: sMeta.label,
        onTabChange: function (t) { sidebarTab = t; renderSidebar(); },
        onSettingChange: function (path, val, sec) { setNested(settings, path, val); renderPreview(sec); },
        onRunAI: async function (taskType, btnEl) {
          const orig = btnEl.textContent;
          btnEl.disabled = true; btnEl.textContent = 'AI sedang menyusun...';
          const r = await generateReportAINarrative(taskType, bundle, computed, sMeta.label);
          btnEl.disabled = false; btnEl.textContent = orig;
          if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');

          const d = r.data || {};
          if (d.ringkasan_eksekutif) narratives.ringkasan_eksekutif = d.ringkasan_eksekutif;
          if (d.analisis_capaian) narratives.analisis_capaian = d.analisis_capaian;
          if (d.analisis_risiko_icra) narratives.analisis_risiko_icra = d.analisis_risiko_icra;
          if (d.analisis_skm_kp_audit) narratives.analisis_skm_kp_audit = d.analisis_skm_kp_audit;
          if (d.kesimpulan) narratives.kesimpulan = d.kesimpulan;
          if (d.saran_manajemen) {
            narratives.saran_manajemen = Array.isArray(d.saran_manajemen)
              ? d.saran_manajemen.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n')
              : d.saran_manajemen;
          }
          showToast('Narasi disusun oleh AI (' + r.provider + ').', 'ok');
          renderPreview('#sec-ringkasan');
        }
      });
    };

    document.getElementById('st-toggle-sb').onclick = function () {
      document.getElementById('studio-body').classList.toggle('sidebar-collapsed');
      setTimeout(function () { applyPreviewZoom(zoomMode); }, 220);
    };
    document.getElementById('st-period-sel').onchange = function (e) {
      activePeriod = e.target.value;
      rebuildStateFromSync(true);
    };
    document.getElementById('st-scope-sel').onchange = function (e) {
      activeScope = e.target.value;
      rebuildStateFromSync(true);
    };
    container.querySelectorAll('.st-zoom-btn').forEach(function (btn) {
      btn.onclick = function () {
        zoomMode = btn.dataset.z;
        container.querySelectorAll('.st-zoom-btn').forEach(function (b) {
          b.className = 'btn btn-xs st-zoom-btn ' + (b.dataset.z === zoomMode ? 'btn-primary' : 'btn-outline');
        });
        applyPreviewZoom(zoomMode);
      };
    });

    document.getElementById('st-btn-save').onclick = async function () {
      const rec = {
        id_draft: 'LAP-' + ctx.year + '-' + activePeriod + '-' + activeScope,
        periode_kode: activePeriod, unit_tim: activeScope,
        settings_json: JSON.stringify(settings), ai_narratives_json: JSON.stringify(narratives),
        status_laporan: (bundle.period_lock && bundle.period_lock.status_kunci === 'LOCKED') ? 'FINAL' : 'DRAFT'
      };
      const r = await apiClient.saveRecord('report_drafts', rec, ctx.year);
      if (!r.ok) return showToast(r.error || 'Gagal menyimpan draf.', 'err');
      syncEngine.applySavedRecord('report_drafts', r.record, r.db_version, ctx.year);
      showToast('Draf laporan tersimpan di Google Sheets.', 'ok');
    };

    document.getElementById('st-btn-csv').onclick = function () {
      if (computed) exportRecapToCSV(computed.recapRows, ctx.year, activePeriod + '_' + activeScope);
    };
    document.getElementById('st-btn-xls').onclick = function () { exportReportToExcel(ctx.year, activePeriod + '_' + activeScope); };
    document.getElementById('st-btn-print').onclick = function () { triggerHybridPrint(settings); };

    const lkBtn = document.getElementById('st-btn-lock');
    if (lkBtn) {
      lkBtn.onclick = async function () {
        const isLocked = bundle.period_lock && bundle.period_lock.status_kunci === 'LOCKED';
        const next = isLocked ? 'OPEN' : 'LOCKED';
        const alasan = prompt('Alasan mengubah status ' + activePeriod + ' menjadi ' + next + ':', isLocked ? 'Dibuka kembali untuk revisi' : ('Pengesahan Laporan ' + activePeriod));
        if (alasan === null) return;
        const r = await apiClient.lockPeriod({ year: ctx.year, periode_kode: activePeriod, status_kunci: next, alasan_revisi: alasan });
        if (!r.ok) return showToast(r.error || 'Gagal.', 'err');
        syncEngine.applySavedRecord('period_lock', r.lock, r.db_version, ctx.year);
        rebuildStateFromSync(false);
        showToast('Periode ' + activePeriod + ' kini ' + next + '.', 'ok');
      };
    }

    refreshHook = function () { rebuildStateFromSync(false); };
    resizeHandler = function () { if (zoomMode === 'fit') applyPreviewZoom('fit'); };
    window.addEventListener('resize', resizeHandler);

    rebuildStateFromSync(true);
  },
  onSync() { if (typeof refreshHook === 'function') refreshHook(); },
  unmount() {
    refreshHook = null;
    if (resizeHandler) { window.removeEventListener('resize', resizeHandler); resizeHandler = null; }
  }
};

function setNested(obj, path, val) {
  const keys = path.split('.');
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    if (!cur[keys[i]]) cur[keys[i]] = {};
    cur = cur[keys[i]];
  }
  cur[keys[keys.length - 1]] = val;
}

function deepMerge(base, over) {
  const out = Object.assign({}, base);
  Object.keys(over || {}).forEach(function (k) {
    if (over[k] && typeof over[k] === 'object' && !Array.isArray(over[k]) && base[k] && typeof base[k] === 'object') {
      out[k] = deepMerge(base[k], over[k]);
    } else {
      out[k] = over[k];
    }
  });
  return out;
}
