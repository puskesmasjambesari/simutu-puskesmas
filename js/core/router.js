import { authGuard } from './auth-guard.js';
import { store } from './store.js';

export const ROUTES = [
  { path: '/dashboard', label: 'Beranda & Radar', group: 'UTAMA', roles: ['*'], loader: () => import('../modules/dashboard-radar.js') },
  { path: '/wizard', label: 'Wizard Penetapan Awal', group: 'AWAL TAHUN', roles: ['SUPER_ADMIN', 'KETUA_MUTU', 'KETUA_TIM_MUTU', 'ANGGOTA_TIM_MUTU', 'PJ_KLASTER', 'PJ_TIM'], loader: () => import('../modules/wizard-penetapan.js') },
  { path: '/validasi-ketua', label: 'Validasi & Verifikasi Ketua', group: 'AWAL TAHUN', roles: ['SUPER_ADMIN', 'KETUA_MUTU'], loader: () => import('../modules/validasi-ketua.js') },
  { path: '/indikator', label: 'INM, IMPP, IMPEL & SKP', group: 'INPUT RUTIN', roles: ['*'], loader: () => import('../modules/mod-indikator.js') },
  { path: '/ppi-icra', label: 'PPI, HAIs & 3 ICRA', group: 'INPUT RUTIN', roles: ['SUPER_ADMIN', 'KETUA_MUTU', 'KETUA_TIM_MUTU', 'ANGGOTA_TIM_MUTU', 'KAPUS', 'PJ_TIM', 'PJ_KLASTER'], loader: () => import('../modules/mod-icra-ppi.js') },
  { path: '/risiko', label: 'HVA MFK, HRA K3 & MR', group: 'INPUT RUTIN', roles: ['SUPER_ADMIN', 'KETUA_MUTU', 'KETUA_TIM_MUTU', 'ANGGOTA_TIM_MUTU', 'KAPUS', 'PJ_TIM', 'PJ_KLASTER'], loader: () => import('../modules/mod-risiko.js') },
  { path: '/skm', label: 'Survei Kepuasan (SKM)', group: 'INPUT RUTIN', roles: ['SUPER_ADMIN', 'KETUA_MUTU', 'KETUA_TIM_MUTU', 'ANGGOTA_TIM_MUTU', 'KAPUS', 'PJ_TIM', 'PJ_KLASTER'], loader: () => import('../modules/mod-skm.js') },
  { path: '/audit', label: 'Audit Internal & PPI', group: 'INPUT RUTIN', roles: ['SUPER_ADMIN', 'KETUA_MUTU', 'KETUA_TIM_MUTU', 'ANGGOTA_TIM_MUTU', 'KAPUS', 'AUDITOR', 'PJ_TIM', 'PJ_KLASTER'], loader: () => import('../modules/mod-audit.js') },
  { path: '/kp-program', label: 'KP: 7 Standar, 7 Langkah, Budaya & IKP', group: 'KESELAMATAN PASIEN', roles: ['*'], loader: () => import('../modules/mod-kp-program.js') },
  { path: '/rtl-rtm', label: 'Analisis, RTL/TL & RTM', group: 'EVALUASI & LAPORAN', roles: ['*'], loader: () => import('../modules/mod-rtm.js') },
  { path: '/report-studio', label: '🖨️ Report Studio TW/Tahunan', group: 'EVALUASI & LAPORAN', roles: ['SUPER_ADMIN', 'KETUA_MUTU', 'KETUA_TIM_MUTU', 'ANGGOTA_TIM_MUTU', 'KAPUS', 'PJ_TIM', 'PJ_KLASTER'], loader: () => import('../report-studio/studio-shell.js') },
  { path: '/admin-rollover', label: 'Admin, User, Lock & Rollover', group: 'SISTEM', roles: ['SUPER_ADMIN', 'KETUA_MUTU'], loader: () => import('../modules/mod-admin-rollover.js') }
];

let activeModule = null;

export function renderSidebarNav() {
  const nav = document.getElementById('sidebar-nav');
  if (!nav) return;
  const groups = {};
  ROUTES.filter(r => authGuard.hasRole(r.roles)).forEach(r => {
    if (!groups[r.group]) groups[r.group] = [];
    groups[r.group].push(r);
  });

  nav.innerHTML = Object.entries(groups).map(([grp, items]) => `
    <div class="nav-group-label">${grp}</div>
    ${items.map(r => `<a class="nav-item" data-path="${r.path}" href="#${r.path}">${r.label}</a>`).join('')}
  `).join('');
}

export async function navigateCurrentHash() {
  const rawHash = window.location.hash.replace(/^#/, '') || '/dashboard';
  const [pathOnly, queryStr] = rawHash.split('?');
  const route = ROUTES.find(r => r.path === pathOnly) || ROUTES[0];
  const stage = document.getElementById('main-stage');

  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.path === route.path);
  });
  document.getElementById('sidebar')?.classList.remove('open');

  if (!authGuard.hasRole(route.roles)) {
    stage.innerHTML = `<div class="card"><div class="alert alert-danger">Anda tidak memiliki hak akses ke modul <b>${route.label}</b>.</div></div>`;
    return;
  }

  if (activeModule?.unmount) {
    try { activeModule.unmount(); } catch (_) {}
  }

  stage.innerHTML = `<div class="card"><p style="margin:0;color:var(--text-muted)">Memuat modul <b>${route.label}</b>...</p></div>`;

  try {
    const mod = (await route.loader()).default;
    activeModule = mod;
    await mod.mount(stage, {
      year: store.get('activeYear'),
      period: store.get('activePeriod'),
      isReadOnly: store.isReadOnlyYear(),
      user: store.get('user'),
      csvData: store.get('csvData'),
      params: new URLSearchParams(queryStr || '')
    });
  } catch (err) {
    // Fallback bersih agar Tahap 3 dapat diuji sebelum modul Tahap 4-6 ditambahkan
    activeModule = null;
    stage.innerHTML = `
      <div class="module-sticky-toolbar">
        <h2 style="margin:0;font-size:18px;color:var(--brand-navy)">${route.label}</h2>
        <span class="badge badge-info">Tahun ${store.get('activeYear')} · ${store.get('activePeriod')}</span>
      </div>
      <div class="card">
        <div class="alert alert-info">
          <strong>Fondasi Inti Tahap 3 Aktif!</strong><br/>
          Modul <code>${route.path}</code> siap diisi pada Tahap 4–6. Data referensi CSV terdeteksi:
          <b>${(store.get('csvData').indikator || []).length}</b> indikator kamus,
          <b>${(store.get('csvData').standar || []).length}</b> EP akreditasi,
          <b>${(store.get('csvData').icra || []).length}</b> item ICRA PPI,
          <b>${(store.get('csvData').risiko || []).length}</b> item HVA/HRA/MR.
        </div>
      </div>
    `;
  }
}
