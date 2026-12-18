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

export const CSP_HEADER = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://js.paystack.co",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "connect-src 'self' https://api.paystack.co",
  "frame-src 'self' https://checkout.paystack.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join('; ');

export function applySecurityHeaders(res, isHtml = false, isHttps = false) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=(self), payment=()');
  if (isHttps || process.env.VERCEL) {
    res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  }
  if (isHtml) {
    res.setHeader('Content-Security-Policy', CSP_HEADER);
  }
}

/**
 * NIST SP 800-63B compliant password/PIN hashing using scrypt + 16-byte CSPRNG salt.
 */
const SCRYPT_PARAMS = Object.freeze({ N: 16384, r: 8, p: 1, keyLen: 64 });
const COMMON_WEAK_PASSWORDS = new Set([
  'password', 'password1', 'password123', '12345678', '123456789', '1234567890',
  'qwerty123', 'letmein123', 'admin123', 'welcome1', 'iloveyou', 'abc12345',
  '00000000', '11111111', 'passw0rd', 'seeenergy'
]);

export function validatePasswordStrength(password) {
  if (typeof password !== 'string') {
    throw new HttpError(400, 'Password is required.');
  }
  if (password.length < 8) {
    throw new HttpError(400, 'Password must be at least 8 characters (NIST SP 800-63B).');
  }
  if (password.length > 128) {
    throw new HttpError(400, 'Password must be 128 characters or fewer.');
  }
  if (COMMON_WEAK_PASSWORDS.has(password.trim().toLowerCase())) {
    throw new HttpError(400, 'That password is too common. Choose a stronger passphrase.');
  }
  return password;
}

export function validatePinFormat(pin) {
  const cleaned = String(pin || '').trim();
  if (!/^\d{4,6}$/.test(cleaned)) {
    throw new HttpError(400, 'Owner PIN must be 4 to 6 numeric digits.');
  }
  return cleaned;
}

export function hashSecret(plain) {
  if (typeof plain !== 'string' || !plain) {
    throw new HttpError(400, 'Secret value cannot be empty.');
  }
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(plain, salt, SCRYPT_PARAMS.keyLen, {
    N: SCRYPT_PARAMS.N,
    r: SCRYPT_PARAMS.r,
    p: SCRYPT_PARAMS.p
  });
  return `scrypt$${SCRYPT_PARAMS.N}$${SCRYPT_PARAMS.r}$${SCRYPT_PARAMS.p}$${salt.toString('hex')}$${derived.toString('hex')}`;
}

export function verifySecret(plain, storedHash) {
  if (typeof plain !== 'string' || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const N = parseInt(parts[1], 10);
  const r = parseInt(parts[2], 10);
  const p = parseInt(parts[3], 10);
  if (!Number.isFinite(N) || !Number.isFinite(r) || !Number.isFinite(p)) return false;
  try {
    const salt = Buffer.from(parts[4], 'hex');
    const expected = Buffer.from(parts[5], 'hex');
    const derived = crypto.scryptSync(plain, salt, expected.length, { N, r, p });
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/**
 * Field-level AES-256-GCM authenticated encryption at rest (NIST SP 800-38D).
 */
export function deriveEncryptionKey(secret) {
  const seed = secret || 'see-dev-fallback-key';
  return crypto.createHash('sha256').update(`see-aes256gcm-v1:${seed}`).digest();
}

export function encryptAtRest(plaintext, secret) {
  if (!plaintext) return '';
  const key = deriveEncryptionKey(secret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

export function decryptAtRest(ciphertext, secret) {
  if (typeof ciphertext !== 'string' || !ciphertext.startsWith('enc:v1:')) return '';
  const parts = ciphertext.split(':');
  if (parts.length !== 5) return '';
  try {
    const key = deriveEncryptionKey(secret);
    const iv = Buffer.from(parts[2], 'base64url');
    const tag = Buffer.from(parts[3], 'base64url');
    const data = Buffer.from(parts[4], 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

export function normalizeEmail(raw) {
  const email = String(raw || '').trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw new HttpError(400, 'Please enter a valid email address.');
  }
  return email;
}

export const ROLES = Object.freeze({
  OWNER: 'owner',
  TENANT: 'tenant',
  DEMO: 'demo',
  ADMIN: 'admin'
});

export function requireRole(principal, allowedRoles, message = 'Insufficient permissions for this action.') {
  if (!principal || !allowedRoles.includes(principal.role)) {
    throw new HttpError(403, message, { requiredRoles: allowedRoles, currentRole: principal?.role || 'none' });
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

  createSessionCookie(optionsOrHousehold = 'primary', ttlMs = 24 * 60 * 60 * 1000, isHttps = false) {
    const opts = typeof optionsOrHousehold === 'object' && optionsOrHousehold !== null
      ? optionsOrHousehold
      : { hid: optionsOrHousehold, sub: `demo:${crypto.randomBytes(8).toString('hex')}`, role: ROLES.OWNER, isDemo: true };
    const jti = opts.jti || crypto.randomBytes(16).toString('hex');
    const effectiveTtl = typeof opts.ttlMs === 'number' ? opts.ttlMs : ttlMs;
    const secureFlag = typeof opts.isHttps === 'boolean' ? opts.isHttps : isHttps;
    const now = Date.now();
    const payload = {
      jti,
      sub: opts.sub || `demo:${crypto.randomBytes(8).toString('hex')}`,
      role: opts.role || ROLES.OWNER,
      email: opts.email || '',
      meterKey: opts.meterKey || '',
      hid: opts.hid || 'primary',
      isDemo: Boolean(opts.isDemo),
      iat: now,
      exp: now + effectiveTtl
    };
    const token = this.signToken(payload);
    const parts = [
      `see_session=${token}`,
      'HttpOnly',
      'SameSite=Strict',
      'Path=/',
      `Max-Age=${Math.max(1, Math.ceil(effectiveTtl / 1000))}`
    ];
    if (secureFlag || process.env.VERCEL) parts.push('Secure');
    return { token, payload, cookieHeader: parts.join('; ') };
  }

  clearSessionCookie(isHttps = false) {
    const parts = [
      'see_session=',
      'HttpOnly',
      'SameSite=Strict',
      'Path=/',
      'Max-Age=0',
      'Expires=Thu, 01 Jan 1970 00:00:00 GMT'
    ];
    if (isHttps || process.env.VERCEL) parts.push('Secure');
    return parts.join('; ');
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
        return { jti: 'api-token', sub: 'api-token', role: ROLES.ADMIN, hid: 'primary', isDemo: false };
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

export function isTrustedOrigin(origin, req, expectedPort) {
  if (!origin) return true;
  try {
    const u = new URL(origin);
    const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    if (reqHost && u.host === reqHost) return true;
    if (process.env.SEE_ALLOWED_ORIGIN) {
      const envOrigin = new URL(process.env.SEE_ALLOWED_ORIGIN);
      if (u.origin === envOrigin.origin) return true;
    }
    const allowedHosts = new Set(['127.0.0.1', 'localhost', '[::1]']);
    const portMatch = !expectedPort || String(u.port || (u.protocol === 'https:' ? '443' : '80')) === String(expectedPort);
    return allowedHosts.has(u.hostname) && portMatch;
  } catch {
    return false;
  }
}

export function applyCorsHeaders(req, res, expectedPort) {
  const origin = req.headers.origin;
  if (!origin) return;
  if (isTrustedOrigin(origin, req, expectedPort)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Idempotency-Key, X-Request-Id');
    res.setHeader('Vary', 'Origin');
  }
}

export function verifySameOrigin(req, expectedPort) {
  const fetchSite = String(req.headers['sec-fetch-site'] || '').toLowerCase();
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
    throw new HttpError(403, 'Cross-site request blocked by CSRF policy.');
  }
  const origin = req.headers.origin;
  if (origin && !isTrustedOrigin(origin, req, expectedPort)) {
    throw new HttpError(403, 'Untrusted request origin blocked.');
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

export function emitSecurityLog(event, fields = {}) {
  try {
    const record = {
      ts: new Date().toISOString(),
      service: 'see-api',
      event,
      ...fields
    };
    console.info(JSON.stringify(record));
  } catch {
    // Non-blocking audit logging
  }
}
