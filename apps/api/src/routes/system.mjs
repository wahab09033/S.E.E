import { HttpError, sanitizeHardwareBindingsPatch, sanitizeIdString } from '../security.mjs';
import { sendJson, readJsonBody } from './httpUtils.mjs';

const DISCO_NAMES = Object.freeze({
  IKEDC: 'Ikeja Electric',
  EKEDC: 'Eko Electricity',
  AEDC: 'Abuja Electric',
  IBEDC: 'Ibadan Electric',
  PHED: 'Port Harcourt Electric',
  EEDC: 'Enugu Electric',
  KAEDCO: 'Kaduna Electric',
  KEDCO: 'Kano Electric',
  JED: 'Jos Electric',
  BEDC: 'Benin Electric',
  YEDC: 'Yola Electric'
});

function sanitizeAccountPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Invalid account payload.');
  }
  const safeStr = (v, max = 80) => String(v || '').replace(/[<>]/g, '').trim().slice(0, max);
  const avatarIn = body.avatar && typeof body.avatar === 'object' ? body.avatar : {};
  const dataUrl = typeof avatarIn.dataUrl === 'string' && avatarIn.dataUrl.startsWith('data:image/')
    ? avatarIn.dataUrl.slice(0, 120_000)
    : '';
  const avatar = {
    type: avatarIn.type === 'custom' && dataUrl ? 'custom' : 'preset',
    id: sanitizeIdString(String(avatarIn.id || 'sage-mono'), 24) || 'sage-mono',
    dataUrl: avatarIn.type === 'custom' ? dataUrl : ''
  };
  return {
    v: 2,
    theme: body.theme === 'dark' ? 'dark' : 'light',
    activePropertyId: sanitizeIdString(String(body.activePropertyId || 'primary'), 32) || 'primary',
    linkedMeterNumber: safeStr(body.linkedMeterNumber, 24),
    linkedDisCo: safeStr(body.linkedDisCo, 48),
    linkedDisCoCode: sanitizeIdString(String(body.linkedDisCoCode || 'IKEDC').toUpperCase(), 16) || 'IKEDC',
    currentMeterBal: Math.max(0, Math.min(50_000_000, Number(body.currentMeterBal) || 0)),
    currentTariffRate: Math.max(10, Math.min(1000, Number(body.currentTariffRate) || 209.5)),
    currentDisplayUnit: ['NGN', 'kWh', 'Percent'].includes(body.currentDisplayUnit) ? body.currentDisplayUnit : 'NGN',
    currentDailySpend: Math.max(500, Math.min(500_000, Number(body.currentDailySpend) || 5000)),
    currentInverterPriority: ['solar', 'grid', 'battery'].includes(body.currentInverterPriority) ? body.currentInverterPriority : 'solar',
    powerSetup: {
      hasSolar: Boolean(body.powerSetup?.hasSolar),
      hasBattery: Boolean(body.powerSetup?.hasBattery),
      hasGenerator: Boolean(body.powerSetup?.hasGenerator)
    },
    telemetryMode: body.telemetryMode === 'meter-only' ? 'meter-only' : 'live',
    pairedHardware: {
      inverter: Boolean(body.pairedHardware?.inverter),
      ctClamp: Boolean(body.pairedHardware?.ctClamp),
      smartPlugs: Boolean(body.pairedHardware?.smartPlugs)
    },
    meterType: body.meterType === 'postpaid' ? 'postpaid' : 'prepaid',
    spendCapAutoShed: Boolean(body.spendCapAutoShed),
    isBlackout: Boolean(body.isBlackout),
    isSurge: Boolean(body.isSurge),
    avatar,
    linkedProperties: Array.isArray(body.linkedProperties) ? body.linkedProperties.slice(0, 12) : [],
    devices: Array.isArray(body.devices) ? body.devices.slice(0, 40) : [],
    vendingTransactions: Array.isArray(body.vendingTransactions) ? body.vendingTransactions.slice(0, 50) : [],
    updatedAt: new Date().toISOString()
  };
}

export async function handleSystemRoute(req, res, pathname, method, ctx) {
  const { store, broadcastTelemetry } = ctx;

  // Per-Meter Isolated Account Database: GET / PUT /api/accounts/:meterDigits
  const accMatch = pathname.match(/^\/api\/accounts\/(\d{11,13})$/);
  if (accMatch) {
    const meterKey = accMatch[1];
    store.state.accounts = store.state.accounts || {};
    if (method === 'GET') {
      const record = Object.prototype.hasOwnProperty.call(store.state.accounts, meterKey)
        ? store.state.accounts[meterKey]
        : null;
      sendJson(res, 200, { ok: true, found: Boolean(record), meterKey, account: record });
      return true;
    }
    if (method === 'PUT') {
      const body = await readJsonBody(req, 220_000);
      const sanitized = sanitizeAccountPayload(body);
      store.state.accounts[meterKey] = sanitized;
      store.save();
      sendJson(res, 200, { ok: true, meterKey, account: sanitized });
      return true;
    }
  }

  if (method !== 'PATCH' || pathname !== '/api/system/config') return false;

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
