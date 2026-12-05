import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createSeeServer } from '../src/server.mjs';
import { getConfig } from '../src/config.mjs';

function makeTempDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'see-monorepo-sec-'));
  return path.join(dir, 'see-db.json');
}

async function startSecServer(overrides = {}) {
  const cfg = getConfig();
  cfg.security.paystackSecretKey = overrides.paystackSecretKey ?? 'sk_test_see_monorepo_hmac_key';
  cfg.security.compressorCooldownSec = overrides.compressorCooldownSec ?? 180;
  const { server } = createSeeServer({
    config: cfg,
    dbPath: makeTempDb(),
    meterVerifyLimit: overrides.meterVerifyLimit || 3,
    ...overrides
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  return {
    base,
    stop: async () => {
      server.closeAllConnections?.();
      await new Promise(resolve => server.close(resolve));
    }
  };
}

async function getCookie(base) {
  const res = await fetch(`${base}/api/auth/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: '{}'
  });
  await res.json();
  return (res.headers.get('set-cookie') || '').split(';')[0];
}

test('Blocks unauthenticated API access, cross-origin CSRF, path traversal & prototype pollution', async () => {
  const { base, stop } = await startSecServer();
  try {
    // 1. Unauthenticated 401 checks
    for (const [method, url] of [
      ['GET', '/api/state'],
      ['POST', '/api/devices/dev-9/toggle'],
      ['PATCH', '/api/system/config'],
      ['POST', '/api/vending/pay']
    ]) {
      const r = await fetch(`${base}${url}`, {
        method,
        headers: { 'Content-Type': 'application/json', Origin: base },
        body: method === 'GET' ? undefined : '{}'
      });
      assert.equal(r.status, 401, `${method} ${url} must require auth`);
      await r.text();
    }

    const cookie = await getCookie(base);

    // 2. Cross-origin CSRF blocked with 403
    const csrfRes = await fetch(`${base}/api/devices/dev-9/toggle`, {
      method: 'POST',
      headers: {
        Cookie: cookie,
        Origin: 'https://evil-attacker.example',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ state: false })
    });
    assert.equal(csrfRes.status, 403);
    await csrfRes.text();

    // 3. Security headers present on HTML shell
    const headRes = await fetch(`${base}/`, { method: 'HEAD' });
    assert.equal(headRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(headRes.headers.get('x-frame-options'), 'DENY');
    assert.ok(headRes.headers.get('content-security-policy'));

    // 4. Path traversal / dotfile access blocked
    for (const badPath of ['/%2e%2e/.env', '/packages/%2e%2e/.env', '/.env']) {
      const travRes = await fetch(`${base}${badPath}`);
      assert.ok(travRes.status === 403 || travRes.status === 404, `Blocked ${badPath}`);
      await travRes.text();
    }

    // 5. Prototype pollution blocked
    const protoRes = await fetch(`${base}/api/system/config`, {
      method: 'PATCH',
      headers: { Cookie: cookie, Origin: base, 'Content-Type': 'application/json' },
      body: '{"hardwareBindings":{"__proto__":{"polluted":true}}}'
    });
    assert.equal(protoRes.status, 400);
    await protoRes.text();
    assert.equal(({}).polluted, undefined);
  } finally {
    await stop();
  }
});

test('Hardware safety: essential circuit lockout (409) & 180s AC compressor anti-short-cycle (429)', async () => {
  const { base, stop } = await startSecServer();
  try {
    const cookie = await getCookie(base);
    const headers = { Cookie: cookie, Origin: base, 'Content-Type': 'application/json' };

    // Essential fridge (dev-5) refuses blind turn-off
    const lockRes = await fetch(`${base}/api/devices/dev-5/toggle`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ state: false })
    });
    assert.equal(lockRes.status, 409);
    const lockBody = await lockRes.json();
    assert.equal(lockBody.requiresConfirmEssential, true);

    // Explicit confirmEssential: true succeeds
    const okRes = await fetch(`${base}/api/devices/dev-5/toggle`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ state: false, confirmEssential: true })
    });
    assert.equal(okRes.status, 200);
    await okRes.json();

    // Inductive AC (dev-1) first toggle succeeds, immediate second toggle blocked with 429
    const firstAc = await fetch(`${base}/api/devices/dev-1/toggle`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ state: false })
    });
    assert.equal(firstAc.status, 200);
    await firstAc.json();

    const rapidAc = await fetch(`${base}/api/devices/dev-1/toggle`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ state: true })
    });
    assert.equal(rapidAc.status, 429);
    const rapidBody = await rapidResJson(rapidAc);
    assert.equal(rapidBody.protection, 'anti-short-cycle');
  } finally {
    await stop();
  }
});

async function rapidResJson(res) {
  return res.json();
}

test('Financial controls: Paystack HMAC-SHA512 gate, idempotency replay & meter verify rate limit', async () => {
  const secret = 'sk_test_see_monorepo_hmac_key';
  const { base, stop } = await startSecServer({ paystackSecretKey: secret, meterVerifyLimit: 2 });
  try {
    const cookie = await getCookie(base);
    const headers = { Cookie: cookie, Origin: base, 'Content-Type': 'application/json' };

    // 1. Unpaid vending attempt blocked with 402
    const unpaid = await fetch(`${base}/api/vending/pay`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ amountNgn: 10000, paymentReference: 'REF_UNPAID' })
    });
    assert.equal(unpaid.status, 402);
    await unpaid.text();

    // 2. Forged Paystack webhook signature rejected with 401
    const payloadStr = JSON.stringify({
      event: 'charge.success',
      data: { reference: 'PSK_VALID_001', amount: 1000000 } // ₦10,000 in kobo
    });
    const badHook = await fetch(`${base}/api/webhooks/paystack`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-paystack-signature': 'deadbeef' },
      body: payloadStr
    });
    assert.equal(badHook.status, 401);
    await badHook.text();

    // 3. Valid HMAC-SHA512 webhook verifies payment
    const validSig = crypto.createHmac('sha512', secret).update(payloadStr).digest('hex');
    const okHook = await fetch(`${base}/api/webhooks/paystack`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-paystack-signature': validSig },
      body: payloadStr
    });
    assert.equal(okHook.status, 200);
    await okHook.json();

    // 4. First vending call succeeds and credits balance
    const vend1 = await fetch(`${base}/api/vending/pay`, {
      method: 'POST',
      headers: { ...headers, 'Idempotency-Key': 'idem-sec-1' },
      body: JSON.stringify({ amountNgn: 10000, paymentReference: 'PSK_VALID_001' })
    });
    assert.equal(vend1.status, 200);
    const v1 = await vend1.json();

    // 5. Same Idempotency-Key returns cached replay without double-crediting
    const vendReplay = await fetch(`${base}/api/vending/pay`, {
      method: 'POST',
      headers: { ...headers, 'Idempotency-Key': 'idem-sec-1' },
      body: JSON.stringify({ amountNgn: 10000, paymentReference: 'PSK_VALID_001' })
    });
    assert.equal(vendReplay.status, 200);
    const vr = await vendReplay.json();
    assert.equal(vr.idempotentReplay, true);
    assert.equal(vr.meterBalanceNgn, v1.meterBalanceNgn);

    // 6. Reusing consumed paymentReference with a new Idempotency-Key fails 402
    const reuse = await fetch(`${base}/api/vending/pay`, {
      method: 'POST',
      headers: { ...headers, 'Idempotency-Key': 'idem-sec-2' },
      body: JSON.stringify({ amountNgn: 10000, paymentReference: 'PSK_VALID_001' })
    });
    assert.equal(reuse.status, 402);
    await reuse.text();

    // 7. Meter verification rate limit triggers 429 after limit (2)
    for (let i = 0; i < 2; i++) {
      const r = await fetch(`${base}/api/meters/verify`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ discoCode: 'IKEDC', meterNumber: '01428920412', meterType: 'prepaid' })
      });
      assert.equal(r.status, 200);
      await r.json();
    }
    const limited = await fetch(`${base}/api/meters/verify`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ discoCode: 'IKEDC', meterNumber: '01428920412', meterType: 'prepaid' })
    });
    assert.equal(limited.status, 429);
    await limited.text();
  } finally {
    await stop();
  }
});
