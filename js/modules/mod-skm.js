import { apiClient } from '../core/api-client.js';
import { snapshotCache } from '../core/snapshot-cache.js';
import { calcEngine } from '../core/calc-engine.js';
import { showToast } from '../core/store.js';
import { openRtlDrawer } from '../components/rtl-drawer.js';

export default {
  id: 'mod-skm',
  async mount(container, ctx) {
    const unsurCsv = (ctx.csvData.auditSkmKp || []).filter(r => r.modul === 'SKM');
    const dis = ctx.isReadOnly;

    container.innerHTML = `
      <div class="module-sticky-toolbar">
        <div>
          <h2 style="margin:0;font-size:18px;color:var(--brand-navy)">Survei Kepuasan Masyarakat (SKM 9 Unsur — ${ctx.year})</h2>
          <small style="color:var(--text-muted)">Kalkulasi otomatis IKM PermenPANRB 14/2017 · Target INM-06 &ge; 76,61 · Bantuan AI</small>
        </div>
        <div style="display:flex;gap:6px">
          <a href="#/report-studio?period=${encodeURIComponent(ctx.period)}" class="btn btn-accent btn-sm">🖨️ Laporan ${ctx.period}</a>
          <button id="skm-sync" class="btn btn-outline btn-sm">↻ Sinkron</button>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Input Rekapitulasi SKM Periode</h3>
          <div style="display:flex;gap:8px;align-items:center">
            <div id="skm-live-badge" class="badge badge-info">IKM: -</div>
            <button type="button" id="btn-skm-ai" class="btn btn-accent btn-xs" ${dis ? 'disabled' : ''}>✨ Analisis Keluhan &amp; Saran (AI)</button>
          </div>
        </div>
        <form id="skm-form" class="form-stack">
          <div class="form-grid-2">
            <div class="form-group">
              <label>Periode Survei</label>
              <select id="skm-per" name="periode" ${dis ? 'disabled' : ''}>
                <option value="TW1">TW 1</option><option value="TW2">TW 2</option>
                <option value="TW3">TW 3</option><option value="TW4">TW 4</option>
                <option value="SM1" selected>Semester I (SM1)</option><option value="SM2">Semester II (SM2)</option>
              </select>
            </div>
            <div class="form-group">
              <label>Klaster / Unit Layanan &amp; Jumlah Responden</label>
              <div style="display:flex;gap:6px">
                <select name="klaster_layanan" style="flex:1" ${dis ? 'disabled' : ''}>
                  <option value="PUSKESMAS_TOTAL">Seluruh Puskesmas (Gabungan)</option>
                  <option value="K2">Klaster 2 (Ibu &amp; Anak)</option>
                  <option value="K3">Klaster 3 (Dewasa &amp; Lansia)</option>
                  <option value="K4">Klaster 4 (P2 &amp; Kesling)</option>
                  <option value="K5">Lintas Klaster (UGD/Farmasi/Lab/Gigi)</option>
                </select>
                <input type="number" name="jumlah_responden" min="1" value="150" style="width:95px" required ${dis ? 'disabled' : ''} />
              </div>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px">
            ${Array.from({ length: 9 }, (_, i) => {
              const u = unsurCsv[i];
              const lbl = u ? `U${i + 1}: ${u.uraian_parameter.split(':')[0]}` : `Unsur U${i + 1}`;
              return `
                <div class="form-group">
                  <label title="${escapeHtml(u?.uraian_parameter || '')}">${escapeHtml(lbl)} (1.00–4.00)</label>
                  <input type="number" step="0.01" min="1" max="4" class="skm-u" name="nilai_u${i + 1}" value="3.25" required ${dis ? 'disabled' : ''} />
                </div>
              `;
            }).join('')}
          </div>

          <div id="skm-low3-box" class="alert alert-info"></div>

          <div class="form-group">
            <label>Ringkasan Analisis Keluhan &amp; Rekomendasi Perbaikan Layanan</label>
            <textarea id="skm-keluhan" name="ringkasan_keluhan" rows="2" placeholder="Klik ✨ AI atau ketik ringkasan keluhan masyarakat..." ${dis ? 'disabled' : ''}></textarea>
          </div>
          <div style="display:flex;justify-content:flex-end">
            <button type="submit" class="btn btn-primary btn-sm" ${dis ? 'disabled' : ''}>💾 Simpan Rekap SKM</button>
          </div>
        </form>
      </div>

      <div id="skm-list" class="card"></div>
    `;

    await snapshotCache.load(ctx.year, false);

    const calcLive = () => {
      const vals = Array.from(container.querySelectorAll('.skm-u')).map(el => Number(el.value || 0));
      const res = calcEngine.calcSKM(vals);
      const badge = document.getElementById('skm-live-badge');
      badge.className = `badge ${res.ikm >= 76.61 ? 'badge-ok' : 'badge-danger'}`;
      badge.textContent = `IKM: ${res.ikm} · Mutu ${res.mutu}`;
      document.getElementById('skm-low3-box').innerHTML =
        `<strong>3 Unsur Terendah (Prioritas RTL &amp; RTM):</strong> ` +
        res.terendah3.map(x => `<span class="badge badge-warn" style="margin-right:4px">${x.unsur}: ${x.nilai}</span>`).join('');
      return res;
    };

    container.querySelectorAll('.skm-u').forEach(el => el.addEventListener('input', calcLive));
    calcLive();

    const renderList = () => {
      const rows = snapshotCache.getTable('skm', ctx.year);
      const host = document.getElementById('skm-list');
      host.innerHTML = `
        <div class="card-header"><h3>Riwayat Pengukuran SKM (${rows.length} Periode)</h3></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Periode &amp; Layanan</th><th>n</th><th>Nilai IKM &amp; Mutu</th><th>3 Unsur Terendah</th><th>Verifikasi</th><th>Aksi</th></tr></thead>
            <tbody>
              ${rows.length === 0 ? '<tr><td colspan="6" style="color:var(--text-muted)">Belum ada rekap SKM tersimpan.</td></tr>' :
                rows.map((r, i) => {
                  let low = [];
                  try { low = JSON.parse(r.unsur_terendah_json || '[]'); } catch (_) {}
                  return `
                    <tr>
                      <td><b>${r.periode}</b> · ${r.klaster_layanan}</td>
                      <td>${r.jumlah_responden}</td>
                      <td><b>${r.nilai_ikm}</b> <span class="badge ${Number(r.nilai_ikm) >= 76.61 ? 'badge-ok' : 'badge-danger'}">Mutu ${r.mutu_pelayanan}</span></td>
                      <td>${low.map(x => `${x.unsur}(${x.nilai})`).join(', ') || '-'}</td>
                      <td><span class="badge ${r.status_verifikasi === 'VALID' ? 'badge-ok' : r.status_verifikasi === 'TIDAK_VALID' ? 'badge-danger' : 'badge-info'}">${r.status_verifikasi}</span></td>
                      <td><button class="btn btn-outline-danger btn-xs btn-skm-rtl" data-i="${i}">+ RTL Unsur Terendah</button></td>
                    </tr>
                  `;
                }).join('')}
            </tbody>
          </table>
        </div>
      `;
      host.querySelectorAll('.btn-skm-rtl').forEach(b => {
        b.onclick = () => {
          const r = rows[Number(b.dataset.i)];
          openRtlDrawer({
            source_modul: 'SKM', source_ref_id: r.id_skm,
            kode_klaster_ilp: r.klaster_layanan === 'PUSKESMAS_TOTAL' ? 'K1' : r.klaster_layanan,
            periode_asal: r.periode,
            masalah_ringkas: `Hasil SKM ${r.periode} (${r.klaster_layanan}) IKM ${r.nilai_ikm} Mutu ${r.mutu_pelayanan}. 3 unsur terendah: ${r.unsur_terendah_json}.`,
            context_angka: { ikm: r.nilai_ikm, mutu: r.mutu_pelayanan, responden: r.jumlah_responden },
            kode_ep: '1.6.1.c'
          });
        };
      });
    };

    document.getElementById('btn-skm-ai').onclick = async (e) => {
      const btn = e.currentTarget;
      const calc = calcLive();
      btn.disabled = true; btn.textContent = 'AI menyusun...';
      const r = await apiClient.generateAI({
        task_type: 'field_assist',
        context_data: {
          nama_kolom: 'Ringkasan Analisis Hasil SKM 9 Unsur dan Fokus Perbaikan',
          periode: document.getElementById('skm-per').value,
          nilai_ikm: calc.ikm, mutu: calc.mutu, unsur_terendah: calc.terendah3,
          keluhan_awal: document.getElementById('skm-keluhan').value.trim()
        }
      });
      btn.disabled = false; btn.textContent = '✨ Analisis Keluhan & Saran (AI)';
      if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
      document.getElementById('skm-keluhan').value = r.data?.teks || r.data?.raw_text || '';
      showToast(`Analisis SKM disusun AI (${r.provider}).`, 'ok');
    };

    document.getElementById('skm-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      const calc = calcLive();
      const res = await apiClient.saveModul('skm', {
        ...fd, id_skm: `SKM-${ctx.year}-${fd.periode}-${fd.klaster_layanan}`,
        nilai_ikm: calc.ikm, mutu_pelayanan: calc.mutu,
        unsur_terendah_json: JSON.stringify(calc.terendah3)
      }, ctx.year);
      if (!res.ok) return showToast(res.error || 'Gagal menyimpan SKM.', 'err');
      snapshotCache.patchRecord('skm', res.record, ctx.year);
      showToast(`Rekap SKM ${fd.periode} (IKM ${calc.ikm}) tersimpan instan.`, 'ok');
      renderList();
    };

    document.getElementById('skm-sync').onclick = async () => {
      await snapshotCache.load(ctx.year, true);
      renderList();
      showToast('Data SKM disinkronkan.', 'ok', 1500);
    };

    renderList();
  }
};

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
