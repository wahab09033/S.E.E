import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createSeeServer } from '../apps/api/src/server.mjs';
import { getConfig } from '../apps/api/src/config.mjs';

const CONCURRENCY = 20;
const TOTAL_REQUESTS = 80;

async function main() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'see-load-'));
  const cfg = getConfig();
  cfg.database.url = '';
  const { server } = createSeeServer({ config: cfg, dbPath: path.join(dir, 'db.json') });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    const sessRes = await fetch(`${base}/api/auth/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: base },
      body: '{}'
    });
    assert.equal(sessRes.status, 200);
    const cookie = (sessRes.headers.get('set-cookie') || '').split(';')[0];

    const latencies = [];
    let okCount = 0;
    let errCount = 0;
    let index = 0;

    async function worker() {
      while (index < TOTAL_REQUESTS) {
        const myIdx = index++;
        const t0 = performance.now();
        const url = myIdx % 2 === 0 ? `${base}/api/health` : `${base}/api/state`;
        const res = await fetch(url, { headers: { Cookie: cookie } });
        await res.text();
        latencies.push(performance.now() - t0);
        if (res.status === 200) okCount++;
        else errCount++;
      }
    }

    const started = performance.now();
    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
    const elapsedMs = performance.now() - started;

    latencies.sort((a, b) => a - b);
    const p50 = latencies[Math.floor(latencies.length * 0.5)] || 0;
    const p95 = latencies[Math.floor(latencies.length * 0.95)] || 0;
    const rps = (TOTAL_REQUESTS / (elapsedMs / 1000)).toFixed(1);

    console.log(`[S.E.E. Load Test] ${TOTAL_REQUESTS} reqs (${CONCURRENCY} concurrent) -> ok=${okCount}, err=${errCount}, throughput=${rps} req/s, p50=${p50.toFixed(1)}ms, p95=${p95.toFixed(1)}ms`);
    assert.equal(errCount, 0, 'Zero failed requests expected under normal burst load');
    assert.ok(p95 < 500, `p95 latency (${p95.toFixed(1)}ms) exceeded 500ms budget`);
  } finally {
    server.closeAllConnections?.();
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
