import { apiClient } from '../core/api-client.js';
import { store } from '../core/store.js';

export async function generateReportAINarrative(taskType, bundle, computed, scopeLabel) {
  const standarCsv = (store.get('csvData').standar || []).slice(0, 12).map(function (s) {
    return { kode_ep: s.kode_ep, uraian: s.uraian_ringkas_ep };
  });

  const d = bundle.data || {};
  const ctxData = {
    puskesmas: (store.get('configMap') && store.get('configMap').NAMA_PUSKESMAS) || 'UPTD Puskesmas Jambesari',
    cakupan_laporan: scopeLabel,
    tahun: bundle.year,
    periode: bundle.period,
    verifikasi: bundle.pre_flight,
    indikator: {
      total: computed.recapRows.length,
      tercapai: computed.recapRows.filter(function (r) { return r.met === true; }).length,
      belum_tercapai: computed.recapRows.filter(function (r) { return r.met === false; }).map(function (r) {
        return { modul: r.modul, judul: r.judul, capaian: r.recapVal, target: r.operator + ' ' + r.target + r.satuan };
      })
    },
    risiko_tinggi: (d.risiko || []).filter(function (r) { return ['HIGH', 'EXTREME'].includes(r.grading); }).slice(0, 10),
    icra: (d.icra || []).slice(0, 10),
    skm: (d.skm || []).slice(-3),
    kp_eval: (d.kp_program || []).slice(0, 16).map(function (k) {
      return { komponen: k.komponen, item: k.judul_item || k.kode_item_csv, skor: k.skor_atau_jumlah, status: k.status_implementasi, eval: k.hasil_evaluasi_naratif };
    }),
    audit_temuan: (d.audit || []).filter(function (a) { return ['MAYOR', 'MINOR'].includes(a.kategori_temuan); }).slice(0, 10),
    rtl_terbuka: (d.rtl || []).filter(function (r) { return r.status_tl !== 'CLOSED'; }).slice(0, 10)
  };

  return await apiClient.generateAI({
    task_type: taskType,
    context_data: ctxData,
    csv_regulasi: standarCsv
  });
}
