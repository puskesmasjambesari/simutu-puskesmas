/**
 * Menyuntikkan aturan @page dinamis (A4 atau F4) untuk mode cetak hibrida Potret + Lanskap
 */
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

  styleEl.textContent = `
    @page report-portrait  { size: ${dims.p}; margin: ${marginMm}mm; }
    @page report-landscape { size: ${dims.l}; margin: ${marginMm}mm; }
  `;
}

export function triggerHybridPrint(settings) {
  injectDynamicPageRule(settings.paperSize, settings.marginMm);
  window.print();
}

/**
 * Ekspor seluruh tabel laporan ke format .xls (Excel-kompatibel) atau .csv rekap capaian
 */
export function exportReportToExcel(year, period) {
  const stack = document.getElementById('report-paper-stack');
  if (!stack) return;
  const html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office"
          xmlns:x="urn:schemas-microsoft-com:office:excel"
          xmlns="http://www.w3.org/TR/REC-html40">
    <head><meta charset="UTF-8"><style>table{border-collapse:collapse}th,td{border:1px solid #333;padding:4px}</style></head>
    <body>${stack.innerHTML}</body></html>
  `;
  const blob = new Blob(['\uFEFF', html], { type: 'application/vnd.ms-excel;charset=utf-8' });
  downloadBlob(blob, `Laporan_Mutu_${period}_${year}.xls`);
}

export function exportRecapToCSV(recapRows = [], year, period) {
  const headers = ['Modul', 'Klaster_ILP', 'Indikator', 'Target', 'Satuan', `Rekap_${period}`, 'Status_Target', 'Status_Verifikasi', 'Kode_EP'];
  const lines = [
    headers.join(','),
    ...recapRows.map(r => [
      r.modul,
      r.klaster,
      csvCell(r.judul),
      `${r.operator} ${r.target}`,
      r.satuan,
      r.recapVal ?? '',
      r.met === null ? 'BELUM_DIINPUT' : (r.met ? 'TERCAPAI' : 'TIDAK_TERCAPAI'),
      `${r.validCount}/${r.filledCount} Valid`,
      csvCell(r.kodeEp)
    ].join(','))
  ];
  const blob = new Blob(['\uFEFF', lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  downloadBlob(blob, `Rekap_Capaian_Mutu_${period}_${year}.csv`);
}

function csvCell(v) {
  const s = String(v ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
