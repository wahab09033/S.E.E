import { HttpError, ROLES, requireRole, sanitizeIdString } from '../security.mjs';
import { sendJson, readJsonBody } from './httpUtils.mjs';

const INDUCTIVE_CATEGORIES = new Set(['climate', 'pump']);

export async function handleDevicesRoute(req, res, pathname, method, ctx) {
  const { store, tuya, cfg, broadcastTelemetry, principal } = ctx;

  // POST /api/devices/:id/toggle
  const toggleMatch = pathname.match(/^\/api\/devices\/([^/]+)\/toggle$/);
  if (method === 'POST' && toggleMatch) {
    const devId = sanitizeIdString(decodeURIComponent(toggleMatch[1]), 40);
    const body = await readJsonBody(req);
    const dev = store.state.devices.find(d => d.id === devId);
    if (!dev) throw new HttpError(404, 'Device not found.');

    const targetState = typeof body.state === 'boolean' ? body.state : !dev.state;

    if (dev.priority === 'essential' && targetState === false && body.confirmEssential !== true) {
      throw new HttpError(409, `${dev.name} is an essential circuit. Pass confirmEssential: true to override.`, {
        requiresConfirmEssential: true
      });
    }

    const cooldownMs = Math.max(0, (cfg.security?.compressorCooldownSec ?? 180) * 1000);
    const lastSwitched = store.state.lastSwitchTimestamps[devId] || 0;
    if (INDUCTIVE_CATEGORIES.has(dev.cat) && targetState !== dev.state && body.overrideCooldown !== true) {
      const elapsed = Date.now() - lastSwitched;
      if (lastSwitched > 0 && elapsed < cooldownMs) {
        const retryAfterSec = Math.ceil((cooldownMs - elapsed) / 1000);
        throw new HttpError(429, `Compressor protection active for ${dev.name}. Wait ${retryAfterSec}s before cycling again.`, {
          retryAfterSec,
          protection: 'anti-short-cycle'
        });
      }
    }

    const binding = Object.prototype.hasOwnProperty.call(store.state.hardwareBindings.deviceMap, devId)
      ? store.state.hardwareBindings.deviceMap[devId]
      : null;
    const hwResult = await tuya.setDeviceSwitch(binding?.tuyaDeviceId, targetState, binding?.switchCode || 'switch_1');

    dev.state = targetState;
    store.state.lastSwitchTimestamps[devId] = Date.now();
    await store.addEvent(
      targetState ? 'neutral' : 'ok',
      `${dev.name} turned ${targetState ? 'ON' : 'OFF'}`,
      hwResult.simulated ? 'Executed via S.E.E. Simulator.' : `Physical Tuya switch (${binding.tuyaDeviceId}) confirmed.`
    );
    await broadcastTelemetry();
    sendJson(res, 200, { ok: true, device: dev, hardware: hwResult });
    return true;
  }

  // POST /api/devices/:id/bind — Owner-only RBAC
  const bindMatch = pathname.match(/^\/api\/devices\/([^/]+)\/bind$/);
  if (method === 'POST' && bindMatch) {
    requireRole(principal, [ROLES.OWNER, ROLES.ADMIN], 'Owner role required to bind physical smart breakers.');
    const devId = sanitizeIdString(decodeURIComponent(bindMatch[1]), 40);
    const body = await readJsonBody(req);
    const dev = store.state.devices.find(d => d.id === devId);
    if (!dev) throw new HttpError(404, 'Device not found.');

    const tuyaId = sanitizeIdString(String(body.tuyaDeviceId || ''), 64);
    const switchCode = sanitizeIdString(String(body.switchCode || 'switch_1'), 32) || 'switch_1';
    store.state.hardwareBindings.deviceMap[devId] = { tuyaDeviceId: tuyaId, switchCode };
    await store.save();
    sendJson(res, 200, { ok: true, devId, binding: store.state.hardwareBindings.deviceMap[devId] });
    return true;
  }

  return false;
}
