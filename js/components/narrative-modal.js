import { apiClient } from '../core/api-client.js';
import { store, showToast, escapeHtml } from '../core/store.js';

export function initGlobalNarrativeModal() {
  const enhanceAll = function () {
    document.querySelectorAll('textarea:not([data-narr-enhanced])').forEach(function (ta) {
      ta.dataset.narrEnhanced = '1';
      ta.title = 'Klik ganda atau tekan ⤢ Perluas / AI untuk layar lebar';
      const wrap = document.createElement('div');
      wrap.style.position = 'relative';
      wrap.style.width = '100%';
      ta.parentNode.insertBefore(wrap, ta);
      wrap.appendChild(ta);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-outline btn-xs no-print';
      btn.textContent = '⤢ Perluas / AI';
      btn.style.cssText = 'position:absolute;top:4px;right:4px;padding:2px 6px;font-size:11px;background:rgba(255,255,255,0.94);z-index:3';
      btn.onclick = function (e) {
        e.preventDefault();
        e.stopPropagation();
        openWideNarrativeModal(ta);
      };
      wrap.appendChild(btn);
      ta.addEventListener('dblclick', function () { openWideNarrativeModal(ta); });
    });
  };
  enhanceAll();
  new MutationObserver(enhanceAll).observe(document.body, { childList: true, subtree: true });
}

export function openWideNarrativeModal(targetTextarea) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  const isDisabled = targetTextarea.disabled || targetTextarea.readOnly;
  const grp = targetTextarea.closest('.form-group');
  const labelText = (grp && grp.querySelector('label') ? grp.querySelector('label').textContent.trim() : '') ||
    targetTextarea.placeholder || 'Editor Narasi Layar Lebar';

  const formCtx = {};
  const parent = targetTextarea.closest('form, tr, .card');
  if (parent) {
    parent.querySelectorAll('input, select, textarea').forEach(function (el) {
      if (el.name && el !== targetTextarea && el.value) formCtx[el.name] = String(el.value).slice(0, 200);
    });
  }

  const aiBtnHtml = isDisabled ? '' : '<button type="button" id="wn-btn-ai" class="btn btn-accent btn-sm">✨ Bantu Susun / Sempurnakan (AI)</button>';
  const hintHtml = isDisabled ? '' : '<input id="wn-ai-hint" type="text" placeholder="Instruksi tambahan AI (opsional)..." style="width:100%;padding:7px 10px;border:1px solid var(--border-color);border-radius:6px;font-family:inherit;font-size:13px" />';
  const applyBtnHtml = isDisabled ? '' : '<button type="button" id="wn-apply" class="btn btn-primary btn-sm">✓ Terapkan ke Formulir</button>';

  root.innerHTML = [
    '<div class="modal-box" style="max-width:920px;width:96vw;display:flex;flex-direction:column;gap:10px">',
    '  <div class="card-header" style="margin-bottom:0">',
    '    <div><h3 style="margin:0">📝 ' + escapeHtml(labelText) + '</h3><small style="color:var(--text-muted)">Tahun ' + store.get('activeYear') + ' · ' + store.get('activePeriod') + '</small></div>',
    '    <div style="display:flex;gap:6px">' + aiBtnHtml + '<button type="button" id="wn-close" class="btn btn-outline btn-xs">Tutup</button></div>',
    '  </div>',
    hintHtml,
    '  <textarea id="wn-editor" style="width:100%;height:54vh;padding:12px;font-family:Calibri,sans-serif;font-size:15px;line-height:1.55;border:1px solid var(--border-color);border-radius:8px" ' + (isDisabled ? 'readonly' : '') + '>' + escapeHtml(targetTextarea.value) + '</textarea>',
    '  <div style="display:flex;justify-content:space-between;align-items:center">',
    '    <small id="wn-counter" style="color:var(--text-muted)"></small>',
    '    <div style="display:flex;gap:8px"><button type="button" id="wn-cancel" class="btn btn-outline btn-sm">Batal</button>' + applyBtnHtml + '</div>',
    '  </div>',
    '</div>'
  ].join('\n');

  root.classList.remove('hidden');
  const editor = document.getElementById('wn-editor');
  const counter = document.getElementById('wn-counter');
  const updCnt = function () {
    const t = editor.value.trim();
    counter.textContent = (t ? t.split(/\s+/).length : 0) + ' kata · ' + editor.value.length + ' karakter';
  };
  updCnt();
  editor.addEventListener('input', updCnt);
  editor.focus();

  const close = function () { root.classList.add('hidden'); root.innerHTML = ''; };
  root.onclick = function (e) { if (e.target === root) close(); };
  document.getElementById('wn-close').onclick = close;
  document.getElementById('wn-cancel').onclick = close;

  const applyBtn = document.getElementById('wn-apply');
  if (applyBtn) {
    applyBtn.onclick = function () {
      targetTextarea.value = editor.value;
      targetTextarea.dispatchEvent(new Event('input', { bubbles: true }));
      close();
      showToast('Narasi diterapkan.', 'ok', 1600);
    };
  }

  const aiBtn = document.getElementById('wn-btn-ai');
  if (aiBtn) {
    aiBtn.onclick = async function () {
      aiBtn.disabled = true; aiBtn.textContent = 'AI sedang menyusun...';
      const r = await apiClient.generateAI({
        task_type: 'field_assist',
        context_data: {
          nama_kolom: labelText, draf_awal: editor.value.trim(),
          instruksi: document.getElementById('wn-ai-hint').value.trim(),
          konteks: formCtx, tahun: store.get('activeYear'), periode: store.get('activePeriod')
        }
      });
      aiBtn.disabled = false; aiBtn.textContent = '✨ Bantu Susun / Sempurnakan (AI)';
      if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
      editor.value = (r.data && (r.data.teks || r.data.raw_text)) || '';
      updCnt();
      showToast('Narasi disusun AI (' + r.provider + ').', 'ok', 2000);
    };
  }
}
