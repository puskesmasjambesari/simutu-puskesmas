import { apiClient } from '../core/api-client.js';
import { store } from '../core/store.js';

/**
 * Mengirimkan ringkasan angka deterministik terverifikasi + potongan CSV regulasi ke Worker AI
 */
export async function generateReportAINarrative(taskType, bundle, computedSummary) {
  const standarCsv = (store.get('csvData').standar || []).slice(0, 15).map(s => ({
    kode_ep: s.kode_ep,
    uraian: s.uraian_ringkas_ep,
    regulasi: s.regulasi_rujukan
  }));

  const contextData = {
    puskesmas: store.get('configMap')?.NAMA_PUSKESMAS || 'Puskesmas',
    tahun: bundle.year,
    periode: bundle.period,
    kelengkapan_verifikasi_ketua: bundle.pre_flight,
    ringkasan_indikator: {
      total_aktif: computedSummary.recapRows.length,
      tercapai: computedSummary.recapRows.filter(r => r.met === true).length,
      belum_tercapai: computedSummary.recapRows
        .filter(r => r.met === false)
        .map(r => ({
          modul: r.modul,
          klaster: r.klaster,
          judul: r.judul,
          capaian: r.recapVal,
          target: `${r.operator} ${r.target}${r.satuan}`
        }))
    },
    risiko_tinggi_ekstrem: (bundle.data.risiko || [])
      .filter(r => ['HIGH', 'EXTREME'].includes(r.grading))
      .slice(0, 10)
      .map(r => ({ modul: r.modul, deskripsi: r.deskripsi_risiko, skor: r.skor_total, grading: r.grading })),
    icra_ringkas: (bundle.data.icra || []).slice(0, 10).map(i => ({
      jenis: i.jenis_icra,
      judul: i.judul_atau_proyek,
      kelas_atau_skor: i.kelas_kewaspadaan ? `Kelas ${i.kelas_kewaspadaan}` : i.skor_total,
      status: i.status_icra
    })),
    skm_terbaru: (bundle.data.skm || []).slice(-3).map(s => ({
      periode: s.periode,
      ikm: s.nilai_ikm,
      mutu: s.mutu_pelayanan,
      terendah: s.unsur_terendah_json
    })),
    audit_temuan_mayor_minor: (bundle.data.audit || [])
      .filter(a => ['MAYOR', 'MINOR'].includes(a.kategori_temuan))
      .slice(0, 10)
      .map(a => ({ modul: a.modul, unit: a.unit_klaster_sasaran, kategori: a.kategori_temuan, fakta: a.kondisi_fakta })),
    rtl_terbuka: (bundle.data.rtl || [])
      .filter(r => r.status_tl !== 'CLOSED')
      .slice(0, 10)
      .map(r => ({ modul: r.source_modul, masalah: r.masalah_ringkas, status: r.status_tl }))
  };

  return await apiClient.generateAI({
    task_type: taskType,
    context_data: contextData,
    csv_regulasi: standarCsv
  });
}
