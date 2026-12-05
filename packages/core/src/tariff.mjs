/**
 * @see/core/tariff — Nigerian NERC Tariff Bands, 7.5% VAT STS Quotes & Generator Burn Math
 */
export const NERC_BANDS = Object.freeze({
  A: { band: 'A', rateNgn: 209.50, minDailyHours: 20 },
  B: { band: 'B', rateNgn: 140.80, minDailyHours: 16 },
  C: { band: 'C', rateNgn: 100.00, minDailyHours: 12 },
  D: { band: 'D', rateNgn: 68.00, minDailyHours: 8 }
});

export const DIESEL_GEN_RATE_NGN_PER_KWH = 680;
export const FGN_VAT_RATE = 0.075;

export function getBandFromRate(rateNgn) {
  if (rateNgn >= 200) return 'A';
  if (rateNgn >= 120) return 'B';
  if (rateNgn >= 85) return 'C';
  return 'D';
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
