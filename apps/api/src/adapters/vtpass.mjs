import crypto from 'node:crypto';

const DISCO_REGISTRY = {
  IKEDC: { serviceID: 'ikeja-electric', name: 'Ikeja Electric', area: 'Lekki Phase 1, Lagos', feeder: 'Ikeja 33kV Express', band: 'A', rate: 209.50 },
  EKEDC: { serviceID: 'eko-electric', name: 'Eko Electric', area: 'Victoria Island, Lagos', feeder: 'Eko Island 33kV', band: 'A', rate: 209.50 },
  AEDC:  { serviceID: 'abuja-electric', name: 'Abuja Electric', area: 'Maitama, FCT Abuja', feeder: 'Abuja Central 33kV', band: 'A', rate: 209.50 },
  IBEDC: { serviceID: 'ibadan-electric', name: 'Ibadan Electric', area: 'Bodija, Ibadan', feeder: 'Ibadan North 33kV', band: 'A', rate: 209.50 },
  EEDC:  { serviceID: 'enugu-electric', name: 'Enugu Electric', area: 'Independence Layout, Enugu', feeder: 'Enugu Metro 33kV', band: 'A', rate: 209.50 },
  PHED:  { serviceID: 'portharcourt-electric', name: 'Port Harcourt Electric', area: 'GRA Phase 2, Port Harcourt', feeder: 'PH Industrial 33kV', band: 'A', rate: 209.50 }
};

/**
 * Real VTPass Nigerian DisCo STS Metering & Electricity Vending Adapter
 * Automatically switches between Live/Sandbox VTPass API and Simulator fallback.
 */
export class VtpassAdapter {
  constructor(cfg) {
    this.cfg = cfg;
  }

  isLive() {
    return Boolean(this.cfg?.enabled);
  }

  static formatMeterDigits(raw) {
    const clean = String(raw || '').replace(/\D/g, '').slice(0, 13);
    if (clean.length === 11) return `${clean.slice(0, 4)} ${clean.slice(4, 8)} ${clean.slice(8)}`;
    return clean.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
  }

  /**
   * VTPass requires request_id formatted in Africa/Lagos (UTC+1): YYYYMMDDHHmm + unique suffix.
   */
  static buildRequestId() {
    const lagosMs = Date.now() + 3600_000;
    const d = new Date(lagosMs);
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}`;
    const rand = crypto.randomBytes(4).toString('hex');
    return `${stamp}SEE${rand}`;
  }

  async verifyMeter({ discoCode = 'IKEDC', meterNumber, meterType = 'prepaid' }) {
    const digits = String(meterNumber || '').replace(/\D/g, '');
    if (digits.length < 11 || digits.length > 13) {
      throw new Error('Meter number must be 11 to 13 digits.');
    }
    if (/^(\d)\1+$/.test(digits)) {
      throw new Error('Invalid repeating meter serial number.');
    }
    const disco = DISCO_REGISTRY[discoCode] || DISCO_REGISTRY.IKEDC;
    const normType = meterType === 'postpaid' ? 'postpaid' : 'prepaid';

    if (this.isLive()) {
      const res = await fetch(`${this.cfg.baseUrl}/merchant-verify`, {
        method: 'POST',
        signal: AbortSignal.timeout(10000),
        headers: {
          'Content-Type': 'application/json',
          'api-key': this.cfg.apiKey,
          'secret-key': this.cfg.secretKey
        },
        body: JSON.stringify({
          billersCode: digits,
          serviceID: disco.serviceID,
          type: normType
        })
      });
      const data = await res.json();
      const content = data?.content || {};
      if (data.code !== '000' || content.error) {
        throw new Error(content.error || data.response_description || 'DisCo meter verification failed.');
      }
      return {
        simulated: false,
        provider: `VTPass (${this.cfg.mode})`,
        discoCode: Object.keys(DISCO_REGISTRY).find(k => DISCO_REGISTRY[k].serviceID === disco.serviceID) || discoCode,
        discoName: disco.name,
        meterNumber: VtpassAdapter.formatMeterDigits(digits),
        meterRaw: digits,
        meterType: normType,
        customerName: content.Customer_Name || 'Verified Customer',
        address: content.Address || disco.area,
        band: disco.band,
        tariffRate: disco.rate,
        arrearsNgn: Number(content.Customer_Arrears || 0),
        minPurchaseNgn: Number(content.Min_Purchase_Amount || 500)
      };
    }

    // Deterministic local simulator fallback across ALL 5 NERC Bands (A–E)
    const names = ['Ada Okafor', 'Chinedu Eze', 'Tunde Adeyemi', 'Amina Bello', 'Ngozi Nwosu', 'Femi Balogun'];
    const bandCatalog = [
      { band: 'A', rate: 209.50, minHours: 20 },
      { band: 'B', rate: 140.80, minHours: 16 },
      { band: 'C', rate: 102.50, minHours: 12 },
      { band: 'D', rate: 68.00, minHours: 8 },
      { band: 'E', rate: 52.00, minHours: 4 }
    ];
    const hash = [...digits].reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 997, 7);
    const customerName = digits === '01428920412' ? 'Ada Okafor' : names[hash % names.length];
    const pickedBand = digits === '01428920412' ? bandCatalog[0] : bandCatalog[hash % bandCatalog.length];
    return {
      simulated: true,
      provider: 'S.E.E. Local DisCo Simulator',
      discoCode: discoCode in DISCO_REGISTRY ? discoCode : 'IKEDC',
      discoName: disco.name,
      meterNumber: VtpassAdapter.formatMeterDigits(digits),
      meterRaw: digits,
      meterType: normType,
      customerName,
      address: digits === '01428920412' ? 'Plot 14 Admiralty Way, Lekki Phase 1, Lagos' : `Plot ${10 + (hash % 45)}, ${disco.area}`,
      band: pickedBand.band,
      tariffRate: pickedBand.rate,
      minDailyHours: pickedBand.minHours,
      arrearsNgn: 0,
      minPurchaseNgn: 500
    };
  }

  async vendElectricity({ discoCode = 'IKEDC', meterNumber, meterType = 'prepaid', amountNgn, phone = '08034128920', tariffRate }) {
    const digits = String(meterNumber || '').replace(/\D/g, '');
    const amount = Math.round(Number(amountNgn) || 0);
    if (amount < 500 || amount > 500_000) {
      throw new Error('Amount must be between ₦500 and ₦500,000.');
    }
    const disco = DISCO_REGISTRY[discoCode] || DISCO_REGISTRY.IKEDC;
    const normType = meterType === 'postpaid' ? 'postpaid' : 'prepaid';
    const rate = Number(tariffRate) || disco.rate;
    const requestId = VtpassAdapter.buildRequestId();

    if (this.isLive()) {
      const res = await fetch(`${this.cfg.baseUrl}/pay`, {
        method: 'POST',
        signal: AbortSignal.timeout(15000),
        headers: {
          'Content-Type': 'application/json',
          'api-key': this.cfg.apiKey,
          'secret-key': this.cfg.secretKey
        },
        body: JSON.stringify({
          request_id: requestId,
          serviceID: disco.serviceID,
          billersCode: digits,
          variation_code: normType,
          amount,
          phone
        })
      });
      const data = await res.json();
      if (data.code !== '000') {
        throw new Error(data.response_description || 'VTPass vending failed.');
      }
      const rawToken = String(data.purchased_code || data.token || '').replace(/[^0-9]/g, '');
      const formattedToken = rawToken.length >= 16
        ? rawToken.replace(/(\d{4})(?=\d)/g, '$1 ').trim()
        : (data.purchased_code || 'POSTPAID-RECEIPT');
      const kwh = parseFloat(((amount / 1.075) / rate).toFixed(1));
      return {
        simulated: false,
        provider: `VTPass (${this.cfg.mode})`,
        txId: requestId,
        discoCode,
        meterNumber: VtpassAdapter.formatMeterDigits(digits),
        meterType: normType,
        amountNgn: amount,
        kwhCredited: Number(String(data.units || '').replace(/[^0-9.]/g, '')) || kwh,
        token: formattedToken,
        timestamp: new Date().toISOString()
      };
    }

    // Simulator fallback (real NERC 7.5% VAT + 20-digit STS grouping)
    const tokenGroups = Array.from({ length: 5 }, () => String(crypto.randomInt(1000, 9999)));
    const baseNgn = amount / 1.075;
    const kwhCredited = parseFloat((baseNgn / rate).toFixed(1));
    return {
      simulated: true,
      provider: 'S.E.E. Local STS Simulator',
      txId: `SEE-${crypto.randomInt(10000, 99999)}`,
      discoCode,
      meterNumber: VtpassAdapter.formatMeterDigits(digits),
      meterType: normType,
      amountNgn: amount,
      kwhCredited,
      token: normType === 'postpaid' ? `BILL-${requestId.slice(-8).toUpperCase()}` : tokenGroups.join(' '),
      timestamp: new Date().toISOString()
    };
  }
}
