import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { neon } from '@neondatabase/serverless';

export function createDefaultState(cfg) {
  return {
    version: 1,
    system: {
      powerSetup: { hasSolar: true, hasBattery: true, hasGenerator: true },
      telemetryMode: 'live',
      pairedHardware: { inverter: true, ctClamp: true, smartPlugs: true },
      meterType: 'prepaid',
      discoCode: 'IKEDC',
      discoName: 'Ikeja Electric',
      meterNumber: '0142 8920 412',
      holderName: 'Ada Okafor',
      tariffRate: 209.50,
      meterBalanceNgn: 21000,
      dailySpendCapNgn: 5000,
      inverterPriority: 'solar',
      isBlackout: false,
      isSurge: false,
      baseBatteryPct: 78,
      batteryCapacityKwh: 10.0,
      generatorFuelPct: 85,
      bandASupplyHours: 19.4
    },
    hardwareBindings: {
      ctClampDeviceId: cfg?.tuya?.ctClampDeviceId || '',
      solarmanStationId: cfg?.solarman?.stationId || '',
      irBlasterId: cfg?.tuya?.irBlasterId || '',
      acRemoteId: cfg?.tuya?.acRemoteId || '',
      deviceMap: {}
    },
    climate: {
      power: true,
      temp: 24,
      mode: 'cool',
      fan: 'auto'
    },
    devices: [
      { id: 'dev-1', name: 'Inverter Split AC (1.5 HP)', room: 'Living Room', cat: 'climate', watts: 920, baseWatts: 920, state: true, priority: 'eco', controlVal: 24 },
      { id: 'dev-2', name: '65" 4K OLED Smart TV', room: 'Living Room', cat: 'tv', watts: 115, baseWatts: 115, state: true, priority: 'eco', controlVal: 75 },
      { id: 'dev-11', name: 'Dolby Atmos Hi-Fi Soundbar', room: 'Living Room', cat: 'soundbar', watts: 45, baseWatts: 45, state: true, priority: 'eco', controlVal: 50 },
      { id: 'dev-3', name: 'Fiber Wi-Fi Gateway & Mesh', room: 'Living Room', cat: 'wifi', watts: 25, baseWatts: 25, state: true, priority: 'essential' },
      { id: 'dev-4', name: 'Inverter Split AC (1.0 HP)', room: 'Master Bedroom', cat: 'climate', watts: 280, baseWatts: 280, state: true, priority: 'eco', controlVal: 26 },
      { id: 'dev-5', name: 'Inverter Refrigerator', room: 'Kitchen', cat: 'fridge', watts: 180, baseWatts: 180, state: true, priority: 'essential', controlVal: 4 },
      { id: 'dev-6', name: 'Deep Chest Freezer', room: 'Kitchen', cat: 'freezer', watts: 130, baseWatts: 130, state: true, priority: 'essential', controlVal: -18 },
      { id: 'dev-7', name: 'Water Booster Pump', room: 'Compound', cat: 'pump', watts: 450, baseWatts: 450, state: false, priority: 'shed', controlVal: 2.8 },
      { id: 'dev-8', name: 'Solar Security Floodlights', room: 'Compound', cat: 'lighting', watts: 80, baseWatts: 80, state: true, priority: 'essential', controlVal: 80 },
      { id: 'dev-9', name: 'Smart Storage Geyser (100L)', room: 'Kitchen', cat: 'heating', watts: 1650, baseWatts: 1650, state: true, priority: 'shed', controlVal: 65 },
      { id: 'dev-10', name: 'Level 2 Smart EV Wallbox', room: 'Compound', cat: 'ev', watts: 3680, baseWatts: 3680, state: false, priority: 'shed', controlVal: 16 }
    ],
    activityLog: [
      { type: 'warn', time: '14:12', title: 'Voltage Dip Protected (178V)', detail: 'DB Clamp isolated Living Room AC for 90s until 230V stabilized.' },
      { type: 'neutral', time: '11:04', title: 'IKEDC Feeder Outage (36m)', detail: 'Seamless 12ms transfer to backup supply. Grid restored at 11:40.' },
      { type: 'ok', time: '08:30', title: 'Band A Tariff Verified', detail: 'Active rate locked at ₦209.50/kWh · 20h daily SLA window.' }
    ],
    vendingHistory: [
      {
        id: 'SEE-88412',
        dateLabel: '18 Nov · 14:22',
        discoCode: 'IKEDC',
        meterNo: '0142 8920 412',
        amountNgn: 25000,
        kwh: 111.0,
        method: 'Bank Transfer',
        token: '4819 2048 9182 0491 3382',
        applied: true
      }
    ],
    verifiedPayments: {},     // { [paystackRef]: { amountNgn, verifiedAt, consumed } }
    idempotencyLedger: {},    // { [idempotencyKey]: { receipt, meterBalanceNgn } }
    lastSwitchTimestamps: {}, // { [deviceId]: epochMs } for anti-short-cycle protection
    accounts: {},             // { [meterDigits]: { ...account, ownerUserId } }
    users: {},                // { [userId]: { id, email, fullName, passwordHash, role, ownerPinHash, failedLoginCount, lockedUntil, createdAt, updatedAt } }
    sessions: {},             // { [jti]: { jti, userId, role, revoked, expiresAt, createdAt, ipAddress } }
    auditLogs: []             // Recent security audit events
  };
}

function normalizeState(parsed, cfg) {
  const base = createDefaultState(cfg);
  if (!parsed || parsed.version !== 1 || !parsed.system) return base;
  return {
    ...base,
    ...parsed,
    system: { ...base.system, ...parsed.system },
    hardwareBindings: { ...base.hardwareBindings, ...(parsed.hardwareBindings || {}) },
    climate: { ...base.climate, ...(parsed.climate || {}) },
    verifiedPayments: parsed.verifiedPayments || {},
    idempotencyLedger: parsed.idempotencyLedger || {},
    lastSwitchTimestamps: parsed.lastSwitchTimestamps || {},
    accounts: (parsed.accounts && typeof parsed.accounts === 'object' && !Array.isArray(parsed.accounts))
      ? parsed.accounts
      : {},
    users: (parsed.users && typeof parsed.users === 'object' && !Array.isArray(parsed.users))
      ? parsed.users
      : {},
    sessions: (parsed.sessions && typeof parsed.sessions === 'object' && !Array.isArray(parsed.sessions))
      ? parsed.sessions
      : {},
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs.slice(0, 200) : []
  };
}

export class StateStore {
  constructor(dbFilePath, cfg) {
    this.dbFilePath = dbFilePath;
    this.cfg = cfg;
    const dbUrl = cfg?.database?.url || '';
    this.sql = dbUrl ? neon(dbUrl) : null;
    this.schemaReadyPromise = null;
    this.state = this.sql ? createDefaultState(cfg) : this.loadLocal();
  }

  isPostgres() {
    return Boolean(this.sql);
  }

  getBackendName() {
    return this.sql ? 'neon-postgres' : 'local-json';
  }

  loadLocal() {
    try {
      if (fs.existsSync(this.dbFilePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.dbFilePath, 'utf8'));
        if (parsed && parsed.version === 1 && parsed.system) {
          return normalizeState(parsed, this.cfg);
        }
      }
    } catch {
      // Fallback cleanly to default state
    }
    const fresh = createDefaultState(this.cfg);
    this.saveLocal(fresh);
    return fresh;
  }

  saveLocal(nextState = this.state) {
    this.state = nextState;
    const dir = path.dirname(this.dbFilePath);
    fs.mkdirSync(dir, { recursive: true });
    // Unique atomic temp file prevents concurrent write collisions on Windows/Linux
    const uniq = `${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}`;
    const tmp = `${this.dbFilePath}.${uniq}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmp, this.dbFilePath);
    return this.state;
  }

  async ensureSchema() {
    if (!this.sql) return;
    if (!this.schemaReadyPromise) {
      this.schemaReadyPromise = (async () => {
        await this.sql`
          CREATE TABLE IF NOT EXISTS see_state (
            id VARCHAR(32) PRIMARY KEY,
            payload JSONB NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `;
        await this.sql`
          CREATE TABLE IF NOT EXISTS see_accounts (
            meter_key VARCHAR(16) PRIMARY KEY,
            owner_user_id VARCHAR(64) NOT NULL DEFAULT '',
            disco_code VARCHAR(16) NOT NULL DEFAULT 'IKEDC',
            linked_meter_number VARCHAR(32) NOT NULL DEFAULT '',
            theme VARCHAR(16) NOT NULL DEFAULT 'light',
            meter_balance_ngn DOUBLE PRECISION NOT NULL DEFAULT 0,
            tariff_rate DOUBLE PRECISION NOT NULL DEFAULT 209.5,
            payload JSONB NOT NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `;
        await this.sql`ALTER TABLE see_accounts ADD COLUMN IF NOT EXISTS owner_user_id VARCHAR(64) NOT NULL DEFAULT ''`;
        await this.sql`CREATE INDEX IF NOT EXISTS idx_see_accounts_owner ON see_accounts (owner_user_id)`;
        await this.sql`CREATE INDEX IF NOT EXISTS idx_see_accounts_disco ON see_accounts (disco_code)`;
        await this.sql`CREATE INDEX IF NOT EXISTS idx_see_accounts_updated ON see_accounts (updated_at DESC)`;

        await this.sql`
          CREATE TABLE IF NOT EXISTS see_users (
            id VARCHAR(64) PRIMARY KEY,
            email VARCHAR(120) UNIQUE NOT NULL,
            meter_key VARCHAR(16) NOT NULL DEFAULT '',
            full_name VARCHAR(80) NOT NULL DEFAULT '',
            password_hash TEXT NOT NULL,
            role VARCHAR(24) NOT NULL DEFAULT 'owner',
            owner_pin_hash TEXT NOT NULL DEFAULT '',
            failed_login_count INTEGER NOT NULL DEFAULT 0,
            locked_until TIMESTAMPTZ NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `;
        await this.sql`ALTER TABLE see_users ADD COLUMN IF NOT EXISTS meter_key VARCHAR(16) NOT NULL DEFAULT ''`;
        await this.sql`CREATE INDEX IF NOT EXISTS idx_see_users_email ON see_users (email)`;
        await this.sql`CREATE INDEX IF NOT EXISTS idx_see_users_meter_key ON see_users (meter_key)`;

        await this.sql`
          CREATE TABLE IF NOT EXISTS see_sessions (
            jti VARCHAR(64) PRIMARY KEY,
            user_id VARCHAR(64) NOT NULL,
            role VARCHAR(24) NOT NULL DEFAULT 'owner',
            revoked BOOLEAN NOT NULL DEFAULT FALSE,
            expires_at TIMESTAMPTZ NOT NULL,
            ip_address VARCHAR(64) NOT NULL DEFAULT '',
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `;
        await this.sql`CREATE INDEX IF NOT EXISTS idx_see_sessions_user ON see_sessions (user_id)`;
        await this.sql`CREATE INDEX IF NOT EXISTS idx_see_sessions_exp ON see_sessions (expires_at)`;

        await this.sql`
          CREATE TABLE IF NOT EXISTS see_rate_limits (
            bucket_key VARCHAR(128) PRIMARY KEY,
            count INTEGER NOT NULL DEFAULT 1,
            reset_at TIMESTAMPTZ NOT NULL
          )
        `;

        await this.sql`
          CREATE TABLE IF NOT EXISTS see_audit_logs (
            id BIGSERIAL PRIMARY KEY,
            event_type VARCHAR(64) NOT NULL,
            actor_id VARCHAR(64) NOT NULL DEFAULT '',
            actor_role VARCHAR(24) NOT NULL DEFAULT '',
            ip_address VARCHAR(64) NOT NULL DEFAULT '',
            detail JSONB NOT NULL DEFAULT '{}'::jsonb,
            created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
          )
        `;
        await this.sql`CREATE INDEX IF NOT EXISTS idx_see_audit_logs_created ON see_audit_logs (created_at DESC)`;
      })().catch((err) => {
        this.schemaReadyPromise = null;
        throw err;
      });
    }
    await this.schemaReadyPromise;
  }

  async ensureLoaded() {
    if (!this.sql) return this.state;
    await this.ensureSchema();
    const rows = await this.sql`SELECT payload FROM see_state WHERE id = 'primary' LIMIT 1`;
    if (rows.length > 0 && rows[0]?.payload) {
      const payload = typeof rows[0].payload === 'string' ? JSON.parse(rows[0].payload) : rows[0].payload;
      this.state = normalizeState(payload, this.cfg);
    } else {
      this.state = createDefaultState(this.cfg);
      await this.save(this.state);
    }
    return this.state;
  }

  async save(nextState = this.state) {
    this.state = nextState;
    if (!this.sql) {
      return this.saveLocal(this.state);
    }
    await this.ensureSchema();
    const { accounts, users, sessions, auditLogs, ...stateWithoutTables } = this.state;
    const serialized = JSON.stringify(stateWithoutTables);
    await this.sql`
      INSERT INTO see_state (id, payload, updated_at)
      VALUES ('primary', ${serialized}::jsonb, NOW())
      ON CONFLICT (id)
      DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
    `;
    return this.state;
  }

  /* ── Users (NIST SP 800-63B) ── */
  async getUserByEmail(email) {
    const clean = String(email || '').trim().toLowerCase();
    if (!clean) return null;
    if (!this.sql) {
      this.state.users = this.state.users || {};
      return Object.values(this.state.users).find(u => u.email === clean) || null;
    }
    await this.ensureSchema();
    const rows = await this.sql`
      SELECT id, email, meter_key, full_name, password_hash, role, owner_pin_hash, failed_login_count, locked_until, created_at, updated_at
      FROM see_users WHERE email = ${clean} LIMIT 1
    `;
    if (!rows.length) return null;
    const r = rows[0];
    return {
      id: r.id,
      email: r.email,
      meterKey: r.meter_key || '',
      fullName: r.full_name,
      passwordHash: r.password_hash,
      role: r.role,
      ownerPinHash: r.owner_pin_hash || '',
      failedLoginCount: Number(r.failed_login_count || 0),
      lockedUntil: r.locked_until ? new Date(r.locked_until).getTime() : 0,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    };
  }

  async getUserByMeterKey(meterKey) {
    const clean = String(meterKey || '').replace(/\D/g, '').slice(0, 13);
    if (clean.length < 11) return null;
    if (!this.sql) {
      this.state.users = this.state.users || {};
      return Object.values(this.state.users).find(u => u.meterKey === clean) || null;
    }
    await this.ensureSchema();
    const rows = await this.sql`
      SELECT id, email, meter_key, full_name, password_hash, role, owner_pin_hash, failed_login_count, locked_until, created_at, updated_at
      FROM see_users WHERE meter_key = ${clean} LIMIT 1
    `;
    if (!rows.length) return null;
    const r = rows[0];
    return {
      id: r.id,
      email: r.email,
      meterKey: r.meter_key || '',
      fullName: r.full_name,
      passwordHash: r.password_hash,
      role: r.role,
      ownerPinHash: r.owner_pin_hash || '',
      failedLoginCount: Number(r.failed_login_count || 0),
      lockedUntil: r.locked_until ? new Date(r.locked_until).getTime() : 0,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    };
  }

  async getUserById(userId) {
    if (!userId) return null;
    if (!this.sql) {
      this.state.users = this.state.users || {};
      return Object.prototype.hasOwnProperty.call(this.state.users, userId) ? this.state.users[userId] : null;
    }
    await this.ensureSchema();
    const rows = await this.sql`
      SELECT id, email, meter_key, full_name, password_hash, role, owner_pin_hash, failed_login_count, locked_until, created_at, updated_at
      FROM see_users WHERE id = ${userId} LIMIT 1
    `;
    if (!rows.length) return null;
    const r = rows[0];
    return {
      id: r.id,
      email: r.email,
      meterKey: r.meter_key || '',
      fullName: r.full_name,
      passwordHash: r.password_hash,
      role: r.role,
      ownerPinHash: r.owner_pin_hash || '',
      failedLoginCount: Number(r.failed_login_count || 0),
      lockedUntil: r.locked_until ? new Date(r.locked_until).getTime() : 0,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    };
  }

  async createUser({ email, meterKey = '', fullName, passwordHash, role = 'owner', ownerPinHash = '' }) {
    const id = `usr_${crypto.randomBytes(10).toString('hex')}`;
    const now = new Date().toISOString();
    const cleanMeter = String(meterKey || '').replace(/\D/g, '').slice(0, 13);
    const user = {
      id,
      email: email.toLowerCase(),
      meterKey: cleanMeter,
      fullName: fullName || '',
      passwordHash,
      role,
      ownerPinHash,
      failedLoginCount: 0,
      lockedUntil: 0,
      createdAt: now,
      updatedAt: now
    };
    if (!this.sql) {
      this.state.users = this.state.users || {};
      this.state.users[id] = user;
      this.saveLocal();
      return user;
    }
    await this.ensureSchema();
    await this.sql`
      INSERT INTO see_users (id, email, meter_key, full_name, password_hash, role, owner_pin_hash, failed_login_count, locked_until, created_at, updated_at)
      VALUES (${user.id}, ${user.email}, ${user.meterKey}, ${user.fullName}, ${user.passwordHash}, ${user.role}, ${user.ownerPinHash}, 0, NULL, NOW(), NOW())
    `;
    return user;
  }

  async updateUser(userId, patch) {
    if (!this.sql) {
      this.state.users = this.state.users || {};
      const existing = this.state.users[userId];
      if (!existing) return null;
      const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() };
      this.state.users[userId] = updated;
      this.saveLocal();
      return updated;
    }
    const existing = await this.getUserById(userId);
    if (!existing) return null;
    const next = { ...existing, ...patch };
    const lockedIso = next.lockedUntil && next.lockedUntil > 0 ? new Date(next.lockedUntil).toISOString() : null;
    await this.sql`
      UPDATE see_users
      SET full_name = ${next.fullName || ''},
          meter_key = ${next.meterKey || ''},
          password_hash = ${next.passwordHash},
          role = ${next.role},
          owner_pin_hash = ${next.ownerPinHash || ''},
          failed_login_count = ${Number(next.failedLoginCount || 0)},
          locked_until = ${lockedIso},
          updated_at = NOW()
      WHERE id = ${userId}
    `;
    return next;
  }

  async deleteUserAndData(userId) {
    if (!this.sql) {
      this.state.users = this.state.users || {};
      this.state.sessions = this.state.sessions || {};
      this.state.accounts = this.state.accounts || {};
      delete this.state.users[userId];
      for (const [jti, sess] of Object.entries(this.state.sessions)) {
        if (sess.userId === userId) delete this.state.sessions[jti];
      }
      let deletedAccounts = 0;
      for (const [meterKey, acc] of Object.entries(this.state.accounts)) {
        if (acc?.ownerUserId === userId) {
          delete this.state.accounts[meterKey];
          deletedAccounts++;
        }
      }
      this.saveLocal();
      return { deletedAccounts };
    }
    await this.ensureSchema();
    const accRows = await this.sql`DELETE FROM see_accounts WHERE owner_user_id = ${userId} RETURNING meter_key`;
    await this.sql`DELETE FROM see_sessions WHERE user_id = ${userId}`;
    await this.sql`DELETE FROM see_users WHERE id = ${userId}`;
    return { deletedAccounts: accRows.length };
  }

  /* ── Revocable Sessions ── */
  async createSessionRecord({ jti, userId, role, expiresAt, ipAddress = '' }) {
    if (!jti) return;
    if (!this.sql) {
      this.state.sessions = this.state.sessions || {};
      this.state.sessions[jti] = {
        jti,
        userId,
        role,
        revoked: false,
        expiresAt,
        ipAddress,
        createdAt: new Date().toISOString()
      };
      // Prune expired local sessions to keep JSON lean
      const now = Date.now();
      for (const [k, s] of Object.entries(this.state.sessions)) {
        if (s.expiresAt && s.expiresAt < now) delete this.state.sessions[k];
      }
      this.saveLocal();
      return;
    }
    await this.ensureSchema();
    await this.sql`
      INSERT INTO see_sessions (jti, user_id, role, revoked, expires_at, ip_address, created_at)
      VALUES (${jti}, ${userId}, ${role}, FALSE, ${new Date(expiresAt).toISOString()}, ${ipAddress}, NOW())
      ON CONFLICT (jti) DO NOTHING
    `;
  }

  async isSessionRevoked(jti) {
    if (!jti || jti === 'api-token') return false;
    if (!this.sql) {
      const s = this.state.sessions?.[jti];
      return Boolean(s && s.revoked === true);
    }
    await this.ensureSchema();
    const rows = await this.sql`SELECT revoked FROM see_sessions WHERE jti = ${jti} LIMIT 1`;
    if (!rows.length) return false;
    return Boolean(rows[0].revoked);
  }

  async revokeSession(jti) {
    if (!jti) return;
    if (!this.sql) {
      this.state.sessions = this.state.sessions || {};
      if (this.state.sessions[jti]) {
        this.state.sessions[jti].revoked = true;
      } else {
        this.state.sessions[jti] = { jti, revoked: true, expiresAt: Date.now() + 24 * 60 * 60 * 1000 };
      }
      this.saveLocal();
      return;
    }
    await this.ensureSchema();
    await this.sql`
      INSERT INTO see_sessions (jti, user_id, role, revoked, expires_at, created_at)
      VALUES (${jti}, 'revoked', 'none', TRUE, NOW() + INTERVAL '24 hours', NOW())
      ON CONFLICT (jti) DO UPDATE SET revoked = TRUE
    `;
  }

  async revokeAllUserSessions(userId) {
    if (!userId) return;
    if (!this.sql) {
      this.state.sessions = this.state.sessions || {};
      for (const s of Object.values(this.state.sessions)) {
        if (s.userId === userId) s.revoked = true;
      }
      this.saveLocal();
      return;
    }
    await this.ensureSchema();
    await this.sql`UPDATE see_sessions SET revoked = TRUE WHERE user_id = ${userId}`;
  }

  /* ── Per-Meter Accounts with Owner Isolation (IDOR protection) ── */
  async getAccountRecord(meterKey) {
    if (!this.sql) {
      this.state.accounts = this.state.accounts || {};
      if (!Object.prototype.hasOwnProperty.call(this.state.accounts, meterKey)) return null;
      const raw = this.state.accounts[meterKey];
      return { account: raw, ownerUserId: raw?.ownerUserId || '' };
    }
    await this.ensureSchema();
    const rows = await this.sql`SELECT payload, owner_user_id FROM see_accounts WHERE meter_key = ${meterKey} LIMIT 1`;
    if (rows.length === 0 || !rows[0]?.payload) return null;
    const payload = typeof rows[0].payload === 'string' ? JSON.parse(rows[0].payload) : rows[0].payload;
    return { account: payload, ownerUserId: rows[0].owner_user_id || payload?.ownerUserId || '' };
  }

  async getAccount(meterKey) {
    const rec = await this.getAccountRecord(meterKey);
    return rec ? rec.account : null;
  }

  async listAccountsByOwner(ownerUserId) {
    if (!ownerUserId) return [];
    if (!this.sql) {
      this.state.accounts = this.state.accounts || {};
      return Object.entries(this.state.accounts)
        .filter(([, acc]) => acc?.ownerUserId === ownerUserId)
        .map(([meterKey, acc]) => ({ meterKey, discoCode: acc.linkedDisCoCode || 'IKEDC', meterNumber: acc.linkedMeterNumber || meterKey }));
    }
    await this.ensureSchema();
    const rows = await this.sql`
      SELECT meter_key, disco_code, linked_meter_number FROM see_accounts
      WHERE owner_user_id = ${ownerUserId}
      ORDER BY updated_at DESC LIMIT 20
    `;
    return rows.map(r => ({ meterKey: r.meter_key, discoCode: r.disco_code, meterNumber: r.linked_meter_number }));
  }

  async upsertAccount(meterKey, account, ownerUserId = '') {
    const storedAccount = { ...account, ownerUserId: ownerUserId || account.ownerUserId || '' };
    if (!this.sql) {
      this.state.accounts = this.state.accounts || {};
      this.state.accounts[meterKey] = storedAccount;
      this.saveLocal();
      return storedAccount;
    }
    await this.ensureSchema();
    const serialized = JSON.stringify(storedAccount);
    await this.sql`
      INSERT INTO see_accounts (
        meter_key,
        owner_user_id,
        disco_code,
        linked_meter_number,
        theme,
        meter_balance_ngn,
        tariff_rate,
        payload,
        created_at,
        updated_at
      )
      VALUES (
        ${meterKey},
        ${storedAccount.ownerUserId},
        ${storedAccount.linkedDisCoCode || 'IKEDC'},
        ${storedAccount.linkedMeterNumber || ''},
        ${storedAccount.theme || 'light'},
        ${Number(storedAccount.currentMeterBal) || 0},
        ${Number(storedAccount.currentTariffRate) || 209.5},
        ${serialized}::jsonb,
        NOW(),
        NOW()
      )
      ON CONFLICT (meter_key)
      DO UPDATE SET
        owner_user_id = CASE WHEN see_accounts.owner_user_id = '' THEN EXCLUDED.owner_user_id ELSE see_accounts.owner_user_id END,
        disco_code = EXCLUDED.disco_code,
        linked_meter_number = EXCLUDED.linked_meter_number,
        theme = EXCLUDED.theme,
        meter_balance_ngn = EXCLUDED.meter_balance_ngn,
        tariff_rate = EXCLUDED.tariff_rate,
        payload = EXCLUDED.payload,
        updated_at = NOW()
    `;
    return storedAccount;
  }

  async deleteAccount(meterKey) {
    if (!this.sql) {
      this.state.accounts = this.state.accounts || {};
      const existed = Object.prototype.hasOwnProperty.call(this.state.accounts, meterKey);
      if (existed) {
        delete this.state.accounts[meterKey];
        this.saveLocal();
      }
      return existed;
    }
    await this.ensureSchema();
    const rows = await this.sql`DELETE FROM see_accounts WHERE meter_key = ${meterKey} RETURNING meter_key`;
    return rows.length > 0;
  }

  /* ── Distributed Rate Limiter (Neon Postgres atomic UPSERT) ── */
  async checkDistributedRateLimit(bucketKey, maxRequests, windowMs) {
    if (!this.sql) return null; // Caller uses in-memory RateLimiter for local mode
    try {
      await this.ensureSchema();
      const windowSec = Math.max(1, Math.ceil(windowMs / 1000));
      const rows = await this.sql`
        INSERT INTO see_rate_limits (bucket_key, count, reset_at)
        VALUES (${bucketKey}, 1, NOW() + (${windowSec} * INTERVAL '1 second'))
        ON CONFLICT (bucket_key) DO UPDATE SET
          count = CASE WHEN see_rate_limits.reset_at <= NOW() THEN 1 ELSE see_rate_limits.count + 1 END,
          reset_at = CASE WHEN see_rate_limits.reset_at <= NOW() THEN NOW() + (${windowSec} * INTERVAL '1 second') ELSE see_rate_limits.reset_at END
        RETURNING count, EXTRACT(EPOCH FROM (reset_at - NOW())) AS retry_sec
      `;
      if (!rows.length) return { allowed: true, retryAfterSec: 0 };
      const count = Number(rows[0].count || 1);
      const retryAfterSec = Math.max(1, Math.ceil(Number(rows[0].retry_sec || 1)));
      return { allowed: count <= maxRequests, retryAfterSec: count <= maxRequests ? 0 : retryAfterSec };
    } catch {
      return null; // Graceful fallback to in-memory limiter if DB hiccups
    }
  }

  /* ── Security Audit Log ── */
  async writeAuditLog(eventType, { actorId = '', actorRole = '', ipAddress = '', detail = {} } = {}) {
    const entry = {
      eventType,
      actorId,
      actorRole,
      ipAddress,
      detail,
      createdAt: new Date().toISOString()
    };
    if (!this.sql) {
      this.state.auditLogs = this.state.auditLogs || [];
      this.state.auditLogs.unshift(entry);
      if (this.state.auditLogs.length > 200) this.state.auditLogs.pop();
      this.saveLocal();
      return;
    }
    try {
      await this.ensureSchema();
      await this.sql`
        INSERT INTO see_audit_logs (event_type, actor_id, actor_role, ip_address, detail, created_at)
        VALUES (${eventType}, ${actorId}, ${actorRole}, ${ipAddress}, ${JSON.stringify(detail)}::jsonb, NOW())
      `;
    } catch {
      // Never block request lifecycle on audit write failure
    }
  }

  async addEvent(type, title, detail) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    this.state.activityLog.unshift({ type, time: `${hh}:${mm}`, title, detail });
    if (this.state.activityLog.length > 20) this.state.activityLog.pop();
    await this.save();
  }
}
