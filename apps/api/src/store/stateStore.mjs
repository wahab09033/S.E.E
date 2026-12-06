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
    accounts: {}              // { [meterDigits]: isolated per-account profile & settings }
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
      : {}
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
    const { accounts, ...stateWithoutAccounts } = this.state;
    const serialized = JSON.stringify(stateWithoutAccounts);
    await this.sql`
      INSERT INTO see_state (id, payload, updated_at)
      VALUES ('primary', ${serialized}::jsonb, NOW())
      ON CONFLICT (id)
      DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()
    `;
    return this.state;
  }

  async getAccount(meterKey) {
    if (!this.sql) {
      this.state.accounts = this.state.accounts || {};
      return Object.prototype.hasOwnProperty.call(this.state.accounts, meterKey)
        ? this.state.accounts[meterKey]
        : null;
    }
    await this.ensureSchema();
    const rows = await this.sql`SELECT payload FROM see_accounts WHERE meter_key = ${meterKey} LIMIT 1`;
    if (rows.length === 0 || !rows[0]?.payload) return null;
    return typeof rows[0].payload === 'string' ? JSON.parse(rows[0].payload) : rows[0].payload;
  }

  async upsertAccount(meterKey, account) {
    if (!this.sql) {
      this.state.accounts = this.state.accounts || {};
      this.state.accounts[meterKey] = account;
      this.saveLocal();
      return account;
    }
    await this.ensureSchema();
    const serialized = JSON.stringify(account);
    await this.sql`
      INSERT INTO see_accounts (
        meter_key,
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
        ${account.linkedDisCoCode || 'IKEDC'},
        ${account.linkedMeterNumber || ''},
        ${account.theme || 'light'},
        ${Number(account.currentMeterBal) || 0},
        ${Number(account.currentTariffRate) || 209.5},
        ${serialized}::jsonb,
        NOW(),
        NOW()
      )
      ON CONFLICT (meter_key)
      DO UPDATE SET
        disco_code = EXCLUDED.disco_code,
        linked_meter_number = EXCLUDED.linked_meter_number,
        theme = EXCLUDED.theme,
        meter_balance_ngn = EXCLUDED.meter_balance_ngn,
        tariff_rate = EXCLUDED.tariff_rate,
        payload = EXCLUDED.payload,
        updated_at = NOW()
    `;
    return account;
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
