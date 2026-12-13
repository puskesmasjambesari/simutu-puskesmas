import { rbac } from './rbac.js';
import { store, escapeHtml } from './store.js';
import { syncEngine } from './sync-engine.js';

export const ROUTES = [
  // UTAMA
  { path: '/dashboard', label: 'Beranda & Radar', group: 'UTAMA', roles: ['*'], units: ['*'], loader: () => import('../modules/dashboard-radar.js') },

  // PENETAPAN & KENDALI MUTU
  { path: '/wizard', label: 'Penetapan Awal & Siklus Indikator', group: 'PENETAPAN & KENDALI', roles: ['SUPER_ADMIN', 'KETUA_MUTU', 'KETUA_TIM'], units: ['ALL', 'TIM_KP', 'TIM_PPI', 'TIM_SKM', 'K1', 'K2', 'K3', 'K4', 'K5'], loader: () => import('../modules/wizard-penetapan.js') },
  { path: '/validasi', label: 'Validasi & Verifikasi Ketua', group: 'PENETAPAN & KENDALI', roles: ['SUPER_ADMIN', 'KETUA_MUTU'], units: ['ALL'], loader: () => import('../modules/validasi-ketua.js') },

  // KLASTER ILP (INM, IMPP & IMPEL)
  { path: '/indikator', label: 'Indikator Klaster ILP (INM/IMPP/IMPEL)', group: 'KLASTER ILP', roles: ['*'], units: ['ALL', 'K1', 'K2', 'K3', 'K4', 'K5'], mode: 'ILP', loader: () => import('../modules/mod-indikator.js') },

  // TIM KESELAMATAN PASIEN (KP) — SEMUA MENU TERLIHAT JELAS DI SIDEBAR
  { path: '/kp-skp', label: '6 Sasaran Keselamatan Pasien (SKP)', group: 'TIM KESELAMATAN PASIEN', roles: ['*'], units: ['ALL', 'TIM_KP'], mode: 'SKP', loader: () => import('../modules/mod-indikator.js') },
  { path: '/kp-standar', label: '7 Standar Keselamatan Pasien', group: 'TIM KESELAMATAN PASIEN', roles: ['*'], units: ['ALL', 'TIM_KP'], mode: '7_STANDAR', loader: () => import('../modules/mod-kp.js') },
  { path: '/kp-langkah', label: '7 Langkah Menuju KP', group: 'TIM KESELAMATAN PASIEN', roles: ['*'], units: ['ALL', 'TIM_KP'], mode: '7_LANGKAH', loader: () => import('../modules/mod-kp.js') },
  { path: '/kp-budaya', label: 'Rekap Survei Budaya Mutu', group: 'TIM KESELAMATAN PASIEN', roles: ['*'], units: ['ALL', 'TIM_KP'], mode: 'REKAP_BUDAYA', loader: () => import('../modules/mod-kp.js') },
  { path: '/kp-ikp', label: 'Rekap Laporan Insiden (IKP)', group: 'TIM KESELAMATAN PASIEN', roles: ['*'], units: ['ALL', 'TIM_KP'], mode: 'REKAP_IKP', loader: () => import('../modules/mod-kp.js') },

  // TIM PPI — TERPISAH TEGAS DARI TIM LAIN
  { path: '/ppi-indikator', label: 'Indikator PPI & Bundles HAIs', group: 'TIM PPI', roles: ['*'], units: ['ALL', 'TIM_PPI'], mode: 'PPI_HAIS', loader: () => import('../modules/mod-indikator.js') },
  { path: '/ppi-icra-program', label: 'ICRA Program PPI', group: 'TIM PPI', roles: ['*'], units: ['ALL', 'TIM_PPI'], mode: 'PROGRAM', loader: () => import('../modules/mod-icra-ppi.js') },
  { path: '/ppi-icra-konstruksi', label: 'ICRA Konstruksi (PCRA)', group: 'TIM PPI', roles: ['*'], units: ['ALL', 'TIM_PPI'], mode: 'KONSTRUKSI', loader: () => import('../modules/mod-icra-ppi.js') },
  { path: '/ppi-icra-outbreak', label: 'ICRA Outbreak (KLB)', group: 'TIM PPI', roles: ['*'], units: ['ALL', 'TIM_PPI'], mode: 'OUTBREAK', loader: () => import('../modules/mod-icra-ppi.js') },
  { path: '/ppi-audit', label: 'Audit Kepatuhan PPI', group: 'TIM PPI', roles: ['*'], units: ['ALL', 'TIM_PPI'], mode: 'AUDIT_PPI', loader: () => import('../modules/mod-audit.js') },

  // TIM MFK, TIM K3, TIM MR, TIM SKM & TIM AUDIT INTERNAL — MASING-MASING EKSLUSIF
  { path: '/mfk-hva', label: 'HVA — Tim MFK', group: 'TIM MFK', roles: ['*'], units: ['ALL', 'TIM_MFK'], mode: 'HVA_MFK', loader: () => import('../modules/mod-risiko-unit.js') },
  { path: '/k3-hra', label: 'HRA — Tim K3', group: 'TIM K3', roles: ['*'], units: ['ALL', 'TIM_K3'], mode: 'HRA_K3', loader: () => import('../modules/mod-risiko-unit.js') },
  { path: '/mr-profil', label: 'Profil Risiko — Tim MR', group: 'TIM MANAJEMEN RISIKO', roles: ['*'], units: ['ALL', 'TIM_MR'], mode: 'PROFI_MR', loader: () => import('../modules/mod-risiko-unit.js') },
  { path: '/skm', label: 'Survei Kepuasan (SKM)', group: 'TIM SKM', roles: ['*'], units: ['ALL', 'TIM_SKM'], loader: () => import('../modules/mod-skm.js') },
  { path: '/audit-internal', label: 'Audit Internal', group: 'TIM AUDIT INTERNAL', roles: ['*'], units: ['ALL', 'TIM_AUDIT'], mode: 'AUDIT_INTERNAL', loader: () => import('../modules/mod-audit.js') },

  // EVALUASI & LAPORAN
  { path: '/rtl-rtm', label: 'Matriks RTL/TL & RTM', group: 'EVALUASI & LAPORAN', roles: ['*'], units: ['*'], loader: () => import('../modules/mod-rtm.js') },
  { path: '/report-studio', label: '🖨️ Report Studio', group: 'EVALUASI & LAPORAN', roles: ['*'], units: ['*'], loader: () => import('../report-studio/studio-shell.js') },

  // SISTEM
  { path: '/admin', label: 'Admin: User, Lock & Reset', group: 'SISTEM', roles: ['SUPER_ADMIN', 'KETUA_MUTU'], units: ['ALL'], loader: () => import('../modules/mod-admin.js') }
];

let activeModule = null;
let unsubscribeSync = null;

export function renderSidebarNav() {
  const nav = document.getElementById('sidebar-nav');
  if (!nav) return;

  const groups = {};
  ROUTES.filter(function (r) { return rbac.canAccessRoute(r); }).forEach(function (r) {
    if (!groups[r.group]) groups[r.group] = [];
    groups[r.group].push(r);
  });

  nav.innerHTML = Object.keys(groups).map(function (grp) {
    const links = groups[grp].map(function (r) {
      return '<a class="nav-item" data-path="' + r.path + '" href="#' + r.path + '">' + r.label + '</a>';
    }).join('');
    return '<div class="nav-group-label">' + grp + '</div>' + links;
  }).join('');
}

export async function navigateCurrentHash() {
  const rawHash = window.location.hash.replace(/^#/, '') || '/dashboard';
  const parts = rawHash.split('?');
  const pathOnly = parts[0];
  const queryStr = parts[1] || '';
  const route = ROUTES.find(function (r) { return r.path === pathOnly; }) || ROUTES[0];
  const stage = document.getElementById('main-stage');

  document.querySelectorAll('.nav-item').forEach(function (el) {
    el.classList.toggle('active', el.dataset.path === route.path);
  });
  const sb = document.getElementById('sidebar');
  if (sb) sb.classList.remove('open');

  if (!rbac.canAccessRoute(route)) {
    stage.innerHTML = '<div class="card"><div class="alert alert-danger">Akses ditolak: menu <b>' + escapeHtml(route.label) + '</b> bukan kewenangan unit/peran akun Anda.</div></div>';
    return;
  }

  if (unsubscribeSync) { unsubscribeSync(); unsubscribeSync = null; }
  if (activeModule && typeof activeModule.unmount === 'function') {
    try { activeModule.unmount(); } catch (_) {}
  }

  stage.innerHTML = '<div class="card"><p style="margin:0;color:var(--text-muted)">Memuat ' + escapeHtml(route.label) + '...</p></div>';

  try {
    const mod = (await route.loader()).default;
    activeModule = mod;
    const ctx = {
      year: store.get('activeYear'),
      period: store.get('activePeriod'),
      isReadOnly: store.isReadOnlyYear(),
      user: store.get('user'),
      csvData: store.get('csvData'),
      mode: route.mode || '',
      route: route,
      params: new URLSearchParams(queryStr)
    };
    await mod.mount(stage, ctx);

    // Jika ada update data remote saat halaman terbuka, modul otomatis me-refresh tampilan
    if (typeof mod.onSync === 'function') {
      unsubscribeSync = syncEngine.subscribe(function (reason) {
        if (reason === 'snapshot-loaded') mod.onSync(ctx);
      });
    }
  } catch (err) {
    console.error('[SIMUTU v3 Router]', route.path, err);
    activeModule = null;
    stage.innerHTML =
      '<div class="card"><div class="alert alert-info">' +
      '<strong>Tahap 2 Aktif!</strong> Modul <code>' + escapeHtml(route.path) + '</code> akan terisi pada Tahap 3–4.<br/>' +
      '<small style="color:var(--text-muted)">Detail: ' + escapeHtml(err && err.message ? err.message : String(err)) + '</small>' +
      '</div></div>';
  }
}
