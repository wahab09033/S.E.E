import { HttpError, sanitizeIdString, verifyPaystackSignature } from '../security.mjs';
import { sendJson, readJsonBody, readRawBody } from './httpUtils.mjs';

export async function handlePaystackWebhook(req, res, clientIp, ctx) {
  const { store, cfg, enforceRateLimit } = ctx;
  enforceRateLimit(clientIp, 'webhook', 60, 60_000);
  const rawBuf = await readRawBody(req);
  const sigHeader = req.headers['x-paystack-signature'];
  if (!verifyPaystackSignature(rawBuf, sigHeader, cfg.security?.paystackSecretKey || '')) {
    throw new HttpError(401, 'Invalid Paystack webhook signature.');
  }
  const event = JSON.parse(rawBuf.toString('utf8'));
  if (event?.event === 'charge.success' && event?.data?.reference) {
    const ref = sanitizeIdString(String(event.data.reference), 80);
    const amountNgn = Math.round(Number(event.data.amount || 0) / 100);
    if (ref && amountNgn >= 500) {
      store.state.verifiedPayments[ref] = { amountNgn, verifiedAt: new Date().toISOString(), consumed: false };
      await store.save();
    }
  }
  sendJson(res, 200, { ok: true });
}

export async function handleVendingRoute(req, res, pathname, method, clientIp, ctx) {
  const { store, vtpass, cfg, options, enforceRateLimit, broadcastTelemetry } = ctx;

  // POST /api/meters/verify
  if (method === 'POST' && pathname === '/api/meters/verify') {
    enforceRateLimit(clientIp, 'meter-verify', options.meterVerifyLimit || 12, 60_000);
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

  // POST /api/vending/pay
  if (method === 'POST' && pathname === '/api/vending/pay') {
    enforceRateLimit(clientIp, 'vending-pay', 6, 60_000);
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
      const verifiedPay = payRef ? store.state.verifiedPayments[payRef] : null;
      if (!verifiedPay || verifiedPay.consumed || verifiedPay.amountNgn < amountNgn) {
        throw new HttpError(402, 'Verified payment confirmation required before vending electricity units.');
      }
      verifiedPay.consumed = true;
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
      dateLabel: 'Just now',
      discoCode: receipt.discoCode,
      meterNo: receipt.meterNumber,
      amountNgn: receipt.amountNgn,
      kwh: receipt.kwhCredited,
      method: String(body.method || 'Bank Transfer').slice(0, 32),
      token: receipt.token,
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
    await broadcastTelemetry();
    sendJson(res, 200, { ok: true, ...payload });
    return true;
  }

  return false;
}
