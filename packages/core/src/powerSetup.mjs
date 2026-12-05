/**
 * @see/core/powerSetup — Household Power Capability Matrix
 * Guarantees non-solar homes never display fake solar yield or rooftop panels.
 */
export const POWER_PRESETS = Object.freeze({
  hybrid: { hasSolar: true, hasBattery: true, hasGenerator: true },
  'grid-inverter': { hasSolar: false, hasBattery: true, hasGenerator: false },
  'grid-gen': { hasSolar: false, hasBattery: false, hasGenerator: true },
  'grid-only': { hasSolar: false, hasBattery: false, hasGenerator: false }
});

export function normalizePowerSetup(input = {}) {
  return {
    hasSolar: 'hasSolar' in input ? Boolean(input.hasSolar) : true,
    hasBattery: 'hasBattery' in input ? Boolean(input.hasBattery) : true,
    hasGenerator: 'hasGenerator' in input ? Boolean(input.hasGenerator) : true
  };
}

export function getPowerSetupLabel(setup) {
  const s = normalizePowerSetup(setup);
  if (s.hasSolar && s.hasBattery) return 'Hybrid Solar';
  if (s.hasSolar && !s.hasBattery) return 'Grid-Tie Solar';
  if (!s.hasSolar && s.hasBattery && s.hasGenerator) return 'Grid + LFP + Gen';
  if (!s.hasSolar && s.hasBattery) return 'Grid + LFP';
  if (!s.hasSolar && !s.hasBattery && s.hasGenerator) return 'Grid + Generator';
  return 'Grid Only';
}

export function getPowerPresetId(setup) {
  const s = normalizePowerSetup(setup);
  if (s.hasSolar && s.hasBattery) return 'hybrid';
  if (!s.hasSolar && s.hasBattery) return 'grid-inverter';
  if (!s.hasSolar && !s.hasBattery && !s.hasGenerator) return 'grid-only';
  if (!s.hasSolar && !s.hasBattery && s.hasGenerator) return 'grid-gen';
  return 'custom';
}

export function computeLivePowerMix({ loadKw, solarKw, powerSetup, isBlackout }) {
  const s = normalizePowerSetup(powerSetup);
  const load = Math.max(0, Number(loadKw) || 0);
  const solar = s.hasSolar ? Math.max(0, Number(solarKw) || 0) : 0;
  const solarSupply = Math.min(solar, load);
  const solarPct = load > 0.05 && s.hasSolar ? Math.round((solarSupply / load) * 100) : 0;
  const gridPct = isBlackout ? 0 : Math.max(0, 100 - solarPct);
  const batteryPct = isBlackout && s.hasBattery ? Math.max(0, 100 - solarPct) : 0;
  const gridKw = isBlackout ? 0 : parseFloat(Math.max(0, load - solarSupply).toFixed(2));
  const batteryDeltaKw = !s.hasBattery
    ? 0
    : (isBlackout
      ? -parseFloat(Math.max(0, load - solarSupply).toFixed(2))
      : (solar > load ? parseFloat((solar - load).toFixed(2)) : 0));

  return { solarKw: solar, gridKw, batteryDeltaKw, solarPct, gridPct, batteryPct };
}
