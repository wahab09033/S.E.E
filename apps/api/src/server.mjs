import http from 'node:http';
import path from 'node:path';
import { getConfig, API_ROOT, MONOREPO_ROOT } from './config.mjs';
import { StateStore } from './store/stateStore.mjs';
import { TuyaAdapter } from './adapters/tuya.mjs';
import { SolarmanAdapter } from './adapters/solarman.mjs';
import { VtpassAdapter } from './adapters/vtpass.mjs';
import {
  HttpError,
  SessionManager,
  RateLimiter,
  getClientIp,
  verifySameOrigin
} from './security.mjs';
import { sendJson } from './routes/httpUtils.mjs';
import { handleTelemetryRoute } from './routes/telemetry.mjs';
import { handleDevicesRoute } from './routes/devices.mjs';
import { handleClimateRoute } from './routes/climate.mjs';
import { handleSystemRoute } from './routes/system.mjs';
import { handleVendingRoute, handlePaystackWebhook } from './routes/vending.mjs';
import { handleStaticRoute } from './routes/static.mjs';

export function createSeeServer(options = {}) {
  const cfg = options.config || getConfig();
  const dbPath = options.dbPath || path.join(API_ROOT, 'data', 'see-db.json');
  const webDir = options.webDir || path.join(MONOREPO_ROOT, 'apps', 'web');
  const packagesDir = options.packagesDir || path.join(MONOREPO_ROOT, 'packages');

  const store = new StateStore(dbPath, cfg);
  const tuya = options.tuya || new TuyaAdapter(cfg.tuya);
  const solarman = options.solarman || new SolarmanAdapter(cfg.solarman);
  const vtpass = options.vtpass || new VtpassAdapter(cfg.vtpass);

  const sessions = new SessionManager(cfg.security?.sessionSecret);
  const rateLimiter = new RateLimiter();
  const sseClients = new Map();

  const getAdapterStatus = () => ({
    tuya: tuya.isLive() ? 'live' : 'simulator',
    solarman: solarman.isLive() ? 'live' : 'simulator',
    vtpass: vtpass.isLive() ? `live (${cfg.vtpass.mode})` : 'simulator'
  });

  async function computeLiveTelemetry() {
    const s = store.state.system;
    const bindings = store.state.hardwareBindings;
    const activeWatts = store.state.devices.reduce((acc, d) => acc + (d.state ? (d.watts || 0) : 0), 0);
    let loadKw = parseFloat((activeWatts / 1000).toFixed(2));
    let solarKw = s.powerSetup.hasSolar ? (s.isSurge ? 3.4 : 1.2) : 0;
    let batterySocPct = s.powerSetup.hasBattery ? s.baseBatteryPct : 0;
    let voltageV = s.isBlackout
      ? (s.powerSetup.hasBattery ? 228.4 : (s.powerSetup.hasGenerator ? 229.0 : 0))
      : parseFloat((230.8 + (Math.random() * 0.8)).toFixed(1));
    let frequencyHz = s.isBlackout
      ? (s.powerSetup.hasBattery ? 49.94 : (s.powerSetup.hasGenerator ? 49.85 : 0))
      : parseFloat((50.01 + (Math.random() * 0.04)).toFixed(2));
    let isBlackout = Boolean(s.isBlackout);
    let gridKw = (isBlackout || solarKw >= loadKw) ? 0 : parseFloat(Math.max(0, loadKw - solarKw).toFixed(2));
    let source = 'simulator';

    if (s.telemetryMode === 'live' && s.powerSetup.hasSolar && solarman.isLive()) {
      try {
        const liveSol = await solarman.getRealTimeTelemetry(bindings.solarmanStationId);
        if (!liveSol.simulated && liveSol.telemetry) {
          solarKw = liveSol.telemetry.solarKw;
          if (liveSol.telemetry.loadKw > 0) loadKw = liveSol.telemetry.loadKw;
          if (typeof liveSol.telemetry.batterySocPct === 'number') batterySocPct = liveSol.telemetry.batterySocPct;
          gridKw = liveSol.telemetry.gridKw;
          source = 'solarman-live';
        }
      } catch (err) {
        console.warn('[Solarman fallback]', err.message);
      }
    }

    if (s.telemetryMode === 'live' && tuya.isLive() && bindings.ctClampDeviceId) {
      try {
        const liveClamp = await tuya.getCtClampTelemetry(bindings.ctClampDeviceId);
        if (!liveClamp.simulated && liveClamp.telemetry) {
          if (typeof liveClamp.telemetry.gridKw === 'number') gridKw = liveClamp.telemetry.gridKw;
          if (typeof liveClamp.telemetry.voltageV === 'number') voltageV = liveClamp.telemetry.voltageV;
          isBlackout = liveClamp.telemetry.isBlackout;
          source = source === 'solarman-live' ? 'solarman+tuya-live' : 'tuya-live';
        }
      } catch (err) {
        console.warn('[Tuya CT clamp fallback]', err.message);
      }
    }

    return {
      timestamp: new Date().toISOString(),
      source,
      telemetryMode: s.telemetryMode,
      loadKw,
      activeWatts,
      solarKw,
      gridKw,
      batterySocPct,
      voltageV,
      frequencyHz,
      isBlackout,
      isSurge: Boolean(s.isSurge && s.powerSetup.hasSolar),
      powerSetup: s.powerSetup,
      meterType: s.meterType,
      meterBalanceNgn: s.meterBalanceNgn,
      tariffRate: s.tariffRate,
      bandASupplyHours: s.bandASupplyHours
    };
  }

  async function broadcastTelemetry() {
    if (sseClients.size === 0) return;
    const frame = await computeLiveTelemetry();
    const chunk = `event: telemetry\ndata: ${JSON.stringify(frame)}\n\n`;
    for (const res of sseClients.keys()) {
      try { res.write(chunk); } catch { sseClients.delete(res); }
    }
  }

  const sseTicker = setInterval(() => { broadcastTelemetry().catch(() => {}); }, 2500);
  sseTicker.unref();

  function enforceRateLimit(ip, bucket, maxReq, windowMs) {
    const chk = rateLimiter.check(`${bucket}:${ip}`, maxReq, windowMs);
    if (!chk.allowed) throw new HttpError(429, 'Too many requests. Please slow down.', { retryAfterSec: chk.retryAfterSec });
  }

  const ctx = {
    store, tuya, solarman, vtpass, cfg, options,
    sseClients, computeLiveTelemetry, broadcastTelemetry, getAdapterStatus, enforceRateLimit
  };

  const server = http.createServer(async (req, res) => {
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const pathname = urlObj.pathname;
    const method = (req.method || 'GET').toUpperCase();
    const clientIp = getClientIp(req);
    const activePort = server.address()?.port || cfg.port;

    try {
      if (method === 'GET' && pathname === '/api/health') {
        enforceRateLimit(clientIp, 'health', 120, 60_000);
        return sendJson(res, 200, {
          ok: true,
          service: 'S.E.E. Monorepo API',
          database: store.getBackendName(),
          adapters: getAdapterStatus(),
          uptimeSec: Math.round(process.uptime())
        });
      }

      if (method === 'POST' && pathname === '/api/webhooks/paystack') {
        await store.ensureLoaded();
        return await handlePaystackWebhook(req, res, clientIp, ctx);
      }

      if (pathname.startsWith('/api/') && method !== 'GET' && method !== 'HEAD') {
        verifySameOrigin(req, activePort);
      }

      if (method === 'POST' && pathname === '/api/auth/session') {
        enforceRateLimit(clientIp, 'auth', 20, 60_000);
        const isHttps = req.headers['x-forwarded-proto'] === 'https';
        const { cookieHeader } = sessions.createSessionCookie('primary', 24 * 60 * 60 * 1000, isHttps);
        return sendJson(res, 200, { ok: true, authenticated: true }, { 'Set-Cookie': cookieHeader });
      }

      if (pathname.startsWith('/api/')) {
        enforceRateLimit(clientIp, 'api-general', 120, 60_000);
        const principal = sessions.authenticateRequest(req, cfg.security?.apiBearerToken || '');
        if (!principal) throw new HttpError(401, 'Authentication required.');
        await store.ensureLoaded();

        if (await handleTelemetryRoute(req, res, pathname, method, clientIp, ctx)) return;
        if (await handleDevicesRoute(req, res, pathname, method, ctx)) return;
        if (await handleClimateRoute(req, res, pathname, method, ctx)) return;
        if (await handleSystemRoute(req, res, pathname, method, ctx)) return;
        if (await handleVendingRoute(req, res, pathname, method, clientIp, ctx)) return;
        return sendJson(res, 404, { ok: false, error: 'API route not found.' });
      }

      if (handleStaticRoute(req, res, pathname, method, { webDir, packagesDir })) return;
      return sendJson(res, 404, { ok: false, error: 'Not found' });
    } catch (err) {
      if (err instanceof HttpError) {
        const headers = err.extra?.retryAfterSec ? { 'Retry-After': String(err.extra.retryAfterSec) } : {};
        return sendJson(res, err.status, { ok: false, error: err.message, ...err.extra }, headers);
      }
      console.error('[S.E.E. Internal Error]', err);
      return sendJson(res, 500, { ok: false, error: 'Internal server error.' });
    }
  });

  server.on('close', () => clearInterval(sseTicker));
  return { server, store, cfg, tuya, solarman, vtpass, sessions };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  const cfg = getConfig();
  const { server, tuya, solarman, vtpass } = createSeeServer({ config: cfg });
  server.listen(cfg.port, cfg.host, () => {
    console.log(`S.E.E. Monorepo running at http://localhost:${cfg.port} (and http://${cfg.host}:${cfg.port})`);
    console.log(`Adapters -> Tuya: ${tuya.isLive() ? 'LIVE' : 'SIMULATOR'} | Solarman: ${solarman.isLive() ? 'LIVE' : 'SIMULATOR'} | VTPass: ${vtpass.isLive() ? `LIVE (${cfg.vtpass.mode})` : 'SIMULATOR'}`);
  });
  // Also bind IPv6 loopback (::1) so Windows browsers resolving localhost -> ::1 connect immediately
  if (cfg.host === '127.0.0.1' || cfg.host === 'localhost') {
    const ipv6Server = http.createServer((req, res) => server.emit('request', req, res));
    ipv6Server.on('error', () => {});
    ipv6Server.listen({ port: cfg.port, host: '::1', ipv6Only: true });
  }
}
