import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const API_ROOT = path.resolve(__dirname, '..');
export const MONOREPO_ROOT = path.resolve(__dirname, '..', '..', '..');

function loadDotEnv(filePath) {
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadDotEnv(path.join(MONOREPO_ROOT, '.env'));

export function getConfig() {
  const vtpassMode = (process.env.VTPASS_MODE || 'sandbox').toLowerCase() === 'live' ? 'live' : 'sandbox';
  return {
    port: parseInt(process.env.PORT || '3400', 10),
    host: process.env.HOST || '127.0.0.1',
    database: {
      url: (process.env.DATABASE_URL || process.env.POSTGRES_URL || '').trim()
    },
    security: {
      sessionSecret: (process.env.SEE_SESSION_SECRET || '').trim(),
      apiBearerToken: (process.env.SEE_API_TOKEN || '').trim(),
      paystackSecretKey: (process.env.PAYSTACK_SECRET_KEY || '').trim(),
      paystackPublicKey: (process.env.PAYSTACK_PUBLIC_KEY || '').trim(),
      compressorCooldownSec: parseInt(process.env.SEE_COMPRESSOR_COOLDOWN_SEC || '180', 10),
      maxSseClientsTotal: 20,
      maxSseClientsPerIp: 3
    },
    tuya: {
      baseUrl: (process.env.TUYA_BASE_URL || 'https://openapi.tuyaeu.com').replace(/\/$/, ''),
      clientId: (process.env.TUYA_CLIENT_ID || '').trim(),
      clientSecret: (process.env.TUYA_CLIENT_SECRET || '').trim(),
      ctClampDeviceId: (process.env.TUYA_CT_CLAMP_DEVICE_ID || '').trim(),
      irBlasterId: (process.env.TUYA_IR_BLASTER_ID || '').trim(),
      acRemoteId: (process.env.TUYA_AC_REMOTE_ID || '').trim(),
      get enabled() { return Boolean(this.clientId && this.clientSecret); }
    },
    solarman: {
      baseUrl: (process.env.SOLARMAN_BASE_URL || 'https://globalapi.solarmanpv.com').replace(/\/$/, ''),
      appId: (process.env.SOLARMAN_APP_ID || '').trim(),
      appSecret: (process.env.SOLARMAN_APP_SECRET || '').trim(),
      email: (process.env.SOLARMAN_EMAIL || '').trim(),
      password: (process.env.SOLARMAN_PASSWORD || '').trim(),
      stationId: (process.env.SOLARMAN_STATION_ID || '').trim(),
      get enabled() { return Boolean(this.appId && this.appSecret && this.email && this.password && this.stationId); }
    },
    vtpass: {
      mode: vtpassMode,
      baseUrl: vtpassMode === 'live' ? 'https://vtpass.com/api' : 'https://sandbox.vtpass.com/api',
      apiKey: (process.env.VTPASS_API_KEY || '').trim(),
      publicKey: (process.env.VTPASS_PUBLIC_KEY || '').trim(),
      secretKey: (process.env.VTPASS_SECRET_KEY || '').trim(),
      get enabled() { return Boolean(this.apiKey && this.secretKey); }
    }
  };
}
