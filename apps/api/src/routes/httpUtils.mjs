import { HttpError, applySecurityHeaders, containsBannedKeys } from '../security.mjs';

export function sendJson(res, status, data, extraHeaders = {}) {
  const payload = JSON.stringify(data);
  applySecurityHeaders(res, false);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
  res.end(payload);
}

export async function readRawBody(req, maxBytes = 262_144) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) throw new HttpError(413, 'Request payload too large.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function readJsonBody(req) {
  const buf = await readRawBody(req);
  const text = buf.toString('utf8').trim();
  if (!text) return {};
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new HttpError(400, 'Malformed JSON request body.');
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new HttpError(400, 'JSON body must be an object.');
  }
  if (containsBannedKeys(parsed)) {
    throw new HttpError(400, 'Forbidden object keys detected.');
  }
  return parsed;
}
