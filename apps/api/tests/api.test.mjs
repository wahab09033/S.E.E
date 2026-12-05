import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createSeeServer } from '../src/server.mjs';
import { getConfig } from '../src/config.mjs';

function makeTempDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'see-monorepo-api-'));
  return path.join(dir, 'see-db.json');
}

async function startTestServer(overrides = {}) {
  const cfg = getConfig();
  cfg.security.paystackSecretKey = overrides.paystackSecretKey ?? '';
  cfg.security.compressorCooldownSec = overrides.compressorCooldownSec ?? 180;
  const { server } = createSeeServer({
    config: cfg,
    dbPath: makeTempDb(),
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

async function createSessionCookie(base) {
  const res = await fetch(`${base}/api/auth/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: '{}'
  });
  assert.equal(res.status, 200);
  await res.json();
  const raw = res.headers.get('set-cookie') || '';
  return raw.split(';')[0];
}

test('Serves exact S.E.E. web app assets and shared @see/core + @see/tokens static modules', async () => {
  const { base, stop } = await startTestServer();
  try {
    const htmlRes = await fetch(`${base}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.match(html, /\/src\/styles\/see-design\.css/);
    assert.match(html, /\/src\/styles\/prod-webapp\.css/);
    assert.match(html, /\/src\/styles\/see-flagship-10\.css/);
    assert.match(html, /\/src\/app-logic\.js/);
    assert.match(html, /\/src\/api-bridge\.js/);
    assert.match(html, /\/packages\/tokens\/src\/tokens\.css/);
    assert.doesNotMatch(html, /header-cockpit|viewBoardContainer|dynamic-island/);

    const logicRes = await fetch(`${base}/src/app-logic.js`);
    assert.equal(logicRes.status, 200);
    assert.match(logicRes.headers.get('content-type') || '', /javascript/);
    await logicRes.text();

    const coreRes = await fetch(`${base}/packages/core/src/index.mjs`);
    assert.equal(coreRes.status, 200);
    assert.match(coreRes.headers.get('content-type') || '', /javascript/);
    const coreCode = await coreRes.text();
    assert.match(coreCode, /export \* from '\.\/tariff\.mjs'/);

    const tokenRes = await fetch(`${base}/packages/tokens/src/tokens.css`);
    assert.equal(tokenRes.status, 200);
    assert.match(await tokenRes.text(), /--see-lime/);
  } finally {
    await stop();
  }
});

test('Full end-to-end authenticated workflow: state, devices, climate, grid-only setup, vending', async () => {
  const { base, stop } = await startTestServer();
  try {
    const healthRes = await fetch(`${base}/api/health`);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.adapters.tuya, 'simulator');

    const cookie = await createSessionCookie(base);
    const authHeaders = { Cookie: cookie, Origin: base, 'Content-Type': 'application/json' };

    // 1. Fetch initial state
    const stRes = await fetch(`${base}/api/state`, { headers: { Cookie: cookie } });
    assert.equal(stRes.status, 200);
    const st = await stRes.json();
    assert.equal(st.state.system.discoCode, 'IKEDC');
    assert.equal(st.state.system.powerSetup.hasSolar, true);

    // 2. Toggle sheddable heavy circuit (Smart Geyser dev-9)
    const togRes = await fetch(`${base}/api/devices/dev-9/toggle`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ state: false })
    });
    assert.equal(togRes.status, 200);
    const tog = await togRes.json();
    assert.equal(tog.device.state, false);

    // 3. Control AC climate
    const acRes = await fetch(`${base}/api/climate/control`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ power: true, mode: 'eco', fan: 'low' })
    });
    assert.equal(acRes.status, 200);
    const ac = await acRes.json();
    assert.equal(ac.climate.temp, 26);
    assert.equal(ac.climate.mode, 'eco');

    // 4. Switch household to Grid Only & verify solarKw becomes strictly 0
    const cfgRes = await fetch(`${base}/api/system/config`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({
        powerSetup: { hasSolar: false, hasBattery: false, hasGenerator: false },
        discoCode: 'EKEDC',
        meterNumber: '04129918273'
      })
    });
    assert.equal(cfgRes.status, 200);
    const st2 = await (await fetch(`${base}/api/state`, { headers: { Cookie: cookie } })).json();
    assert.equal(st2.telemetry.solarKw, 0);
    assert.equal(st2.state.system.discoCode, 'EKEDC');

    // 5. Verify meter + Vend STS electricity units
    const verRes = await fetch(`${base}/api/meters/verify`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ discoCode: 'EKEDC', meterNumber: '04129918273', meterType: 'prepaid' })
    });
    assert.equal(verRes.status, 200);
    const ver = await verRes.json();
    assert.equal(ver.ok, true);

    const prevBal = st2.state.system.meterBalanceNgn;
    const vendRes = await fetch(`${base}/api/vending/pay`, {
      method: 'POST',
      headers: { ...authHeaders, 'Idempotency-Key': 'api-test-vend-001' },
      body: JSON.stringify({ amountNgn: 10000, meterType: 'prepaid' })
    });
    assert.equal(vendRes.status, 200);
    const vend = await vendRes.json();
    assert.ok(vend.receipt.token);
    assert.equal(vend.meterBalanceNgn, prevBal + 10000);
  } finally {
    await stop();
  }
});

test('SSE /api/telemetry/stream pushes live telemetry frames', async () => {
  const { base, stop } = await startTestServer();
  const ac = new AbortController();
  try {
    const cookie = await createSessionCookie(base);
    const res = await fetch(`${base}/api/telemetry/stream`, {
      headers: { Cookie: cookie },
      signal: ac.signal
    });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /text\/event-stream/);
    const reader = res.body.getReader();
    const { value } = await reader.read();
    const chunk = new TextDecoder().decode(value);
    assert.match(chunk, /event: telemetry/);
    assert.match(chunk, /"loadKw"/);
    ac.abort();
  } finally {
    await stop();
  }
});

test('Per-meter account isolation: separate avatars, residents & settings across accounts', async () => {
  const { base, stop } = await startTestServer();
  try {
    const cookie = await createSessionCookie(base);
    const authHeaders = { 'Content-Type': 'application/json', Cookie: cookie, Origin: base };

    // Save Account A (Ada Okafor · Band A · custom preset 'copper-mono')
    const putA = await fetch(`${base}/api/accounts/01428920412`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        theme: 'dark',
        linkedMeterNumber: '0142 8920 412',
        linkedDisCo: 'Ikeja Electric',
        linkedDisCoCode: 'IKEDC',
        currentTariffRate: 209.50,
        currentMeterBal: 21000,
        avatar: { type: 'preset', id: 'copper-mono', dataUrl: '' },
        linkedProperties: [{ id: 'primary', label: 'Lekki Villa', holder: 'Ada Okafor', meterNo: '0142 8920 412', band: 'A', members: [{ name: 'Chidi Okafor', relation: 'Spouse', scope: 'Full Daily Control' }] }]
      })
    });
    assert.equal(putA.status, 200);

    // Save Account B (Itoro Adeyemi · Band C · default 'sage-mono' · 0 members)
    const putB = await fetch(`${base}/api/accounts/77059283105`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        theme: 'light',
        linkedMeterNumber: '7705 9283 105',
        linkedDisCo: 'Kaduna Electric',
        linkedDisCoCode: 'KAEDCO',
        currentTariffRate: 102.50,
        currentMeterBal: 34000,
        avatar: { type: 'preset', id: 'sage-mono', dataUrl: '' },
        linkedProperties: [{ id: 'primary', label: 'Barnawa Villa', holder: 'Itoro Adeyemi', meterNo: '7705 9283 105', band: 'C', members: [] }]
      })
    });
    assert.equal(putB.status, 200);

    // Verify Account A & B remain 100% isolated from each other + unknown Account C returns found: false
    const getA = await (await fetch(`${base}/api/accounts/01428920412`, { headers: { Cookie: cookie } })).json();
    const getB = await (await fetch(`${base}/api/accounts/77059283105`, { headers: { Cookie: cookie } })).json();
    const getC = await (await fetch(`${base}/api/accounts/55512349876`, { headers: { Cookie: cookie } })).json();

    assert.equal(getA.found, true);
    assert.equal(getA.account.avatar.id, 'copper-mono');
    assert.equal(getA.account.theme, 'dark');
    assert.equal(getA.account.linkedProperties[0].members.length, 1);

    assert.equal(getB.found, true);
    assert.equal(getB.account.avatar.id, 'sage-mono');
    assert.equal(getB.account.theme, 'light');
    assert.equal(getB.account.linkedProperties[0].members.length, 0);

    assert.equal(getC.found, false);
    assert.equal(getC.account, null);
  } finally {
    await stop();
  }
});
