import { store } from './store.js';

export const UNIT_LABELS = {
  ALL: 'Keseluruhan Puskesmas',
  TIM_KP: 'Tim Keselamatan Pasien (KP)',
  TIM_PPI: 'Tim PPI',
  TIM_MFK: 'Tim MFK (HVA)',
  TIM_K3: 'Tim K3 (HRA)',
  TIM_MR: 'Tim Manajemen Risiko (MR)',
  TIM_SKM: 'Tim SKM',
  TIM_AUDIT: 'Tim Audit Internal',
  K1: 'Klaster 1 (Manajemen)',
  K2: 'Klaster 2 (Ibu & Anak)',
  K3: 'Klaster 3 (Dewasa & Lansia)',
  K4: 'Klaster 4 (P2 & Kesling)',
  K5: 'Klaster 5 (Lintas Klaster)'
};

export const ROLE_LABELS = {
  SUPER_ADMIN: 'Super Admin',
  KETUA_MUTU: 'Ketua Mutu',
  KETUA_TIM: 'Ketua Tim / PJ Klaster',
  ANGGOTA_TIM: 'Anggota Tim / Klaster',
  KAPUS: 'Kepala Puskesmas'
};

export const rbac = {
  getUser() {
    return store.get('user') || { role: '', unit_tim: '' };
  },
  isGlobalViewer() {
    const u = this.getUser();
    return ['SUPER_ADMIN', 'KETUA_MUTU', 'KAPUS'].includes(u.role);
  },
  isKetuaMutuOrAdmin() {
    const u = this.getUser();
    return ['SUPER_ADMIN', 'KETUA_MUTU'].includes(u.role);
  },
  isSuperAdmin() {
    return this.getUser().role === 'SUPER_ADMIN';
  },
  canAccessRoute(route) {
    const u = this.getUser();
    if (!u.role) return false;
    const roleOk = !route.roles || route.roles.includes('*') || route.roles.includes(u.role);
    if (!roleOk) return false;
    if (this.isGlobalViewer()) return true;
    if (!route.units || route.units.includes('*')) return true;
    return route.units.includes(u.unit_tim);
  },
  canWriteUnit(targetUnit) {
    if (store.isReadOnlyYear()) return false;
    const u = this.getUser();
    if (['SUPER_ADMIN', 'KETUA_MUTU'].includes(u.role)) return true;
    if (u.role === 'KAPUS') return false;
    if (!targetUnit || targetUnit === 'ALL') return true;
    return u.unit_tim === targetUnit;
  },
  /**
   * Menyaring baris data tabel sesuai unit_tim akun yang sedang login (mencegah kebocoran data antar-tim)
   */
  filterRowsForUser(rows = [], unitField = 'unit_tim') {
    if (this.isGlobalViewer()) return rows;
    const myUnit = this.getUser().unit_tim;
    return rows.filter(function (r) {
      const val = String(r[unitField] || r.kode_klaster_ilp || '').toUpperCase();
      return val === myUnit;
    });
  }
};
