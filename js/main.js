import { APP_CONFIG } from '../config/app.config.js';
import { apiClient } from './core/api-client.js';
import { store, showToast } from './core/store.js';
import { UNIT_LABELS, ROLE_LABELS } from './core/rbac.js';
import { syncEngine } from './core/sync-engine.js';
import { loadAllReferenceCSVs } from './core/csv-loader.js';
import { renderSidebarNav, navigateCurrentHash } from './core/router.js';
import { initGlobalNarrativeModal } from './components/narrative-modal.js';

document.addEventListener('DOMContentLoaded', function () {
  initGlobalNarrativeModal();
  bindAuthEvents();
  bindShellEvents();
  bindSyncIndicator();

  const existing = store.restoreSession();
  if (existing) bootAppShell(existing);
});

function bindAuthEvents() {
  const form = document.getElementById('login-form');
  const errBox = document.getElementById('login-error');
  const submitBtn = document.getElementById('btn-login-submit');

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    errBox.classList.add('hidden');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Memverifikasi...';

    const nip = document.getElementById('login-nip').value.trim();
    const pin = document.getElementById('login-pin').value.trim();
    const res = await apiClient.login(nip, pin);

    submitBtn.disabled = false;
    submitBtn.textContent = 'Masuk Aplikasi';

    if (!res.ok) {
      errBox.textContent = res.error || 'Login gagal.';
      errBox.classList.remove('hidden');
      return;
    }

    store.saveSession(res.token, res.user);
    showToast('Selamat datang, ' + res.user.nama_lengkap, 'ok');
    await bootAppShell(res.user);
  });
}

function bindShellEvents() {
  document.getElementById('btn-toggle-sidebar').addEventListener('click', function () {
    const appBody = document.getElementById('app-body');
    const sidebar = document.getElementById('sidebar');
    if (window.innerWidth <= 960) {
      sidebar.classList.toggle('open');
    } else {
      const collapsed = appBody.classList.toggle('sidebar-collapsed');
      localStorage.setItem('simutu_v3_sb_collapsed', collapsed ? '1' : '0');
    }
  });

  if (window.innerWidth > 960 && localStorage.getItem('simutu_v3_sb_collapsed') === '1') {
    document.getElementById('app-body').classList.add('sidebar-collapsed');
  }

  document.getElementById('btn-logout').addEventListener('click', function () {
    store.clearSession();
    window.location.hash = '';
    window.location.reload();
  });

  document.getElementById('btn-manual-sync').addEventListener('click', async function () {
    showToast('Menyinkronkan data terbaru dari Google Sheets...', 'ok', 1600);
    await syncEngine.loadYear(store.get('activeYear'), true);
    await navigateCurrentHash();
    showToast('Seluruh data berhasil disinkronkan.', 'ok', 1800);
  });

  document.getElementById('select-year').addEventListener('change', async function (e) {
    const yr = e.target.value;
    const rec = (store.get('years') || []).find(function (y) { return String(y.tahun) === yr; }) || null;
    store.set({ activeYear: yr, activeYearRecord: rec });
    updateReadOnlyUI();
    await Promise.all([
      loadAllReferenceCSVs(rec && rec.csv_version ? rec.csv_version : APP_CONFIG.DEFAULT_CSV_VERSION),
      syncEngine.loadYear(yr, true)
    ]);
    navigateCurrentHash();
  });

  document.getElementById('select-period').addEventListener('change', function (e) {
    store.set({ activePeriod: e.target.value });
    navigateCurrentHash();
  });

  document.getElementById('btn-quick-report').addEventListener('click', function () {
    window.location.hash = '#/report-studio?period=' + encodeURIComponent(store.get('activePeriod'));
  });

  window.addEventListener('hashchange', navigateCurrentHash);
}

function bindSyncIndicator() {
  store.subscribe('syncStatus', function (status) {
    const el = document.getElementById('btn-manual-sync');
    if (!el) return;
    el.className = 'sync-pill ' + (status === 'online' ? 'sync-ok' : status === 'busy' ? 'sync-busy' : 'sync-err');
    el.textContent = status === 'online' ? '● Tersinkron' : status === 'busy' ? '◐ Sinkron...' : '● Gangguan';
  });
}

async function bootAppShell(user) {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app-shell').classList.remove('hidden');
  document.getElementById('topbar-user-name').textContent = user.nama_lengkap;
  const rLbl = ROLE_LABELS[user.role] || user.role;
  const uLbl = UNIT_LABELS[user.unit_tim] || user.unit_tim;
  document.getElementById('topbar-user-role').textContent = rLbl + ' · ' + uLbl;

  const reg = await apiClient.getRegistry();
  let activeYear = String(new Date().getFullYear());
  let csvVer = APP_CONFIG.DEFAULT_CSV_VERSION;

  if (reg.ok) {
    const cfgMap = {};
    (reg.config || []).forEach(function (c) { cfgMap[c.config_key] = c.nilai; });
    const years = reg.years || [];
    const activeRec = years.find(function (y) { return y.status_tahun === 'ACTIVE'; }) || years[years.length - 1] || null;
    activeYear = activeRec ? String(activeRec.tahun) : activeYear;
    csvVer = (activeRec && activeRec.csv_version) || csvVer;

    store.set({
      years: years,
      configMap: cfgMap,
      usersDirectory: reg.users || [],
      activeYear: activeYear,
      activeYearRecord: activeRec
    });
    if (cfgMap.NAMA_PUSKESMAS) {
      document.getElementById('topbar-puskesmas-name').textContent = cfgMap.NAMA_PUSKESMAS;
    }
    populateSelectors(years);
    updateReadOnlyUI();
  } else {
    showToast(reg.error || 'Gagal memuat registry.', 'err');
    populateSelectors([]);
  }

  await Promise.all([
    loadAllReferenceCSVs(csvVer),
    syncEngine.loadYear(activeYear, true)
  ]);

  syncEngine.startAutoSync();
  renderSidebarNav();
  if (!window.location.hash) window.location.hash = '#/dashboard';
  await navigateCurrentHash();
}

function populateSelectors(years) {
  const activeY = store.get('activeYear');
  document.getElementById('select-year').innerHTML = (years.length ? years : [{ tahun: activeY, status_tahun: 'ACTIVE' }])
    .map(function (y) {
      return '<option value="' + y.tahun + '"' + (String(y.tahun) === activeY ? ' selected' : '') + '>' + y.tahun + ' (' + y.status_tahun + ')</option>';
    }).join('');

  const activeP = store.get('activePeriod');
  document.getElementById('select-period').innerHTML = APP_CONFIG.PERIOD_OPTIONS
    .map(function (p) {
      return '<option value="' + p.code + '"' + (p.code === activeP ? ' selected' : '') + '>' + p.label + '</option>';
    }).join('');
}

function updateReadOnlyUI() {
  const ro = store.isReadOnlyYear();
  document.getElementById('topbar').classList.toggle('is-readonly', ro);
  document.getElementById('readonly-banner').classList.toggle('hidden', !ro);
}
