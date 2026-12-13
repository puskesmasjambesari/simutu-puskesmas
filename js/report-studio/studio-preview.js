export function applyPreviewZoom(zoomMode = '100') {
  const stage = document.getElementById('studio-preview-stage');
  if (!stage) return;
  const availW = Math.max(320, stage.clientWidth - 48);

  stage.querySelectorAll('.zoom-sizer').forEach(function (sizer) {
    const page = sizer.firstElementChild;
    if (!page) return;
    page.style.transform = 'none';
    const rawW = page.offsetWidth;
    const rawH = page.offsetHeight;
    if (!rawW || !rawH) return;

    const scale = zoomMode === 'fit' ? Math.min(1, availW / rawW) : (Number(zoomMode) / 100);
    page.style.transform = 'scale(' + scale + ')';
    sizer.style.width = Math.ceil(rawW * scale) + 'px';
    sizer.style.height = Math.ceil(rawH * scale) + 'px';
  });
}

export function focusPreviewSection(sectionId) {
  if (!sectionId) return;
  const stage = document.getElementById('studio-preview-stage');
  if (!stage) return;
  const sel = sectionId.startsWith('#') ? sectionId : ('#' + sectionId);
  const target = stage.querySelector(sel);
  if (!target) return;
  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  target.classList.remove('preview-flash-highlight');
  void target.offsetWidth;
  target.classList.add('preview-flash-highlight');
}
