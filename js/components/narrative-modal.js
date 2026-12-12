import { apiClient } from '../core/api-client.js';
import { store, showToast } from '../core/store.js';

/**
 * Mengaktifkan fitur "Klik Perluas Layar Lebar + Bantuan AI" pada SEMUA textarea di seluruh aplikasi
 */
export function initGlobalNarrativeModal() {
  const enhanceAll = () => {
    document.querySelectorAll('textarea:not([data-narr-enhanced])').forEach(ta => {
      ta.dataset.narrEnhanced = '1';
      ta.title = 'Klik ganda atau tekan tombol ⤢ di pojok untuk membuka layar lebar + AI';

      const wrap = document.createElement('div');
      wrap.style.position = 'relative';
      wrap.style.width = '100%';
      ta.parentNode.insertBefore(wrap, ta);
      wrap.appendChild(ta);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-outline btn-xs no-print';
      btn.textContent = '⤢ Perluas / AI';
      btn.title = 'Buka editor narasi layar lebar dengan bantuan AI';
      btn.style.cssText = 'position:absolute;top:4px;right:4px;padding:2px 6px;font-size:11px;background:rgba(255,255,255,0.92);z-index:3';
      btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        openWideNarrativeModal(ta);
      };
      wrap.appendChild(btn);

      ta.addEventListener('dblclick', () => openWideNarrativeModal(ta));
    });
  };

  enhanceAll();
  const observer = new MutationObserver(() => enhanceAll());
  observer.observe(document.body, { childList: true, subtree: true });
}

export function openWideNarrativeModal(targetTextarea) {
  const root = document.getElementById('modal-root');
  if (!root) return;

  const isDisabled = targetTextarea.disabled || targetTextarea.readOnly;
  const labelText =
    targetTextarea.closest('.form-group')?.querySelector('label')?.textContent?.trim() ||
    targetTextarea.placeholder ||
    'Editor Narasi Layar Lebar';

  // Ambil konteks formulir sekitarnya agar AI memahami konteks isian
  const nearbyForm = targetTextarea.closest('form, tr, .card');
  const formContext = {};
  if (nearbyForm) {
    nearbyForm.querySelectorAll('input, select, textarea').forEach(el => {
      if (el.name && el !== targetTextarea && el.value) {
        formContext[el.name] = String(el.value).slice(0, 220);
      }
    });
  }

  root.innerHTML = `
    <div class="modal-box" style="max-width:920px;width:96vw;max-height:92vh;display:flex;flex-direction:column;gap:10px">
      <div class="card-header" style="margin-bottom:0">
        <div>
          <h3 style="margin:0">📝 ${escapeHtml(labelText)}</h3>
          <small style="color:var(--text-muted)">Mode Layar Lebar · Tahun ${store.get('activeYear')} · Periode ${store.get('activePeriod')}</small>
        </div>
        <div style="display:flex;gap:6px;align-items:center">
          ${!isDisabled ? `<button type="button" id="wn-btn-ai" class="btn btn-accent btn-sm">✨ Bantu Susun / Sempurnakan (AI)</button>` : ''}
          <button type="button" id="wn-close" class="btn btn-outline btn-xs">Tutup</button>
        </div>
      </div>

      ${!isDisabled ? `
        <div style="display:flex;gap:8px;align-items:center">
          <input id="wn-ai-hint" type="text" placeholder="Instruksi tambahan AI (opsional), misal: buat 3 poin konkret sesuai standar akreditasi..." style="flex:1;padding:6px 10px;border:1px solid var(--border-color);border-radius:6px;font-family:inherit;font-size:13px" />
        </div>
      ` : ''}

      <textarea id="wn-editor" style="width:100%;height:56vh;padding:12px;font-family:Calibri,sans-serif;font-size:15px;line-height:1.55;border:1px solid var(--border-color);border-radius:8px;resize:vertical" ${isDisabled ? 'readonly' : ''}>${escapeHtml(targetTextarea.value)}</textarea>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <small id="wn-counter" style="color:var(--text-muted)"></small>
        <div style="display:flex;gap:8px">
          <button type="button" id="wn-cancel" class="btn btn-outline btn-sm">Batal</button>
          ${!isDisabled ? `<button type="button" id="wn-apply" class="btn btn-primary btn-sm">✓ Terapkan ke Formulir</button>` : ''}
        </div>
      </div>
    </div>
  `;

  root.classList.remove('hidden');
  const editor = document.getElementById('wn-editor');
  const counter = document.getElementById('wn-counter');
  const updateCount = () => {
    const txt = editor.value.trim();
    const words = txt ? txt.split(/\s+/).length : 0;
    counter.textContent = `${words} kata · ${editor.value.length} karakter`;
  };
  updateCount();
  editor.addEventListener('input', updateCount);
  editor.focus();

  const close = () => { root.classList.add('hidden'); root.innerHTML = ''; };
  root.onclick = (e) => { if (e.target === root) close(); };
  document.getElementById('wn-close').onclick = close;
  document.getElementById('wn-cancel').onclick = close;

  const applyBtn = document.getElementById('wn-apply');
  if (applyBtn) {
    applyBtn.onclick = () => {
      targetTextarea.value = editor.value;
      targetTextarea.dispatchEvent(new Event('input', { bubbles: true }));
      targetTextarea.dispatchEvent(new Event('change', { bubbles: true }));
      close();
      showToast('Narasi diterapkan ke kolom isian.', 'ok', 1800);
    };
  }

  const aiBtn = document.getElementById('wn-btn-ai');
  if (aiBtn) {
    aiBtn.onclick = async () => {
      aiBtn.disabled = true;
      aiBtn.textContent = 'AI sedang menulis...';
      const res = await apiClient.generateAI({
        task_type: 'field_assist',
        context_data: {
          nama_kolom: labelText,
          draf_saat_ini: editor.value.trim(),
          instruksi_pengguna: document.getElementById('wn-ai-hint').value.trim(),
          konteks_isian_sekitar: formContext,
          tahun: store.get('activeYear'),
          periode: store.get('activePeriod')
        },
        csv_regulasi: (store.get('csvData').standar || []).slice(0, 6)
      });
      aiBtn.disabled = false;
      aiBtn.textContent = '✨ Bantu Susun / Sempurnakan (AI)';
      if (!res.ok) return showToast(res.error || 'AI tidak tersedia.', 'err');
      const teks = res.data?.teks || res.data?.raw_text || JSON.stringify(res.data);
      editor.value = teks;
      updateCount();
      showToast(`Narasi disusun oleh AI (${res.provider}).`, 'ok');
    };
  }
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
