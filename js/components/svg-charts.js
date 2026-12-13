export function buildIndicatorBarChartSVG(items = [], title = 'Grafik Capaian vs Target Indikator') {
  const valid = items.filter(function (i) { return i.recapVal !== null && i.recapVal !== undefined; }).slice(0, 14);
  if (!valid.length) {
    return '<div style="padding:10px;border:1px dashed #cbd5e1;font-size:9.5pt;color:#64748b">Belum ada capaian numerik untuk ditampilkan pada grafik.</div>';
  }

  const rowH = 26, topPad = 30, leftW = 240, barWMax = 335, rightW = 95;
  const svgW = leftW + barWMax + rightW;
  const svgH = topPad + valid.length * rowH + 20;
  const maxVal = Math.max(100, ...valid.map(function (i) { return Math.max(Number(i.recapVal || 0), Number(i.target || 0)); }));

  const bars = valid.map(function (it, idx) {
    const y = topPad + idx * rowH;
    const val = Number(it.recapVal || 0);
    const tgt = Number(it.target || 0);
    const bw = Math.max(2, Math.min(barWMax, (val / maxVal) * barWMax));
    const tx = leftW + Math.min(barWMax, (tgt / maxVal) * barWMax);
    const fill = it.met ? '#15803d' : '#b91c1c';
    const lbl = String(it.label || '').length > 38 ? String(it.label).slice(0, 37) + '…' : String(it.label || '');

    return [
      '<text x="' + (leftW - 8) + '" y="' + (y + 15) + '" text-anchor="end" font-size="9.5" fill="#1e293b">' + escXml(lbl) + '</text>',
      '<rect x="' + leftW + '" y="' + (y + 4) + '" width="' + barWMax + '" height="15" fill="#f1f5f9" rx="2"/>',
      '<rect x="' + leftW + '" y="' + (y + 4) + '" width="' + bw.toFixed(1) + '" height="15" fill="' + fill + '" rx="2"/>',
      '<line x1="' + tx.toFixed(1) + '" y1="' + (y + 1) + '" x2="' + tx.toFixed(1) + '" y2="' + (y + 22) + '" stroke="#0f3d56" stroke-width="1.8" stroke-dasharray="3,2"/>',
      '<text x="' + (leftW + barWMax + 8) + '" y="' + (y + 15) + '" font-size="9.5" font-weight="700" fill="' + fill + '">' + val + escXml(it.satuan || '%') + ' (T:' + tgt + ')</text>'
    ].join('');
  }).join('');

  return '<div class="doc-chart-wrap" style="border:1px solid #cbd5e1;padding:10px;border-radius:4px;margin:8px 0 12px;background:#fff">' +
    '<div style="font-size:10pt;font-weight:700;color:#0f3d56;margin-bottom:4px">' + escXml(title) + '</div>' +
    '<svg viewBox="0 0 ' + svgW + ' ' + svgH + '" width="100%" style="max-height:390px;display:block" xmlns="http://www.w3.org/2000/svg">' +
    '<text x="' + leftW + '" y="16" font-size="9" fill="#475569">■ Hijau: Tercapai | ■ Merah: Belum Tercapai | ┆ Garis Putus: Target</text>' +
    bars + '</svg></div>';
}

function escXml(s) {
  return String(s ?? '').replace(/[&<>"']/g, function (m) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
  });
}
