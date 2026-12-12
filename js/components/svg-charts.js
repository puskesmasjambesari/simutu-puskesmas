/**
 * Generator Grafik Batang Horisontal SVG (Capaian vs Target)
 * Tajam di layar maupun cetak PDF (tanpa library eksternal)
 */
export function buildIndicatorBarChartSVG(items = [], title = 'Grafik Capaian vs Target Indikator') {
  const validItems = items.filter(i => i.recapVal !== null && i.recapVal !== undefined).slice(0, 14);
  if (!validItems.length) {
    return `<div style="padding:10px;border:1px dashed #cbd5e1;font-size:9.5pt;color:#64748b">Belum ada data capaian numerik untuk divisualisasikan pada grafik.</div>`;
  }

  const rowH = 26;
  const topPad = 32;
  const leftLabelW = 240;
  const barAreaW = 340;
  const rightValW = 90;
  const svgW = leftLabelW + barAreaW + rightValW;
  const svgH = topPad + validItems.length * rowH + 22;

  const maxVal = Math.max(
    100,
    ...validItems.map(i => Math.max(Number(i.recapVal || 0), Number(i.target || 0)))
  );

  const barsSvg = validItems.map((it, idx) => {
    const y = topPad + idx * rowH;
    const val = Number(it.recapVal || 0);
    const tgt = Number(it.target || 0);
    const barW = Math.max(2, Math.min(barAreaW, (val / maxVal) * barAreaW));
    const tgtX = leftLabelW + Math.min(barAreaW, (tgt / maxVal) * barAreaW);
    const fill = it.met ? '#15803d' : '#b91c1c';
    const shortName = truncate(it.label, 38);

    return `
      <text x="${leftLabelW - 8}" y="${y + 15}" text-anchor="end" font-size="9.5" fill="#1e293b">${escapeXml(shortName)}</text>
      <rect x="${leftLabelW}" y="${y + 4}" width="${barAreaW}" height="15" fill="#f1f5f9" rx="2"/>
      <rect x="${leftLabelW}" y="${y + 4}" width="${barW.toFixed(1)}" height="15" fill="${fill}" rx="2"/>
      <line x1="${tgtX.toFixed(1)}" y1="${y + 1}" x2="${tgtX.toFixed(1)}" y2="${y + 22}" stroke="#0f3d56" stroke-width="1.8" stroke-dasharray="3,2"/>
      <text x="${leftLabelW + barAreaW + 8}" y="${y + 15}" font-size="9.5" font-weight="700" fill="${fill}">
        ${val}${escapeXml(it.satuan || '%')} (T:${tgt})
      </text>
    `;
  }).join('');

  return `
    <div class="doc-chart-wrap" style="border:1px solid #cbd5e1;padding:10px;border-radius:4px;margin:8px 0 12px;background:#fff">
      <div style="font-size:10pt;font-weight:700;color:#0f3d56;margin-bottom:4px">${escapeXml(title)}</div>
      <svg viewBox="0 0 ${svgW} ${svgH}" width="100%" style="max-height:390px;display:block" xmlns="http://www.w3.org/2000/svg">
        <text x="${leftLabelW}" y="16" font-size="9" fill="#475569">■ Hijau: Tercapai  |  ■ Merah: Di Bawah Target  |  ┆ Garis Putus: Target</text>
        ${barsSvg}
      </svg>
    </div>
  `;
}

function truncate(s, max) {
  const str = String(s || '');
  return str.length > max ? str.slice(0, max - 1) + '…' : str;
}

function escapeXml(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
