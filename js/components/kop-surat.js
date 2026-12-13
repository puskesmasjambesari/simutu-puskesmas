import { APP_CONFIG } from '../../config/app.config.js';
import { store, escapeHtml } from '../core/store.js';

export function buildKopSuratHTML(overrideCfg = null) {
  const cfg = overrideCfg || store.get('configMap') || {};
  const kab = cfg.KABUPATEN || 'PEMERINTAH KABUPATEN BONDOWOSO';
  const dinas = cfg.DINAS || 'DINAS KESEHATAN';
  const pusk = cfg.NAMA_PUSKESMAS || 'UPTD PUSKESMAS JAMBESARI';
  const alamat = cfg.ALAMAT || 'Jl. Raya Jambesari, Kec. Jambesari Darussholah, Kabupaten Bondowoso 68263';
  const email = cfg.EMAIL || 'puskesmasjambesari@gmail.com';
  const laman = cfg.LAMAN || 'pkm-jambesari.bondowosokab.go.id';

  return [
    '<div class="kop-resmi" id="sec-kop">',
    '  <div><img src="' + APP_CONFIG.LOGO_PATH + '" alt="Lambang Kabupaten Bondowoso" class="kop-resmi-logo" /></div>',
    '  <div class="kop-resmi-text">',
    '    <div class="kop-resmi-l1">' + escapeHtml(kab) + '</div>',
    '    <div class="kop-resmi-l2">' + escapeHtml(dinas) + '</div>',
    '    <div class="kop-resmi-l3">' + escapeHtml(pusk) + '</div>',
    '    <div class="kop-resmi-addr">' + escapeHtml(alamat) + '</div>',
    '    <div class="kop-resmi-web">Email: ' + escapeHtml(email) + ' &nbsp;|&nbsp; Laman: ' + escapeHtml(laman) + '</div>',
    '  </div>',
    '</div>'
  ].join('\n');
}
