export function injectDynamicPageRule(paperSize = 'A4', marginMm = 18) {
  const dims = paperSize === 'F4'
    ? { p: '215mm 330mm', l: '330mm 215mm' }
    : { p: '210mm 297mm', l: '297mm 210mm' };

  let styleEl = document.getElementById('dynamic-report-page-rule');
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'dynamic-report-page-rule';
    document.head.appendChild(styleEl);
  }
  styleEl.textContent =
    '@page report-portrait  { size: ' + dims.p + '; margin: ' + marginMm + 'mm; }\n' +
    '@page report-landscape { size: ' + dims.l + '; margin: ' + marginMm + 'mm; }';
}

export function triggerHybridPrint(settings) {
  injectDynamicPageRule(settings.paperSize, settings.marginMm);
  window.print();
}

export function exportReportToExcel(year, tag) {
  const stack = document.getElementById('report-paper-stack');
  if (!stack) return;
  const html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"><style>table{border-collapse:collapse}th,td{border:1px solid #333;padding:4px}</style></head><body>' + stack.innerHTML + '</body></html>';
  downloadBlob(new Blob(['\uFEFF', html], { type: 'application/vnd.ms-excel;charset=utf-8' }), 'Laporan_Mutu_' + tag + '_' + year + '.xls');
}

export function exportRecapToCSV(recapRows = [], year, tag) {
  const hdr = ['Modul', 'Unit_Tim', 'Klaster', 'Indikator', 'Target', 'Satuan', 'Rekap', 'Status_Target', 'Verifikasi', 'Kode_EP'];
  const lines = [hdr.join(',')].concat(recapRows.map(function (r) {
    return [
      r.modul, r.unitTim, r.klaster, csvCell(r.judul),
      csvCell(r.operator + ' ' + r.target), r.satuan,
      r.recapVal !== null ? r.recapVal : '',
      r.met === null ? 'BELUM' : (r.met ? 'TERCAPAI' : 'TIDAK_TERCAPAI'),
      r.validCount + '/' + r.filledCount + ' Valid', csvCell(r.kodeEp)
    ].join(',');
  }));
  downloadBlob(new Blob(['\uFEFF', lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }), 'Rekap_Mutu_' + tag + '_' + year + '.csv');
}

function csvCell(v) { return '"' + String(v ?? '').replace(/"/g, '""') + '"'; }
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
}
