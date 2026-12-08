import crypto from 'node:crypto';
import path from 'node:path';

export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.expose = true;
    this.extra = extra;
  }
}

export function applySecurityHeaders(res, isHtml = false) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=(self), payment=()');
  if (isHtml) {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline' https://js.paystack.co; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self' https://api.paystack.co; frame-src 'self' https://checkout.paystack.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
    );
  }
}

export class SessionManager {
  constructor(secret) {
    this.secret = secret || crypto.randomBytes(32).toString('hex');
  }

  signToken(payload) {
    const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', this.secret).update(data).digest('base64url');
    return `${data}.${sig}`;
  }

  verifyToken(token) {
    if (typeof token !== 'string' || !token.includes('.')) return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [data, sig] = parts;
    const expected = crypto.createHmac('sha256', this.secret).update(data).digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    try {
      const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
      if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  createSessionCookie(householdId = 'primary', ttlMs = 24 * 60 * 60 * 1000, isHttps = false) {
    const token = this.signToken({
      sub: 'owner',
      hid: householdId,
      iat: Date.now(),
      exp: Date.now() + ttlMs
    });
    const parts = [
      `see_session=${token}`,
      'HttpOnly',
      'SameSite=Strict',
      'Path=/',
      `Max-Age=${Math.floor(ttlMs / 1000)}`
    ];
    if (isHttps) parts.push('Secure');
    return { token, cookieHeader: parts.join('; ') };
  }

  parseCookies(req) {
    const header = req.headers.cookie || '';
    const out = Object.create(null);
    for (const pair of header.split(';')) {
      const idx = pair.indexOf('=');
      if (idx <= 0) continue;
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      if (k && k !== '__proto__' && k !== 'constructor' && k !== 'prototype') {
        out[k] = v;
      }
    }
    return out;
  }

  authenticateRequest(req, apiBearerToken = '') {
    // 1. Optional Bearer API Token (for server-to-server or mobile SDK)
    const authHeader = String(req.headers.authorization || '');
    if (apiBearerToken && authHeader.startsWith('Bearer ')) {
      const candidate = authHeader.slice(7).trim();
      const a = Buffer.from(candidate, 'utf8');
      const b = Buffer.from(apiBearerToken, 'utf8');
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        return { sub: 'api-token', hid: 'primary' };
      }
      return null;
    }
    // 2. Signed HttpOnly Session Cookie
    const cookies = this.parseCookies(req);
    if (cookies.see_session) {
      return this.verifyToken(cookies.see_session);
    }
    return null;
  }
}

export class RateLimiter {
  constructor() {
    this.buckets = new Map();
  }

  check(key, maxRequests, windowMs) {
    const now = Date.now();
    let timestamps = this.buckets.get(key);
    if (!timestamps) {
      timestamps = [];
      this.buckets.set(key, timestamps);
    }
    while (timestamps.length > 0 && now - timestamps[0] >= windowMs) {
      timestamps.shift();
    }
    if (timestamps.length >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - timestamps[0])) / 1000));
      return { allowed: false, retryAfterSec };
    }
    timestamps.push(now);
    // Bound map size to prevent memory exhaustion under spoofed keys
    if (this.buckets.size > 5000) {
      const firstKey = this.buckets.keys().next().value;
      this.buckets.delete(firstKey);
    }
    return { allowed: true, retryAfterSec: 0 };
  }
}

export function getClientIp(req) {
  if (process.env.VERCEL) {
    const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    if (fwd) return fwd;
  }
  return req.socket?.remoteAddress || '127.0.0.1';
}

export function verifySameOrigin(req, expectedPort) {
  const fetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
    throw new HttpError(403, 'Cross-site request blocked by CSRF policy.');
  }
  const origin = req.headers.origin;
  if (origin) {
    try {
      const u = new URL(origin);
      const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
      if (reqHost && u.host === reqHost) return;
      const allowedHosts = new Set(['127.0.0.1', 'localhost', '[::1]']);
      if (process.env.SEE_ALLOWED_ORIGIN) {
        const envOrigin = new URL(process.env.SEE_ALLOWED_ORIGIN);
        if (u.origin === envOrigin.origin) return;
      }
      const portMatch = !expectedPort || String(u.port || (u.protocol === 'https:' ? '443' : '80')) === String(expectedPort);
      if (!allowedHosts.has(u.hostname) || !portMatch) {
        throw new HttpError(403, 'Untrusted request origin blocked.');
      }
    } catch (err) {
      if (err instanceof HttpError) throw err;
      throw new HttpError(403, 'Malformed request origin.');
    }
  }
}

export function verifyPaystackSignature(rawBodyBuffer, signatureHeader, paystackSecret) {
  if (!paystackSecret || typeof signatureHeader !== 'string' || !signatureHeader) return false;
  const computed = crypto
    .createHmac('sha512', paystackSecret)
    .update(rawBodyBuffer)
    .digest('hex');
  const a = Buffer.from(signatureHeader.trim().toLowerCase(), 'utf8');
  const b = Buffer.from(computed.toLowerCase(), 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const BANNED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function containsBannedKeys(obj) {
  if (!obj || typeof obj !== 'object') return false;
  for (const key of Object.keys(obj)) {
    if (BANNED_KEYS.has(key)) return true;
    if (typeof obj[key] === 'object' && obj[key] !== null && containsBannedKeys(obj[key])) {
      return true;
    }
  }
  return false;
}

export function sanitizeIdString(val, maxLen = 64) {
  if (typeof val !== 'string') return '';
  const cleaned = val.trim();
  if (!cleaned) return '';
  if (cleaned.length > maxLen || !/^[A-Za-z0-9_.:-]+$/.test(cleaned)) {
    throw new HttpError(400, 'Invalid hardware identifier format.');
  }
  return cleaned;
}

export function sanitizeHardwareBindingsPatch(patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    throw new HttpError(400, 'Invalid hardwareBindings payload.');
  }
  if (containsBannedKeys(patch)) {
    throw new HttpError(400, 'Forbidden object keys detected.');
  }
  const allowed = ['ctClampDeviceId', 'solarmanStationId', 'irBlasterId', 'acRemoteId'];
  const out = {};
  for (const key of allowed) {
    if (key in patch) {
      out[key] = sanitizeIdString(String(patch[key] ?? ''), 64);
    }
  }
  return out;
}

export function resolveSafeStaticPath(publicDir, urlPathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPathname);
  } catch {
    return null;
  }
  if (decoded.includes('\0')) return null;
  const rel = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const segments = rel.split(/[\\/]+/);
  // Block dotfiles (.env, .git) and traversal segments
  if (segments.some(s => !s || s === '.' || s === '..' || s.startsWith('.'))) {
    return null;
  }
  const root = path.resolve(publicDir);
  const resolved = path.resolve(root, rel);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    return null;
  }
  return resolved;
}
