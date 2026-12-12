import { apiClient } from '../core/api-client.js';
import { snapshotCache } from '../core/snapshot-cache.js';
import { store, showToast } from '../core/store.js';
import { openRtlDrawer } from '../components/rtl-drawer.js';

let auditSub = 'AUDIT_INTERNAL'; // 'AUDIT_INTERNAL' | 'AUDIT_PPI'

export default {
  id: 'mod-audit',
  async mount(container, ctx) {
    container.innerHTML = `
      <div class="module-sticky-toolbar">
        <div>
          <h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Audit Internal &amp; Audit Kepatuhan PPI (${ctx.year})</h2>
          <small style="color:var(--text-muted)">Daftar tilik CSV · Bantuan Narasi AI · Temuan Mayor/Minor langsung menjadi tiket RTL/TL</small>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button id="aud-t-int" class="btn btn-primary btn-sm">1. Audit Internal</button>
          <button id="aud-t-ppi" class="btn btn-outline btn-sm">2. Audit PPI</button>
          <button id="aud-sync" class="btn btn-outline btn-sm">↻ Sinkron</button>
        </div>
      </div>
      <div id="aud-stage"></div>
    `;

    await snapshotCache.load(ctx.year, false);
    const rerender = () => renderSub(ctx, rerender);

    document.getElementById('aud-t-int').onclick = () => { auditSub = 'AUDIT_INTERNAL'; rerender(); };
    document.getElementById('aud-t-ppi').onclick = () => { auditSub = 'AUDIT_PPI'; rerender(); };
    document.getElementById('aud-sync').onclick = async () => {
      await snapshotCache.load(ctx.year, true);
      rerender();
      showToast('Data audit disinkronkan.', 'ok', 1500);
    };

    rerender();
  }
};

function renderSub(ctx, rerender) {
  document.getElementById('aud-t-int').className = `btn btn-sm ${auditSub === 'AUDIT_INTERNAL' ? 'btn-primary' : 'btn-outline'}`;
  document.getElementById('aud-t-ppi').className = `btn btn-sm ${auditSub === 'AUDIT_PPI' ? 'btn-primary' : 'btn-outline'}`;

  const stage = document.getElementById('aud-stage');
  const csvItems = (ctx.csvData.auditSkmKp || []).filter(r => r.modul === auditSub);
  const list = snapshotCache.getTable('audit', ctx.year).filter(r => r.modul === auditSub);
  const dis = ctx.isReadOnly;

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>Catat Hasil / Temuan ${auditSub.replace('_', ' ')}</h3>
        <button type="button" id="btn-aud-ai" class="btn btn-accent btn-sm" ${dis ? 'disabled' : ''}>✨ Bantu Susun Fakta Audit (AI)</button>
      </div>
      <form id="aud-form" class="form-stack">
        <div class="form-grid-2">
          <div class="form-group">
            <label>Periode &amp; Klaster/Unit Sasaran</label>
            <div style="display:flex;gap:6px">
              <select name="periode_tw" style="width:100px" ${dis ? 'disabled' : ''}>
                <option value="TW1">TW1</option><option value="TW2">TW2</option>
                <option value="TW3">TW3</option><option value="TW4">TW4</option>
              </select>
              <select id="aud-unit" name="unit_klaster_sasaran" style="flex:1" ${dis ? 'disabled' : ''}>
                <option value="K1">Klaster 1 (Manajemen)</option><option value="K2">Klaster 2 (Ibu &amp; Anak)</option>
                <option value="K3">Klaster 3 (Dewasa &amp; Lansia)</option><option value="K4">Klaster 4 (P2 &amp; Kesling)</option>
                <option value="K5">Klaster 5 (UGD/Farmasi/Lab/Gigi/VK)</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label>Pilih Kriteria Daftar Tilik CSV</label>
            <select id="aud-csv-pick" name="kode_item_csv" ${dis ? 'disabled' : ''}>
              <option value="">-- Pilih Item Instrumen CSV --</option>
              ${csvItems.map((c, i) => `<option value="${c.kode_item}" data-i="${i}">${c.kode_item} — [${c.sub_kelompok}] ${c.uraian_parameter.slice(0, 58)}...</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label>Kriteria Audit (Standar/SOP)</label><input id="aud-kriteria" type="text" name="kriteria_audit" required ${dis ? 'disabled' : ''} /></div>
          <div class="form-group">
            <label>Kode EP &amp; Kategori Temuan</label>
            <div style="display:flex;gap:6px">
              <input id="aud-ep" type="text" name="kode_ep" value="1.6.3.a" style="width:120px" ${dis ? 'disabled' : ''} />
              <select id="aud-kat" name="kategori_temuan" style="flex:1" ${dis ? 'disabled' : ''}>
                <option value="PATUH">PATUH (Sesuai Standar)</option>
                <option value="OBS">OBSERVASI (Saran Perbaikan)</option>
                <option value="MINOR">MINOR (Ketidaksesuaian Sebagian)</option>
                <option value="MAYOR">MAYOR (Ketidaksesuaian Kritis)</option>
              </select>
            </div>
          </div>
        </div>
        <div class="form-group">
          <label>Kondisi / Fakta Objektif Lapangan</label>
          <textarea id="aud-fakta" name="kondisi_fakta" rows="2" required placeholder="Jelaskan temuan objektif hasil telusur dokumen/observasi..." ${dis ? 'disabled' : ''}></textarea>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label>Batas Waktu TL &amp; Status</label>
            <div style="display:flex;gap:6px">
              <input type="date" name="batas_waktu_tl" ${dis ? 'disabled' : ''} />
              <select name="status_temuan" ${dis ? 'disabled' : ''}><option value="OPEN">OPEN</option><option value="IN_PROGRESS">IN_PROGRESS</option><option value="CLOSED">CLOSED</option></select>
            </div>
          </div>
          <div class="form-group"><label>PJ Unit/Klaster Sasaran</label><input type="text" name="pj_sasaran" placeholder="Nama PJ Klaster/Ruangan" ${dis ? 'disabled' : ''} /></div>
        </div>
        <div style="display:flex;justify-content:flex-end">
          <button type="submit" class="btn btn-primary btn-sm" ${dis ? 'disabled' : ''}>💾 Simpan Hasil Audit</button>
        </div>
      </form>
    </div>

    <div class="card">
      <div class="card-header"><h3>Log Hasil &amp; Temuan ${auditSub.replace('_', ' ')} (${list.length} Baris)</h3></div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>TW / Unit</th><th>Kriteria &amp; Fakta Lapangan</th><th>Kategori &amp; Tenggat</th><th>Verifikasi</th><th>Tiket TL</th></tr></thead>
          <tbody>
            ${list.length === 0 ? '<tr><td colspan="5" style="color:var(--text-muted)">Belum ada data audit tercatat.</td></tr>' :
              list.map((r, i) => `
                <tr>
                  <td><b>${r.periode_tw}</b><br/><span class="badge badge-dark">${r.unit_klaster_sasaran}</span></td>
                  <td>
                    <strong>${escapeHtml(r.kriteria_audit)}</strong><br/>
                    <small>${escapeHtml(r.kondisi_fakta)}</small>
                    ${r.status_verifikasi === 'TIDAK_VALID' ? `<div class="alert alert-danger" style="margin-top:4px;padding:4px 6px;font-size:11.5px"><b>Revisi Ketua:</b> ${escapeHtml(r.catatan_verifikasi_ketua)}</div>` : ''}
                  </td>
                  <td>
                    <span class="badge ${r.kategori_temuan === 'MAYOR' ? 'badge-danger' : r.kategori_temuan === 'MINOR' ? 'badge-warn' : 'badge-ok'}">${r.kategori_temuan}</span><br/>
                    <small>Batas: ${r.batas_waktu_tl || '-'} · ${r.status_temuan}</small>
                  </td>
                  <td><span class="badge ${r.status_verifikasi === 'VALID' ? 'badge-ok' : r.status_verifikasi === 'TIDAK_VALID' ? 'badge-danger' : 'badge-info'}">${r.status_verifikasi}</span></td>
                  <td>
                    ${['MAYOR', 'MINOR', 'OBS'].includes(r.kategori_temuan) ? `<button class="btn btn-outline-danger btn-xs btn-aud-rtl" data-i="${i}">+ Tiket RTL/TL</button>` : '-'}
                  </td>
                </tr>
              `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('aud-csv-pick').onchange = (e) => {
    const item = csvItems[Number(e.target.selectedOptions[0]?.dataset?.i)];
    if (!item) return;
    document.getElementById('aud-kriteria').value = item.uraian_parameter;
    document.getElementById('aud-ep').value = item.kode_ep || '1.6.3.a';
  };

  document.getElementById('btn-aud-ai').onclick = async (e) => {
    const btn = e.currentTarget;
    const kriteria = document.getElementById('aud-kriteria').value.trim();
    if (!kriteria) return showToast('Pilih atau isi kriteria audit terlebih dahulu.', 'warn');
    btn.disabled = true; btn.textContent = 'AI menyusun...';
    const r = await apiClient.generateAI({
      task_type: 'audit_assist',
      context_data: {
        modul: auditSub, unit: document.getElementById('aud-unit').value,
        kriteria_audit: kriteria, kategori_temuan: document.getElementById('aud-kat').value,
        catatan_awal: document.getElementById('aud-fakta').value.trim()
      }
    });
    btn.disabled = false; btn.textContent = '✨ Bantu Susun Fakta Audit (AI)';
    if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
    document.getElementById('aud-fakta').value = r.data?.kondisi_fakta || r.data?.teks || '';
    showToast(`Redaksi fakta audit disusun AI (${r.provider}).`, 'ok');
  };

  document.getElementById('aud-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const res = await apiClient.saveModul('audit', {
      ...fd, modul: auditSub, auditor_key: store.get('user')?.user_key || ''
    }, ctx.year);
    if (!res.ok) return showToast(res.error || 'Gagal menyimpan audit.', 'err');
    snapshotCache.patchRecord('audit', res.record, ctx.year);
    showToast('Hasil audit tersimpan instan.', 'ok');
    rerender();
  };

  stage.querySelectorAll('.btn-aud-rtl').forEach(b => {
    b.onclick = () => {
      const r = list[Number(b.dataset.i)];
      openRtlDrawer({
        source_modul: r.modul, source_ref_id: r.id_audit, kode_klaster_ilp: r.unit_klaster_sasaran || 'K1',
        periode_asal: r.periode_tw,
        masalah_ringkas: `Temuan ${r.modul} (${r.kategori_temuan}) di ${r.unit_klaster_sasaran}: ${r.kondisi_fakta}`,
        kode_ep: r.kode_ep || '1.6.3.a'
      });
    };
  });
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
