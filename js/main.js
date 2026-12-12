import { APP_CONFIG } from '../config/app.config.js';
import { apiClient } from './core/api-client.js';
import { authGuard } from './core/auth-guard.js';
import { store, showToast } from './core/store.js';
import { loadAllReferenceCSVs } from './core/csv-loader.js';
import { renderSidebarNav, navigateCurrentHash } from './core/router.js';
import { snapshotCache } from './core/snapshot-cache.js';
import { initGlobalNarrativeModal } from './components/narrative-modal.js';

document.addEventListener('DOMContentLoaded', () => {
  bindAuthEvents();
  bindShellEvents();
  bindSyncIndicator();
  initGlobalNarrativeModal();

  const existingUser = authGuard.restoreSession();
  if (existingUser) {
    bootAppShell(existingUser);
  }
});

function bindAuthEvents() {
  const form = document.getElementById('login-form');
  const errBox = document.getElementById('login-error');
  const submitBtn = document.getElementById('btn-login-submit');

  form.addEventListener('submit', async (e) => {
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

    authGuard.saveSession(res.token, res.user);
    showToast(`Selamat datang, ${res.user.nama_lengkap}`, 'ok');
    await bootAppShell(res.user);
  });
}

function bindShellEvents() {
  document.getElementById('btn-toggle-sidebar').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });

  document.getElementById('btn-logout').addEventListener('click', () => {
    authGuard.clearSession();
    window.location.hash = '';
    window.location.reload();
  });

  document.getElementById('select-year').addEventListener('change', async (e) => {
    const yr = e.target.value;
    const years = store.get('years');
    const rec = years.find(y => String(y.tahun) === yr) || null;
    store.set({ activeYear: yr, activeYearRecord: rec });
    updateReadOnlyUI();
    await loadAllReferenceCSVs(rec?.csv_version || APP_CONFIG.DEFAULT_CSV_VERSION);
    navigateCurrentHash();
  });

  document.getElementById('select-period').addEventListener('change', (e) => {
    store.set({ activePeriod: e.target.value });
    navigateCurrentHash();
  });

  document.getElementById('btn-quick-report').addEventListener('click', () => {
    window.location.hash = `#/report-studio?period=${encodeURIComponent(store.get('activePeriod'))}`;
  });

  window.addEventListener('hashchange', navigateCurrentHash);
}

function bindSyncIndicator() {
  store.subscribe('syncStatus', (status) => {
    const el = document.getElementById('sync-indicator');
    if (!el) return;
    el.className = `sync-pill ${status === 'online' ? 'sync-ok' : status === 'busy' ? 'sync-busy' : 'sync-err'}`;
    el.textContent = status === 'online' ? '● Online' : status === 'busy' ? '◐ Sinkron...' : '● Gangguan';
  });
}

async function bootAppShell(user) {
  document.getElementById('auth-screen').classList.add('hidden');
  document.getElementById('app-shell').classList.remove('hidden');
  document.getElementById('topbar-user-name').textContent = user.nama_lengkap;
  document.getElementById('topbar-user-role').textContent = `${user.role} (${user.scope_klaster_tim || 'ALL'})`;

  // 1. Muat Registry Tahun & Konfigurasi Puskesmas dari Edge Cache / GAS
  const reg = await apiClient.getRegistry();
  if (reg.ok) {
    const cfgMap = {};
    (reg.config || []).forEach(c => { cfgMap[c.config_key] = c.nilai; });
    const years = reg.years || [];
    const activeRec = years.find(y => y.status_tahun === 'ACTIVE') || years[years.length - 1] || null;

    store.set({
      years,
      configMap: cfgMap,
      usersDirectory: reg.users || [],
      activeYear: activeRec ? String(activeRec.tahun) : String(new Date().getFullYear()),
      activeYearRecord: activeRec
    });

    if (cfgMap.NAMA_PUSKESMAS) {
      document.getElementById('topbar-puskesmas-name').textContent = cfgMap.NAMA_PUSKESMAS;
    }
    populateTopbarSelectors(years);
    updateReadOnlyUI();
    await loadAllReferenceCSVs(activeRec?.csv_version || APP_CONFIG.DEFAULT_CSV_VERSION);
    await snapshotCache.load(store.get('activeYear'));
  } else {
    showToast(reg.error || 'Gagal memuat registry tahun.', 'err');
    populateTopbarSelectors([]);
    await loadAllReferenceCSVs(APP_CONFIG.DEFAULT_CSV_VERSION);
  }

  // 2. Render Navigasi RBAC & Jalankan Router
  renderSidebarNav();
  if (!window.location.hash) window.location.hash = '#/dashboard';
  await navigateCurrentHash();
}

function populateTopbarSelectors(years) {
  const yearSel = document.getElementById('select-year');
  const activeY = store.get('activeYear');
  yearSel.innerHTML = (years.length ? years : [{ tahun: activeY, status_tahun: 'ACTIVE' }])
    .map(y => `<option value="${y.tahun}" ${String(y.tahun) === activeY ? 'selected' : ''}>${y.tahun} (${y.status_tahun})</option>`)
    .join('');

  const perSel = document.getElementById('select-period');
  const activeP = store.get('activePeriod');
  perSel.innerHTML = APP_CONFIG.PERIOD_OPTIONS
    .map(p => `<option value="${p.code}" ${p.code === activeP ? 'selected' : ''}>${p.label}</option>`)
    .join('');
}

function updateReadOnlyUI() {
  const ro = store.isReadOnlyYear();
  document.getElementById('topbar').classList.toggle('is-readonly', ro);
  document.getElementById('readonly-banner').classList.toggle('hidden', !ro);
}

/* ==================== MODAL PELAPORAN ANONIM IKP & BUDAYA KP ==================== */
function openModal(html) {
  const root = document.getElementById('modal-root');
  root.innerHTML = `<div class="modal-box">${html}</div>`;
  root.classList.remove('hidden');
  root.onclick = (e) => { if (e.target === root) closeModal(); };
}
export function closeModal() {
  const root = document.getElementById('modal-root');
  root.classList.add('hidden');
  root.innerHTML = '';
}
