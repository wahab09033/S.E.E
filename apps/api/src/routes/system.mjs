import { sanitizeHardwareBindingsPatch, sanitizeIdString } from '../security.mjs';
import { sendJson, readJsonBody } from './httpUtils.mjs';

const DISCO_NAMES = Object.freeze({
  IKEDC: 'Ikeja Electric',
  EKEDC: 'Eko Electricity',
  AEDC: 'Abuja Electric',
  IBEDC: 'Ibadan Electric',
  PHED: 'Port Harcourt Electric',
  EEDC: 'Enugu Electric'
});

export async function handleSystemRoute(req, res, pathname, method, ctx) {
  if (method !== 'PATCH' || pathname !== '/api/system/config') return false;

  const { store, broadcastTelemetry } = ctx;
  const body = await readJsonBody(req);
  const s = store.state.system;

  if (body.powerSetup && typeof body.powerSetup === 'object') {
    s.powerSetup = {
      hasSolar: 'hasSolar' in body.powerSetup ? Boolean(body.powerSetup.hasSolar) : s.powerSetup.hasSolar,
      hasBattery: 'hasBattery' in body.powerSetup ? Boolean(body.powerSetup.hasBattery) : s.powerSetup.hasBattery,
      hasGenerator: 'hasGenerator' in body.powerSetup ? Boolean(body.powerSetup.hasGenerator) : s.powerSetup.hasGenerator
    };
    if (!s.powerSetup.hasSolar) s.isSurge = false;
  }
  if (body.telemetryMode === 'live' || body.telemetryMode === 'meter-only') s.telemetryMode = body.telemetryMode;
  if (body.pairedHardware && typeof body.pairedHardware === 'object') {
    if ('inverter' in body.pairedHardware) s.pairedHardware.inverter = Boolean(body.pairedHardware.inverter);
    if ('ctClamp' in body.pairedHardware) s.pairedHardware.ctClamp = Boolean(body.pairedHardware.ctClamp);
    if ('smartPlugs' in body.pairedHardware) s.pairedHardware.smartPlugs = Boolean(body.pairedHardware.smartPlugs);
  }
  if (body.meterType === 'prepaid' || body.meterType === 'postpaid') s.meterType = body.meterType;
  if (typeof body.discoCode === 'string') {
    const code = sanitizeIdString(body.discoCode.toUpperCase(), 16);
    if (code && DISCO_NAMES[code]) {
      s.discoCode = code;
      s.discoName = DISCO_NAMES[code];
    }
  }
  if (typeof body.meterNumber === 'string') {
    const digits = body.meterNumber.replace(/\D/g, '').slice(0, 13);
    if (digits.length >= 11) {
      s.meterNumber = digits.replace(/(\d{4})(\d{4})(\d+)/, '$1 $2 $3').trim();
    }
  }
  if (typeof body.holderName === 'string' && body.holderName.trim().length >= 2) {
    s.holderName = body.holderName.replace(/[<>]/g, '').trim().slice(0, 60);
  }
  if (typeof body.isBlackout === 'boolean') {
    s.isBlackout = body.isBlackout;
    if (s.isBlackout) {
      s.bandASupplyHours = Math.max(12.0, parseFloat((s.bandASupplyHours - 0.4).toFixed(1)));
      store.addEvent('warn', `${s.discoCode} Grid Outage`, 'Feeder dropped — failover engaged.');
    } else {
      store.addEvent('ok', `${s.discoCode} Grid Restored`, 'Utility voltage nominal at 231V.');
    }
  }
  if (typeof body.isSurge === 'boolean') s.isSurge = s.powerSetup.hasSolar ? body.isSurge : false;
  if (body.hardwareBindings) {
    const cleanBindings = sanitizeHardwareBindingsPatch(body.hardwareBindings);
    store.state.hardwareBindings = { ...store.state.hardwareBindings, ...cleanBindings };
  }
  store.save();
  await broadcastTelemetry();
  sendJson(res, 200, { ok: true, system: s, hardwareBindings: store.state.hardwareBindings });
  return true;
}
