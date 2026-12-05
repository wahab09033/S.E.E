/**
 * @see/core/tariff — Nigerian NERC Tariff Bands, 7.5% VAT STS Quotes & Generator Burn Math
 */
export const NERC_BANDS = Object.freeze({
  A: { band: 'A', rateNgn: 209.50, minDailyHours: 20, label: 'Band A (20+ hrs/day)' },
  B: { band: 'B', rateNgn: 140.80, minDailyHours: 16, label: 'Band B (16+ hrs/day)' },
  C: { band: 'C', rateNgn: 102.50, minDailyHours: 12, label: 'Band C (12+ hrs/day)' },
  D: { band: 'D', rateNgn: 68.00, minDailyHours: 8, label: 'Band D (8+ hrs/day)' },
  E: { band: 'E', rateNgn: 52.00, minDailyHours: 4, label: 'Band E (4+ hrs/day)' }
});

export const NERC_BAND_LIST = Object.freeze([
  NERC_BANDS.A,
  NERC_BANDS.B,
  NERC_BANDS.C,
  NERC_BANDS.D,
  NERC_BANDS.E
]);

export const DIESEL_GEN_RATE_NGN_PER_KWH = 680;
export const FGN_VAT_RATE = 0.075;

export function getBandFromRate(rateNgn) {
  if (rateNgn >= 200) return 'A';
  if (rateNgn >= 120) return 'B';
  if (rateNgn >= 85) return 'C';
  if (rateNgn >= 60) return 'D';
  return 'E';
}

export function getBandMeta(bandOrRate) {
  if (typeof bandOrRate === 'number') {
    return NERC_BANDS[getBandFromRate(bandOrRate)] || NERC_BANDS.A;
  }
  const key = String(bandOrRate || 'A').toUpperCase();
  return NERC_BANDS[key] || NERC_BANDS.A;
}

export function computeStsQuote({ amountNgn, tariffRate = 209.50, serviceFeeNgn = 100 }) {
  const gross = Math.max(0, Number(amountNgn) || 0);
  const baseNgn = gross / (1 + FGN_VAT_RATE);
  const vatNgn = gross - baseNgn;
  const kwhCredited = tariffRate > 0 ? parseFloat((baseNgn / tariffRate).toFixed(1)) : 0;
  const totalPayableNgn = gross > 0 ? parseFloat((gross + serviceFeeNgn).toFixed(2)) : 0;
  return {
    amountNgn: gross,
    baseNgn: parseFloat(baseNgn.toFixed(2)),
    vatNgn: parseFloat(vatNgn.toFixed(2)),
    serviceFeeNgn,
    totalPayableNgn,
    kwhCredited,
    isValid: gross >= 500 && gross <= 500_000
  };
}

export function computeGeneratorComparison(loadKw, gridRateNgn = 209.50) {
  const kw = Math.max(0, Number(loadKw) || 0);
  const gridHourlyNgn = Math.round(kw * gridRateNgn);
  const genHourlyNgn = Math.round(kw * DIESEL_GEN_RATE_NGN_PER_KWH);
  const ratio = parseFloat((DIESEL_GEN_RATE_NGN_PER_KWH / Math.max(1, gridRateNgn)).toFixed(1));
  return { gridHourlyNgn, genHourlyNgn, ratio, genRateNgn: DIESEL_GEN_RATE_NGN_PER_KWH };
}

export function formatNaira(amount) {
  return `₦${Math.round(Number(amount) || 0).toLocaleString('en-US')}`;
}
