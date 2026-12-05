import crypto from 'node:crypto';

/**
 * Real Tuya IoT Cloud API v2.0 Adapter
 * Supports:
 *  - 16A UK Smart Energy Plugs (cur_power, cur_voltage, switch_1)
 *  - 20A–63A Wi-Fi Smart Breakers / Switches (Geyser, Pump, AC Power)
 *  - Whole-Home DIN-Rail Wi-Fi CT Clamp Meters (phase_a, cur_power, cur_voltage)
 *  - Wi-Fi Smart IR Blasters for Split ACs (temperature, Cool/Eco/Dry/Fan, fan speed)
 */
export class TuyaAdapter {
  constructor(cfg) {
    this.cfg = cfg;
    this.tokenCache = { accessToken: null, expiresAt: 0 };
  }

  isLive() {
    return Boolean(this.cfg?.enabled);
  }

  static sha256Hex(payload = '') {
    return crypto.createHash('sha256').update(payload, 'utf8').digest('hex');
  }

  /**
   * Builds Tuya Cloud API v2.0 canonical HMAC-SHA256 signature.
   */
  buildSignature({ method, pathWithQuery, body = '', accessToken = '', timestamp, nonce = '' }) {
    const contentHash = TuyaAdapter.sha256Hex(body);
    const stringToSign = [method.toUpperCase(), contentHash, '', pathWithQuery].join('\n');
    const signStr = `${this.cfg.clientId}${accessToken}${timestamp}${nonce}${stringToSign}`;
    return crypto
      .createHmac('sha256', this.cfg.clientSecret)
      .update(signStr, 'utf8')
      .digest('hex')
      .toUpperCase();
  }

  async getAccessToken() {
    const now = Date.now();
    if (this.tokenCache.accessToken && now < this.tokenCache.expiresAt - 60_000) {
      return this.tokenCache.accessToken;
    }
    const pathWithQuery = '/v1.0/token?grant_type=1';
    const t = String(now);
    const sign = this.buildSignature({ method: 'GET', pathWithQuery, timestamp: t });
    const res = await fetch(`${this.cfg.baseUrl}${pathWithQuery}`, {
      method: 'GET',
      signal: AbortSignal.timeout(8000),
      headers: {
        client_id: this.cfg.clientId,
        sign,
        t,
        sign_method: 'HMAC-SHA256'
      }
    });
    const data = await res.json();
    if (!data.success || !data.result?.access_token) {
      throw new Error(`Tuya auth failed: ${data.msg || res.status}`);
    }
    this.tokenCache = {
      accessToken: data.result.access_token,
      expiresAt: now + (data.result.expire_time || 7200) * 1000
    };
    return this.tokenCache.accessToken;
  }

  async request(method, pathWithQuery, bodyObj = null) {
    if (!this.isLive()) {
      return { simulated: true, result: null };
    }
    const accessToken = await this.getAccessToken();
    const body = bodyObj ? JSON.stringify(bodyObj) : '';
    const t = String(Date.now());
    const sign = this.buildSignature({ method, pathWithQuery, body, accessToken, timestamp: t });
    const res = await fetch(`${this.cfg.baseUrl}${pathWithQuery}`, {
      method,
      signal: AbortSignal.timeout(8000),
      headers: {
        client_id: this.cfg.clientId,
        access_token: accessToken,
        sign,
        t,
        sign_method: 'HMAC-SHA256',
        'Content-Type': 'application/json'
      },
      body: body || undefined
    });
    const data = await res.json();
    if (!data.success) {
      throw new Error(`Tuya API error (${pathWithQuery}): ${data.msg || data.code}`);
    }
    return { simulated: false, result: data.result };
  }

  static parseStatusList(statusList = []) {
    const map = {};
    for (const item of statusList) {
      map[item.code] = item.value;
    }
    const switchOn = typeof map.switch_1 === 'boolean'
      ? map.switch_1
      : (typeof map.switch === 'boolean' ? map.switch : null);
    // Tuya standard energy DPs: cur_power in 0.1W (dW), cur_voltage in 0.1V (dV), cur_current in mA
    const watts = typeof map.cur_power === 'number'
      ? Math.round(map.cur_power / 10)
      : (typeof map.power === 'number' ? Math.round(map.power / 10) : null);
    const voltage = typeof map.cur_voltage === 'number'
      ? parseFloat((map.cur_voltage / 10).toFixed(1))
      : null;
    const currentAmps = typeof map.cur_current === 'number'
      ? parseFloat((map.cur_current / 1000).toFixed(2))
      : null;
    return { switchOn, watts, voltage, currentAmps, raw: map };
  }

  async getDeviceStatus(tuyaDeviceId) {
    if (!this.isLive() || !tuyaDeviceId) {
      return { simulated: true, status: null };
    }
    const resp = await this.request('GET', `/v1.0/iot-03/devices/${encodeURIComponent(tuyaDeviceId)}/status`);
    return { simulated: false, status: TuyaAdapter.parseStatusList(resp.result || []) };
  }

  async setDeviceSwitch(tuyaDeviceId, turnOn, switchCode = 'switch_1') {
    if (!this.isLive() || !tuyaDeviceId) {
      return { simulated: true, switched: Boolean(turnOn) };
    }
    const resp = await this.request('POST', `/v1.0/iot-03/devices/${encodeURIComponent(tuyaDeviceId)}/commands`, {
      commands: [{ code: switchCode, value: Boolean(turnOn) }]
    });
    return { simulated: false, switched: Boolean(turnOn), result: resp.result };
  }

  async sendAcIrCommand({ irBlasterId, remoteId, power, mode = 'cool', temp = 24, fan = 'auto' }) {
    const blaster = irBlasterId || this.cfg.irBlasterId;
    const remote = remoteId || this.cfg.acRemoteId;
    if (!this.isLive() || !blaster || !remote) {
      return { simulated: true, power: Boolean(power), mode, temp, fan };
    }
    const modeMap = { cool: 0, heat: 1, auto: 2, fan: 3, dry: 4, eco: 0 };
    const windMap = { auto: 0, low: 1, med: 2, high: 3 };
    const resp = await this.request(
      'POST',
      `/v2.0/infrareds/${encodeURIComponent(blaster)}/air-conditioners/${encodeURIComponent(remote)}/scenes/command`,
      {
        power: power ? 1 : 0,
        mode: modeMap[mode] ?? 0,
        temp: Math.max(16, Math.min(30, Math.round(temp))),
        wind: windMap[fan] ?? 0
      }
    );
    return { simulated: false, power: Boolean(power), mode, temp, fan, result: resp.result };
  }

  async getCtClampTelemetry(clampDeviceId) {
    const id = clampDeviceId || this.cfg.ctClampDeviceId;
    if (!this.isLive() || !id) {
      return { simulated: true, telemetry: null };
    }
    const { status } = await this.getDeviceStatus(id);
    if (!status) return { simulated: true, telemetry: null };
    return {
      simulated: false,
      telemetry: {
        gridKw: typeof status.watts === 'number' ? parseFloat((status.watts / 1000).toFixed(2)) : null,
        voltageV: status.voltage,
        currentA: status.currentAmps,
        isBlackout: typeof status.voltage === 'number' ? status.voltage < 90 : false
      }
    };
  }
}
