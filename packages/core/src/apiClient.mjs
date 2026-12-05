/**
 * @see/core/apiClient — Unified Authenticated Client for Web & Mobile (Expo)
 */
export class SeeApiClient {
  constructor({ baseUrl = '', bearerToken = '' } = {}) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.bearerToken = bearerToken;
  }

  async request(path, opts = {}) {
    const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
    if (this.bearerToken) headers.Authorization = `Bearer ${this.bearerToken}`;
    const res = await fetch(`${this.baseUrl}${path}`, {
      credentials: 'same-origin',
      ...opts,
      headers
    });
    const data = await res.json();
    if (!res.ok || data.ok === false) {
      const err = new Error(data.error || `HTTP ${res.status}`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  establishSession() {
    return this.request('/api/auth/session', { method: 'POST', body: '{}' });
  }

  getHealth() {
    return this.request('/api/health');
  }

  getState() {
    return this.request('/api/state');
  }

  toggleDevice(deviceId, payload) {
    return this.request(`/api/devices/${encodeURIComponent(deviceId)}/toggle`, {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  bindDevice(deviceId, tuyaDeviceId, switchCode = 'switch_1') {
    return this.request(`/api/devices/${encodeURIComponent(deviceId)}/bind`, {
      method: 'POST',
      body: JSON.stringify({ tuyaDeviceId, switchCode })
    });
  }

  controlClimate(payload) {
    return this.request('/api/climate/control', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  patchConfig(patch) {
    return this.request('/api/system/config', {
      method: 'PATCH',
      body: JSON.stringify(patch)
    });
  }

  verifyMeter(payload) {
    return this.request('/api/meters/verify', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  vendElectricity(payload, idempotencyKey) {
    return this.request('/api/vending/pay', {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {},
      body: JSON.stringify(payload)
    });
  }

  subscribeTelemetry(onFrame, onStatus) {
    if (typeof EventSource === 'undefined') return () => {};
    const es = new EventSource(`${this.baseUrl}/api/telemetry/stream`);
    es.addEventListener('telemetry', (evt) => {
      try {
        onFrame(JSON.parse(evt.data));
      } catch {}
    });
    es.onopen = () => onStatus?.('connected');
    es.onerror = () => onStatus?.('reconnecting');
    return () => es.close();
  }
}
