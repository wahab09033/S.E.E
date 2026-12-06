import path from 'node:path';
import os from 'node:os';
import { createSeeServer } from '../apps/api/src/server.mjs';
import { getConfig } from '../apps/api/src/config.mjs';

export const config = {
  api: {
    bodyParser: false
  }
};

let instance = null;

function getHandler() {
  if (!instance) {
    const cfg = getConfig();
    const dbPath = path.join(os.tmpdir(), 'see-vercel-db.json');
    instance = createSeeServer({ config: cfg, dbPath });
  }
  return instance.server;
}

export default function handler(req, res) {
  const srv = getHandler();
  return new Promise((resolve) => {
    res.once('finish', resolve);
    res.once('close', resolve);
    srv.emit('request', req, res);
  });
}
