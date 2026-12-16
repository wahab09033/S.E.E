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
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

function toPublicUser(user) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName || '',
    role: user.role,
    hasOwnerPin: Boolean(user.ownerPinHash),
    createdAt: user.createdAt
  };
}

export async function handlePublicAuthRoute(req, res, pathname, method, clientIp, ctx) {
  const { store, sessions, enforceRateLimit } = ctx;
  const isHttps = req.headers['x-forwarded-proto'] === 'https' || Boolean(process.env.VERCEL);

  // POST /api/auth/session — scoped interactive demo session (strictly isolated from registered users' accounts)
  if (method === 'POST' && pathname === '/api/auth/session') {
    await enforceRateLimit(clientIp, 'auth-session', 30, 60_000, false);
    // Reuse existing valid non-revoked session if the client already holds one (prevents losing owned account on reload!)
    const existing = sessions.authenticateRequest(req, '');
    if (existing && existing.jti && !(await store.isSessionRevoked(existing.jti))) {
      sendJson(res, 200, {
        ok: true,
        authenticated: true,
        reused: true,
        role: existing.role,
        isDemo: Boolean(existing.isDemo)
      });
      return true;
    }
    const { payload, cookieHeader } = sessions.createSessionCookie({
      hid: 'primary',
      role: ROLES.OWNER,
      isDemo: true,
      ttlMs: SESSION_TTL_MS,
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
      { ok: true, authenticated: true, role: payload.role, isDemo: true },
      { 'Set-Cookie': cookieHeader }
    );
    return true;
  }

  // POST /api/auth/register — real NIST SP 800-63B user registration with scrypt password hashing
  if (method === 'POST' && pathname === '/api/auth/register') {
    await enforceRateLimit(clientIp, 'auth-register', 10, 60_000, true);
    const body = await readJsonBody(req);
    const email = normalizeEmail(body.email);
    const password = validatePasswordStrength(body.password);
    const fullName = String(body.fullName || '').replace(/[<>]/g, '').trim().slice(0, 80);
    const role = body.role === ROLES.TENANT ? ROLES.TENANT : ROLES.OWNER;
    const ownerPinHash = body.ownerPin ? hashSecret(validatePinFormat(body.ownerPin)) : '';

    const existing = await store.getUserByEmail(email);
    if (existing) {
      throw new HttpError(409, 'An account with this email already exists.');
    }

    const passwordHash = hashSecret(password);
    const user = await store.createUser({ email, fullName, passwordHash, role, ownerPinHash });

    const { payload, cookieHeader } = sessions.createSessionCookie({
      sub: user.id,
      email: user.email,
      role: user.role,
      hid: 'primary',
      isDemo: false,
      ttlMs: SESSION_TTL_MS,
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
      { ok: true, authenticated: true, user: toPublicUser(user) },
      { 'Set-Cookie': cookieHeader }
    );
    return true;
  }

  // POST /api/auth/login — scrypt verification + brute-force lockout + revocable session issuance
  if (method === 'POST' && pathname === '/api/auth/login') {
    await enforceRateLimit(clientIp, 'auth-login', 15, 60_000, true);
    const body = await readJsonBody(req);
    const email = normalizeEmail(body.email);
    const password = typeof body.password === 'string' ? body.password : '';
    if (!password) throw new HttpError(400, 'Password is required.');

    const user = await store.getUserByEmail(email);
    if (!user) {
      // Constant-time dummy scrypt work to avoid timing-based email enumeration
      verifySecret(password, 'scrypt$16384$8$1$00112233445566778899aabbccddeeff$00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff');
      emitSecurityLog('auth.login_failed', { reason: 'unknown_user', ip: clientIp });
      throw new HttpError(401, 'Invalid email or password.');
    }

    const now = Date.now();
    if (user.lockedUntil && user.lockedUntil > now) {
      const retryAfterSec = Math.max(1, Math.ceil((user.lockedUntil - now) / 1000));
      emitSecurityLog('auth.login_locked', { actorId: user.id, ip: clientIp, retryAfterSec });
      throw new HttpError(423, `Account temporarily locked after repeated failed attempts. Try again in ${Math.ceil(retryAfterSec / 60)} min.`, { retryAfterSec });
    }

    const valid = verifySecret(password, user.passwordHash);
    if (!valid) {
      const fails = (user.failedLoginCount || 0) + 1;
      const lockedUntil = fails >= MAX_FAILED_LOGINS ? now + LOCKOUT_MS : 0;
      await store.updateUser(user.id, { failedLoginCount: fails, lockedUntil });
      await store.writeAuditLog('auth.login_failed', {
        actorId: user.id,
        actorRole: user.role,
        ipAddress: clientIp,
        detail: { failedLoginCount: fails, locked: Boolean(lockedUntil) }
      });
      emitSecurityLog('auth.login_failed', { actorId: user.id, fails, locked: Boolean(lockedUntil), ip: clientIp });
      if (lockedUntil) {
        throw new HttpError(423, 'Account locked for 15 minutes after 5 failed sign-in attempts.', { retryAfterSec: Math.ceil(LOCKOUT_MS / 1000) });
      }
      throw new HttpError(401, 'Invalid email or password.');
    }

    if (user.failedLoginCount > 0 || user.lockedUntil) {
      await store.updateUser(user.id, { failedLoginCount: 0, lockedUntil: 0 });
    }

    const { payload, cookieHeader } = sessions.createSessionCookie({
      sub: user.id,
      email: user.email,
      role: user.role,
      hid: 'primary',
      isDemo: false,
      ttlMs: SESSION_TTL_MS,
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
      { ok: true, authenticated: true, user: toPublicUser(user) },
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
    if (!principal.isDemo && principal.sub && principal.sub.startsWith('usr_')) {
      const user = await store.getUserById(principal.sub);
      if (user) {
        sendJson(res, 200, {
          ok: true,
          authenticated: true,
          isDemo: false,
          user: toPublicUser(user),
          ownedMeters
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
        fullName: principal.isDemo ? 'Guest Preview' : 'API Client',
        role: principal.role,
        hasOwnerPin: false
      },
      ownedMeters
    });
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
      // Demo session: delete any accounts created under this demo session and revoke session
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
