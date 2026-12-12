import { apiClient } from '../core/api-client.js';
import { calcEngine } from '../core/calc-engine.js';
import { showToast } from '../core/store.js';
import { openRtlDrawer } from '../components/rtl-drawer.js';

let activeSub = 'HVA_MFK'; // 'HVA_MFK' | 'HRA_K3' | 'PROFI_MR'
let riskRows = [];

export default {
  id: 'mod-risiko',
  async mount(container, ctx) {
    container.innerHTML = `
      <div class="module-sticky-toolbar">
        <div>
          <h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Manajemen Risiko Terpadu (${ctx.year})</h2>
          <small style="color:var(--text-muted)">HVA Tim MFK · HRA Tim K3 · Profil Risiko Tim MR (Otomatis Carry-Over Residu TW 4)</small>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button id="rsk-t-hva" class="btn btn-primary btn-sm">1. HVA (Tim MFK)</button>
          <button id="rsk-t-hra" class="btn btn-outline btn-sm">2. HRA (Tim K3)</button>
          <button id="rsk-t-mr" class="btn btn-outline btn-sm">3. Profil Risiko (Tim MR)</button>
          <button id="rsk-refresh" class="btn btn-outline btn-sm">↻</button>
        </div>
      </div>
      <div id="rsk-stage"><div class="card">Memuat register risiko...</div></div>
    `;

    const loadData = async (fresh = false) => {
      const res = await apiClient.getModul('risiko', ctx.year, 'all', fresh);
      riskRows = res.ok ? (res.rows || []) : [];
      renderSub(ctx, loadData);
    };

    document.getElementById('rsk-t-hva').onclick = () => { activeSub = 'HVA_MFK'; renderSub(ctx, loadData); };
    document.getElementById('rsk-t-hra').onclick = () => { activeSub = 'HRA_K3'; renderSub(ctx, loadData); };
    document.getElementById('rsk-t-mr').onclick = () => { activeSub = 'PROFI_MR'; renderSub(ctx, loadData); };
    document.getElementById('rsk-refresh').onclick = () => loadData(true);

    await loadData(false);
  }
};

function renderSub(ctx, reloadFn) {
  document.getElementById('rsk-t-hva').className = `btn btn-sm ${activeSub === 'HVA_MFK' ? 'btn-primary' : 'btn-outline'}`;
  document.getElementById('rsk-t-hra').className = `btn btn-sm ${activeSub === 'HRA_K3' ? 'btn-primary' : 'btn-outline'}`;
  document.getElementById('rsk-t-mr').className = `btn btn-sm ${activeSub === 'PROFI_MR' ? 'btn-primary' : 'btn-outline'}`;

  const stage = document.getElementById('rsk-stage');
  const isHva = activeSub === 'HVA_MFK';
  const presets = (ctx.csvData.risiko || []).filter(r => r.modul === activeSub);
  const list = riskRows
    .filter(r => r.modul === activeSub)
    .sort((a, b) => Number(b.skor_total || 0) - Number(a.skor_total || 0));
  const dis = ctx.isReadOnly || ctx.user.role === 'KARYAWAN';

  stage.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>Form Identifikasi, Skoring &amp; Mitigasi — ${activeSub.replace('_', ' ')}</h3>
        <span class="badge badge-info">${isHva ? 'Rumus HVA Kaiser (%)' : 'Matriks 5×5 (Prob × Dampak)'}</span>
      </div>
      <form id="rsk-form" class="form-stack">
        <input type="hidden" name="id_risiko" value="" />
        <div class="form-grid-2">
          <div class="form-group">
            <label>Preset Pustaka Risiko CSV (Opsional)</label>
            <select id="rsk-preset" ${dis ? 'disabled' : ''}>
              <option value="">-- Input Baru / Pilih dari CSV --</option>
              ${presets.map((p, i) => `<option value="${i}">${p.kode_risiko} — [${p.kategori_bahaya}] ${p.deskripsi_risiko_default.slice(0, 65)}...</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Kategori Bahaya &amp; Unit/Klaster</label>
            <div style="display:flex;gap:6px">
              <input id="rsk-kat" type="text" name="kategori_bahaya" placeholder="Kategori" required ${dis ? 'disabled' : ''} />
              <select id="rsk-unit" name="unit_klaster" style="width:130px" ${dis ? 'disabled' : ''}>
                <option value="K1">K1</option><option value="K2">K2</option><option value="K3">K3</option>
                <option value="K4">K4</option><option value="K5">K5</option><option value="LINTAS_KLASTER">Lintas</option>
              </select>
            </div>
          </div>
        </div>

        <div class="form-group">
          <label>Deskripsi Risiko / Bahaya</label>
          <textarea id="rsk-desc" name="deskripsi_risiko" rows="2" required ${dis ? 'disabled' : ''}></textarea>
        </div>

        ${isHva ? `
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(115px,1fr));gap:8px;align-items:end">
            <div class="form-group"><label>Prob (0–3)</label><input id="h-p" type="number" min="0" max="3" value="2" ${dis ? 'disabled' : ''} /></div>
            <div class="form-group"><label>D. Manusia (0–3)</label><input id="h-dm" type="number" min="0" max="3" value="2" ${dis ? 'disabled' : ''} /></div>
            <div class="form-group"><label>D. Properti (0–3)</label><input id="h-dp" type="number" min="0" max="3" value="2" ${dis ? 'disabled' : ''} /></div>
            <div class="form-group"><label>D. Bisnis (0–3)</label><input id="h-db" type="number" min="0" max="3" value="2" ${dis ? 'disabled' : ''} /></div>
            <div class="form-group"><label>Kesiapan (0–3)</label><input id="h-ks" type="number" min="0" max="3" value="2" ${dis ? 'disabled' : ''} /></div>
            <div class="form-group"><label>Resp. Int (0–3)</label><input id="h-ri" type="number" min="0" max="3" value="1" ${dis ? 'disabled' : ''} /></div>
            <div class="form-group"><label>Resp. Eks (0–3)</label><input id="h-re" type="number" min="0" max="3" value="1" ${dis ? 'disabled' : ''} /></div>
            <div id="rsk-preview" class="alert alert-warn" style="margin:0;padding:8px;text-align:center"></div>
          </div>
        ` : `
          <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;align-items:end">
            <div class="form-group"><label>Probabilitas (1–5)</label><input id="m-p" name="skor_probabilitas" type="number" min="1" max="5" value="3" required ${dis ? 'disabled' : ''} /></div>
            <div class="form-group"><label>Dampak (1–5)</label><input id="m-d" name="skor_dampak" type="number" min="1" max="5" value="3" required ${dis ? 'disabled' : ''} /></div>
            <div id="rsk-preview" class="alert alert-warn" style="margin:0;padding:8px;text-align:center"></div>
          </div>
        `}

        <div class="form-group">
          <label>Rencana Mitigasi / Penanganan Risiko</label>
          <textarea id="rsk-mit" name="rencana_mitigasi" rows="2" required ${dis ? 'disabled' : ''}></textarea>
        </div>

        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px">
          <div class="form-group"><label>Progres TW1</label><input type="text" name="progres_tw1" placeholder="Ringkas" ${dis ? 'disabled' : ''} /></div>
          <div class="form-group"><label>Progres TW2</label><input type="text" name="progres_tw2" placeholder="Ringkas" ${dis ? 'disabled' : ''} /></div>
          <div class="form-group"><label>Progres TW3</label><input type="text" name="progres_tw3" placeholder="Ringkas" ${dis ? 'disabled' : ''} /></div>
          <div class="form-group"><label>Progres TW4</label><input type="text" name="progres_tw4" placeholder="Ringkas" ${dis ? 'disabled' : ''} /></div>
          <div class="form-group"><label>Skor Residu TW4</label><input type="number" step="0.1" name="skor_residu_tw4" placeholder="Untuk rollover" ${dis ? 'disabled' : ''} /></div>
        </div>

        <div style="display:flex;gap:8px;justify-content:flex-end">
          <button type="reset" class="btn btn-outline btn-sm">Reset</button>
          <button type="submit" class="btn btn-primary btn-sm" ${dis ? 'disabled' : ''}>💾 Simpan Risiko &amp; Ajukan Verifikasi</button>
        </div>
      </form>
    </div>

    <div class="card">
      <div class="card-header">
        <h3>Register ${activeSub.replace('_', ' ')} Tahun ${ctx.year} (${list.length} Item)</h3>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th>No</th><th>Risiko &amp; Unit</th><th>Skor &amp; Grading</th><th>Rencana Mitigasi &amp; Progres TW</th><th>Residu TW4</th><th>Verifikasi</th><th>Aksi</th></tr>
          </thead>
          <tbody>
            ${list.length === 0 ? '<tr><td colspan="7" style="color:var(--text-muted)">Belum ada data. Anda dapat mengimpor dari Wizard Langkah 3 atau menambah pada formulir di atas.</td></tr>' :
              list.map((r, i) => `
                <tr>
                  <td>${i + 1}</td>
                  <td>
                    <span class="badge badge-dark">${r.unit_klaster}</span> <small>${escapeHtml(r.kategori_bahaya)}</small>
                    ${r.carryover_from_id ? `<span class="badge badge-warn">Carry-Over ${r.origin_year}</span>` : ''}<br/>
                    <strong>${escapeHtml(r.deskripsi_risiko)}</strong>
                    ${r.status_verifikasi === 'TIDAK_VALID' ? `<div class="alert alert-danger" style="margin-top:4px;padding:4px 6px;font-size:11.5px"><b>Revisi Ketua:</b> ${escapeHtml(r.catatan_verifikasi_ketua)}</div>` : ''}
                  </td>
                  <td><b>${r.skor_total}${isHva ? '%' : ''}</b><br/><span class="badge ${gradeClass(r.grading)}">${r.grading}</span></td>
                  <td>
                    ${escapeHtml(r.rencana_mitigasi)}<br/>
                    <small style="color:var(--text-muted)">TW1:${r.progres_tw1 || '-'} | TW2:${r.progres_tw2 || '-'} | TW3:${r.progres_tw3 || '-'} | TW4:${r.progres_tw4 || '-'}</small>
                  </td>
                  <td><b>${r.skor_residu_tw4 !== '' && r.skor_residu_tw4 !== undefined ? r.skor_residu_tw4 : '-'}</b></td>
                  <td>${verifBadge(r.status_verifikasi)}</td>
                  <td style="display:flex;flex-direction:column;gap:4px">
                    <button class="btn btn-outline btn-xs btn-edit-rsk" data-i="${i}" ${dis ? 'disabled' : ''}>✎ Edit</button>
                    <button class="btn btn-outline-danger btn-xs btn-rtl-rsk" data-i="${i}">+ RTL</button>
                  </td>
                </tr>
              `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const computeScore = () => {
    const prev = document.getElementById('rsk-preview');
    if (isHva) {
      const out = calcEngine.calcHvaKaiser({
        prob: document.getElementById('h-p').value,
        dMan: document.getElementById('h-dm').value,
        dProp: document.getElementById('h-dp').value,
        dBis: document.getElementById('h-db').value,
        kesiapan: document.getElementById('h-ks').value,
        respInt: document.getElementById('h-ri').value,
        respEks: document.getElementById('h-re').value
      });
      prev.innerHTML = `Skor HVA: <b>${out.score}%</b> (${out.grading})`;
      return out;
    }
    const out = calcEngine.calcRiskMatrix5x5(
      document.getElementById('m-p').value,
      document.getElementById('m-d').value
    );
    prev.innerHTML = `Skor 5×5: <b>${out.score}</b> (${out.grading})`;
    return out;
  };

  (isHva ? ['h-p', 'h-dm', 'h-dp', 'h-db', 'h-ks', 'h-ri', 'h-re'] : ['m-p', 'm-d'])
    .forEach(id => document.getElementById(id).addEventListener('input', computeScore));
  computeScore();

  document.getElementById('rsk-preset').onchange = (e) => {
    const p = presets[Number(e.target.value)];
    if (!p) return;
    document.getElementById('rsk-kat').value = p.kategori_bahaya;
    document.getElementById('rsk-unit').value = p.unit_klaster_default || 'K1';
    document.getElementById('rsk-desc').value = p.deskripsi_risiko_default;
    document.getElementById('rsk-mit').value = p.mitigasi_referensi;
  };

  document.getElementById('rsk-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const calc = computeScore();
    const rec = {
      ...fd,
      modul: activeSub,
      skor_probabilitas: isHva ? Number(document.getElementById('h-p').value) : Number(fd.skor_probabilitas),
      skor_dampak: isHva ? Number(document.getElementById('h-dm').value) : Number(fd.skor_dampak),
      skor_kesiapan: isHva ? Number(document.getElementById('h-ks').value) : '',
      skor_total: calc.score,
      grading: calc.grading,
      ambang_carryover: isHva ? 35 : 12,
      origin_year: ctx.year
    };
    const res = await apiClient.saveModul('risiko', rec, ctx.year);
    if (!res.ok) return showToast(res.error || 'Gagal menyimpan risiko.', 'err');
    showToast('Data risiko tersimpan (Menunggu Verifikasi Ketua Mutu).', 'ok');
    reloadFn(true);
  };

  stage.querySelectorAll('.btn-edit-rsk').forEach(b => {
    b.onclick = () => {
      const r = list[Number(b.dataset.i)];
      const f = document.getElementById('rsk-form');
      ['id_risiko', 'kategori_bahaya', 'unit_klaster', 'deskripsi_risiko', 'rencana_mitigasi',
       'progres_tw1', 'progres_tw2', 'progres_tw3', 'progres_tw4', 'skor_residu_tw4'].forEach(k => {
        const el = f.querySelector(`[name="${k}"]`);
        if (el) el.value = r[k] ?? '';
      });
      if (!isHva) {
        document.getElementById('m-p').value = r.skor_probabilitas || 3;
        document.getElementById('m-d').value = r.skor_dampak || 3;
      }
      computeScore();
      f.scrollIntoView({ behavior: 'smooth' });
    };
  });

  stage.querySelectorAll('.btn-rtl-rsk').forEach(b => {
    b.onclick = () => {
      const r = list[Number(b.dataset.i)];
      openRtlDrawer({
        source_modul: r.modul,
        source_ref_id: r.id_risiko,
        kode_klaster_ilp: r.unit_klaster || 'K1',
        masalah_ringkas: `[${r.modul} · ${r.grading}] ${r.deskripsi_risiko} (Skor: ${r.skor_total}).`,
        context_angka: { skor: r.skor_total, grading: r.grading, residu_tw4: r.skor_residu_tw4 },
        kode_ep: r.modul === 'HVA_MFK' ? '1.4.4.a' : r.modul === 'HRA_K3' ? '1.3.6.a' : '5.2.1.a'
      });
    };
  });
}

function gradeClass(g) {
  if (g === 'EXTREME') return 'badge-danger';
  if (g === 'HIGH') return 'badge-warn';
  if (g === 'MOD') return 'badge-info';
  return 'badge-ok';
}
function verifBadge(s) {
  if (s === 'VALID') return '<span class="badge badge-ok">✓ Valid</span>';
  if (s === 'TIDAK_VALID') return '<span class="badge badge-danger">✗ Revisi</span>';
  return '<span class="badge badge-info">⏳ Menunggu</span>';
}
function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
