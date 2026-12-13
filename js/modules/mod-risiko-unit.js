import { apiClient } from '../core/api-client.js';
import { rbac } from '../core/rbac.js';
import { syncEngine } from '../core/sync-engine.js';
import { calcEngine } from '../core/calc-engine.js';
import { showToast, escapeHtml } from '../core/store.js';
import { openRtlDrawer } from '../components/rtl-drawer.js';

const MODE_META = {
  HVA_MFK:  { unit: 'TIM_MFK', title: 'Hazard Vulnerability Analysis (HVA) — Tim MFK', badge: 'Rumus Kaiser Permanente (%)', ep: '1.4.4.a', isHva: true, carry: 35 },
  HRA_K3:   { unit: 'TIM_K3',  title: 'Hazard & Risk Assessment (HRA) — Tim K3', badge: 'Matriks 5×5 (Prob × Dampak)', ep: '1.3.6.a', isHva: false, carry: 12 },
  PROFI_MR: { unit: 'TIM_MR',  title: 'Profil Risiko & Register — Tim Manajemen Risiko (MR)', badge: 'Matriks 5×5 (Prob × Dampak)', ep: '5.2.1.a', isHva: false, carry: 12 }
};

let hostEl = null;

function renderRiskModule(ctx) {
  if (!hostEl) return;
  const modKey = ctx.mode || 'HVA_MFK';
  const meta = MODE_META[modKey] || MODE_META.HVA_MFK;
  const canWrite = rbac.canWriteUnit(meta.unit);
  const dis = canWrite ? '' : 'disabled';

  const presets = (ctx.csvData.risiko || []).filter(r => r.modul === modKey);
  const allRisks = syncEngine.getTable('risiko', ctx.year);
  const list = allRisks
    .filter(r => r.modul === modKey)
    .sort((a, b) => Number(b.skor_total || 0) - Number(a.skor_total || 0));

  const presetOpts = presets.map((p, i) =>
    '<option value="' + i + '">' + escapeHtml(p.kode_risiko) + ' — [' + escapeHtml(p.kategori_bahaya) + '] ' + escapeHtml(String(p.deskripsi_risiko_default || '').slice(0, 62)) + '...</option>'
  ).join('');

  const scoreFieldsHtml = meta.isHva
    ? '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:8px;align-items:end">' +
        '<div class="form-group"><label>Prob (0–3)</label><input id="h-p" type="number" min="0" max="3" value="2" ' + dis + ' /></div>' +
        '<div class="form-group"><label>D. Manusia (0–3)</label><input id="h-dm" type="number" min="0" max="3" value="2" ' + dis + ' /></div>' +
        '<div class="form-group"><label>D. Properti (0–3)</label><input id="h-dp" type="number" min="0" max="3" value="2" ' + dis + ' /></div>' +
        '<div class="form-group"><label>D. Bisnis (0–3)</label><input id="h-db" type="number" min="0" max="3" value="2" ' + dis + ' /></div>' +
        '<div class="form-group"><label>Kesiapan (0–3)</label><input id="h-ks" type="number" min="0" max="3" value="2" ' + dis + ' /></div>' +
        '<div class="form-group"><label>Resp. Int (0–3)</label><input id="h-ri" type="number" min="0" max="3" value="1" ' + dis + ' /></div>' +
        '<div class="form-group"><label>Resp. Eks (0–3)</label><input id="h-re" type="number" min="0" max="3" value="1" ' + dis + ' /></div>' +
        '<div id="rsk-preview" class="alert alert-warn" style="margin:0;padding:8px;text-align:center"></div>' +
      '</div>'
    : '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;align-items:end">' +
        '<div class="form-group"><label>Probabilitas (1–5)</label><input id="m-p" name="skor_probabilitas" type="number" min="1" max="5" value="3" required ' + dis + ' /></div>' +
        '<div class="form-group"><label>Dampak (1–5)</label><input id="m-d" name="skor_dampak" type="number" min="1" max="5" value="3" required ' + dis + ' /></div>' +
        '<div id="rsk-preview" class="alert alert-warn" style="margin:0;padding:8px;text-align:center"></div>' +
      '</div>';

  const tableRowsHtml = list.length === 0
    ? '<tr><td colspan="7" style="color:var(--text-muted)">Belum ada data ' + escapeHtml(modKey) + '. Klik <b>⚡ Impor Preset CSV</b> di kanan atas atau tambahkan pada formulir di atas.</td></tr>'
    : list.map((r, i) => {
        const gCls = r.grading === 'EXTREME' ? 'badge-danger' : r.grading === 'HIGH' ? 'badge-warn' : r.grading === 'MOD' ? 'badge-info' : 'badge-ok';
        const vCls = r.status_verifikasi === 'VALID' ? 'badge-ok' : r.status_verifikasi === 'TIDAK_VALID' ? 'badge-danger' : 'badge-info';
        const revBox = r.status_verifikasi === 'TIDAK_VALID'
          ? '<div class="alert alert-danger" style="margin-top:4px;padding:4px 6px;font-size:11.5px"><b>Revisi Ketua:</b> ' + escapeHtml(r.catatan_verifikasi_ketua || '-') + '</div>'
          : '';
        const coBadge = r.carryover_from_id ? ' <span class="badge badge-warn">Carry-Over ' + escapeHtml(r.origin_year) + '</span>' : '';
        const delBtn = canWrite ? '<button type="button" class="btn btn-danger btn-xs btn-del-rsk" data-i="' + i + '">🗑</button>' : '';
        return '<tr>' +
          '<td>' + (i + 1) + '</td>' +
          '<td><span class="badge badge-dark">' + escapeHtml(r.unit_klaster) + '</span> <small>' + escapeHtml(r.kategori_bahaya) + '</small>' + coBadge + '<br/><strong>' + escapeHtml(r.deskripsi_risiko) + '</strong>' + revBox + '</td>' +
          '<td><b>' + escapeHtml(r.skor_total) + (meta.isHva ? '%' : '') + '</b><br/><span class="badge ' + gCls + '">' + escapeHtml(r.grading) + '</span></td>' +
          '<td>' + escapeHtml(r.rencana_mitigasi) + '<br/><small style="color:var(--text-muted)">TW1:' + escapeHtml(r.progres_tw1 || '-') + ' | TW2:' + escapeHtml(r.progres_tw2 || '-') + ' | TW3:' + escapeHtml(r.progres_tw3 || '-') + ' | TW4:' + escapeHtml(r.progres_tw4 || '-') + '</small></td>' +
          '<td><b>' + (r.skor_residu_tw4 !== '' && r.skor_residu_tw4 !== undefined ? escapeHtml(r.skor_residu_tw4) : '-') + '</b></td>' +
          '<td><span class="badge ' + vCls + '">' + escapeHtml(r.status_verifikasi || 'MENUNGGU') + '</span></td>' +
          '<td style="display:flex;gap:4px;flex-wrap:wrap">' +
            '<button type="button" class="btn btn-outline btn-xs btn-edit-rsk" data-i="' + i + '" ' + dis + '>✎ Edit</button>' +
            '<button type="button" class="btn btn-outline-danger btn-xs btn-rtl-rsk" data-i="' + i + '">+ RTL</button>' +
            delBtn +
          '</td></tr>';
      }).join('');

  hostEl.innerHTML = [
    '<div class="module-sticky-toolbar">',
    '  <div><h2 style="margin:0;font-size:18px;color:var(--brand-navy)">' + escapeHtml(meta.title) + ' (' + ctx.year + ')</h2>',
    '  <small style="color:var(--text-muted)">Eksklusif Unit: <b>' + meta.unit + '</b> · ' + meta.badge + ' · Tabel otomatis terbarui seketika</small></div>',
    '  <div style="display:flex;gap:6px;flex-wrap:wrap">',
    '    <button type="button" id="btn-seed-unit-csv" class="btn btn-primary btn-sm" ' + dis + '>⚡ Impor Preset CSV (' + presets.length + ' Item)</button>',
    '    <button type="button" id="btn-rsk-ai" class="btn btn-accent btn-sm" ' + dis + '>✨ Bantu Risiko &amp; Mitigasi (AI)</button>',
    '  </div>',
    '</div>',
    '<div class="card">',
    '  <div class="card-header"><h3 id="rsk-form-title">Tambah / Edit Item ' + escapeHtml(modKey.replace('_', ' ')) + '</h3><span class="badge badge-info">' + meta.badge + '</span></div>',
    '  <form id="rsk-form" class="form-stack">',
    '    <input type="hidden" name="id_risiko" value="" />',
    '    <div class="form-grid-2">',
    '      <div class="form-group"><label>Ambil dari Pustaka CSV (Opsional)</label><select id="rsk-preset" ' + dis + '><option value="">-- Input Baru / Pilih Preset CSV --</option>' + presetOpts + '</select></div>',
    '      <div class="form-group"><label>Kategori Bahaya &amp; Lokasi/Klaster</label><div style="display:flex;gap:6px"><input id="rsk-kat" type="text" name="kategori_bahaya" required placeholder="Kategori bahaya" ' + dis + ' /><select id="rsk-unit" name="unit_klaster" style="width:130px" ' + dis + '><option value="K1">K1</option><option value="K2">K2</option><option value="K3">K3</option><option value="K4">K4</option><option value="K5">K5</option><option value="LINTAS_KLASTER">Lintas</option></select></div></div>',
    '    </div>',
    '    <div class="form-group"><label>Deskripsi Risiko / Bahaya</label><textarea id="rsk-desc" name="deskripsi_risiko" rows="2" required ' + dis + '></textarea></div>',
    scoreFieldsHtml,
    '    <div class="form-group"><label>Rencana Mitigasi / Pengendalian</label><textarea id="rsk-mit" name="rencana_mitigasi" rows="2" required ' + dis + '></textarea></div>',
    '    <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px">',
    '      <div class="form-group"><label>Progres TW1</label><input id="rsk-tw1" type="text" name="progres_tw1" ' + dis + ' /></div>',
    '      <div class="form-group"><label>Progres TW2</label><input type="text" name="progres_tw2" ' + dis + ' /></div>',
    '      <div class="form-group"><label>Progres TW3</label><input type="text" name="progres_tw3" ' + dis + ' /></div>',
    '      <div class="form-group"><label>Progres TW4</label><input type="text" name="progres_tw4" ' + dis + ' /></div>',
    '      <div class="form-group"><label>Skor Residu TW4</label><input type="number" step="0.1" name="skor_residu_tw4" placeholder="Rollover" ' + dis + ' /></div>',
    '    </div>',
    '    <div style="display:flex;gap:8px;justify-content:flex-end">',
    '      <button type="reset" id="rsk-reset-btn" class="btn btn-outline btn-sm">Reset Form</button>',
    '      <button type="submit" id="rsk-save-btn" class="btn btn-primary btn-sm" ' + dis + '>💾 Simpan &amp; Tampilkan di Tabel</button>',
    '    </div>',
    '  </form>',
    '</div>',
    '<div class="card" id="rsk-table-card">',
    '  <div class="card-header"><h3>Daftar Register ' + escapeHtml(modKey.replace('_', ' ')) + ' Tahun ' + ctx.year + ' (' + list.length + ' Baris)</h3></div>',
    '  <div class="table-wrap"><table class="data-table"><thead><tr><th>No</th><th>Risiko &amp; Unit</th><th>Skor &amp; Grading</th><th>Mitigasi &amp; Progres TW</th><th>Residu TW4</th><th>Verifikasi</th><th>Aksi</th></tr></thead><tbody>' + tableRowsHtml + '</tbody></table></div>',
    '</div>'
  ].join('\n');

  const computeScore = () => {
    const prev = document.getElementById('rsk-preview');
    if (meta.isHva) {
      const out = calcEngine.calcHvaKaiser({
        prob: document.getElementById('h-p').value, dMan: document.getElementById('h-dm').value,
        dProp: document.getElementById('h-dp').value, dBis: document.getElementById('h-db').value,
        kesiapan: document.getElementById('h-ks').value, respInt: document.getElementById('h-ri').value,
        respEks: document.getElementById('h-re').value
      });
      prev.innerHTML = 'Skor HVA: <b>' + out.score + '%</b> (' + out.grading + ')';
      return out;
    }
    const out = calcEngine.calcRiskMatrix5x5(document.getElementById('m-p').value, document.getElementById('m-d').value);
    prev.innerHTML = 'Skor 5×5: <b>' + out.score + '</b> (' + out.grading + ')';
    return out;
  };

  (meta.isHva ? ['h-p', 'h-dm', 'h-dp', 'h-db', 'h-ks', 'h-ri', 'h-re'] : ['m-p', 'm-d'])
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

  // Impor Batch Preset CSV langsung untuk tim ini -> tabel langsung terisi di bawah!
  document.getElementById('btn-seed-unit-csv').onclick = async (e) => {
    if (!presets.length) return showToast('Preset CSV kosong. Cek folder data/v2026/ref_instrumen_risiko.csv.', 'warn');
    const btn = e.currentTarget;
    btn.disabled = true; btn.textContent = 'Mengimpor preset...';
    const batch = presets.map(r => ({
      id_risiko: 'RSK-' + ctx.year + '-' + r.kode_risiko,
      modul: modKey, unit_tim: meta.unit, kode_risiko_csv: r.kode_risiko,
      kategori_bahaya: r.kategori_bahaya, unit_klaster: r.unit_klaster_default || 'K1',
      deskripsi_risiko: r.deskripsi_risiko_default,
      skor_probabilitas: 2, skor_dampak: 2, skor_kesiapan: meta.isHva ? 2 : '',
      skor_total: meta.isHva ? 44.44 : 4, grading: meta.isHva ? 'HIGH' : 'LOW',
      rencana_mitigasi: r.mitigasi_referensi, ambang_carryover: meta.carry, origin_year: ctx.year
    }));
    const res = await apiClient.saveBatch('risiko', batch, ctx.year);
    btn.disabled = false; btn.textContent = '⚡ Impor Preset CSV (' + presets.length + ' Item)';
    if (!res.ok) return showToast(res.error || 'Gagal mengimpor preset.', 'err');

    syncEngine.applySavedBatch('risiko', res.records || batch, res.db_version, ctx.year);
    showToast((res.count || batch.length) + ' item ' + modKey + ' langsung tampil di tabel.', 'ok');
    renderRiskModule(ctx);
    document.getElementById('rsk-table-card')?.scrollIntoView({ behavior: 'smooth' });
  };

  // AI Risiko & Mitigasi
  document.getElementById('btn-rsk-ai').onclick = async (e) => {
    const btn = e.currentTarget;
    const calc = computeScore();
    btn.disabled = true; btn.textContent = 'AI menyusun...';
    const r = await apiClient.generateAI({
      task_type: 'risk_assist',
      context_data: {
        modul: modKey, unit_tim: meta.unit,
        kategori_bahaya: document.getElementById('rsk-kat').value.trim() || 'Umum Puskesmas',
        unit_klaster: document.getElementById('rsk-unit').value,
        deskripsi_awal: document.getElementById('rsk-desc').value.trim() || ('Risiko ' + modKey),
        skor: calc.score, grading: calc.grading
      }
    });
    btn.disabled = false; btn.textContent = '✨ Bantu Risiko & Mitigasi (AI)';
    if (!r.ok) return showToast(r.error || 'AI tidak tersedia.', 'err');
    if (r.data?.deskripsi_risiko) document.getElementById('rsk-desc').value = r.data.deskripsi_risiko;
    if (r.data?.rencana_mitigasi) document.getElementById('rsk-mit').value = r.data.rencana_mitigasi;
    if (r.data?.progres_saran && !document.getElementById('rsk-tw1').value.trim()) {
      document.getElementById('rsk-tw1').value = r.data.progres_saran;
    }
    showToast('Risiko & mitigasi disusun AI (' + r.provider + ').', 'ok');
  };

  // Simpan Satuan -> langsung patch & tampil di tabel!
  document.getElementById('rsk-form').onsubmit = async (e) => {
    e.preventDefault();
    const btn = document.getElementById('rsk-save-btn');
    btn.disabled = true; btn.textContent = 'Menyimpan...';
    const fd = Object.fromEntries(new FormData(e.target).entries());
    const calc = computeScore();
    const rec = Object.assign({}, fd, {
      modul: modKey, unit_tim: meta.unit,
      skor_probabilitas: meta.isHva ? Number(document.getElementById('h-p').value) : Number(fd.skor_probabilitas),
      skor_dampak: meta.isHva ? Number(document.getElementById('h-dm').value) : Number(fd.skor_dampak),
      skor_kesiapan: meta.isHva ? Number(document.getElementById('h-ks').value) : '',
      skor_total: calc.score, grading: calc.grading,
      ambang_carryover: meta.carry, origin_year: ctx.year
    });
    const res = await apiClient.saveRecord('risiko', rec, ctx.year);
    btn.disabled = false; btn.textContent = '💾 Simpan & Tampilkan di Tabel';
    if (!res.ok) return showToast(res.error || 'Gagal menyimpan.', 'err');

    syncEngine.applySavedRecord('risiko', res.record, res.db_version, ctx.year);
    showToast('Data ' + modKey + ' tersimpan dan langsung tampil di tabel.', 'ok');
    renderRiskModule(ctx);
  };

  document.getElementById('rsk-reset-btn').onclick = () => {
    document.querySelector('#rsk-form [name="id_risiko"]').value = '';
    document.getElementById('rsk-form-title').textContent = 'Tambah / Edit Item ' + modKey.replace('_', ' ');
  };

  hostEl.querySelectorAll('.btn-edit-rsk').forEach(b => {
    b.onclick = () => {
      const r = list[Number(b.dataset.i)];
      const f = document.getElementById('rsk-form');
      ['id_risiko', 'kategori_bahaya', 'unit_klaster', 'deskripsi_risiko', 'rencana_mitigasi',
       'progres_tw1', 'progres_tw2', 'progres_tw3', 'progres_tw4', 'skor_residu_tw4'].forEach(k => {
        const el = f.querySelector('[name="' + k + '"]');
        if (el) el.value = r[k] ?? '';
      });
      if (!meta.isHva) {
        document.getElementById('m-p').value = r.skor_probabilitas || 3;
        document.getElementById('m-d').value = r.skor_dampak || 3;
      }
      computeScore();
      document.getElementById('rsk-form-title').textContent = 'Edit Item: ' + r.id_risiko;
      f.scrollIntoView({ behavior: 'smooth' });
    };
  });

  hostEl.querySelectorAll('.btn-del-rsk').forEach(b => {
    b.onclick = async () => {
      const r = list[Number(b.dataset.i)];
      if (!confirm('Hapus risiko "' + r.deskripsi_risiko + '"?')) return;
      const res = await apiClient.deleteRecord('risiko', r.id_risiko, ctx.year);
      if (!res.ok) return showToast(res.error || 'Gagal menghapus.', 'err');
      syncEngine.applyDeletedRecord('risiko', r.id_risiko, res.db_version, ctx.year);
      showToast('Risiko dihapus.', 'ok');
      renderRiskModule(ctx);
    };
  });

  hostEl.querySelectorAll('.btn-rtl-rsk').forEach(b => {
    b.onclick = () => {
      const r = list[Number(b.dataset.i)];
      openRtlDrawer({
        source_modul: modKey, unit_tim: meta.unit, source_ref_id: r.id_risiko,
        kode_klaster_ilp: r.unit_klaster || 'K1',
        masalah_ringkas: '[' + modKey + ' · ' + r.grading + '] ' + r.deskripsi_risiko + ' (Skor: ' + r.skor_total + ').',
        context_angka: { skor: r.skor_total, grading: r.grading },
        kode_ep: meta.ep
      });
    };
  });
}

export default {
  id: 'mod-risiko-unit',
  async mount(container, ctx) {
    hostEl = container;
    await syncEngine.loadYear(ctx.year, false);
    renderRiskModule(ctx);
  },
  onSync(ctx) { renderRiskModule(ctx); },
  unmount() { hostEl = null; }
};
