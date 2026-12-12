/**
 * Mengatur skala pratinjau kertas secara presisi tanpa memotong sisi kiri mode lanskap
 */
export function applyPreviewZoom(zoomMode = '100') {
  const stage = document.getElementById('studio-preview-stage');
  if (!stage) return;
  const availableW = Math.max(320, stage.clientWidth - 48);

  stage.querySelectorAll('.zoom-sizer').forEach(sizer => {
    const page = sizer.firstElementChild;
    if (!page) return;

    // Reset sementara agar offsetWidth/offsetHeight mengembalikan dimensi fisik 100%
    page.style.transform = 'none';
    const rawW = page.offsetWidth;
    const rawH = page.offsetHeight;
    if (!rawW || !rawH) return;

    const scale = zoomMode === 'fit'
      ? Math.min(1, availableW / rawW)
      : Number(zoomMode) / 100;

    page.style.transform = `scale(${scale})`;
    sizer.style.width = `${Math.ceil(rawW * scale)}px`;
    sizer.style.height = `${Math.ceil(rawH * scale)}px`;
  });
}

/**
 * Menggulir otomatis dan memberi sorotan sementara saat pengguna mengubah pengaturan di sidebar
 */
export function focusPreviewSection(sectionId) {
  if (!sectionId) return;
  const stage = document.getElementById('studio-preview-stage');
  if (!stage) return;
  const target = stage.querySelector(sectionId.startsWith('#') ? sectionId : `#${sectionId}`);
  if (!target) return;

  target.scrollIntoView({ behavior: 'smooth', block: 'center' });
  target.classList.remove('preview-flash-highlight');
  void target.offsetWidth;
  target.classList.add('preview-flash-highlight');
}
