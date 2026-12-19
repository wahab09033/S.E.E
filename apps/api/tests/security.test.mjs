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

test('NIST SP 800-63B Auth, Brute-Force Lockout, Session Revocation, IDOR, RBAC & Account Deletion', async () => {
  const { encryptAtRest, decryptAtRest, hashSecret, verifySecret } = await import('../src/security.mjs');

  // 1. Verify AES-256-GCM field encryption round-trip and tamper rejection
  const secretKey = 'unit-test-encryption-secret-key';
  const enc = encryptAtRest('sensitive-meter-token-1234', secretKey);
  assert.ok(enc.startsWith('enc:v1:'));
  assert.equal(decryptAtRest(enc, secretKey), 'sensitive-meter-token-1234');
  assert.equal(decryptAtRest(enc + 'tampered', secretKey), '');

  // 2. Verify scrypt salted hashing produces unique salts & validates cleanly
  const h1 = hashSecret('StrongPassphrase!2026');
  const h2 = hashSecret('StrongPassphrase!2026');
  assert.notEqual(h1, h2);
  assert.equal(verifySecret('StrongPassphrase!2026', h1), true);
  assert.equal(verifySecret('WrongPassphrase!2026', h1), false);

  const { base, stop } = await startSecServer();
  try {
    // 3. Weak password blocked (NIST SP 800-63B)
    const weakRes = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: base },
      body: JSON.stringify({ email: 'weak@example.com', password: 'password123', role: 'owner' })
    });
    assert.equal(weakRes.status, 400);
    await weakRes.text();

    // 4. Register Owner A & create private meter account
    const regOwner = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: base },
      body: JSON.stringify({
        email: 'owner.a@example.com',
        password: 'SolarGrid#2026Owner',
        fullName: 'Owner A',
        role: 'owner',
        ownerPin: '4829'
      })
    });
    assert.equal(regOwner.status, 201);
    const ownerCookie = (regOwner.headers.get('set-cookie') || '').split(';')[0];
    const ownerHeaders = { 'Content-Type': 'application/json', Cookie: ownerCookie, Origin: base };
    const regOwnerJson = await regOwner.json();
    assert.equal(regOwnerJson.user.role, 'owner');
    assert.equal(regOwnerJson.user.hasOwnerPin, true);
    assert.equal('passwordHash' in regOwnerJson.user, false);

    // Owner A saves private meter 45019283746
    const putMeter = await fetch(`${base}/api/accounts/45019283746`, {
      method: 'PUT',
      headers: ownerHeaders,
      body: JSON.stringify({
        linkedMeterNumber: '4501 9283 746',
        linkedDisCoCode: 'EKEDC',
        currentMeterBal: 18500
      })
    });
    assert.equal(putMeter.status, 200);
    await putMeter.json();

    // Owner A verifies Owner PIN (wrong -> 403, right -> 200)
    const badPin = await fetch(`${base}/api/auth/owner-pin`, {
      method: 'POST',
      headers: ownerHeaders,
      body: JSON.stringify({ action: 'verify', pin: '0000' })
    });
    assert.equal(badPin.status, 403);
    await badPin.text();

    const goodPin = await fetch(`${base}/api/auth/owner-pin`, {
      method: 'POST',
      headers: ownerHeaders,
      body: JSON.stringify({ action: 'verify', pin: '4829' })
    });
    assert.equal(goodPin.status, 200);
    await goodPin.json();

    // 5. Register Tenant B -> IDOR & RBAC checks!
    const regTenant = await fetch(`${base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: base },
      body: JSON.stringify({
        email: 'tenant.b@example.com',
        password: 'TenantPower#2026!',
        fullName: 'Tenant B',
        role: 'tenant'
      })
    });
    assert.equal(regTenant.status, 201);
    const tenantCookie = (regTenant.headers.get('set-cookie') || '').split(';')[0];
    const tenantHeaders = { 'Content-Type': 'application/json', Cookie: tenantCookie, Origin: base };
    await regTenant.json();

    // IDOR: Tenant B cannot read, overwrite, or delete Owner A's meter 45019283746
    const idorGet = await fetch(`${base}/api/accounts/45019283746`, { headers: { Cookie: tenantCookie } });
    assert.equal(idorGet.status, 403);
    await idorGet.text();

    const idorPut = await fetch(`${base}/api/accounts/45019283746`, {
      method: 'PUT',
      headers: tenantHeaders,
      body: JSON.stringify({ currentMeterBal: 999999 })
    });
    assert.equal(idorPut.status, 403);
    await idorPut.text();

    const idorDel = await fetch(`${base}/api/accounts/45019283746`, {
      method: 'DELETE',
      headers: tenantHeaders
    });
    assert.equal(idorDel.status, 403);
    await idorDel.text();

    // RBAC: Tenant B cannot bind hardware or change hardwareBindings in system config
    const rbacBind = await fetch(`${base}/api/devices/dev-9/bind`, {
      method: 'POST',
      headers: tenantHeaders,
      body: JSON.stringify({ tuyaDeviceId: 'bf123456' })
    });
    assert.equal(rbacBind.status, 403);
    await rbacBind.text();

    const rbacCfg = await fetch(`${base}/api/system/config`, {
      method: 'PATCH',
      headers: tenantHeaders,
      body: JSON.stringify({ hardwareBindings: { ctClampDeviceId: 'bf999999' } })
    });
    assert.equal(rbacCfg.status, 403);
    await rbacCfg.text();

    // Tenant B CAN toggle normal daily appliance (dev-9)
    const tenantToggle = await fetch(`${base}/api/devices/dev-9/toggle`, {
      method: 'POST',
      headers: tenantHeaders,
      body: JSON.stringify({ state: false })
    });
    assert.equal(tenantToggle.status, 200);
    await tenantToggle.json();

    // 6. Session revocation: Tenant B logs out -> replaying cookie returns 401
    const logoutRes = await fetch(`${base}/api/auth/logout`, {
      method: 'POST',
      headers: tenantHeaders,
      body: '{}'
    });
    assert.equal(logoutRes.status, 200);
    await logoutRes.json();

    const replayed = await fetch(`${base}/api/auth/me`, { headers: { Cookie: tenantCookie } });
    assert.equal(replayed.status, 401);
    await replayed.text();

    // 7. Brute-force account lockout after 5 wrong login attempts (423 Locked)
    for (let i = 0; i < 4; i++) {
      const fail = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: base },
        body: JSON.stringify({ email: 'tenant.b@example.com', password: 'WrongPassword!99' })
      });
      assert.equal(fail.status, 401);
      await fail.text();
    }
    const locked = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: base },
      body: JSON.stringify({ email: 'tenant.b@example.com', password: 'WrongPassword!99' })
    });
    assert.equal(locked.status, 423);
    await locked.text();

    // 8. Paginated vending history + CORS preflight + Legal & SEO routes
    const histRes = await fetch(`${base}/api/vending/history?page=1&limit=1`, { headers: { Cookie: ownerCookie } });
    assert.equal(histRes.status, 200);
    const hist = await histRes.json();
    assert.equal(hist.pagination.page, 1);
    assert.equal(hist.pagination.limit, 1);
    assert.ok(Array.isArray(hist.items));

    const preflight = await fetch(`${base}/api/state`, {
      method: 'OPTIONS',
      headers: { Origin: base }
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), base);

    for (const legalPath of ['/privacy', '/terms', '/robots.txt', '/sitemap.xml']) {
      const r = await fetch(`${base}${legalPath}`);
      assert.equal(r.status, 200, `${legalPath} must return 200`);
      await r.text();
    }

    // 9. NDPA Account Deletion requires password confirmation & erases account + meters
    const badDel = await fetch(`${base}/api/auth/account`, {
      method: 'DELETE',
      headers: ownerHeaders,
      body: JSON.stringify({ password: 'WrongPassword!' })
    });
    assert.equal(badDel.status, 403);
    await badDel.text();

    const goodDel = await fetch(`${base}/api/auth/account`, {
      method: 'DELETE',
      headers: ownerHeaders,
      body: JSON.stringify({ password: 'SolarGrid#2026Owner' })
    });
    assert.equal(goodDel.status, 200);
    const delJson = await goodDel.json();
    assert.equal(delJson.deleted, true);
    assert.equal(delJson.deletedAccounts, 1);
  } finally {
    await stop();
  }
});

test('Meter-based Password Auth, 3-Minute Default Session TTL & Hard Server-Side Expiry Re-Auth', async () => {
  // Part A: Verify default production TTL is strictly 3 minutes (180 seconds)
  const prodLike = await startSecServer();
  try {
    const preStatus = await fetch(`${prodLike.base}/api/auth/meter-status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: prodLike.base },
      body: JSON.stringify({ meterNumber: '4501 8293 10483' })
    });
    assert.equal(preStatus.status, 200);
    assert.equal((await preStatus.json()).registered, false);

    const reg = await fetch(`${prodLike.base}/api/auth/meter-register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: prodLike.base },
      body: JSON.stringify({
        meterNumber: '4501 8293 10483',
        discoCode: 'EKEDC',
        fullName: 'Wahab Olaniyi',
        password: 'MyMeterVault#2026'
      })
    });
    assert.equal(reg.status, 201);
    const cookieHeader = reg.headers.get('set-cookie') || '';
    assert.match(cookieHeader, /Max-Age=180/);
    const regJson = await reg.json();
    assert.equal(regJson.sessionTtlSec, 180);
    assert.equal(regJson.user.meterKey, '4501829310483');

    // Duplicate registration blocked (409)
    const dup = await fetch(`${prodLike.base}/api/auth/meter-register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: prodLike.base },
      body: JSON.stringify({ meterNumber: '4501829310483', password: 'AnotherPassword#9' })
    });
    assert.equal(dup.status, 409);
    await dup.text();

    const postStatus = await fetch(`${prodLike.base}/api/auth/meter-status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: prodLike.base },
      body: JSON.stringify({ meterNumber: '4501829310483' })
    });
    assert.equal((await postStatus.json()).registered, true);
  } finally {
    await prodLike.stop();
  }

  // Part B: Verify expired session returns 401 SESSION_EXPIRED until unlocked with password
  const shortTtl = await startSecServer({ sessionTtlMs: 140 });
  try {
    const reg = await fetch(`${shortTtl.base}/api/auth/meter-register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: shortTtl.base },
      body: JSON.stringify({ meterNumber: '01428920412', password: 'TimeoutCheck#2026' })
    });
    assert.equal(reg.status, 201);
    const expiredCookie = (reg.headers.get('set-cookie') || '').split(';')[0];
    await reg.json();

    // Immediately works before expiry
    const okState = await fetch(`${shortTtl.base}/api/state`, { headers: { Cookie: expiredCookie } });
    assert.equal(okState.status, 200);
    await okState.json();

    // Wait past 140ms TTL -> server rejects with 401 SESSION_EXPIRED
    await new Promise((r) => setTimeout(r, 200));
    const expState = await fetch(`${shortTtl.base}/api/state`, { headers: { Cookie: expiredCookie } });
    assert.equal(expState.status, 401);
    const expJson = await expState.json();
    assert.equal(expJson.code, 'SESSION_EXPIRED');

    // Wrong password rejected (401)
    const badUnlock = await fetch(`${shortTtl.base}/api/auth/meter-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: shortTtl.base },
      body: JSON.stringify({ meterNumber: '01428920412', password: 'WrongPassword#1' })
    });
    assert.equal(badUnlock.status, 401);
    await badUnlock.text();

    // Correct password unlocks with a fresh session cookie
    const unlock = await fetch(`${shortTtl.base}/api/auth/meter-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: shortTtl.base },
      body: JSON.stringify({ meterNumber: '01428920412', password: 'TimeoutCheck#2026' })
    });
    assert.equal(unlock.status, 200);
    const freshCookie = (unlock.headers.get('set-cookie') || '').split(';')[0];
    await unlock.json();

    const resumed = await fetch(`${shortTtl.base}/api/state`, { headers: { Cookie: freshCookie } });
    assert.equal(resumed.status, 200);
    await resumed.json();

    // Part C: Session timeout rotation revokes old jti and vending history stays isolated per user
    const rot = await fetch(`${shortTtl.base}/api/auth/session-timeout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: freshCookie, Origin: shortTtl.base },
      body: JSON.stringify({ sessionTimeoutMin: 15 })
    });
    assert.equal(rot.status, 200);
    const rotatedCookie = (rot.headers.get('set-cookie') || '').split(';')[0];
    await rot.json();

    const replayOld = await fetch(`${shortTtl.base}/api/state`, { headers: { Cookie: freshCookie } });
    assert.equal(replayOld.status, 401);
    await replayOld.text();

    const histIsolated = await fetch(`${shortTtl.base}/api/vending/history`, { headers: { Cookie: rotatedCookie } });
    assert.equal(histIsolated.status, 200);
    const histJson = await histIsolated.json();
    assert.equal(histJson.items.length, 0);
  } finally {
    await shortTtl.stop();
  }
});
