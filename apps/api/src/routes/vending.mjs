import crypto from 'node:crypto';
import { HttpError, ROLES, sanitizeIdString, verifyPaystackSignature, emitSecurityLog } from '../security.mjs';
import { sendJson, readJsonBody, readRawBody } from './httpUtils.mjs';
import { getSupportedDiscos } from '../adapters/vtpass.mjs';

async function verifyPaystackReferenceWithApi(reference, secretKey, fetchImpl = globalThis.fetch) {
  const res = await fetchImpl(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    method: 'GET',
    signal: AbortSignal.timeout(12000),
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json'
    }
  });
  const data = await res.json();
  if (!res.ok || !data?.status || data?.data?.status !== 'success') {
    throw new HttpError(402, data?.message || 'Paystack payment not confirmed yet.');
  }
  return {
    reference: sanitizeIdString(String(data.data.reference || reference), 80),
    amountNgn: Math.round(Number(data.data.amount || 0) / 100),
    channel: String(data.data.channel || 'paystack').slice(0, 32),
    customerEmail: String(data.data.customer?.email || '').slice(0, 120)
  };
}

export async function handlePaystackWebhook(req, res, clientIp, ctx) {
  const { store, cfg, enforceRateLimit } = ctx;
  await enforceRateLimit(clientIp, 'webhook', 60, 60_000, false);
  const rawBuf = await readRawBody(req);
  const sigHeader = req.headers['x-paystack-signature'];
  if (!verifyPaystackSignature(rawBuf, sigHeader, cfg.security?.paystackSecretKey || '')) {
    emitSecurityLog('paystack.webhook_invalid_sig', { ip: clientIp });
    throw new HttpError(401, 'Invalid Paystack webhook signature.');
  }
  let event;
  try {
    event = JSON.parse(rawBuf.toString('utf8'));
  } catch {
    throw new HttpError(400, 'Malformed Paystack webhook JSON.');
  }
  if (event?.event === 'charge.success' && event?.data?.reference) {
    const ref = sanitizeIdString(String(event.data.reference), 80);
    const amountNgn = Math.round(Number(event.data.amount || 0) / 100);
    if (ref && amountNgn >= 500) {
      if (!store.state.verifiedPayments[ref]) {
        store.state.verifiedPayments[ref] = { amountNgn, verifiedAt: new Date().toISOString(), consumed: false };
        await store.save();
        await store.writeAuditLog('paystack.webhook_verified', {
          actorId: 'paystack-webhook',
          actorRole: 'system',
          ipAddress: clientIp,
          detail: { reference: ref, amountNgn }
        });
      }
    }
  }
  sendJson(res, 200, { ok: true });
}

export async function handleVendingRoute(req, res, pathname, method, clientIp, ctx) {
  const { store, vtpass, cfg, options, enforceRateLimit, broadcastTelemetry, principal, urlObj } = ctx;
  const fetchImpl = options.fetchImpl || globalThis.fetch;

  // GET /api/vending/config — safe public Phase 1 status (never exposes secrets)
  if (method === 'GET' && pathname === '/api/vending/config') {
    const paystackSecret = Boolean(cfg.security?.paystackSecretKey);
    const paystackPublicKey = cfg.security?.paystackPublicKey || '';
    sendJson(res, 200, {
      ok: true,
      vtpassLive: vtpass.isLive(),
      vtpassMode: vtpass.getMode(),
      paystackEnabled: paystackSecret && Boolean(paystackPublicKey),
      paystackPublicKey: paystackSecret ? paystackPublicKey : '',
      requirePaymentProof: vtpass.isLive() || paystackSecret,
      supportedDiscos: getSupportedDiscos()
    });
    return true;
  }

  // GET /api/vending/history — paginated vending ledger (?page=1&limit=10&disco=IKEDC), scoped per user
  if (method === 'GET' && pathname === '/api/vending/history') {
    const params = urlObj?.searchParams || new URLSearchParams();
    const page = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);
    const limit = Math.max(1, Math.min(50, parseInt(params.get('limit') || '10', 10) || 10));
    const discoFilter = sanitizeIdString(String(params.get('disco') || '').toUpperCase(), 16);
    const all = Array.isArray(store.state.vendingHistory) ? store.state.vendingHistory : [];
    const scoped = principal?.role === ROLES.ADMIN
      ? all
      : all.filter(tx => {
          if (tx.ownerUserId) return tx.ownerUserId === principal?.sub;
          return Boolean(principal?.isDemo);
        });
    const filtered = discoFilter ? scoped.filter(tx => String(tx.discoCode || '').toUpperCase() === discoFilter) : scoped;
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * limit;
    const items = filtered.slice(start, start + limit);
    sendJson(res, 200, {
      ok: true,
      items,
      pagination: {
        page: safePage,
        limit,
        total,
        totalPages,
        hasNext: safePage < totalPages,
        hasPrev: safePage > 1
      }
    });
    return true;
  }

  // POST /api/meters/verify
  if (method === 'POST' && pathname === '/api/meters/verify') {
    await enforceRateLimit(clientIp, 'meter-verify', options.meterVerifyLimit || 20, 60_000, true);
    const body = await readJsonBody(req);
    try {
      const verified = await vtpass.verifyMeter({
        discoCode: sanitizeIdString(String(body.discoCode || 'IKEDC'), 16) || 'IKEDC',
        meterNumber: String(body.meterNumber || ''),
        meterType: body.meterType === 'postpaid' ? 'postpaid' : 'prepaid'
      });
      sendJson(res, 200, { ok: true, verification: verified });
      return true;
    } catch (err) {
      throw new HttpError(400, err.message || 'Meter verification failed.');
    }
  }

  // POST /api/vending/paystack/initialize — initializes a real Paystack checkout transaction
  if (method === 'POST' && pathname === '/api/vending/paystack/initialize') {
    await enforceRateLimit(clientIp, 'paystack-init', 10, 60_000, true);
    const secret = cfg.security?.paystackSecretKey || '';
    if (!secret) {
      throw new HttpError(503, 'Paystack checkout is not configured on this server yet.');
    }
    if (vtpass.getMode() === 'sandbox' && secret.startsWith('sk_live_')) {
      throw new HttpError(409, 'Safety lock: Live Paystack keys are blocked while VTpass is in sandbox mode. Use Paystack Test keys (pk_test_ / sk_test_) for sandbox testing.');
    }
    const body = await readJsonBody(req);
    const amountNgn = Math.round(Number(body.amountNgn) || 0);
    if (amountNgn < 500 || amountNgn > 500_000) {
      throw new HttpError(400, 'Amount must be between ₦500 and ₦500,000.');
    }
    const emailRaw = String(body.email || 'customer@myseehub.app').trim().slice(0, 120);
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw) ? emailRaw : 'customer@myseehub.app';
    const reference = `SEE_PS_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    const psRes = await fetchImpl('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      signal: AbortSignal.timeout(12000),
      headers: {
        Authorization: `Bearer ${secret}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email,
        amount: amountNgn * 100,
        currency: 'NGN',
        reference,
        metadata: {
          discoCode: sanitizeIdString(String(body.discoCode || 'IKEDC'), 16),
          meterNumber: String(body.meterNumber || '').replace(/\D/g, '').slice(0, 13),
          meterType: body.meterType === 'postpaid' ? 'postpaid' : 'prepaid'
        }
      })
    });
    const psData = await psRes.json();
    if (!psRes.ok || !psData?.status || !psData?.data?.reference) {
      throw new HttpError(502, psData?.message || 'Unable to initialize Paystack checkout.');
    }
    sendJson(res, 200, {
      ok: true,
      reference: psData.data.reference,
      accessCode: psData.data.access_code,
      authorizationUrl: psData.data.authorization_url,
      publicKey: cfg.security?.paystackPublicKey || ''
    });
    return true;
  }

  // POST /api/vending/paystack/verify — server-side verification against Paystack API
  if (method === 'POST' && pathname === '/api/vending/paystack/verify') {
    await enforceRateLimit(clientIp, 'paystack-verify', 15, 60_000, true);
    const secret = cfg.security?.paystackSecretKey || '';
    if (!secret) {
      throw new HttpError(503, 'Paystack verification is not configured on this server yet.');
    }
    const body = await readJsonBody(req);
    const ref = sanitizeIdString(String(body.reference || ''), 80);
    if (!ref) throw new HttpError(400, 'Payment reference is required.');

    const verified = await verifyPaystackReferenceWithApi(ref, secret, fetchImpl);
    if (!store.state.verifiedPayments[verified.reference]) {
      store.state.verifiedPayments[verified.reference] = {
        amountNgn: verified.amountNgn,
        channel: verified.channel,
        ownerUserId: principal?.sub || '',
        verifiedAt: new Date().toISOString(),
        consumed: false
      };
      await store.save();
    }
    await store.writeAuditLog('paystack.payment_verified', {
      actorId: principal?.sub || '',
      actorRole: principal?.role || '',
      ipAddress: clientIp,
      detail: { reference: verified.reference, amountNgn: verified.amountNgn, channel: verified.channel }
    });
    sendJson(res, 200, {
      ok: true,
      verified: true,
      reference: verified.reference,
      amountNgn: verified.amountNgn,
      channel: verified.channel
    });
    return true;
  }

  // POST /api/vending/requery — fetch delayed 20-digit STS token by request_id
  if (method === 'POST' && pathname === '/api/vending/requery') {
    await enforceRateLimit(clientIp, 'vending-requery', 15, 60_000, true);
    const body = await readJsonBody(req);
    const requestId = sanitizeIdString(String(body.requestId || ''), 80);
    if (!requestId) throw new HttpError(400, 'Transaction requestId is required.');
    const result = await vtpass.requeryTransaction(requestId);
    sendJson(res, 200, { ok: true, result });
    return true;
  }

  // POST /api/vending/pay
  if (method === 'POST' && pathname === '/api/vending/pay') {
    await enforceRateLimit(clientIp, 'vending-pay', 6, 60_000, true);
    const body = await readJsonBody(req);

    const rawIdem = req.headers['idempotency-key'] || body.idempotencyKey || '';
    const idemKey = rawIdem ? sanitizeIdString(String(rawIdem), 80) : '';
    if (idemKey && Object.prototype.hasOwnProperty.call(store.state.idempotencyLedger, idemKey)) {
      sendJson(res, 200, { ok: true, idempotentReplay: true, ...store.state.idempotencyLedger[idemKey] });
      return true;
    }

    const amountNgn = Math.round(Number(body.amountNgn) || 0);
    if (amountNgn < 500 || amountNgn > 500_000) {
      throw new HttpError(400, 'Amount must be between ₦500 and ₦500,000.');
    }

    const requirePaymentProof = vtpass.isLive() || Boolean(cfg.security?.paystackSecretKey);
    if (requirePaymentProof) {
      const payRef = sanitizeIdString(String(body.paymentReference || ''), 80);
      if (!payRef) {
        throw new HttpError(402, 'Verified payment confirmation required before vending electricity units.');
      }
      let verifiedPay = store.state.verifiedPayments[payRef];
      // If webhook hasn't arrived yet but Paystack secret is configured, verify directly with Paystack API!
      if (!verifiedPay && cfg.security?.paystackSecretKey) {
        const direct = await verifyPaystackReferenceWithApi(payRef, cfg.security.paystackSecretKey, fetchImpl);
        verifiedPay = {
          amountNgn: direct.amountNgn,
          channel: direct.channel,
          ownerUserId: principal?.sub || '',
          verifiedAt: new Date().toISOString(),
          consumed: false
        };
        store.state.verifiedPayments[payRef] = verifiedPay;
      }
      if (verifiedPay?.ownerUserId && principal?.role !== ROLES.ADMIN && verifiedPay.ownerUserId !== principal?.sub) {
        throw new HttpError(403, 'Payment reference belongs to another account.');
      }
      if (!verifiedPay || verifiedPay.consumed || verifiedPay.amountNgn < amountNgn) {
        throw new HttpError(402, 'Verified payment confirmation required before vending electricity units.');
      }
      verifiedPay.consumed = true;
      await store.save();
    }

    const receipt = await vtpass.vendElectricity({
      discoCode: sanitizeIdString(String(body.discoCode || store.state.system.discoCode), 16),
      meterNumber: String(body.meterNumber || store.state.system.meterNumber),
      meterType: (body.meterType || store.state.system.meterType) === 'postpaid' ? 'postpaid' : 'prepaid',
      amountNgn,
      phone: sanitizeIdString(String(body.phone || '08034128920'), 20),
      tariffRate: store.state.system.tariffRate
    });

    store.state.vendingHistory.unshift({
      id: receipt.txId,
      ownerUserId: principal?.sub || '',
      dateLabel: 'Just now',
      discoCode: receipt.discoCode,
      meterNo: receipt.meterNumber,
      amountNgn: receipt.amountNgn,
      kwh: receipt.kwhCredited,
      method: String(body.method || 'Bank Transfer').slice(0, 32),
      token: receipt.token,
      provider: receipt.provider,
      applied: true
    });
    if (receipt.meterType === 'prepaid') {
      store.state.system.meterBalanceNgn += receipt.amountNgn;
    }
    const payload = { receipt, meterBalanceNgn: store.state.system.meterBalanceNgn };
    if (idemKey) store.state.idempotencyLedger[idemKey] = payload;
    await store.addEvent(
      'ok',
      `${receipt.discoCode} ${receipt.meterType === 'postpaid' ? 'Bill Paid' : 'STS Token Vended'}`,
      `₦${receipt.amountNgn.toLocaleString()} (+${receipt.kwhCredited} kWh) · ${receipt.provider}`
    );
    await store.writeAuditLog('vending.completed', {
      actorId: principal?.sub || '',
      actorRole: principal?.role || '',
      ipAddress: clientIp,
      detail: { txId: receipt.txId, discoCode: receipt.discoCode, amountNgn: receipt.amountNgn, simulated: receipt.simulated }
    });
    await broadcastTelemetry();
    sendJson(res, 200, { ok: true, ...payload });
    return true;
  }

  return false;
}
