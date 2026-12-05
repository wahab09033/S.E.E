/**
 * @see/core/insights — Shared Consumption, Cost, Runway & Solar ROI Calculator
 */
const DUTY_HOURS_BY_CAT = Object.freeze({
  climate: 5.2,
  heating: 2.2,
  fridge: 14.0,
  freezer: 14.0,
  tv: 4.5,
  soundbar: 4.0,
  wifi: 24.0,
  lighting: 8.5,
  pump: 1.5,
  ev: 3.0
});

export function computeInsightsMetrics({
  devices = [],
  powerSetup = { hasSolar: true, hasBattery: true, hasGenerator: true },
  tariffRate = 209.50,
  meterBalanceNgn = 21000,
  period = 'week',
  isBlackout = false,
  isSurge = false
}) {
  const days = period === 'day' ? 1 : (period === 'month' ? 30 : 7);
  let totalActiveWatts = 0;
  let activeCount = 0;
  let dailyGrossKwh = 0;

  for (const d of devices) {
    if (d.state) {
      const w = Number(d.watts) || 0;
      totalActiveWatts += w;
      activeCount++;
      dailyGrossKwh += (w / 1000) * (DUTY_HOURS_BY_CAT[d.cat] || 4.0);
    }
  }

  const dailySolarYieldKwh = powerSetup.hasSolar ? (isSurge ? 18.0 : 7.2) : 0;
  const periodGrossKwh = dailyGrossKwh * days;
  const periodSolarKwh = Math.min(periodGrossKwh, dailySolarYieldKwh * days);
  const periodGridKwh = isBlackout ? 0 : Math.max(0, periodGrossKwh - periodSolarKwh);

  const dailyGridKwh = isBlackout ? 0 : Math.max(0, dailyGrossKwh - Math.min(dailyGrossKwh, dailySolarYieldKwh));
  const dailyGridCostNgn = Math.round(dailyGridKwh * tariffRate);
  const periodCostNgn = Math.round(periodGridKwh * tariffRate);
  const solarOffsetPct = powerSetup.hasSolar && periodGrossKwh > 0
    ? Math.min(100, Math.round((periodSolarKwh / periodGrossKwh) * 100))
    : 0;
  const estimatedRunwayDays = dailyGridCostNgn > 0
    ? parseFloat((meterBalanceNgn / dailyGridCostNgn).toFixed(1))
    : 14.0;
  const kwhLeft = parseFloat((meterBalanceNgn / Math.max(1, tariffRate)).toFixed(1));
  const monthlyGridSpendNgn = Math.round(dailyGridCostNgn * 30);
  const estHybridMonthlySavingsNgn = Math.round(monthlyGridSpendNgn * 0.43);

  return {
    days,
    totalActiveWatts,
    liveKw: parseFloat((totalActiveWatts / 1000).toFixed(2)),
    activeCount,
    totalCount: devices.length,
    dailyGrossKwh: parseFloat(dailyGrossKwh.toFixed(1)),
    dailyGridKwh: parseFloat(dailyGridKwh.toFixed(1)),
    dailyGridCostNgn,
    periodGrossKwh: parseFloat(periodGrossKwh.toFixed(1)),
    periodGridKwh: parseFloat(periodGridKwh.toFixed(1)),
    periodCostNgn,
    solarOffsetPct,
    estimatedRunwayDays,
    kwhLeft,
    monthlyGridSpendNgn,
    estHybridMonthlySavingsNgn
  };
}
