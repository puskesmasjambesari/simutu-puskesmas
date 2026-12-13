function round2(n) { return Math.round(n * 100) / 100; }
function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }

export const calcEngine = {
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
    const v = Number(value), t = Number(target);
    if (operator === '<=' || operator === '≤') return v <= t;
    return v >= t;
  },
  calcHvaKaiser(p) {
    const prob = clamp(Number(p.prob || 0), 0, 3);
    const sumImp =
      clamp(Number(p.dMan || 0), 0, 3) + clamp(Number(p.dProp || 0), 0, 3) +
      clamp(Number(p.dBis || 0), 0, 3) + clamp(Number(p.kesiapan || 0), 0, 3) +
      clamp(Number(p.respInt || 0), 0, 3) + clamp(Number(p.respEks || 0), 0, 3);
    const score = round2((prob / 3) * (sumImp / 18) * 100);
    const grading = score >= 50 ? 'EXTREME' : score >= 35 ? 'HIGH' : score >= 20 ? 'MOD' : 'LOW';
    return { score, grading };
  },
  calcRiskMatrix5x5(prob, dampak) {
    const score = clamp(Number(prob || 1), 1, 5) * clamp(Number(dampak || 1), 1, 5);
    const grading = score >= 17 ? 'EXTREME' : score >= 12 ? 'HIGH' : score >= 5 ? 'MOD' : 'LOW';
    return { score, grading };
  },
  calcIcraProgram(prob, dampak, sistem) {
    const score = clamp(Number(prob || 1), 1, 5) * clamp(Number(dampak || 1), 1, 5) * clamp(Number(sistem || 1), 1, 5);
    const priority = score >= 25 ? 'SANGAT_TINGGI' : score >= 12 ? 'PRIORITAS_UTAMA' : score >= 6 ? 'SEDANG' : 'RENDAH';
    return { score, priority };
  },
  lookupIcraKonstruksi(kelompokRisiko, tipeKegiatan, icraCsvRows = []) {
    const mtxRow = icraCsvRows.find(function (r) {
      return r.tipe_rekord === 'KONSTRUKSI_MATRIKS' && r.kategori_atau_kunci === kelompokRisiko;
    });
    let kelas = 'I';
    if (mtxRow) {
      const types = String(mtxRow.parameter_matriks || '').split('|');
      const results = String(mtxRow.rumus_atau_hasil || '').split('|');
      const idx = types.indexOf(tipeKegiatan);
      if (idx >= 0 && results[idx]) kelas = results[idx];
    }
    const detailRow = icraCsvRows.find(function (r) {
      return r.tipe_rekord === 'KONSTRUKSI_KELAS' && r.kategori_atau_kunci === 'KELAS_' + kelas;
    });
    return {
      kelas: kelas,
      wajibIzin: ['III', 'IV'].includes(kelas),
      persyaratan: detailRow ? detailRow.uraian_risiko_atau_persyaratan : '',
      ketentuanIzin: detailRow ? detailRow.batas_prioritas_atau_izin : ''
    };
  },
  calcSKM(uValues = []) {
    const vals = uValues.slice(0, 9).map(function (v) { return clamp(Number(v || 0), 0, 4); });
    const ikm = round2(vals.reduce(function (a, v) { return a + v * 0.111; }, 0) * 25);
    const mutu = ikm >= 88.31 ? 'A' : ikm >= 76.61 ? 'B' : ikm >= 65.0 ? 'C' : 'D';
    const ranked = vals.map(function (val, i) { return { unsur: 'U' + (i + 1), nilai: val }; })
      .sort(function (a, b) { return a.nilai - b.nilai; });
    return { ikm, mutu, terendah3: ranked.slice(0, 3) };
  },
  calcAuditScore(items = []) {
    if (!items.length) return 0;
    const pts = items.reduce(function (s, x) { return s + (x === 'YA' ? 10 : x === 'SEBAGIAN' ? 5 : 0); }, 0);
    return round2((pts / (items.length * 10)) * 100);
  }
};
