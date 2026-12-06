import { sendJson, readJsonBody } from './httpUtils.mjs';

export async function handleClimateRoute(req, res, pathname, method, ctx) {
  if (method !== 'POST' || pathname !== '/api/climate/control') return false;

  const { store, tuya, broadcastTelemetry } = ctx;
  const body = await readJsonBody(req);
  const c = store.state.climate;
  if (typeof body.power === 'boolean') c.power = body.power;
  if (typeof body.temp === 'number' && Number.isFinite(body.temp)) {
    c.temp = Math.max(16, Math.min(30, Math.round(body.temp)));
  }
  if (['cool', 'eco', 'dry', 'fan'].includes(body.mode)) c.mode = body.mode;
  if (['auto', 'low', 'med', 'high'].includes(body.fan)) c.fan = body.fan;
  if (c.mode === 'eco' && typeof body.temp !== 'number') c.temp = 26;

  const dev1 = store.state.devices.find(d => d.id === 'dev-1');
  if (dev1) {
    dev1.state = c.power;
    dev1.controlVal = c.temp;
    let w = Math.max(350, Math.round(920 + ((24 - c.temp) * 65)));
    if (c.mode === 'fan') w = 120;
    else if (c.mode === 'dry') w = Math.round(w * 0.72);
    dev1.watts = w;
  }

  const irRes = await tuya.sendAcIrCommand({
    irBlasterId: store.state.hardwareBindings.irBlasterId,
    remoteId: store.state.hardwareBindings.acRemoteId,
    power: c.power,
    mode: c.mode,
    temp: c.temp,
    fan: c.fan
  });
  await store.save();
  await broadcastTelemetry();
  sendJson(res, 200, { ok: true, climate: c, watts: dev1 ? (c.power ? dev1.watts : 0) : 0, hardware: irRes });
  return true;
}
