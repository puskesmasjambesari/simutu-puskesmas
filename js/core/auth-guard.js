import { store } from './store.js';

const SESSION_TOKEN_KEY = 'simutu_jwt_token';
const SESSION_USER_KEY = 'simutu_user_info';

// Token ruang privat IKP HANYA disimpan di memori RAM (hilang otomatis saat tab ditutup/refresh)
let ikpPrivateToken = null;
let ikpPrivateExpireAt = 0;

export const authGuard = {
  saveSession(token, user) {
    sessionStorage.setItem(SESSION_TOKEN_KEY, token);
    sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
    store.set({ user });
  },
  getToken() {
    return sessionStorage.getItem(SESSION_TOKEN_KEY) || '';
  },
  restoreSession() {
    const token = this.getToken();
    const rawUser = sessionStorage.getItem(SESSION_USER_KEY);
    if (!token || !rawUser) return null;
    try {
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
        this.clearSession();
        return null;
      }
      const user = JSON.parse(rawUser);
      store.set({ user });
      return user;
    } catch (_) {
      this.clearSession();
      return null;
    }
  },
  clearSession() {
    sessionStorage.removeItem(SESSION_TOKEN_KEY);
    sessionStorage.removeItem(SESSION_USER_KEY);
    ikpPrivateToken = null;
    ikpPrivateExpireAt = 0;
    store.set({ user: null });
  },
  setIkpToken(token, ttlSec = 900) {
    ikpPrivateToken = token;
    ikpPrivateExpireAt = Date.now() + ttlSec * 1000;
  },
  getIkpToken() {
    if (!ikpPrivateToken || Date.now() >= ikpPrivateExpireAt) {
      ikpPrivateToken = null;
      return '';
    }
    return ikpPrivateToken;
  },
  hasRole(allowedRoles = []) {
    const user = store.get('user');
    if (!user) return false;
    if (!allowedRoles.length || allowedRoles.includes('*')) return true;
    return allowedRoles.includes(user.role);
  },
  isKetuaMutuOrAdmin() {
    return this.hasRole(['KETUA_MUTU', 'SUPER_ADMIN']);
  }
};
