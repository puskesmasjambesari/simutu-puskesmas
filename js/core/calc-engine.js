export const calcEngine = {
  // 1. Indikator Kuantitatif (INM, IMPP, IMPEL, SKP, PPI, Bundles HAIs)
  calcIndicatorValue(numerator, denominator, satuan = '%') {
    const num = Number(numerator);
    const den = Number(denominator);
    if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0) return null;
    if (satuan === '‰') return round2((num / den) * 1000);
    if (satuan === 'Indeks') return round2(num);
    return round2((num / den) * 100);
  },

  isTargetMet(value, target, operator = '>=') {
    if (value === null || value === undefined || value === '') return false;
    const v = Number(value);
    const t = Number(target);
    if (operator === '<=' || operator === '≤') return v <= t;
    return v >= t;
  },

  // 2. HVA Tim MFK (Model Kaiser Permanente, skala 0-3)
  calcHvaKaiser({ prob, dMan, dProp, dBis, kesiapan, respInt, respEks }) {
    const p = clamp(Number(prob || 0), 0, 3);
    const sumImpact =
      clamp(Number(dMan || 0), 0, 3) +
      clamp(Number(dProp || 0), 0, 3) +
      clamp(Number(dBis || 0), 0, 3) +
      clamp(Number(kesiapan || 0), 0, 3) +
      clamp(Number(respInt || 0), 0, 3) +
      clamp(Number(respEks || 0), 0, 3);
    const scorePct = round2((p / 3) * (sumImpact / 18) * 100);
    const grading = scorePct >= 50 ? 'EXTREME' : scorePct >= 35 ? 'HIGH' : scorePct >= 20 ? 'MOD' : 'LOW';
    return { score: scorePct, grading };
  },

  // 3. HRA Tim K3 & Profil Risiko Tim MR (Skala 1-5 x 1-5)
  calcRiskMatrix5x5(prob, dampak) {
    const score = clamp(Number(prob || 1), 1, 5) * clamp(Number(dampak || 1), 1, 5);
    const grading = score >= 17 ? 'EXTREME' : score >= 12 ? 'HIGH' : score >= 5 ? 'MOD' : 'LOW';
    return { score, grading };
  },

  // 4. ICRA Program PPI (Prob 1-5 x Dampak 1-5 x Sistem Ada 1-5)
  calcIcraProgram(prob, dampak, sistem) {
    const score = clamp(Number(prob || 1), 1, 5) * clamp(Number(dampak || 1), 1, 5) * clamp(Number(sistem || 1), 1, 5);
    const priority = score >= 25 ? 'SANGAT_TINGGI' : score >= 12 ? 'PRIORITAS_UTAMA' : score >= 6 ? 'SEDANG' : 'RENDAH';
    return { score, priority };
  },

  // 5. ICRA Konstruksi: Lookup Deterministik Kelas I-IV dari ref_icra_ppi.csv
  lookupIcraKonstruksi(kelompokRisiko, tipeKegiatan, icraCsvRows = []) {
    const mtxRow = icraCsvRows.find(
      r => r.tipe_rekord === 'KONSTRUKSI_MATRIKS' && r.kategori_atau_kunci === kelompokRisiko
    );
    let kelas = 'I';
    if (mtxRow) {
      const types = String(mtxRow.parameter_matriks || '').split('|');
      const results = String(mtxRow.rumus_atau_hasil || '').split('|');
      const idx = types.indexOf(tipeKegiatan);
      if (idx >= 0 && results[idx]) kelas = results[idx];
    }
    const detailRow = icraCsvRows.find(
      r => r.tipe_rekord === 'KONSTRUKSI_KELAS' && r.kategori_atau_kunci === `KELAS_${kelas}`
    );
    return {
      kelas,
      wajibIzin: ['III', 'IV'].includes(kelas),
      persyaratan: detailRow ? detailRow.uraian_risiko_atau_persyaratan : '',
      ketentuanIzin: detailRow ? detailRow.batas_prioritas_atau_izin : ''
    };
  },

  // 6. SKM 9 Unsur (PermenPANRB 14/2017) + Top 3 Unsur Terendah
  calcSKM(uValues = []) {
    const vals = uValues.slice(0, 9).map(v => clamp(Number(v || 0), 0, 4));
    const weightedSum = vals.reduce((acc, v) => acc + v * 0.111, 0);
    const ikm = round2(weightedSum * 25);
    const mutu = ikm >= 88.31 ? 'A' : ikm >= 76.61 ? 'B' : ikm >= 65.0 ? 'C' : 'D';
    const ranked = vals
      .map((val, i) => ({ unsur: `U${i + 1}`, nilai: val }))
      .sort((a, b) => a.nilai - b.nilai);
    return { ikm, mutu, terendah3: ranked.slice(0, 3) };
  },

  // 7. Audit PPI (YA / TIDAK / NA)
  calcAuditPPI(items = []) {
    const ya = items.filter(x => x === 'YA').length;
    const tidak = items.filter(x => x === 'TIDAK').length;
    const denom = ya + tidak;
    return denom > 0 ? round2((ya / denom) * 100) : 0;
  },

  // 8. Audit Internal, 7 Standar & 7 Langkah KP (YA=10, SEBAGIAN=5, TIDAK=0)
  calcAuditScore(items = []) {
    if (!items.length) return 0;
    const pts = items.reduce((s, x) => s + (x === 'YA' ? 10 : x === 'SEBAGIAN' ? 5 : 0), 0);
    return round2((pts / (items.length * 10)) * 100);
  }
};

function round2(n) { return Math.round(n * 100) / 100; }
function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }
