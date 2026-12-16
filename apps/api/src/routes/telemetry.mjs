import { HttpError, applySecurityHeaders } from '../security.mjs';
import { sendJson } from './httpUtils.mjs';

export async function handleTelemetryRoute(req, res, pathname, method, clientIp, ctx) {
  const { store, cfg, sseClients, computeLiveTelemetry, getAdapterStatus } = ctx;

  if (method === 'GET' && pathname === '/api/state') {
    const telemetry = await computeLiveTelemetry();
    const {
      verifiedPayments,
      idempotencyLedger,
      users,
      sessions,
      accounts,
      auditLogs,
      ...safeState
    } = store.state;
    sendJson(res, 200, { ok: true, adapters: getAdapterStatus(), state: safeState, telemetry });
    return true;
  }

  if (method === 'GET' && pathname === '/api/telemetry/stream') {
    const maxTotal = cfg.security?.maxSseClientsTotal || 20;
    const maxPerIp = cfg.security?.maxSseClientsPerIp || 3;
    let ipCount = 0;
    for (const ip of sseClients.values()) {
      if (ip === clientIp) ipCount++;
    }
    if (sseClients.size >= maxTotal || ipCount >= maxPerIp) {
      throw new HttpError(429, 'Too many concurrent telemetry streams.');
    }
    applySecurityHeaders(res, false);
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive'
    });
    const first = await computeLiveTelemetry();
    res.write(`event: telemetry\ndata: ${JSON.stringify(first)}\n\n`);
    if (process.env.VERCEL) {
      res.end();
      return true;
    }
    sseClients.set(res, clientIp);
    req.on('close', () => sseClients.delete(res));
    return true;
  }

  return false;
}
