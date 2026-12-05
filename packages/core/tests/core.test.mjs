import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStsQuote,
  computeGeneratorComparison,
  getPowerSetupLabel,
  computeLivePowerMix,
  computeInsightsMetrics
} from '../src/index.mjs';

test('@see/core tariff & STS VAT math calculates exact kWh and generator ratio', () => {
  const q = computeStsQuote({ amountNgn: 25000, tariffRate: 209.50, serviceFeeNgn: 100 });
  assert.equal(q.isValid, true);
  assert.equal(q.kwhCredited, 111.0);
  assert.equal(q.totalPayableNgn, 25100);

  const cmp = computeGeneratorComparison(3.4, 209.50);
  assert.equal(cmp.ratio, 3.2);
  assert.ok(cmp.genHourlyNgn > cmp.gridHourlyNgn * 3);
});

test('@see/core powerSetup guarantees 0% solar for Grid-Only and Grid+LFP homes', () => {
  assert.equal(getPowerSetupLabel({ hasSolar: false, hasBattery: false, hasGenerator: false }), 'Grid Only');
  assert.equal(getPowerSetupLabel({ hasSolar: false, hasBattery: true, hasGenerator: false }), 'Grid + LFP');
  assert.equal(getPowerSetupLabel({ hasSolar: true, hasBattery: true, hasGenerator: true }), 'Hybrid Solar');

  const gridOnlyMix = computeLivePowerMix({
    loadKw: 3.4,
    solarKw: 1.2,
    powerSetup: { hasSolar: false, hasBattery: false, hasGenerator: false },
    isBlackout: false
  });
  assert.equal(gridOnlyMix.solarPct, 0);
  assert.equal(gridOnlyMix.gridPct, 100);
  assert.equal(gridOnlyMix.gridKw, 3.4);
});

test('@see/core insights increases daily Band A grid cost accurately when solar is disabled', () => {
  const devices = [
    { id: 'dev-1', cat: 'climate', watts: 920, state: true },
    { id: 'dev-9', cat: 'heating', watts: 1650, state: true },
    { id: 'dev-5', cat: 'fridge', watts: 180, state: true }
  ];
  const hybrid = computeInsightsMetrics({ devices, powerSetup: { hasSolar: true, hasBattery: true, hasGenerator: true } });
  const gridOnly = computeInsightsMetrics({ devices, powerSetup: { hasSolar: false, hasBattery: false, hasGenerator: false } });
  assert.equal(gridOnly.solarOffsetPct, 0);
  assert.ok(gridOnly.dailyGridCostNgn > hybrid.dailyGridCostNgn);
  assert.ok(gridOnly.estHybridMonthlySavingsNgn > 0);
});
