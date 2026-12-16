import {
  HttpError,
  ROLES,
  requireRole,
  sanitizeHardwareBindingsPatch,
  sanitizeIdString,
  emitSecurityLog
} from '../security.mjs';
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

function assertAccountOwnership(existingRecord, principal, meterKey, clientIp, store) {
  if (!existingRecord || !existingRecord.ownerUserId) return;
  if (principal.role === ROLES.ADMIN) return;
  if (existingRecord.ownerUserId !== principal.sub) {
    emitSecurityLog('security.idor_blocked', {
      actorId: principal.sub,
      role: principal.role,
      meterKeySuffix: meterKey.slice(-4),
      ip: clientIp
    });
    store.writeAuditLog('security.idor_blocked', {
      actorId: principal.sub,
      actorRole: principal.role,
      ipAddress: clientIp,
      detail: { meterKeySuffix: meterKey.slice(-4) }
    }).catch(() => {});
    throw new HttpError(403, 'Access denied: this meter profile belongs to another account.');
  }
}

export async function handleSystemRoute(req, res, pathname, method, ctx) {
  const { store, broadcastTelemetry, principal, clientIp } = ctx;

  // Per-Meter Isolated Account Database: GET / PUT / DELETE /api/accounts/:meterDigits
  const accMatch = pathname.match(/^\/api\/accounts\/(\d{11,13})$/);
  if (accMatch) {
    const meterKey = accMatch[1];
    const existingRecord = await store.getAccountRecord(meterKey);

    if (method === 'GET') {
      assertAccountOwnership(existingRecord, principal, meterKey, clientIp, store);
      const safeAccount = existingRecord?.account ? { ...existingRecord.account } : null;
      if (safeAccount) delete safeAccount.ownerUserId;
      sendJson(res, 200, { ok: true, found: Boolean(safeAccount), meterKey, account: safeAccount });
      return true;
    }

    if (method === 'PUT') {
      assertAccountOwnership(existingRecord, principal, meterKey, clientIp, store);
      const body = await readJsonBody(req, 220_000);
      const sanitized = sanitizeAccountPayload(body);
      const ownerId = existingRecord?.ownerUserId || principal.sub;
      await store.upsertAccount(meterKey, sanitized, ownerId);
      sendJson(res, 200, { ok: true, meterKey, account: sanitized });
      return true;
    }

    if (method === 'DELETE') {
      requireRole(principal, [ROLES.OWNER, ROLES.ADMIN], 'Only the property owner can delete a meter account.');
      assertAccountOwnership(existingRecord, principal, meterKey, clientIp, store);
      const deleted = await store.deleteAccount(meterKey);
      await store.writeAuditLog('account.meter_deleted', {
        actorId: principal.sub,
        actorRole: principal.role,
        ipAddress: clientIp,
        detail: { meterKeySuffix: meterKey.slice(-4), deleted }
      });
      sendJson(res, 200, { ok: true, deleted, meterKey });
      return true;
    }
  }

  if (method !== 'PATCH' || pathname !== '/api/system/config') return false;

  const body = await readJsonBody(req);
  const s = store.state.system;

  // Owner-only RBAC guard for hardware bindings and primary utility meter identity changes
  if (body.hardwareBindings || typeof body.meterNumber === 'string' || typeof body.discoCode === 'string') {
    requireRole(principal, [ROLES.OWNER, ROLES.ADMIN], 'Owner role required to modify hardware bindings or primary meter configuration.');
  }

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
      await store.addEvent('warn', `${s.discoCode} Grid Outage`, 'Feeder dropped — failover engaged.');
    } else {
      await store.addEvent('ok', `${s.discoCode} Grid Restored`, 'Utility voltage nominal at 231V.');
    }
  }
  if (typeof body.isSurge === 'boolean') s.isSurge = s.powerSetup.hasSolar ? body.isSurge : false;
  if (body.hardwareBindings) {
    const cleanBindings = sanitizeHardwareBindingsPatch(body.hardwareBindings);
    store.state.hardwareBindings = { ...store.state.hardwareBindings, ...cleanBindings };
  }
  await store.save();
  await broadcastTelemetry();
  sendJson(res, 200, { ok: true, system: s, hardwareBindings: store.state.hardwareBindings });
  return true;
}
