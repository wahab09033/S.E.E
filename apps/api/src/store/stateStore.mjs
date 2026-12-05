import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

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

export class StateStore {
  constructor(dbFilePath, cfg) {
    this.dbFilePath = dbFilePath;
    this.cfg = cfg;
    this.state = this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.dbFilePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.dbFilePath, 'utf8'));
        if (parsed && parsed.version === 1 && parsed.system) {
          parsed.verifiedPayments = parsed.verifiedPayments || {};
          parsed.idempotencyLedger = parsed.idempotencyLedger || {};
          parsed.lastSwitchTimestamps = parsed.lastSwitchTimestamps || {};
          parsed.accounts = (parsed.accounts && typeof parsed.accounts === 'object' && !Array.isArray(parsed.accounts))
            ? parsed.accounts
            : {};
          return parsed;
        }
      }
    } catch {
      // Fallback cleanly to default state
    }
    const fresh = createDefaultState(this.cfg);
    this.save(fresh);
    return fresh;
  }

  save(nextState = this.state) {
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

  addEvent(type, title, detail) {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    this.state.activityLog.unshift({ type, time: `${hh}:${mm}`, title, detail });
    if (this.state.activityLog.length > 20) this.state.activityLog.pop();
    this.save();
  }
}
