import { apiClient } from '../core/api-client.js';
import { calcEngine } from '../core/calc-engine.js';
import { showToast } from '../core/store.js';

export default {
  id: 'mod-kp-program',
  async mount(container, ctx) {
    const csvStandar = (ctx.csvData.auditSkmKp || []).filter(r => r.modul === 'KP_7STANDAR');
    const csvLangkah = (ctx.csvData.auditSkmKp || []).filter(r => r.modul === 'KP_7LANGKAH');
    const dis = ctx.isReadOnly || ctx.user.role === 'KARYAWAN';
    const activeTw = ['TW1', 'TW2', 'TW3', 'TW4'].includes(ctx.period) ? ctx.period : 'TW1';

    container.innerHTML = `
      <div class="module-sticky-toolbar">
        <div>
          <h2 style="margin:0;font-size:18px;color:var(--brand-navy)">7 Standar, 7 Langkah KP &amp; Agregat Anonim (${ctx.year})</h2>
          <small style="color:var(--text-muted)">Permenkes 11/2017 · 6 SKP dikelola di menu Indikator · Detail IKP tetap terisolasi privat</small>
        </div>
        <a href="#/indikator?modul=SKP" class="btn btn-outline btn-sm">→ Capaian 6 SKP</a>
      </div>
      <div id="kp-stage"><div class="card">Memuat evaluasi program KP...</div></div>
    `;

    const loadAll = async (fresh = false) => {
      const res = await apiClient.getModul('kp_program', ctx.year, 'all', fresh);
      const rows = res.ok ? (res.rows || []) : [];
      const aggRows = rows.filter(r => ['AGREGAT_IKP', 'AGREGAT_BUDAYA'].includes(r.komponen));

      const renderChecklist = (title, komponen, items) => {
        const statuses = items.map(it => {
          const found = rows.find(r => r.komponen === komponen && r.kode_item_csv === it.kode_item && r.periode_tw === activeTw);
          return found?.status_implementasi || 'SEBAGIAN';
        });
        const scorePct = calcEngine.calcAuditScore(statuses);
        return `
          <div class="card">
            <div class="card-header">
              <h3>${title} (${activeTw})</h3>
              <span class="badge ${scorePct >= 80 ? 'badge-ok' : 'badge-warn'}">Skor Implementasi: ${scorePct}%</span>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Kode</th><th>Uraian Standar / Langkah</th><th>Status (${activeTw})</th><th>Verifikasi</th><th>Simpan</th></tr></thead>
                <tbody>
                  ${items.map((it, idx) => {
                    const found = rows.find(r => r.komponen === komponen && r.kode_item_csv === it.kode_item && r.periode_tw === activeTw);
                    const cur = found?.status_implementasi || 'SEBAGIAN';
                    return `
                      <tr data-komp="${komponen}" data-kode="${it.kode_item}">
                        <td><b>${it.kode_item}</b></td>
                        <td>${escapeHtml(it.uraian_parameter)}</td>
                        <td>
                          <select class="kp-sel" ${dis ? 'disabled' : ''}>
                            <option value="YA" ${cur === 'YA' ? 'selected' : ''}>YA (Terpenuhi Penuh)</option>
                            <option value="SEBAGIAN" ${cur === 'SEBAGIAN' ? 'selected' : ''}>SEBAGIAN</option>
                            <option value="TIDAK" ${cur === 'TIDAK' ? 'selected' : ''}>TIDAK</option>
                          </select>
                        </td>
                        <td>${found ? `<span class="badge ${found.status_verifikasi === 'VALID' ? 'badge-ok' : 'badge-info'}">${found.status_verifikasi}</span>` : '-'}</td>
                        <td><button class="btn btn-primary btn-xs btn-kp-save" ${dis ? 'disabled' : ''}>💾</button></td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        `;
      };

      const stage = document.getElementById('kp-stage');
      stage.innerHTML = `
        <div class="card">
          <div class="card-header">
            <h3>Ringkasan Agregat Anonim IKP &amp; Survei Budaya KP (Publikasi Resmi Tim KP)</h3>
          </div>
          ${aggRows.length === 0 ? '<p style="margin:0;color:var(--text-muted)">Tim KP belum mempublikasikan agregat anonim untuk tahun ini.</p>' : `
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Komponen</th><th>Periode</th><th>Total / Skor (%)</th><th>Ringkasan Anonim</th><th>Verifikasi</th></tr></thead>
                <tbody>
                  ${aggRows.map(a => `
                    <tr>
                      <td><span class="badge badge-skp">${a.komponen}</span></td>
                      <td><b>${a.periode_tw}</b></td>
                      <td><b>${a.skor_atau_jumlah}</b></td>
                      <td><small>${escapeHtml(a.ringkasan_anonim_json)}</small></td>
                      <td><span class="badge ${a.status_verifikasi === 'VALID' ? 'badge-ok' : 'badge-info'}">${a.status_verifikasi}</span></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
        ${renderChecklist('Evaluasi 7 Standar Keselamatan Pasien', '7_STANDAR', csvStandar)}
        ${renderChecklist('Evaluasi 7 Langkah Menuju Keselamatan Pasien', '7_LANGKAH', csvLangkah)}
      `;

      stage.querySelectorAll('.btn-kp-save').forEach(btn => {
        btn.onclick = async () => {
          const tr = btn.closest('tr');
          const komp = tr.dataset.komp;
          const kode = tr.dataset.kode;
          const val = tr.querySelector('.kp-sel').value;
          const pts = val === 'YA' ? 10 : val === 'SEBAGIAN' ? 5 : 0;
          const r = await apiClient.saveModul('kp_program', {
            id_kp_prog: `KP-${ctx.year}-${activeTw}-${kode}`,
            komponen: komp,
            periode_tw: activeTw,
            kode_item_csv: kode,
            skor_atau_jumlah: pts,
            status_implementasi: val
          }, ctx.year);
          if (!r.ok) return showToast(r.error || 'Gagal menyimpan.', 'err');
          showToast(`${kode} tersimpan (${val}).`, 'ok');
          loadAll(true);
        };
      });
    };

    await loadAll(false);
  }
};

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}
