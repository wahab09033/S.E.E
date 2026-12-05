import crypto from 'node:crypto';

/**
 * Real Solarman / Deye / Felicity / Sunsynk Open API v1.0 Adapter
 * Connects to installed hybrid solar inverters via their existing Wi-Fi logger.
 */
export class SolarmanAdapter {
  constructor(cfg) {
    this.cfg = cfg;
    this.tokenCache = { accessToken: null, expiresAt: 0 };
  }

  isLive() {
    return Boolean(this.cfg?.enabled);
  }

  static sha256Password(plain) {
    return crypto.createHash('sha256').update(plain, 'utf8').digest('hex');
  }

  async getAccessToken() {
    const now = Date.now();
    if (this.tokenCache.accessToken && now < this.tokenCache.expiresAt - 60_000) {
      return this.tokenCache.accessToken;
    }
    const url = `${this.cfg.baseUrl}/account/v1.0/token?appId=${encodeURIComponent(this.cfg.appId)}&language=en`;
    const res = await fetch(url, {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        appSecret: this.cfg.appSecret,
        email: this.cfg.email,
        password: SolarmanAdapter.sha256Password(this.cfg.password)
      })
    });
    const data = await res.json();
    if (!data.success || !data.access_token) {
      throw new Error(`Solarman auth failed: ${data.msg || res.status}`);
    }
    this.tokenCache = {
      accessToken: data.access_token,
      expiresAt: now + (Number(data.expires_in) || 3600) * 1000
    };
    return this.tokenCache.accessToken;
  }

  async getRealTimeTelemetry(stationIdOverride) {
    const stationId = stationIdOverride || this.cfg.stationId;
    if (!this.isLive() || !stationId) {
      return { simulated: true, telemetry: null };
    }
    const token = await this.getAccessToken();
    const res = await fetch(`${this.cfg.baseUrl}/station/v1.0/realTime?language=en`, {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ stationId: Number(stationId) || stationId })
    });
    const data = await res.json();
    if (!data.success) {
      throw new Error(`Solarman telemetry failed: ${data.msg || res.status}`);
    }
    // Solarman returns watts; normalize to kW
    const toKw = (w) => (typeof w === 'number' ? parseFloat((Math.max(0, w) / 1000).toFixed(2)) : 0);
    return {
      simulated: false,
      telemetry: {
        solarKw: toKw(data.generationPower),
        loadKw: toKw(data.usePower),
        gridKw: toKw(data.purchasePower ?? data.wirePower),
        batterySocPct: typeof data.batterySoc === 'number' ? Math.round(data.batterySoc) : null,
        batteryPowerKw: typeof data.batteryPower === 'number' ? parseFloat((data.batteryPower / 1000).toFixed(2)) : 0,
        lastUpdateEpoch: data.lastUpdateTime || Math.floor(Date.now() / 1000)
      }
    };
  }
}
