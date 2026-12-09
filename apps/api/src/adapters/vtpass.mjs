import crypto from 'node:crypto';

export const DISCO_REGISTRY = {
  IKEDC:  { serviceID: 'ikeja-electric',        name: 'Ikeja Electric',          area: 'Lekki Phase 1, Lagos',          feeder: 'Ikeja 33kV Express',     band: 'A', rate: 209.50 },
  EKEDC:  { serviceID: 'eko-electric',          name: 'Eko Electric',            area: 'Victoria Island, Lagos',        feeder: 'Eko Island 33kV',        band: 'A', rate: 209.50 },
  AEDC:   { serviceID: 'abuja-electric',        name: 'Abuja Electric',          area: 'Maitama, FCT Abuja',            feeder: 'Abuja Central 33kV',     band: 'A', rate: 209.50 },
  IBEDC:  { serviceID: 'ibadan-electric',       name: 'Ibadan Electric',         area: 'Bodija, Ibadan',                feeder: 'Ibadan North 33kV',      band: 'A', rate: 209.50 },
  EEDC:   { serviceID: 'enugu-electric',        name: 'Enugu Electric',          area: 'Independence Layout, Enugu',    feeder: 'Enugu Metro 33kV',       band: 'A', rate: 209.50 },
  PHED:   { serviceID: 'portharcourt-electric', name: 'Port Harcourt Electric',  area: 'GRA Phase 2, Port Harcourt',    feeder: 'PH Industrial 33kV',     band: 'A', rate: 209.50 },
  KEDCO:  { serviceID: 'kano-electric',         name: 'Kano Electric',           area: 'Nasarawa GRA, Kano',            feeder: 'Kano Central 33kV',      band: 'A', rate: 209.50 },
  KAEDCO: { serviceID: 'kaduna-electric',       name: 'Kaduna Electric',         area: 'Barnawa GRA, Kaduna',           feeder: 'Kaduna South 33kV',      band: 'A', rate: 209.50 },
  JEDC:   { serviceID: 'jos-electric',          name: 'Jos Electric',            area: 'Rayfield, Jos',                 feeder: 'Jos Plateau 33kV',       band: 'A', rate: 209.50 },
  BEDC:   { serviceID: 'benin-electric',        name: 'Benin Electric',          area: 'GRA Benin City, Edo',           feeder: 'Benin Metro 33kV',       band: 'A', rate: 209.50 },
  YEDC:   { serviceID: 'yola-electric',         name: 'Yola Electric',           area: 'Jimeta, Yola',                  feeder: 'Yola North 33kV',        band: 'A', rate: 209.50 }
};

export function getSupportedDiscos() {
  return Object.entries(DISCO_REGISTRY).map(([code, meta]) => ({
    code,
    serviceID: meta.serviceID,
    name: meta.name,
    area: meta.area
  }));
}

function parseBandFromVtpassContent(content, fallbackBand = 'A') {
  const raw = String(
    content?.Customer_Account_Type ||
    content?.Tariff_Class ||
    content?.Band ||
    content?.band ||
    ''
  ).toUpperCase();
  const m = raw.match(/BAND\s*([A-E])|\b([A-E])\b/);
  const band = (m && (m[1] || m[2])) || fallbackBand;
  const bandRates = { A: 209.50, B: 140.80, C: 102.50, D: 68.00, E: 52.00 };
  const bandHours = { A: 20, B: 16, C: 12, D: 8, E: 4 };
  return {
    band,
    rate: bandRates[band] || 209.50,
    minDailyHours: bandHours[band] || 20
  };
}

function formatStsToken(rawVal, fallbackLabel = 'POSTPAID-RECEIPT') {
  const raw = String(rawVal || '');
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits.length >= 16) {
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
  }
  return raw.trim() || fallbackLabel;
}

/**
 * Production VTPass Nigerian DisCo STS Metering & Electricity Vending Adapter
 * Covers all 11 licensed Nigerian DisCos with Verify, Vend, and Auto-Requery.
 * Automatically switches between Live/Sandbox VTPass API and Simulator fallback.
 */
export class VtpassAdapter {
  constructor(cfg, fetchImpl = globalThis.fetch) {
    this.cfg = cfg;
    this.fetchImpl = fetchImpl;
  }

  isLive() {
    return Boolean(this.cfg?.enabled);
  }

  getMode() {
    return this.isLive() ? (this.cfg?.mode || 'sandbox') : 'simulator';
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

  _headers() {
    return {
      'Content-Type': 'application/json',
      'api-key': this.cfg.apiKey,
      'secret-key': this.cfg.secretKey
    };
  }

  async verifyMeter({ discoCode = 'IKEDC', meterNumber, meterType = 'prepaid' }) {
    const digits = String(meterNumber || '').replace(/\D/g, '');
    if (digits.length < 11 || digits.length > 13) {
      throw new Error('Meter number must be 11 to 13 digits.');
    }
    const isVtpassSandboxTestMeter =
      this.isLive() &&
      this.cfg?.mode === 'sandbox' &&
      (digits === '1111111111111' || digits === '1010101010101');
    if (!isVtpassSandboxTestMeter && /^(\d)\1+$/.test(digits)) {
      throw new Error(
        this.isLive() && this.cfg?.mode === 'sandbox'
          ? 'VTpass Sandbox prepaid test meter must be exactly 13 ones: 1111111111111'
          : 'Invalid repeating meter serial number.'
      );
    }

    const rawCode = String(discoCode || 'IKEDC').toUpperCase();
    const normDiscoCode = rawCode === 'JED' ? 'JEDC' : rawCode;
    const disco = DISCO_REGISTRY[normDiscoCode] || DISCO_REGISTRY.IKEDC;
    const resolvedDiscoCode = normDiscoCode in DISCO_REGISTRY ? normDiscoCode : 'IKEDC';
    const normType = meterType === 'postpaid' ? 'postpaid' : 'prepaid';

    if (this.isLive()) {
      const res = await this.fetchImpl(`${this.cfg.baseUrl}/merchant-verify`, {
        method: 'POST',
        signal: AbortSignal.timeout(12000),
        headers: this._headers(),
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
      const bandMeta = parseBandFromVtpassContent(content, disco.band);
      return {
        simulated: false,
        mode: this.cfg.mode,
        provider: `VTPass (${this.cfg.mode})`,
        discoCode: resolvedDiscoCode,
        discoName: disco.name,
        serviceID: disco.serviceID,
        meterNumber: VtpassAdapter.formatMeterDigits(digits),
        meterRaw: digits,
        meterType: normType,
        customerName: String(content.Customer_Name || 'Verified Customer').trim(),
        address: String(content.Address || disco.area).trim(),
        businessUnit: content.Business_Unit || '',
        canVend: content.Can_Vend !== 'no',
        band: bandMeta.band,
        tariffRate: bandMeta.rate,
        minDailyHours: bandMeta.minDailyHours,
        arrearsNgn: Number(String(content.Customer_Arrears || '0').replace(/[^0-9.-]/g, '')) || 0,
        minPurchaseNgn: Number(String(content.Min_Purchase_Amount || '500').replace(/[^0-9.]/g, '')) || 500
      };
    }

    // Deterministic local simulator fallback across ALL 11 DisCos & 5 NERC Bands (A–E)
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
      mode: 'simulator',
      provider: 'S.E.E. Local DisCo Simulator',
      discoCode: resolvedDiscoCode,
      discoName: disco.name,
      serviceID: disco.serviceID,
      meterNumber: VtpassAdapter.formatMeterDigits(digits),
      meterRaw: digits,
      meterType: normType,
      customerName,
      address: digits === '01428920412' ? 'Plot 14 Admiralty Way, Lekki Phase 1, Lagos' : `Plot ${10 + (hash % 45)}, ${disco.area}`,
      businessUnit: disco.feeder,
      canVend: true,
      band: pickedBand.band,
      tariffRate: pickedBand.rate,
      minDailyHours: pickedBand.minHours,
      arrearsNgn: 0,
      minPurchaseNgn: 500
    };
  }

  async requeryTransaction(requestId) {
    if (!this.isLive()) {
      return { simulated: true, status: 'delivered', requestId };
    }
    const res = await this.fetchImpl(`${this.cfg.baseUrl}/requery`, {
      method: 'POST',
      signal: AbortSignal.timeout(12000),
      headers: this._headers(),
      body: JSON.stringify({ request_id: String(requestId || '').trim() })
    });
    const data = await res.json();
    const tx = data?.content?.transactions || {};
    const status = String(tx.status || '').toLowerCase();
    const rawToken = data.purchased_code || data.token || data.mainToken || '';
    return {
      simulated: false,
      code: data.code,
      status: status || (data.code === '000' ? 'delivered' : 'pending'),
      requestId,
      provider: `VTPass (${this.cfg.mode})`,
      token: rawToken ? formatStsToken(rawToken) : '',
      units: Number(String(data.units || data.mainTokenUnits || '').replace(/[^0-9.]/g, '')) || 0,
      amountNgn: Number(tx.amount || data.amount || 0),
      responseDescription: data.response_description || ''
    };
  }

  async vendElectricity({ discoCode = 'IKEDC', meterNumber, meterType = 'prepaid', amountNgn, phone = '08034128920', tariffRate, requestId: providedRequestId }) {
    const digits = String(meterNumber || '').replace(/\D/g, '');
    const amount = Math.round(Number(amountNgn) || 0);
    if (amount < 500 || amount > 500_000) {
      throw new Error('Amount must be between ₦500 and ₦500,000.');
    }
    const rawCode = String(discoCode || 'IKEDC').toUpperCase();
    const normDiscoCode = rawCode === 'JED' ? 'JEDC' : rawCode;
    const disco = DISCO_REGISTRY[normDiscoCode] || DISCO_REGISTRY.IKEDC;
    const resolvedDiscoCode = normDiscoCode in DISCO_REGISTRY ? normDiscoCode : 'IKEDC';
    const normType = meterType === 'postpaid' ? 'postpaid' : 'prepaid';
    const rate = Number(tariffRate) || disco.rate;
    const requestId = providedRequestId || VtpassAdapter.buildRequestId();

    if (this.isLive()) {
      const res = await this.fetchImpl(`${this.cfg.baseUrl}/pay`, {
        method: 'POST',
        signal: AbortSignal.timeout(18000),
        headers: this._headers(),
        body: JSON.stringify({
          request_id: requestId,
          serviceID: disco.serviceID,
          billersCode: digits,
          variation_code: normType,
          amount,
          phone: String(phone || '08034128920').replace(/[^0-9+]/g, '').slice(0, 16)
        })
      });
      let data = await res.json();

      // Handle VTPass "099 TRANSACTION IS PROCESSING" cleanly with bounded auto-requery
      if (data.code === '099') {
        for (let attempt = 0; attempt < 2; attempt++) {
          await new Promise((r) => setTimeout(r, 1200));
          const reqData = await this.requeryTransaction(requestId);
          if (reqData.code === '000' && (reqData.token || normType === 'postpaid')) {
            data = {
              code: '000',
              purchased_code: reqData.token,
              units: reqData.units
            };
            break;
          }
        }
      }

      if (data.code !== '000') {
        const err = new Error(data.response_description || 'VTPass vending failed.');
        err.vtpassCode = data.code;
        err.requestId = requestId;
        throw err;
      }

      const rawToken = data.purchased_code || data.token || data.mainToken || '';
      const formattedToken = formatStsToken(rawToken, normType === 'postpaid' ? `POSTPAID-${requestId.slice(-8)}` : 'TOKEN-PENDING');
      const kwh = parseFloat(((amount / 1.075) / rate).toFixed(1));
      const parsedUnits = Number(String(data.units || data.mainTokenUnits || '').replace(/[^0-9.]/g, ''));

      return {
        simulated: false,
        mode: this.cfg.mode,
        provider: `VTPass (${this.cfg.mode})`,
        txId: requestId,
        discoCode: resolvedDiscoCode,
        discoName: disco.name,
        meterNumber: VtpassAdapter.formatMeterDigits(digits),
        meterType: normType,
        amountNgn: amount,
        kwhCredited: parsedUnits > 0 ? parsedUnits : kwh,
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
      mode: 'simulator',
      provider: 'S.E.E. Local STS Simulator',
      txId: `SEE-${crypto.randomInt(10000, 99999)}`,
      discoCode: resolvedDiscoCode,
      discoName: disco.name,
      meterNumber: VtpassAdapter.formatMeterDigits(digits),
      meterType: normType,
      amountNgn: amount,
      kwhCredited,
      token: normType === 'postpaid' ? `BILL-${requestId.slice(-8).toUpperCase()}` : tokenGroups.join(' '),
      timestamp: new Date().toISOString()
    };
  }
}
