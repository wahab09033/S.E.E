import {
  HttpError,
  ROLES,
  normalizeEmail,
  validatePasswordStrength,
  validatePinFormat,
  hashSecret,
  verifySecret,
  requireRole,
  emitSecurityLog
} from '../security.mjs';
import { sendJson, readJsonBody } from './httpUtils.mjs';

const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes (NIST SP 800-63B throttling)
export const DEFAULT_SESSION_TTL_MS = 3 * 60 * 1000; // Strictly 3 minutes max session lifetime
const DUMMY_SCRYPT_HASH =
  'scrypt$16384$8$1$00112233445566778899aabbccddeeff$00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff';

const ALLOWED_TIMEOUT_MINS = new Set([3, 15, 60, 1440]);

function resolveSessionTtlMs(ctx, requestedMinutes) {
  const custom = Number(ctx?.options?.sessionTtlMs);
  if (Number.isFinite(custom) && custom > 0) return custom;
  const mins = parseInt(String(requestedMinutes || ''), 10);
  if (ALLOWED_TIMEOUT_MINS.has(mins)) return mins * 60 * 1000;
  return DEFAULT_SESSION_TTL_MS;
}

function getSessionTtlMs(ctx) {
  return resolveSessionTtlMs(ctx, 3);
}

function normalizeMeterDigits(raw) {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 13);
  if (digits.length < 11 || digits.length > 13) {
    throw new HttpError(400, 'Enter a valid 11 to 13 digit meter number.');
  }
  return digits;
}

function toPublicUser(user) {
  return {
    id: user.id,
    email: user.email,
    meterKey: user.meterKey || '',
    fullName: user.fullName || '',
    role: user.role,
    hasOwnerPin: Boolean(user.ownerPinHash),
    createdAt: user.createdAt
  };
}

async function verifyPasswordWithLockout(store, user, password, clientIp, eventPrefix) {
  const now = Date.now();
  if (user.lockedUntil && user.lockedUntil > now) {
    const retryAfterSec = Math.max(1, Math.ceil((user.lockedUntil - now) / 1000));
    emitSecurityLog(`${eventPrefix}_locked`, { actorId: user.id, ip: clientIp, retryAfterSec });
    throw new HttpError(
      423,
      `Account temporarily locked after repeated failed attempts. Try again in ${Math.ceil(retryAfterSec / 60)} min.`,
      { retryAfterSec }
    );
  }

  const valid = verifySecret(password, user.passwordHash);
  if (!valid) {
    const fails = (user.failedLoginCount || 0) + 1;
    const lockedUntil = fails >= MAX_FAILED_LOGINS ? now + LOCKOUT_MS : 0;
    await store.updateUser(user.id, { failedLoginCount: fails, lockedUntil });
    await store.writeAuditLog(`${eventPrefix}_failed`, {
      actorId: user.id,
      actorRole: user.role,
      ipAddress: clientIp,
      detail: { failedLoginCount: fails, locked: Boolean(lockedUntil) }
    });
    emitSecurityLog(`${eventPrefix}_failed`, { actorId: user.id, fails, locked: Boolean(lockedUntil), ip: clientIp });
    if (lockedUntil) {
      throw new HttpError(423, 'Account locked for 15 minutes after 5 failed sign-in attempts.', {
        retryAfterSec: Math.ceil(LOCKOUT_MS / 1000)
      });
    }
    throw new HttpError(401, 'Incorrect password. Please try again.');
  }

  if (user.failedLoginCount > 0 || user.lockedUntil) {
    await store.updateUser(user.id, { failedLoginCount: 0, lockedUntil: 0 });
  }
}

export async function handlePublicAuthRoute(req, res, pathname, method, clientIp, ctx) {
  const { store, sessions, enforceRateLimit } = ctx;
  const isHttps = req.headers['x-forwarded-proto'] === 'https' || Boolean(process.env.VERCEL);
  const ttlMs = getSessionTtlMs(ctx);

  // POST /api/auth/session — scoped preview session (strictly isolated from registered users' accounts)
  if (method === 'POST' && pathname === '/api/auth/session') {
    await enforceRateLimit(clientIp, 'auth-session', 30, 60_000, false);
    const existing = sessions.authenticateRequest(req, '');
    if (existing && existing.jti && !(await store.isSessionRevoked(existing.jti))) {
      sendJson(res, 200, {
        ok: true,
        authenticated: true,
        reused: true,
        role: existing.role,
        isDemo: Boolean(existing.isDemo),
        sessionExpiresAt: existing.exp,
        sessionTtlSec: Math.max(1, Math.round((existing.exp - Date.now()) / 1000))
      });
      return true;
    }
    const { payload, cookieHeader } = sessions.createSessionCookie({
      hid: 'primary',
      role: ROLES.OWNER,
      isDemo: true,
      ttlMs,
      isHttps
    });
    await store.createSessionRecord({
      jti: payload.jti,
      userId: payload.sub,
      role: payload.role,
      expiresAt: payload.exp,
      ipAddress: clientIp
    });
    sendJson(
      res,
      200,
      {
        ok: true,
        authenticated: true,
        role: payload.role,
        isDemo: true,
        sessionExpiresAt: payload.exp,
        sessionTtlSec: Math.round(ttlMs / 1000)
      },
      { 'Set-Cookie': cookieHeader }
    );
    return true;
  }

  // POST /api/auth/meter-status — checks if a meter number already has a password-protected account
  if (method === 'POST' && pathname === '/api/auth/meter-status') {
    await enforceRateLimit(clientIp, 'auth-meter-status', 30, 60_000, true);
    const body = await readJsonBody(req);
    const meterKey = normalizeMeterDigits(body.meterNumber);
    const existing = await store.getUserByMeterKey(meterKey);
    sendJson(res, 200, { ok: true, meterKey, registered: Boolean(existing) });
    return true;
  }

  // POST /api/auth/meter-register — creates password-protected account bound to a meter number (3-min session)
  if (method === 'POST' && pathname === '/api/auth/meter-register') {
    await enforceRateLimit(clientIp, 'auth-register', 10, 60_000, true);
    const body = await readJsonBody(req);
    const meterKey = normalizeMeterDigits(body.meterNumber);
    const password = validatePasswordStrength(body.password);
    const fullName = String(body.fullName || '').replace(/[<>]/g, '').trim().slice(0, 80);
    const role = body.role === ROLES.TENANT ? ROLES.TENANT : ROLES.OWNER;
    const ownerPinHash = body.ownerPin ? hashSecret(validatePinFormat(body.ownerPin)) : '';
    const email = body.email
      ? normalizeEmail(body.email)
      : `meter_${meterKey}@meter.myseehub.app`;

    const existingMeter = await store.getUserByMeterKey(meterKey);
    if (existingMeter) {
      throw new HttpError(409, 'This meter number is already registered. Please sign in with your password.');
    }
    const existingEmail = await store.getUserByEmail(email);
    if (existingEmail) {
      throw new HttpError(409, 'An account with this email already exists.');
    }

    const passwordHash = hashSecret(password);
    const user = await store.createUser({ email, meterKey, fullName, passwordHash, role, ownerPinHash });
    const activeTtlMs = resolveSessionTtlMs(ctx, body.sessionTimeoutMin);

    const { payload, cookieHeader } = sessions.createSessionCookie({
      sub: user.id,
      email: user.email,
      meterKey: user.meterKey,
      role: user.role,
      hid: 'primary',
      isDemo: false,
      ttlMs: activeTtlMs,
      isHttps
    });
    await store.createSessionRecord({
      jti: payload.jti,
      userId: user.id,
      role: user.role,
      expiresAt: payload.exp,
      ipAddress: clientIp
    });

    await store.writeAuditLog('auth.meter_register', {
      actorId: user.id,
      actorRole: user.role,
      ipAddress: clientIp,
      detail: { meterKeySuffix: meterKey.slice(-4), role: user.role }
    });
    emitSecurityLog('auth.meter_register', { actorId: user.id, role: user.role, ip: clientIp });

    sendJson(
      res,
      201,
      {
        ok: true,
        authenticated: true,
        user: toPublicUser(user),
        sessionExpiresAt: payload.exp,
        sessionTtlSec: Math.round(activeTtlMs / 1000)
      },
      { 'Set-Cookie': cookieHeader }
    );
    return true;
  }

  // POST /api/auth/meter-login — signs in / unlocks an expired 3-minute session using Meter Number + Password
  if (method === 'POST' && pathname === '/api/auth/meter-login') {
    await enforceRateLimit(clientIp, 'auth-login', 15, 60_000, true);
    const body = await readJsonBody(req);
    const meterKey = normalizeMeterDigits(body.meterNumber);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!password) throw new HttpError(400, 'Password is required.');

    const user = await store.getUserByMeterKey(meterKey);
    if (!user) {
      verifySecret(password, DUMMY_SCRYPT_HASH);
      emitSecurityLog('auth.meter_login_failed', { reason: 'unknown_meter', ip: clientIp });
      throw new HttpError(401, 'Invalid meter number or password.');
    }

    await verifyPasswordWithLockout(store, user, password, clientIp, 'auth.meter_login');
    const activeTtlMs = resolveSessionTtlMs(ctx, body.sessionTimeoutMin);

    const { payload, cookieHeader } = sessions.createSessionCookie({
      sub: user.id,
      email: user.email,
      meterKey: user.meterKey,
      role: user.role,
      hid: 'primary',
      isDemo: false,
      ttlMs: activeTtlMs,
      isHttps
    });
    await store.createSessionRecord({
      jti: payload.jti,
      userId: user.id,
      role: user.role,
      expiresAt: payload.exp,
      ipAddress: clientIp
    });

    await store.writeAuditLog('auth.meter_login_success', {
      actorId: user.id,
      actorRole: user.role,
      ipAddress: clientIp,
      detail: { meterKeySuffix: meterKey.slice(-4) }
    });
    emitSecurityLog('auth.meter_login_success', { actorId: user.id, role: user.role, ip: clientIp });

    sendJson(
      res,
      200,
      {
        ok: true,
        authenticated: true,
        user: toPublicUser(user),
        sessionExpiresAt: payload.exp,
        sessionTtlSec: Math.round(activeTtlMs / 1000)
      },
      { 'Set-Cookie': cookieHeader }
    );
    return true;
  }

  // POST /api/auth/register — email/password NIST SP 800-63B registration (3-min session)
  if (method === 'POST' && pathname === '/api/auth/register') {
    await enforceRateLimit(clientIp, 'auth-register', 10, 60_000, true);
    const body = await readJsonBody(req);
    const email = normalizeEmail(body.email);
    const password = validatePasswordStrength(body.password);
    const fullName = String(body.fullName || '').replace(/[<>]/g, '').trim().slice(0, 80);
    const role = body.role === ROLES.TENANT ? ROLES.TENANT : ROLES.OWNER;
    const ownerPinHash = body.ownerPin ? hashSecret(validatePinFormat(body.ownerPin)) : '';
    const meterKey = body.meterNumber ? normalizeMeterDigits(body.meterNumber) : '';

    const existing = await store.getUserByEmail(email);
    if (existing) {
      throw new HttpError(409, 'An account with this email already exists.');
    }
    if (meterKey && (await store.getUserByMeterKey(meterKey))) {
      throw new HttpError(409, 'This meter number is already registered to another account.');
    }

    const passwordHash = hashSecret(password);
    const user = await store.createUser({ email, meterKey, fullName, passwordHash, role, ownerPinHash });

    const { payload, cookieHeader } = sessions.createSessionCookie({
      sub: user.id,
      email: user.email,
      meterKey: user.meterKey,
      role: user.role,
      hid: 'primary',
      isDemo: false,
      ttlMs,
      isHttps
    });
    await store.createSessionRecord({
      jti: payload.jti,
      userId: user.id,
      role: user.role,
      expiresAt: payload.exp,
      ipAddress: clientIp
    });

    await store.writeAuditLog('auth.register', {
      actorId: user.id,
      actorRole: user.role,
      ipAddress: clientIp,
      detail: { role: user.role }
    });
    emitSecurityLog('auth.register', { actorId: user.id, role: user.role, ip: clientIp });

    sendJson(
      res,
      201,
      {
        ok: true,
        authenticated: true,
        user: toPublicUser(user),
        sessionExpiresAt: payload.exp,
        sessionTtlSec: Math.round(ttlMs / 1000)
      },
      { 'Set-Cookie': cookieHeader }
    );
    return true;
  }

  // POST /api/auth/login — email/password verification + brute-force lockout (3-min session)
  if (method === 'POST' && pathname === '/api/auth/login') {
    await enforceRateLimit(clientIp, 'auth-login', 15, 60_000, true);
    const body = await readJsonBody(req);
    const email = normalizeEmail(body.email);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!password) throw new HttpError(400, 'Password is required.');

    const user = await store.getUserByEmail(email);
    if (!user) {
      verifySecret(password, DUMMY_SCRYPT_HASH);
      emitSecurityLog('auth.login_failed', { reason: 'unknown_user', ip: clientIp });
      throw new HttpError(401, 'Invalid email or password.');
    }

    await verifyPasswordWithLockout(store, user, password, clientIp, 'auth.login');

    const { payload, cookieHeader } = sessions.createSessionCookie({
      sub: user.id,
      email: user.email,
      meterKey: user.meterKey,
      role: user.role,
      hid: 'primary',
      isDemo: false,
      ttlMs,
      isHttps
    });
    await store.createSessionRecord({
      jti: payload.jti,
      userId: user.id,
      role: user.role,
      expiresAt: payload.exp,
      ipAddress: clientIp
    });

    await store.writeAuditLog('auth.login_success', {
      actorId: user.id,
      actorRole: user.role,
      ipAddress: clientIp
    });
    emitSecurityLog('auth.login_success', { actorId: user.id, role: user.role, ip: clientIp });

    sendJson(
      res,
      200,
      {
        ok: true,
        authenticated: true,
        user: toPublicUser(user),
        sessionExpiresAt: payload.exp,
        sessionTtlSec: Math.round(ttlMs / 1000)
      },
      { 'Set-Cookie': cookieHeader }
    );
    return true;
  }

  return false;
}

export async function handleProtectedAuthRoute(req, res, pathname, method, clientIp, ctx) {
  const { store, sessions, principal, enforceRateLimit } = ctx;
  const isHttps = req.headers['x-forwarded-proto'] === 'https' || Boolean(process.env.VERCEL);

  // GET /api/auth/me
  if (method === 'GET' && pathname === '/api/auth/me') {
    const ownedMeters = await store.listAccountsByOwner(principal.sub);
    const sessionExpiresAt = principal.exp || (Date.now() + getSessionTtlMs(ctx));
    const sessionTtlSec = Math.max(0, Math.round((sessionExpiresAt - Date.now()) / 1000));
    if (!principal.isDemo && principal.sub && principal.sub.startsWith('usr_')) {
      const user = await store.getUserById(principal.sub);
      if (user) {
        sendJson(res, 200, {
          ok: true,
          authenticated: true,
          isDemo: false,
          user: toPublicUser(user),
          ownedMeters,
          sessionExpiresAt,
          sessionTtlSec
        });
        return true;
      }
    }
    sendJson(res, 200, {
      ok: true,
      authenticated: true,
      isDemo: Boolean(principal.isDemo),
      user: {
        id: principal.sub,
        email: principal.email || '',
        meterKey: principal.meterKey || '',
        fullName: principal.isDemo ? 'Guest Preview' : 'API Client',
        role: principal.role,
        hasOwnerPin: false
      },
      ownedMeters,
      sessionExpiresAt,
      sessionTtlSec
    });
    return true;
  }

  // POST /api/auth/session-timeout — update/slide active session timeout (3, 15, 60, or 1440 min)
  if (method === 'POST' && pathname === '/api/auth/session-timeout') {
    const body = await readJsonBody(req);
    const activeTtlMs = resolveSessionTtlMs(ctx, body.sessionTimeoutMin);
    // Revoke previous session token (jti) on rotation to prevent replay of superseded cookies
    if (principal.jti && principal.jti !== 'api-token') {
      await store.revokeSession(principal.jti);
    }
    const { payload, cookieHeader } = sessions.createSessionCookie({
      sub: principal.sub,
      email: principal.email || '',
      meterKey: principal.meterKey || '',
      role: principal.role,
      hid: principal.hid || 'primary',
      isDemo: Boolean(principal.isDemo),
      ttlMs: activeTtlMs,
      isHttps
    });
    await store.createSessionRecord({
      jti: payload.jti,
      userId: principal.sub,
      role: principal.role,
      expiresAt: payload.exp,
      ipAddress: clientIp
    });
    sendJson(
      res,
      200,
      { ok: true, sessionExpiresAt: payload.exp, sessionTtlSec: Math.round(activeTtlMs / 1000) },
      { 'Set-Cookie': cookieHeader }
    );
    return true;
  }

  // POST /api/auth/logout — immediate server-side session revocation
  if (method === 'POST' && pathname === '/api/auth/logout') {
    if (principal.jti && principal.jti !== 'api-token') {
      await store.revokeSession(principal.jti);
    }
    await store.writeAuditLog('auth.logout', {
      actorId: principal.sub,
      actorRole: principal.role,
      ipAddress: clientIp
    });
    emitSecurityLog('auth.logout', { actorId: principal.sub, ip: clientIp });
    sendJson(
      res,
      200,
      { ok: true, loggedOut: true },
      { 'Set-Cookie': sessions.clearSessionCookie(isHttps) }
    );
    return true;
  }

  // POST /api/auth/owner-pin — set or verify scrypt-hashed Owner Master PIN (Owner RBAC)
  if (method === 'POST' && pathname === '/api/auth/owner-pin') {
    requireRole(principal, [ROLES.OWNER, ROLES.ADMIN], 'Only property owners can manage the Owner Master PIN.');
    await enforceRateLimit(clientIp, 'auth-pin', 10, 60_000, true);
    const body = await readJsonBody(req);
    const action = body.action === 'verify' ? 'verify' : 'set';
    const pin = validatePinFormat(body.pin);

    if (principal.isDemo || !String(principal.sub).startsWith('usr_')) {
      throw new HttpError(400, 'Sign in or create a S.E.E. Owner account to persist an Owner Master PIN.');
    }
    const user = await store.getUserById(principal.sub);
    if (!user) throw new HttpError(404, 'User account not found.');

    if (action === 'set') {
      const pinHash = hashSecret(pin);
      await store.updateUser(user.id, { ownerPinHash: pinHash });
      await store.writeAuditLog('auth.owner_pin_set', {
        actorId: user.id,
        actorRole: user.role,
        ipAddress: clientIp
      });
      sendJson(res, 200, { ok: true, hasOwnerPin: true });
      return true;
    }

    if (!user.ownerPinHash) {
      throw new HttpError(400, 'No Owner Master PIN is configured on this account.');
    }
    const matched = verifySecret(pin, user.ownerPinHash);
    if (!matched) {
      await store.writeAuditLog('auth.owner_pin_failed', {
        actorId: user.id,
        actorRole: user.role,
        ipAddress: clientIp
      });
      throw new HttpError(403, 'Incorrect Owner Master PIN.');
    }
    sendJson(res, 200, { ok: true, verified: true });
    return true;
  }

  // DELETE /api/auth/account — NDPA/GDPR right-to-erasure (permanently deletes user, sessions & owned meters)
  if (method === 'DELETE' && pathname === '/api/auth/account') {
    await enforceRateLimit(clientIp, 'account-delete', 5, 60_000, true);
    const body = await readJsonBody(req);

    if (principal.isDemo || !String(principal.sub).startsWith('usr_')) {
      const owned = await store.listAccountsByOwner(principal.sub);
      for (const item of owned) {
        await store.deleteAccount(item.meterKey);
      }
      if (principal.jti) await store.revokeSession(principal.jti);
      sendJson(
        res,
        200,
        { ok: true, deleted: true, deletedAccounts: owned.length },
        { 'Set-Cookie': sessions.clearSessionCookie(isHttps) }
      );
      return true;
    }

    const user = await store.getUserById(principal.sub);
    if (!user) throw new HttpError(404, 'Account not found.');

    if (!body.password || !verifySecret(String(body.password), user.passwordHash)) {
      throw new HttpError(403, 'Confirm your current password to permanently delete your account.');
    }

    const result = await store.deleteUserAndData(user.id);
    await store.writeAuditLog('account.deleted', {
      actorId: user.id,
      actorRole: user.role,
      ipAddress: clientIp,
      detail: { deletedAccounts: result.deletedAccounts }
    });
    emitSecurityLog('account.deleted', { actorId: user.id, deletedAccounts: result.deletedAccounts, ip: clientIp });

    sendJson(
      res,
      200,
      { ok: true, deleted: true, deletedAccounts: result.deletedAccounts },
      { 'Set-Cookie': sessions.clearSessionCookie(isHttps) }
    );
    return true;
  }

  return false;
}
