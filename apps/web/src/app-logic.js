// ==============================================================
    // CENTRALISED S.E.E. BRAND ASSET REGISTRY & THEME CONTROLLER
    // ==============================================================
    const SEE_BRAND = {
      name: 'S.E.E.',
      fullName: 'See Everything Energy',
      symbol: '/assets/media/media-046af6945ba2.svg',
      symbolLight: '/assets/media/media-8dbec4e20607.svg',
      symbolMonoBlack: '/assets/media/media-c2b014322523.svg',
      symbolMonoWhite: '/assets/media/media-c682a9ef67e6.svg',
      logoHoriz: '/assets/media/media-891ed8699a3f.svg',
      logoHorizLight: '/assets/media/media-2dca8dd861da.svg',
      logoPrimary: '/assets/media/media-1142c325dc6f.svg'
    };

    let currentAppTheme = 'dark'; // 'dark' (#17231F Flagship) | 'light' (#EAE8DC Warm Stone)
    let homeHeroUnitMode = 'kw';  // 'kw' | 'burn' | 'units'

    function setHomeHeroUnit(mode) {
      homeHeroUnitMode = (mode === 'burn' || mode === 'units') ? mode : 'kw';
      document.getElementById('btnHeroUnitKw')?.classList.toggle('active', homeHeroUnitMode === 'kw');
      document.getElementById('btnHeroUnitBurn')?.classList.toggle('active', homeHeroUnitMode === 'burn');
      document.getElementById('btnHeroUnitBal')?.classList.toggle('active', homeHeroUnitMode === 'units');
      if (typeof syncSlidingPill === 'function') syncSlidingPill('.f-seg-switch', '.f-seg-btn.active');
      if (typeof syncHomeDashboard === 'function') syncHomeDashboard();
    }

    function setAppTheme(mode, silent) {
      const next = mode === 'dark' ? 'dark' : 'light';
      const changed = currentAppTheme !== next;
      currentAppTheme = next;
      const vp = document.querySelector('.phone-screen-viewport');
      if (vp && changed && !silent) {
        vp.classList.add('theme-transitioning');
        clearTimeout(vp._themeFadeTimer);
        vp._themeFadeTimer = setTimeout(() => vp.classList.remove('theme-transitioning'), 280);
      }
      if (vp) vp.setAttribute('data-theme', next);
      if (document.body) document.body.setAttribute('data-theme', next);
      const pillLight = document.getElementById('pillThemeLight');
      const pillDark = document.getElementById('pillThemeDark');
      if (pillLight && pillDark) {
        pillLight.classList.toggle('active', next === 'light');
        pillDark.classList.toggle('active', next === 'dark');
      }
      const lbl = document.getElementById('btnThemeToggleLabel');
      if (lbl) lbl.innerText = next === 'dark' ? 'Light Theme' : 'Dark Theme';
      if (typeof syncProfileQuickSpecs === 'function') syncProfileQuickSpecs();
      if (!silent) {
        if (typeof saveAppState === 'function') saveAppState();
        if (typeof toast === 'function') toast(next === 'dark' ? 'S.E.E. Dark Theme (Deep Onyx) active' : 'S.E.E. Light Theme (Sand Ivory) active');
      }
      return currentAppTheme;
    }

    function toggleAppTheme() {
      return setAppTheme(currentAppTheme === 'dark' ? 'light' : 'dark');
    }

    // ==============================================================
    // FUNCTIONAL OPTION MODALS (SETTINGS, ACCOUNTS, PRIVACY, NOTIFICATIONS)
    // ==============================================================
    function closePrecisionModal() {
      if (typeof closePrecisionTuningModal === 'function') {
        closePrecisionTuningModal();
      } else {
        const p = document.getElementById('modalPrecisionControl');
        if (p) p.classList.remove('open');
      }
    }

    function openFunctionalOptionModal(type) {
      // Safely close all open modals and drawers
      document.querySelectorAll('.app-modal-sheet').forEach(m => m.classList.remove('open'));

      const cleanType = (type || 'settings').toLowerCase().trim();
      const targetId = 'modal' + cleanType.charAt(0).toUpperCase() + cleanType.slice(1) + 'Options';
      const targetModal = document.getElementById(targetId);
      if (targetModal) {
        if (cleanType === 'accounts' && typeof syncActiveAccountModalUI === 'function') {
          syncActiveAccountModalUI();
        }
        targetModal.classList.add('open');
        toast('Opened ' + cleanType.charAt(0).toUpperCase() + cleanType.slice(1) + ' Options');
      } else {
        console.warn('Target modal not found:', targetId);
      }
    }

    function closeFunctionalOptionModal(type) {
      const targetId = 'modal' + type.charAt(0).toUpperCase() + type.slice(1) + 'Options';
      const targetModal = document.getElementById(targetId);
      if (targetModal) {
        targetModal.classList.remove('open');
      }
    }

    function toggleOptionSwitch(el, featureName) {
      el.classList.toggle('off');
      const isEnabled = !el.classList.contains('off');
      if (el.id === 'switchSpendCap') {
        spendCapAutoShed = isEnabled;
        if (spendCapAutoShed) enforceSpendCapPolicy();
      }
      if (typeof saveAppState === 'function') saveAppState();
      toast((featureName || 'Option') + ': ' + (isEnabled ? 'Active ✓' : 'Disabled'));
    }

    let currentDailySpend = 5000;
    let currentDisplayUnit = 'NGN'; // 'NGN', 'kWh', or 'Percent'
    let currentTariffRate = 209.50; // NERC Band A default rate
    let currentInverterPriority = 'solar'; // 'solar', 'grid', 'battery'
    let powerSetup = { hasSolar: true, hasBattery: true, hasGenerator: true };
    let telemetryMode = 'live'; // 'live' | 'meter-only'
    let pairedHardware = { inverter: true, ctClamp: true, smartPlugs: true };
    let currentClimateMode = 'cool'; // 'cool' | 'eco' | 'dry' | 'fan'
    let currentClimateFan = 'auto'; // 'auto' | 'low' | 'med' | 'high'
    let bandASupplyHours = 19.4;
    let activityLogEvents = [
      { type: 'warn', time: '14:12', title: 'Voltage Dip Protected (178V)', detail: 'DB Clamp isolated Living Room AC for 90s until 230V stabilized.' },
      { type: 'neutral', time: '11:04', title: 'IKEDC Feeder Outage (36m)', detail: 'Seamless 12ms transfer to backup supply. Grid restored at 11:40.' },
      { type: 'ok', time: '08:30', title: 'Band A Tariff Verified', detail: 'Active rate locked at ₦209.50/kWh · 20h daily SLA window.' }
    ];
    let spendCapAutoShed = false;
    let batteryCapacityKwh = 10.0;
    let baseBatteryPct = 78;
    let generatorFuelPct = 85;
    let activeInspectorSource = 'battery';
    let activePropertyId = 'primary';
    let currentHomeAlertType = null;

    // Strictly ONLY properties actually linked by the user (zero fake pre-seeded extra properties)
    let linkedProperties = [
      {
        id: 'primary',
        label: 'Lekki Main Villa',
        holder: 'Ada Okafor',
        first: 'Ada',
        meterNo: '0142 8920 412',
        discoCode: 'IKEDC',
        discoName: 'Ikeja Electric',
        band: 'A',
        rate: 209.50,
        balance: 21000,
        address: 'Plot 14 Admiralty Way, Lekki Phase 1, Lagos State',
        occupancyMode: 'owner-occupied', // 'owner-occupied' | 'landlord-tenant'
        resident: null, // { name, phone, role } when tenant/occupant overrides display identity
        members: [], // Real household members added by user (zero fake seeded members)
        ownerPin: '2026'
      }
    ];

    const NERC_BAND_TABLE = {
      A: { band: 'A', rate: 209.50, minHours: 20, actualHours: 19.4, tier: 'Priority 33kV', label: 'Band A (20+ hrs/day)' },
      B: { band: 'B', rate: 140.80, minHours: 16, actualHours: 16.2, tier: 'Standard 11kV', label: 'Band B (16+ hrs/day)' },
      C: { band: 'C', rate: 102.50, minHours: 12, actualHours: 12.6, tier: 'Mixed Feeder', label: 'Band C (12+ hrs/day)' },
      D: { band: 'D', rate: 68.00, minHours: 8, actualHours: 8.5, tier: 'District Feeder', label: 'Band D (8+ hrs/day)' },
      E: { band: 'E', rate: 52.00, minHours: 4, actualHours: 4.8, tier: 'Basic Feeder', label: 'Band E (4+ hrs/day)' }
    };
    const NERC_BAND_LIST = [
      NERC_BAND_TABLE.A,
      NERC_BAND_TABLE.B,
      NERC_BAND_TABLE.C,
      NERC_BAND_TABLE.D,
      NERC_BAND_TABLE.E
    ];

    function getBandFromRate(rate) {
      if (rate >= 200) return 'A';
      if (rate >= 120) return 'B';
      if (rate >= 85) return 'C';
      if (rate >= 60) return 'D';
      return 'E';
    }

    function getBandMetaFromRate(rate) {
      return NERC_BAND_TABLE[getBandFromRate(rate)] || NERC_BAND_TABLE.A;
    }

    function updateTokenBalanceDisplays() {
      let displayStr = '';
      const safeRate = Math.max(1, currentTariffRate);
      const kwhVal = (currentMeterBal / safeRate).toFixed(1);

      if (currentDisplayUnit === 'kWh') {
        displayStr = kwhVal + ' kWh';
      } else if (currentDisplayUnit === 'Percent') {
        const weeklyTarget = Math.max(5000, currentDailySpend * 7);
        const pct = Math.min(100, Math.round((currentMeterBal / weeklyTarget) * 100));
        displayStr = pct + '% Cap';
      } else {
        displayStr = '₦' + currentMeterBal.toLocaleString();
      }

      // 1. Home screen balance pill (DisCo meter bar)
      const homeBal = document.getElementById('homeBarTokenBal');
      if (homeBal) homeBal.innerText = displayStr;

      const homeMeterSub = document.getElementById('homeDisCoMeterSub');
      if (homeMeterSub) {
        const meterId = typeof linkedMeterNumber !== 'undefined' ? linkedMeterNumber : '0142 8920 412';
        homeMeterSub.innerText = `${meterId} · ~${kwhVal} kWh`;
      }

      // 2. Profile screen meter display
      const profBal = document.getElementById('profileTokenDisplay');
      if (profBal) profBal.innerText = displayStr;

      // 3. Onboarding screen initial balance
      const onboardBal = document.getElementById('onboardInitialBal');
      if (onboardBal) onboardBal.innerText = displayStr;

      // 4. Settings modal live preview
      const preview = document.getElementById('settingsUnitPreview');
      if (preview) preview.innerText = displayStr;

      // 5. Profile label refinement
      const profLbl = document.getElementById('profileTokenLabel');
      if (profLbl) {
        if (currentDisplayUnit === 'kWh') {
          profLbl.innerText = 'Token Meter Balance (Energy Units)';
        } else if (currentDisplayUnit === 'Percent') {
          profLbl.innerText = 'Weekly Reserve Coverage';
        } else {
          profLbl.innerText = 'Token Meter Balance';
        }
      }
    }

    function adjustDailySpendLimit(delta) {
      currentDailySpend = Math.max(1000, Math.min(25000, currentDailySpend + delta));
      const disp = document.getElementById('dailySpendValueDisplay');
      if (disp) disp.textContent = '₦' + currentDailySpend.toLocaleString();
      updateTokenBalanceDisplays();
      if (typeof syncHomeDashboard === 'function') syncHomeDashboard();
      if (spendCapAutoShed) enforceSpendCapPolicy();
      if (typeof saveAppState === 'function') saveAppState();
      toast('Daily spend cap: ₦' + currentDailySpend.toLocaleString());
    }

    function selectTariffBand(band, rate, el, silent) {
      const meta = NERC_BAND_TABLE[band] || getBandMetaFromRate(rate || 209.50);
      currentTariffRate = rate || meta.rate;
      bandASupplyHours = meta.actualHours;
      const targetBandId = 'tariffBand' + meta.band;
      document.querySelectorAll('.option-selection-card').forEach(c => {
        c.classList.remove('active');
        c.style.borderColor = '#e2ddd3';
        c.style.background = '#ffffff';
        const badge = c.querySelector('.option-badge-active');
        if (badge) badge.remove();
      });
      const activeEl = el || document.getElementById(targetBandId);
      if (activeEl) {
        activeEl.classList.add('active');
        activeEl.style.borderColor = '#4F6958';
        activeEl.style.background = '#f4f7f2';
        activeEl.insertAdjacentHTML('beforeend', '<span class="option-badge-active" style="font-size:12px; font-weight:800; background:#4F6958; color:#ffffff; padding:2px 8px; border-radius:100px;">CURRENT</span>');
      }
      const curProp = linkedProperties.find(p => p.id === activePropertyId);
      if (curProp) {
        curProp.band = meta.band;
        curProp.rate = currentTariffRate;
      }
      const homeMeterText = document.getElementById('homeDisCoMeterText');
      if (homeMeterText) {
        const code = typeof linkedDisCoCode !== 'undefined' ? linkedDisCoCode : 'IKEDC';
        homeMeterText.innerText = `${code} Band ${meta.band} · ${isPostpaidMeter() ? 'Postpaid' : 'Prepaid STS'}`;
      }
      updateTokenBalanceDisplays();
      const vendMeta = document.getElementById('vendingMeterMeta');
      if (vendMeta) {
        vendMeta.innerText = vendMeta.innerText.replace(/Band [A-E] · ₦[\d,.]+\/kWh/, `Band ${meta.band} · ₦${currentTariffRate.toFixed(2)}/kWh`);
      }
      if (typeof syncProfileQuickSpecs === 'function') syncProfileQuickSpecs();
      if (typeof syncHomeDashboard === 'function') syncHomeDashboard();
      if (typeof updateFlowTelemetrySummary === 'function') updateFlowTelemetrySummary();
      if (typeof renderInsightsDashboard === 'function') renderInsightsDashboard();
      if (typeof recalculateAllHouseholdWatts === 'function') recalculateAllHouseholdWatts();
      if (typeof renderVendingDashboard === 'function') renderVendingDashboard(meta.band);
      if (typeof saveAppState === 'function') saveAppState();
      if (!silent) toast('Tariff set to Band ' + meta.band + ' (₦' + currentTariffRate.toFixed(2) + '/kWh · ' + meta.minHours + 'h+ SLA)');
    }

    function selectInverterPriority(mode, el) {
      currentInverterPriority = (mode === 'grid' || mode === 'battery') ? mode : 'solar';
      if (!powerSetup.hasSolar && currentInverterPriority === 'solar') {
        currentInverterPriority = 'grid';
      }
      document.querySelectorAll('#settingsInverterPrioritySection .pill-selector').forEach(p => {
        const isMatch = p === el || (p.getAttribute('onclick') || '').includes(`'${currentInverterPriority}'`);
        p.classList.toggle('active', isMatch);
        p.style.borderColor = isMatch ? '#4F6958' : '#e2ddd3';
        p.style.background = isMatch ? '#f4f7f2' : '#ffffff';
        p.style.fontWeight = isMatch ? '800' : '600';
        p.style.color = isMatch ? '#17231F' : '#55625a';
      });
      if (currentInverterPriority === 'battery' && typeof applyDeviceScene === 'function') {
        applyDeviceScene('inverter_save', null);
      } else if (typeof syncHomeDashboard === 'function') {
        syncHomeDashboard();
      }
      if (typeof saveAppState === 'function') saveAppState();
      toast('Inverter priority: ' + currentInverterPriority.toUpperCase());
    }

    function getPowerSetupLabel() {
      if (powerSetup.hasSolar && powerSetup.hasBattery) return 'Hybrid Solar';
      if (powerSetup.hasSolar && !powerSetup.hasBattery) return 'Grid-Tie Solar';
      if (!powerSetup.hasSolar && powerSetup.hasBattery && powerSetup.hasGenerator) return 'Grid + LFP + Gen';
      if (!powerSetup.hasSolar && powerSetup.hasBattery) return 'Grid + LFP';
      if (!powerSetup.hasSolar && !powerSetup.hasBattery && powerSetup.hasGenerator) return 'Grid + Generator';
      return 'Grid Only';
    }

    function getPowerSetupPresetId() {
      if (powerSetup.hasSolar && powerSetup.hasBattery) return 'hybrid';
      if (!powerSetup.hasSolar && powerSetup.hasBattery) return 'grid-inverter';
      if (!powerSetup.hasSolar && !powerSetup.hasBattery && !powerSetup.hasGenerator) return 'grid-only';
      if (!powerSetup.hasSolar && !powerSetup.hasBattery && powerSetup.hasGenerator) return 'grid-gen';
      return 'custom';
    }

    function syncPowerSetupControls() {
      const preset = getPowerSetupPresetId();
      const label = getPowerSetupLabel();

      document.getElementById('btnPowerHybrid')?.classList.toggle('active', preset === 'hybrid');
      document.getElementById('btnPowerGridInv')?.classList.toggle('active', preset === 'grid-inverter');
      document.getElementById('btnPowerGridOnly')?.classList.toggle('active', preset === 'grid-only' || preset === 'grid-gen');

      document.getElementById('settingsPresetHybrid')?.classList.toggle('active', preset === 'hybrid');
      document.getElementById('settingsPresetGridInv')?.classList.toggle('active', preset === 'grid-inverter');
      document.getElementById('settingsPresetGridOnly')?.classList.toggle('active', preset === 'grid-only');

      const badge = document.getElementById('settingsPowerBadge');
      if (badge) badge.innerText = label;
      const onbSum = document.getElementById('onboardPowerSummary');
      if (onbSum) onbSum.innerText = label;

      document.getElementById('settingsToggleSolar')?.classList.toggle('active', !!powerSetup.hasSolar);
      document.getElementById('settingsToggleBattery')?.classList.toggle('active', !!powerSetup.hasBattery);
      document.getElementById('settingsToggleGen')?.classList.toggle('active', !!powerSetup.hasGenerator);

      document.getElementById('onboardChipSolar')?.classList.toggle('active', !!powerSetup.hasSolar);
      document.getElementById('onboardChipBattery')?.classList.toggle('active', !!powerSetup.hasBattery);
      document.getElementById('onboardChipGen')?.classList.toggle('active', !!powerSetup.hasGenerator);

      const prioSec = document.getElementById('settingsInverterPrioritySection');
      if (prioSec) prioSec.style.display = powerSetup.hasBattery ? '' : 'none';
      const prioSolar = document.getElementById('pillPrioSolar');
      if (prioSolar) prioSolar.style.display = powerSetup.hasSolar ? '' : 'none';

      const chip2 = document.getElementById('aiChipPrompt2');
      if (chip2) {
        chip2.innerText = powerSetup.hasSolar ? 'Solar peak timing?' : 'How many days left on meter?';
      }
    }

    function isPostpaidMeter() {
      return typeof onboardMeterType !== 'undefined' && onboardMeterType === 'postpaid';
    }

    function syncProfileQuickSpecs() {
      const code = (typeof linkedDisCoCode !== 'undefined' && linkedDisCoCode) ? linkedDisCoCode : 'IKEDC';
      const DISCO_TITLES = {
        IKEDC: 'Ikeja Electric',
        EKEDC: 'Eko Electricity',
        AEDC: 'Abuja Electricity',
        IBEDC: 'Ibadan Electricity',
        EEDC: 'Enugu Electricity',
        PHED: 'Port Harcourt Electric',
        KEDCO: 'Kano Electricity',
        BEDC: 'Benin Electricity',
        KAEDCO: 'Kaduna Electric',
        JED: 'Jos Electricity',
        YEDC: 'Yola Electricity'
      };
      const mono = document.getElementById('profileDisCoMonogram');
      if (mono) mono.innerText = code.slice(0, 2);
      const cardTitle = document.querySelector('#screen-profile .profile-disco-card .disco-card-title');
      if (cardTitle) cardTitle.innerText = DISCO_TITLES[code] || (code + ' Electric');
      const pw = document.getElementById('profilePowerSetupVal');
      if (pw) pw.innerText = getPowerSetupLabel();
      const tel = document.getElementById('profileTelemetryVal');
      if (tel) tel.innerText = telemetryMode === 'meter-only' ? 'Meter-Only' : 'Live Paired';
      const th = document.getElementById('profileThemeVal');
      if (th) th.innerText = currentAppTheme === 'dark' ? 'Dark' : 'Light';
      const hwPill = document.getElementById('profileHardwarePill');
      if (hwPill) {
        const cnt = (pairedHardware.inverter ? 1 : 0) + (pairedHardware.ctClamp ? 1 : 0) + (pairedHardware.smartPlugs ? 1 : 0);
        hwPill.innerText = telemetryMode === 'meter-only' ? 'Not Paired' : `${cnt} Paired`;
      }
      const bandMeta = getBandMetaFromRate(currentTariffRate);
      const slaPill = document.getElementById('profileSlaPill');
      if (slaPill) slaPill.innerText = `${Math.min(bandMeta.minHours + 2, bandASupplyHours || bandMeta.actualHours).toFixed(1)}h / ${bandMeta.minHours}h`;
      const slaRowLbl = document.getElementById('profileSlaRowLabel');
      if (slaRowLbl) slaRowLbl.innerText = `Band ${bandMeta.band} SLA & Outage Log`;
      const homeSlaLbl = document.getElementById('homeSlaLabel');
      if (homeSlaLbl) homeSlaLbl.innerText = `Band ${bandMeta.band} SLA`;
      const homeSlaVal = document.getElementById('homeSlaVal');
      if (homeSlaVal) homeSlaVal.innerText = `${Math.min(bandMeta.minHours + 2, bandASupplyHours || bandMeta.actualHours).toFixed(1)}h / ${bandMeta.minHours}h`;

      const profLbl = document.getElementById('profileTokenLabel');
      if (profLbl) profLbl.innerText = isPostpaidMeter() ? 'Est. Current Bill Due' : 'Token Meter Balance';
      const profSub = document.querySelector('.disco-card-subtitle');
      if (profSub) {
        const discoTag = typeof linkedDisCoCode !== 'undefined' ? linkedDisCoCode : 'IKEDC';
        profSub.innerText = `${discoTag} · Band ${getBandFromRate(currentTariffRate)} · ${isPostpaidMeter() ? 'Postpaid' : 'Prepaid STS'}`;
      }
    }

    function renderHardwarePairingModal() {
      document.getElementById('btnTelLive')?.classList.toggle('active', telemetryMode === 'live');
      document.getElementById('btnTelMeterOnly')?.classList.toggle('active', telemetryMode === 'meter-only');
      const box = document.getElementById('hwModeExplainBox');
      if (box) {
        box.innerText = telemetryMode === 'meter-only'
          ? 'Meter-Only mode estimates burn from your vending receipts & tariff band. Pair an inverter or CT clamp to unlock real-time kW and outage logs.'
          : 'Live telemetry streams real-time kW, voltage, and outage logs from your paired inverter or DB-box CT clamp.';
      }
      const setBtn = (id, paired) => {
        const b = document.getElementById(id);
        if (!b) return;
        const on = telemetryMode === 'live' && paired;
        b.classList.toggle('paired', on);
        b.innerText = on ? 'Paired' : 'Pair';
      };
      setBtn('btnPairInverter', pairedHardware.inverter);
      setBtn('btnPairClamp', pairedHardware.ctClamp);
      setBtn('btnPairPlugs', pairedHardware.smartPlugs);
    }

    function openHardwarePairingModal() {
      document.querySelectorAll('.app-modal-sheet').forEach(m => m.classList.remove('open'));
      renderHardwarePairingModal();
      document.getElementById('modalHardwarePairing')?.classList.add('open');
    }

    function setTelemetryMode(mode, silent) {
      telemetryMode = mode === 'meter-only' ? 'meter-only' : 'live';
      if (telemetryMode === 'live' && !pairedHardware.inverter && !pairedHardware.ctClamp && !pairedHardware.smartPlugs) {
        pairedHardware.ctClamp = true;
      }
      renderHardwarePairingModal();
      syncProfileQuickSpecs();
      if (typeof syncHomeDashboard === 'function') syncHomeDashboard();
      if (typeof updateFlowTelemetrySummary === 'function') updateFlowTelemetrySummary();
      if (typeof renderAiWelcomeState === 'function') renderAiWelcomeState();
      if (typeof saveAppState === 'function') saveAppState();
      if (!silent) toast(telemetryMode === 'meter-only' ? 'Switched to Meter-Only Mode (Estimated)' : 'Live Sensor Telemetry active');
    }

    function toggleHardwareDevice(key) {
      if (!(key in pairedHardware)) return;
      if (telemetryMode === 'meter-only') {
        telemetryMode = 'live';
        pairedHardware[key] = true;
      } else {
        pairedHardware[key] = !pairedHardware[key];
        if (!pairedHardware.inverter && !pairedHardware.ctClamp && !pairedHardware.smartPlugs) {
          telemetryMode = 'meter-only';
        }
      }
      renderHardwarePairingModal();
      syncProfileQuickSpecs();
      if (typeof syncHomeDashboard === 'function') syncHomeDashboard();
      if (typeof updateFlowTelemetrySummary === 'function') updateFlowTelemetrySummary();
      if (typeof saveAppState === 'function') saveAppState();
      toast(`${key === 'ctClamp' ? 'CT Clamp' : (key === 'smartPlugs' ? 'Smart Plugs' : 'Inverter Cloud')} ${pairedHardware[key] ? 'paired ✓' : 'unpaired'}`);
    }

    function recordActivityEvent(type, title, detail) {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      activityLogEvents.unshift({ type: type || 'neutral', time: `${hh}:${mm}`, title, detail });
      if (activityLogEvents.length > 12) activityLogEvents.pop();
      if (document.getElementById('modalActivityLog')?.classList.contains('open')) {
        renderActivityLogModal();
      }
      syncProfileQuickSpecs();
    }

    function renderActivityLogModal() {
      const bandMeta = getBandMetaFromRate(currentTariffRate);
      const targetHrs = bandMeta.minHours || 20;
      const actualHrs = Math.min(targetHrs + 2, bandASupplyHours || bandMeta.actualHours);
      const pct = Math.max(10, Math.min(100, Math.round((actualHrs / targetHrs) * 100)));
      const head = document.getElementById('slaHoursHeadline');
      const badge = document.getElementById('slaComplianceBadge');
      const fill = document.getElementById('slaProgressFill');
      const genEl = document.getElementById('slaGenCompare');
      const feed = document.getElementById('activityLogFeed');
      if (head) head.innerText = `${actualHrs.toFixed(1)}h / ${targetHrs.toFixed(1)}h (Band ${bandMeta.band})`;
      if (badge) {
        badge.innerText = pct >= 90 ? `${pct}% · On Track` : `${pct}% · Below SLA`;
        badge.style.color = pct >= 90 ? '#C6D568' : '#E29B6D';
      }
      if (fill) {
        fill.style.width = pct + '%';
        fill.classList.toggle('warn', pct < 90);
      }
      if (genEl) {
        const ratio = (680 / Math.max(1, currentTariffRate)).toFixed(1);
        genEl.innerText = `Gen ~₦680/kWh (${ratio}× Grid)`;
      }
      if (feed) {
        feed.innerHTML = activityLogEvents.map(ev => `
          <div class="activity-event-row">
            <div style="display:flex; gap:9px; min-width:0;">
              <div class="activity-dot ${ev.type === 'warn' ? 'warn' : (ev.type === 'neutral' ? 'neutral' : '')}"></div>
              <div style="min-width:0;">
                <div style="font-size:13px; font-weight:800; color:#17231F;">${escapeInsightsHtml(ev.title)}</div>
                <div style="font-size:12px; color:#526057; font-weight:600; line-height:1.35; margin-top:1px;">${escapeInsightsHtml(ev.detail)}</div>
              </div>
            </div>
            <span style="font-family:'JetBrains Mono',monospace; font-size:12px; color:#526057; font-weight:700; flex-shrink:0;">${escapeInsightsHtml(ev.time)}</span>
          </div>
        `).join('');
      }
    }

    function openActivityLogModal() {
      document.querySelectorAll('.app-modal-sheet').forEach(m => m.classList.remove('open'));
      renderActivityLogModal();
      document.getElementById('modalActivityLog')?.classList.add('open');
    }

    function renderAiWelcomeState() {
      const bubble = document.getElementById('aiWelcomeBubble');
      const ctxBadge = document.getElementById('aiContextBadge');
      const setupLbl = getPowerSetupLabel();
      const discoTag = typeof linkedDisCoCode !== 'undefined' ? linkedDisCoCode : 'IKEDC';
      const bandLbl = getBandFromRate(currentTariffRate);
      const curProp = linkedProperties.find(p => p.id === activePropertyId);
      const locLabel = curProp ? curProp.label : 'your home';
      const meterLbl = isPostpaidMeter() ? 'Postpaid' : 'Prepaid STS';

      if (ctxBadge) ctxBadge.innerText = telemetryMode === 'meter-only' ? 'Meter-Only' : setupLbl;
      if (bubble) {
        const modeTip = telemetryMode === 'meter-only'
          ? 'Running in Meter-Only mode (estimated draw). Pair a CT clamp or inverter anytime for live kW.'
          : (powerSetup.hasSolar
            ? `Live ${setupLbl} telemetry active (${houseLoadKw.toFixed(1)} kW).`
            : `Live ${setupLbl} monitoring active (${houseLoadKw.toFixed(1)} kW · Band ${bandLbl} grid).`);
        bubble.innerHTML = `<strong>S.E.E. AI:</strong> Connected to ${escapeInsightsHtml(locLabel)} (${escapeInsightsHtml(discoTag)} Band ${bandLbl} · ${meterLbl}). ${escapeInsightsHtml(modeTip)}`;
      }
    }

    function setPowerSetup(patch, silent) {
      if (patch && typeof patch === 'object') {
        if ('hasSolar' in patch) powerSetup.hasSolar = !!patch.hasSolar;
        if ('hasBattery' in patch) powerSetup.hasBattery = !!patch.hasBattery;
        if ('hasGenerator' in patch) powerSetup.hasGenerator = !!patch.hasGenerator;
      }
      if (!powerSetup.hasSolar) {
        isSurge = false;
        if (currentInverterPriority === 'solar') {
          currentInverterPriority = 'grid';
        }
      }
      syncPowerSetupControls();
      syncProfileQuickSpecs();
      renderAiWelcomeState();
      if (typeof syncHomeDashboard === 'function') syncHomeDashboard();
      if (typeof updateFlowTelemetrySummary === 'function') updateFlowTelemetrySummary();
      if (typeof renderInsightsDashboard === 'function') renderInsightsDashboard();
      if (typeof renderVendingCalculator === 'function') renderVendingCalculator();
      if (typeof saveAppState === 'function') saveAppState();
      if (!silent) toast(`Power profile: ${getPowerSetupLabel()}`);
    }

    function applyPowerPreset(preset, silent) {
      if (preset === 'grid-only') {
        setPowerSetup({ hasSolar: false, hasBattery: false, hasGenerator: false }, silent);
      } else if (preset === 'grid-gen') {
        setPowerSetup({ hasSolar: false, hasBattery: false, hasGenerator: true }, silent);
      } else if (preset === 'grid-inverter') {
        setPowerSetup({ hasSolar: false, hasBattery: true, hasGenerator: false }, silent);
      } else {
        setPowerSetup({ hasSolar: true, hasBattery: true, hasGenerator: true }, silent);
      }
    }

    function togglePowerSource(key) {
      if (!key || !(key in powerSetup)) return;
      setPowerSetup({ [key]: !powerSetup[key] });
    }

    function handleHomeHeroRingClick() {
      if (powerSetup.hasBattery) {
        openSourceInspectorModal('battery');
      } else {
        navTo('vending');
      }
    }

    function handleAiSecondChipClick() {
      if (powerSetup.hasSolar) {
        sendQuickPrompt('When is solar peak generation?');
      } else {
        sendQuickPrompt('How many days left on my meter?');
      }
    }

    function selectDisplayUnit(unit, el) {
      currentDisplayUnit = unit;
      document.querySelectorAll('.pill-unit').forEach(p => {
        const isMatch = p === el || (p.getAttribute('onclick') || '').includes(`'${unit}'`);
        p.classList.toggle('active', isMatch);
        p.style.borderColor = isMatch ? '#4F6958' : '#e2ddd3';
        p.style.background = isMatch ? '#f4f7f2' : '#ffffff';
        p.style.fontWeight = isMatch ? '800' : '600';
        p.style.color = isMatch ? '#17231F' : '#55625a';
      });
      updateTokenBalanceDisplays();
      const sample = (unit === 'kWh')
        ? ((currentMeterBal / Math.max(1, currentTariffRate)).toFixed(1) + ' kWh')
        : (unit === 'Percent'
          ? Math.min(100, Math.round((currentMeterBal / Math.max(5000, currentDailySpend * 7)) * 100)) + '% Cap'
          : '₦' + currentMeterBal.toLocaleString());
      if (typeof saveAppState === 'function') saveAppState();
      toast('Token balance display set to ' + unit + ' (' + sample + ')');
    }

    function getActiveProperty() {
      let prop = linkedProperties.find(p => p.id === activePropertyId) || linkedProperties[0];
      if (!prop) return null;
      if (!prop.occupancyMode) prop.occupancyMode = 'owner-occupied';
      if (!Array.isArray(prop.members)) prop.members = [];
      if (!prop.ownerPin) prop.ownerPin = '2026';
      return prop;
    }

    function getActiveResidentDisplay(prop) {
      const p = prop || getActiveProperty();
      if (!p) return { name: 'Ada Okafor', first: 'Ada', role: 'Owner & Master Admin', phone: '', isTenant: false };
      if (p.resident && p.resident.name && p.resident.name.trim()) {
        const cleanName = p.resident.name.trim();
        return {
          name: cleanName,
          first: cleanName.split(/\s+/)[0] || cleanName,
          role: p.resident.role || (p.occupancyMode === 'landlord-tenant' ? 'Tenant · Resident Manager' : 'Resident in Charge'),
          phone: p.resident.phone || '',
          isTenant: p.occupancyMode === 'landlord-tenant'
        };
      }
      if (p.occupancyMode === 'landlord-tenant') {
        return {
          name: 'Unassigned Tenant',
          first: 'Resident',
          role: 'Tap Edit Details to enter occupant in charge',
          phone: '',
          isTenant: true,
          unassigned: true
        };
      }
      return {
        name: p.holder || 'Ada Okafor',
        first: p.first || (p.holder || 'Ada').split(/\s+/)[0],
        role: 'Owner & Master Admin',
        phone: '',
        isTenant: false
      };
    }

    function getInitialsFromName(nameStr) {
      const clean = String(nameStr || 'AO').trim();
      const parts = clean.split(/\s+/).filter(Boolean);
      if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
      return clean.slice(0, 2).toUpperCase();
    }

    function syncActiveAccountModalUI() {
      const prop = getActiveProperty();
      if (!prop) return;
      const res = getActiveResidentDisplay(prop);

      // 1. Always keep Top Verified DisCo Meter Card 100% synced with active property
      const disp = document.getElementById('activeAccountMeterDisplay');
      if (disp) disp.textContent = prop.meterNo;
      const accHolder = document.getElementById('accountHolderCardName');
      if (accHolder) accHolder.textContent = prop.holder;
      const accAddr = document.getElementById('accountServiceAddress');
      if (accAddr) accAddr.textContent = prop.address;
      const accTag = document.getElementById('accountDisCoTag');
      if (accTag) accTag.textContent = `${prop.discoCode} · Band ${prop.band}`;

      // 2. Occupancy toggle & explanation
      const isRented = prop.occupancyMode === 'landlord-tenant';
      document.getElementById('btnOccOwner')?.classList.toggle('active', !isRented);
      document.getElementById('btnOccTenant')?.classList.toggle('active', isRented);
      const occBadge = document.getElementById('accountOccupancyBadge');
      if (occBadge) occBadge.textContent = isRented ? 'Landlord & Tenant' : 'Owner-Occupied';
      const occNote = document.getElementById('accountOccupancyNote');
      if (occNote) {
        occNote.textContent = isRented
          ? `Meter stays registered to ${prop.holder} (Owner Master PIN). Current tenant enters their own details for daily control & can be reset on move-out.`
          : 'Registered owner lives here and manages all devices, household members, and billing directly.';
      }

      // 3. Resident in Charge summary card
      const resHeading = document.getElementById('residentSectionHeading');
      if (resHeading) resHeading.textContent = isRented ? 'Active Tenant in Charge' : 'Resident in Charge';
      const initEl = document.getElementById('accountMemberInitials');
      if (initEl) initEl.textContent = res.unassigned ? '?' : getInitialsFromName(res.name);
      const nameEl = document.getElementById('accountPrimaryMemberName');
      if (nameEl) nameEl.textContent = res.name;
      const metaEl = document.getElementById('accountPrimaryMemberMeta');
      if (metaEl) metaEl.textContent = res.phone ? `${res.role} · ${res.phone}` : res.role;
      const tagEl = document.getElementById('accountPrimaryAccessTag');
      if (tagEl) tagEl.textContent = isRented ? (res.unassigned ? 'Pending' : 'Daily Control') : 'Master Admin';

      // 4. Sync Home greeting, Profile headline & avatar initials to active Resident in Charge
      const homeGreeting = document.getElementById('homeGreetingName');
      if (homeGreeting) homeGreeting.textContent = `Hello, ${res.first}`;
      const profHead = document.getElementById('profileHeadlineName');
      if (profHead) {
        const displayPerson = res.unassigned ? prop.holder : res.name;
        const areaShort = (prop.label || prop.address || '').split(',')[0];
        profHead.textContent = isRented && !res.unassigned
          ? `${displayPerson} · Resident (${areaShort})`
          : `${displayPerson} · ${areaShort}`;
      }

      // 5. Render real Household Members (zero fake seeded members)
      renderHouseholdMembersList(prop);

      // 6. Sync Linked Properties heading & list
      const lpHead = document.getElementById('linkedPropertiesHeading');
      if (lpHead) {
        lpHead.textContent = linkedProperties.length === 1
          ? 'Linked Property (1)'
          : `Switch Linked Properties (${linkedProperties.length})`;
      }
      renderLinkedPropertiesList();

      // 7. Sync DisCo hotline dynamically
      const hlName = document.getElementById('accountHotlineName');
      if (hlName) hlName.textContent = `${prop.discoName} Support Desk`;
      const hlSub = document.getElementById('accountHotlineSub');
      if (hlSub) hlSub.textContent = `${prop.discoCode} Priority Care · Meter ${prop.meterNo}`;

      if (typeof renderAllUserAvatars === 'function') renderAllUserAvatars();
    }

    function renderHouseholdMembersList(prop) {
      const p = prop || getActiveProperty();
      const wrap = document.getElementById('householdMembersList');
      const heading = document.getElementById('householdMembersHeading');
      if (!wrap || !p) return;
      const members = Array.isArray(p.members) ? p.members : [];
      if (heading) heading.textContent = `Household Members (${members.length})`;
      if (members.length === 0) {
        wrap.innerHTML = '<div class="acc-empty-members">No extra household members added yet. Tap <strong>+ Add Member</strong> to grant scoped access to a spouse, family member, or flatmate.</div>';
        return;
      }
      wrap.innerHTML = members.map((m, idx) => {
        const esc = typeof escapeInsightsHtml === 'function' ? escapeInsightsHtml : (s => String(s || ''));
        const init = getInitialsFromName(m.name);
        const sub = m.phone ? `${esc(m.relation)} · ${esc(m.phone)}` : esc(m.relation);
        return `
          <div class="acc-member-card">
            <div style="display:flex; align-items:center; gap:10px; min-width:0;">
              <div class="acc-avatar-dot member">${esc(init)}</div>
              <div style="min-width:0;">
                <div class="acc-member-name">${esc(m.name)}</div>
                <div class="acc-member-meta">${sub} · ${esc(m.scope)}</div>
              </div>
            </div>
            <button type="button" class="acc-remove-btn" onclick="removeHouseholdMember(${idx})">Remove</button>
          </div>
        `;
      }).join('');
    }

    function setPropertyOccupancyMode(mode) {
      const prop = getActiveProperty();
      if (!prop) return;
      prop.occupancyMode = mode === 'landlord-tenant' ? 'landlord-tenant' : 'owner-occupied';
      syncActiveAccountModalUI();
      if (typeof saveAppState === 'function') saveAppState();
      toast(prop.occupancyMode === 'landlord-tenant'
        ? 'Landlord & Tenant mode enabled · Resident can enter details below'
        : 'Owner-Occupied mode active');
    }

    function toggleResidentEditDrawer(forceState) {
      const d = document.getElementById('residentEditDrawer');
      if (!d) return;
      const open = typeof forceState === 'boolean' ? forceState : d.style.display === 'none';
      d.style.display = open ? 'flex' : 'none';
      if (open) {
        const prop = getActiveProperty();
        const cur = prop?.resident || {};
        const nameIn = document.getElementById('inputResidentName');
        const phoneIn = document.getElementById('inputResidentPhone');
        const roleIn = document.getElementById('inputResidentRole');
        if (nameIn) nameIn.value = cur.name || (prop?.occupancyMode === 'owner-occupied' ? prop.holder : '');
        if (phoneIn) phoneIn.value = cur.phone || '';
        if (roleIn && cur.role) roleIn.value = cur.role;
        nameIn?.focus();
      }
    }

    function saveActiveResidentProfile() {
      const prop = getActiveProperty();
      if (!prop) return;
      const name = (document.getElementById('inputResidentName')?.value || '').trim();
      const phone = (document.getElementById('inputResidentPhone')?.value || '').trim();
      const role = document.getElementById('inputResidentRole')?.value || 'Tenant · Resident Manager';
      if (name.length < 2) {
        toast('Please enter the resident full name');
        return;
      }
      prop.resident = { name, phone, role };
      toggleResidentEditDrawer(false);
      syncActiveAccountModalUI();
      if (typeof saveAppState === 'function') saveAppState();
      toast(`Resident in charge set to ${name}`);
    }

    function toggleAddMemberDrawer(forceState) {
      const d = document.getElementById('addMemberDrawer');
      if (!d) return;
      const open = typeof forceState === 'boolean' ? forceState : d.style.display === 'none';
      d.style.display = open ? 'flex' : 'none';
      if (open) document.getElementById('inputNewMemberName')?.focus();
    }

    function submitNewHouseholdMember() {
      const prop = getActiveProperty();
      if (!prop) return;
      const name = (document.getElementById('inputNewMemberName')?.value || '').trim();
      const phone = (document.getElementById('inputNewMemberPhone')?.value || '').trim();
      const relation = document.getElementById('inputNewMemberRelation')?.value || 'Family Member';
      const scope = document.getElementById('inputNewMemberScope')?.value || 'Full Daily Control';
      if (name.length < 2) {
        toast('Enter member full name');
        return;
      }
      prop.members.push({ name, phone, relation, scope });
      document.getElementById('inputNewMemberName').value = '';
      document.getElementById('inputNewMemberPhone').value = '';
      toggleAddMemberDrawer(false);
      renderHouseholdMembersList(prop);
      if (typeof saveAppState === 'function') saveAppState();
      toast(`${name} added (${scope})`);
    }

    function removeHouseholdMember(index) {
      const prop = getActiveProperty();
      if (!prop || !Array.isArray(prop.members)) return;
      const removed = prop.members.splice(index, 1)[0];
      renderHouseholdMembersList(prop);
      if (typeof saveAppState === 'function') saveAppState();
      if (removed) toast(`Removed ${removed.name} from household`);
    }

    function toggleOwnerPinDrawer(forceState) {
      const d = document.getElementById('ownerPinDrawer');
      const r = document.getElementById('tenantResetDrawer');
      if (r) r.style.display = 'none';
      if (!d) return;
      const open = typeof forceState === 'boolean' ? forceState : d.style.display === 'none';
      d.style.display = open ? 'flex' : 'none';
      if (open) document.getElementById('inputNewOwnerPin')?.focus();
    }

    function saveOwnerMasterPin() {
      const prop = getActiveProperty();
      if (!prop) return;
      const pin = (document.getElementById('inputNewOwnerPin')?.value || '').replace(/\D/g, '');
      if (pin.length < 4 || pin.length > 6) {
        toast('Owner PIN must be 4 to 6 digits');
        return;
      }
      prop.ownerPin = pin;
      document.getElementById('inputNewOwnerPin').value = '';
      toggleOwnerPinDrawer(false);
      if (typeof saveAppState === 'function') saveAppState();
      toast('Owner Master PIN updated securely ✓');
    }

    function toggleTenantResetDrawer(forceState) {
      const d = document.getElementById('tenantResetDrawer');
      const p = document.getElementById('ownerPinDrawer');
      if (p) p.style.display = 'none';
      if (!d) return;
      const open = typeof forceState === 'boolean' ? forceState : d.style.display === 'none';
      d.style.display = open ? 'flex' : 'none';
      if (open) document.getElementById('inputResetOwnerPin')?.focus();
    }

    function executeTenantMoveOutReset() {
      const prop = getActiveProperty();
      if (!prop) return;
      const entered = (document.getElementById('inputResetOwnerPin')?.value || '').trim();
      const expected = prop.ownerPin || '2026';
      if (entered !== expected) {
        toast('Incorrect Owner Master PIN. Access denied.');
        return;
      }
      const prevTenant = prop.resident?.name || 'Previous tenant';
      prop.resident = null;
      prop.members = [];
      prop.occupancyMode = 'landlord-tenant';
      document.getElementById('inputResetOwnerPin').value = '';
      toggleTenantResetDrawer(false);

      // Reset outgoing tenant's personal avatar while keeping Owner's meter & paired hardware intact
      try { localStorage.removeItem(AVATAR_STORAGE_KEY); } catch {}
      currentUserAvatar = { type: 'preset', id: 'sage-mono', dataUrl: '' };

      if (typeof recordActivityEvent === 'function') {
        recordActivityEvent('ok', 'Tenant Move-Out Reset', `Owner revoked ${prevTenant} & cleared household members. Meter ${prop.meterNo} & sensors preserved.`);
      }
      syncActiveAccountModalUI();
      if (typeof saveAppState === 'function') saveAppState();
      toast('Property reset for new tenant · Meter & sensors preserved ✓');
    }

    function callActiveDisCoHotline() {
      const prop = getActiveProperty();
      const disco = prop ? `${prop.discoName} (${prop.discoCode})` : 'DisCo';
      toast(`Dialing ${disco} Priority Support Desk...`);
    }

    function renderLinkedPropertiesList() {
      const wrap = document.getElementById('linkedPropertiesList');
      if (!wrap) return;
      wrap.innerHTML = linkedProperties.map(p => {
        const isAct = p.id === activePropertyId;
        const safeLabel = typeof escapeInsightsHtml === 'function' ? escapeInsightsHtml(p.label) : p.label;
        const safeMeter = typeof escapeInsightsHtml === 'function' ? escapeInsightsHtml(p.meterNo) : p.meterNo;
        const safeBand = typeof escapeInsightsHtml === 'function' ? escapeInsightsHtml(p.band) : p.band;
        const rightSpan = isAct
          ? '<span style="font-size:12px; font-weight:700; color:#4F6958; display:inline-flex; align-items:center; gap:4px;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg> Active</span>'
          : '<span style="font-size:12px; color:#5C6862; font-weight:600;">Switch</span>';
        return `
          <div class="property-link-row ${isAct ? 'active' : ''}" data-prop-id="${p.id}" onclick="switchActiveMeter('${safeLabel.replace(/'/g, "\\'")}', '${safeMeter.replace(/'/g, "\\'")}', this)" style="padding:10px 12px; border-radius:12px; border:${isAct ? '1.5px solid #4F6958' : '1px solid rgba(23,35,31,0.12)'}; background:${isAct ? 'rgba(79,105,88,0.08)' : 'transparent'}; display:flex; justify-content:space-between; align-items:center; cursor:pointer;">
            <div>
              <div style="font-size:13px; font-weight:${isAct ? '600' : '500'};">${safeLabel}</div>
              <div style="font-size:12px; color:#5C6862;">Meter: ${safeMeter} · Band ${safeBand}</div>
            </div>
            ${rightSpan}
          </div>
        `;
      }).join('');
    }

    function switchActiveMeter(name, meterId, el) {
      const prevProp = linkedProperties.find(p => p.id === activePropertyId);
      if (prevProp) prevProp.balance = currentMeterBal;

      const cleanId = (meterId || '').trim();
      const targetProp = linkedProperties.find(p => p.meterNo === cleanId || (el && el.dataset && el.dataset.propId === p.id))
        || linkedProperties[0];

      activePropertyId = targetProp.id;
      linkedMeterNumber = targetProp.meterNo;
      linkedDisCo = targetProp.discoName;
      linkedDisCoCode = targetProp.discoCode;
      currentMeterBal = targetProp.balance;
      currentTariffRate = targetProp.rate;

      syncActiveAccountModalUI();

      const homeDisCoLogo = document.getElementById('homeDisCoLogo');
      if (homeDisCoLogo) homeDisCoLogo.textContent = targetProp.discoCode.slice(0, 2);
      const homeDisCoText = document.getElementById('homeDisCoMeterText');
      if (homeDisCoText) homeDisCoText.textContent = `${targetProp.discoCode} Band ${targetProp.band} · ${isPostpaidMeter() ? 'Postpaid' : 'Prepaid STS'}`;

      const profTitle = document.querySelector('.disco-card-title');
      if (profTitle) profTitle.textContent = targetProp.discoName;
      const profSub = document.querySelector('.disco-card-subtitle');
      if (profSub) profSub.textContent = `${targetProp.discoCode} · Band ${targetProp.band} · ${isPostpaidMeter() ? 'Postpaid' : 'Prepaid STS'}`;

      if (typeof vendingActiveMeter !== 'undefined') {
        vendingActiveMeter = {
          discoCode: targetProp.discoCode,
          discoName: targetProp.discoName,
          meterNo: targetProp.meterNo,
          holder: targetProp.holder,
          arrearsNgn: 0,
          band: 'Band ' + targetProp.band
        };
      }

      updateTokenBalanceDisplays();
      if (typeof renderInsightsDashboard === 'function') renderInsightsDashboard();
      if (typeof recalculateAllHouseholdWatts === 'function') recalculateAllHouseholdWatts();
      if (typeof renderVendingDashboard === 'function') renderVendingDashboard(targetProp.band);
      if (typeof saveAppState === 'function') saveAppState();
      toast('Active Meter switched to: ' + targetProp.label);
    }

    function promptLinkNewMeter(forceState) {
      const drawer = document.getElementById('accountLinkMeterDrawer');
      if (!drawer) return;
      const shouldOpen = typeof forceState === 'boolean'
        ? forceState
        : (drawer.style.display === 'none' || !drawer.style.display);
      drawer.style.display = shouldOpen ? 'flex' : 'none';
      if (shouldOpen) {
        document.getElementById('inputAccountNewMeter')?.focus();
      }
    }

    function linkAdditionalAccountMeter() {
      const meterEl = document.getElementById('inputAccountNewMeter');
      const labelEl = document.getElementById('inputAccountNewLabel');
      const rawDigits = (meterEl?.value || '').replace(/\D/g, '');
      if (rawDigits.length < 11 || rawDigits.length > 13) {
        toast('Enter a valid 11 to 13-digit STS meter number');
        return;
      }
      const formatted = rawDigits.replace(/(\d{4})(?=\d)/g, '$1 ');
      const existing = linkedProperties.find(p => p.meterNo === formatted);
      if (existing) {
        document.getElementById('accountLinkMeterDrawer').style.display = 'none';
        switchActiveMeter(existing.label, existing.meterNo, null);
        return;
      }
      const prof = typeof hashMeterToProfile === 'function' ? hashMeterToProfile(rawDigits) : null;
      const customLabel = (labelEl?.value || '').trim() || (prof ? `${prof.disco.area.split(',')[0]} Residence` : 'Linked Property');
      const newProp = {
        id: 'prop-' + rawDigits.slice(-4),
        label: customLabel,
        holder: prof ? prof.fullName : 'Ada Okafor',
        first: prof ? prof.first : 'Ada',
        meterNo: formatted,
        discoCode: prof ? prof.disco.code : 'IKEDC',
        discoName: prof ? prof.disco.name : 'Ikeja Electric',
        band: prof ? prof.band : 'A',
        rate: prof ? prof.rate : 209.50,
        balance: prof ? prof.balance : 16500,
        address: prof ? prof.address : 'Verified Nigerian DisCo Feeder',
        occupancyMode: 'owner-occupied',
        resident: null,
        members: [],
        ownerPin: getActiveProperty()?.ownerPin || '2026'
      };
      linkedProperties.push(newProp);
      if (meterEl) meterEl.value = '';
      if (labelEl) labelEl.value = '';
      document.getElementById('accountLinkMeterDrawer').style.display = 'none';
      switchActiveMeter(newProp.label, newProp.meterNo, null);
    }

    function copyMeterId(meterId) {
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        navigator.clipboard.writeText(meterId).catch(() => {});
      }
      toast('Meter ' + meterId + ' copied to clipboard');
    }

    function selectThreshold(val, label, el) {
      document.querySelectorAll('.pill-threshold').forEach(p => {
        p.classList.remove('active');
        p.style.borderColor = '#e2ddd3';
        p.style.background = '#ffffff';
        p.style.fontWeight = '600';
        p.style.color = '#55625a';
      });
      if (el) {
        el.classList.add('active');
        el.style.borderColor = '#4F6958';
        el.style.background = '#f4f7f2';
        el.style.fontWeight = '800';
        el.style.color = '#17231F';
      }
      if (typeof saveAppState === 'function') saveAppState();
      toast('Low balance alarm set to ' + label);
    }

    function toggleChannel(el, channelName) {
      const checkSvg = '<svg class="channel-check" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#4F6958" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
      const circleSvg = '<svg class="channel-check" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#8c978f" stroke-width="2"><circle cx="12" cy="12" r="8"/></svg>';
      if (el.classList.contains('active')) {
        el.classList.remove('active');
        el.style.borderColor = '#e2ddd3';
        el.style.background = '#ffffff';
        el.style.color = '#8c978f';
        el.style.fontWeight = '600';
        el.innerHTML = `${circleSvg} <span>${channelName}</span>`;
        toast(channelName + ' disabled');
      } else {
        el.classList.add('active');
        el.style.borderColor = '#4F6958';
        el.style.background = '#f4f7f2';
        el.style.color = '#17231F';
        el.style.fontWeight = '800';
        el.innerHTML = `${checkSvg} <span>${channelName}</span>`;
        toast(channelName + ' enabled');
      }
      if (typeof saveAppState === 'function') saveAppState();
    }

    let isEnforcingSpendCap = false;
    function enforceSpendCapPolicy() {
      if (isEnforcingSpendCap || !spendCapAutoShed || typeof getInsightsMetrics !== 'function' || typeof householdDevices === 'undefined') return false;
      isEnforcingSpendCap = true;
      try {
        const m = getInsightsMetrics();
        if (m.dailyGridCostNgn <= currentDailySpend) return false;
        const shedTargets = householdDevices.filter(d => d.state && d.priority === 'shed');
        if (shedTargets.length === 0) return false;
        shedTargets.forEach(d => { d.state = false; });
        recalculateAllHouseholdWatts();
        if (currentDevicesView === 'devices' && typeof renderAllDevicesList === 'function') renderAllDevicesList();
        toast(`Spend Cap (₦${currentDailySpend.toLocaleString()}) reached — auto-shed ${shedTargets.length} heavy circuit(s)`);
        return true;
      } finally {
        isEnforcingSpendCap = false;
      }
    }

    function buildAuditCsvString() {
      const m = typeof getInsightsMetrics === 'function' ? getInsightsMetrics() : { liveKw: houseLoadKw, dailyGridCostNgn: 0, solarOffsetPct: 0, enrichedDevices: [] };
      const escCsv = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const lines = [
        ['Section', 'Timestamp', 'DisCo', 'Meter', 'Name/Ref', 'Room/Method', 'Status/Priority', 'Load_Watts', 'Daily_kWh', 'Amount_NGN'].join(',')
      ];
      const nowIso = new Date().toISOString();
      const meterId = typeof linkedMeterNumber !== 'undefined' ? linkedMeterNumber : '0142 8920 412';
      const discoCode = typeof linkedDisCoCode !== 'undefined' ? linkedDisCoCode : 'IKEDC';

      (m.enrichedDevices || []).forEach(d => {
        lines.push([
          'Appliance', nowIso, discoCode, meterId,
          escCsv(d.name), escCsv(d.room), `${d.state ? 'Active' : 'Standby'} (${d.priority})`,
          d.liveWatts, (d.dailyKwh || 0).toFixed(2), (d.dailyCostNgn || 0)
        ].join(','));
      });

      (typeof vendingTransactions !== 'undefined' ? vendingTransactions : []).forEach(tx => {
        lines.push([
          'VendingReceipt', escCsv(tx.dateLabel), tx.discoCode, tx.meterNo,
          escCsv(tx.id), escCsv(tx.method), tx.applied ? 'Applied' : 'Vaulted',
          0, tx.kwh.toFixed(1), tx.amountNgn
        ].join(','));
      });

      return lines.join('\n');
    }

    function saveSettingsOptions() {
      if (typeof saveAppState === 'function') saveAppState();
      closeFunctionalOptionModal('settings');
      toast('System & Tariff settings saved & persisted ✓');
    }

    function saveNotificationOptions() {
      if (typeof saveAppState === 'function') saveAppState();
      closeFunctionalOptionModal('notifications');
      toast('Notification preferences saved ✓');
    }

    function exportTelemetryCSV() {
      const csvData = buildAuditCsvString();
      try {
        if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
          const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.setAttribute('href', url);
          link.setAttribute('download', `see-audit-${new Date().toISOString().slice(0, 10)}.csv`);
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(url);
        }
      } catch (e) {}
      toast('Downloaded S.E.E. energy audit CSV ✓');
      return csvData;
    }

    const SEE_STORAGE_KEY = 'see_app_state_v1';
    const SEE_ACCOUNTS_DB_KEY = 'see_accounts_db_v2';
    const SEE_ACTIVE_METER_KEY = 'see_active_meter_v2';
    let DEFAULT_DEVICES_TEMPLATE = null;

    function normalizeMeterKey(raw) {
      const digits = String(raw || '').replace(/\D/g, '').slice(0, 13);
      return digits.length >= 11 ? digits : '01428920412';
    }

    function getActiveAccountKey() {
      const prop = typeof getActiveProperty === 'function' ? getActiveProperty() : null;
      return normalizeMeterKey(prop?.meterNo || (typeof linkedMeterNumber !== 'undefined' ? linkedMeterNumber : '01428920412'));
    }

    function readAccountsDb() {
      try {
        if (typeof localStorage === 'undefined') return {};
        const raw = localStorage.getItem(SEE_ACCOUNTS_DB_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        return (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) ? parsed : {};
      } catch {
        return {};
      }
    }

    function writeAccountsDb(db) {
      try {
        if (typeof localStorage === 'undefined') return;
        localStorage.setItem(SEE_ACCOUNTS_DB_KEY, JSON.stringify(db));
      } catch {}
    }

    function readAccountRecord(meterKey) {
      const key = normalizeMeterKey(meterKey);
      const db = readAccountsDb();
      return Object.prototype.hasOwnProperty.call(db, key) ? db[key] : null;
    }

    function cloneDefaultDevices() {
      if (!DEFAULT_DEVICES_TEMPLATE && typeof householdDevices !== 'undefined' && Array.isArray(householdDevices)) {
        DEFAULT_DEVICES_TEMPLATE = JSON.parse(JSON.stringify(householdDevices));
      }
      return DEFAULT_DEVICES_TEMPLATE ? JSON.parse(JSON.stringify(DEFAULT_DEVICES_TEMPLATE)) : [];
    }

    function buildAccountSnapshot() {
      return {
        v: 2,
        theme: currentAppTheme,
        activePropertyId,
        linkedMeterNumber: typeof linkedMeterNumber !== 'undefined' ? linkedMeterNumber : '0142 8920 412',
        linkedDisCo: typeof linkedDisCo !== 'undefined' ? linkedDisCo : 'Ikeja Electric',
        linkedDisCoCode: typeof linkedDisCoCode !== 'undefined' ? linkedDisCoCode : 'IKEDC',
        currentMeterBal,
        currentTariffRate,
        currentDisplayUnit,
        currentDailySpend,
        currentInverterPriority,
        powerSetup: { ...powerSetup },
        telemetryMode,
        pairedHardware: { ...pairedHardware },
        meterType: typeof onboardMeterType !== 'undefined' ? onboardMeterType : 'prepaid',
        spendCapAutoShed,
        isBlackout,
        isSurge,
        avatar: typeof currentUserAvatar === 'object' && currentUserAvatar
          ? { type: currentUserAvatar.type || 'preset', id: currentUserAvatar.id || 'sage-mono', dataUrl: currentUserAvatar.dataUrl || '' }
          : { type: 'preset', id: 'sage-mono', dataUrl: '' },
        linkedProperties: JSON.parse(JSON.stringify(linkedProperties || [])),
        devices: typeof householdDevices !== 'undefined' ? householdDevices.map(d => ({
          id: d.id, name: d.name, room: d.room, cat: d.cat, imgKey: d.imgKey,
          watts: d.watts, baseWatts: d.baseWatts, state: d.state, priority: d.priority,
          controllable: d.controllable, controlType: d.controlType, controlVal: d.controlVal,
          controlMin: d.controlMin, controlMax: d.controlMax, controlStep: d.controlStep,
          controlUnit: d.controlUnit, controlLabel: d.controlLabel, motionDesc: d.motionDesc
        })) : [],
        vendingTransactions: typeof vendingTransactions !== 'undefined' ? JSON.parse(JSON.stringify(vendingTransactions)) : [],
        updatedAt: new Date().toISOString()
      };
    }

    function hydrateAccountSnapshot(s) {
      if (!s || typeof s !== 'object') return false;
      if (s.theme === 'dark' || s.theme === 'light') setAppTheme(s.theme, true);

      if (Array.isArray(s.linkedProperties) && s.linkedProperties.length > 0) {
        const cleaned = s.linkedProperties.filter(p => p && p.id !== 'beach');
        if (cleaned.length > 0) linkedProperties = JSON.parse(JSON.stringify(cleaned));
      }
      if (s.activePropertyId && linkedProperties.some(p => p.id === s.activePropertyId)) {
        activePropertyId = s.activePropertyId;
      } else {
        activePropertyId = linkedProperties[0]?.id || 'primary';
      }
      if (s.linkedMeterNumber) linkedMeterNumber = s.linkedMeterNumber;
      if (s.linkedDisCo) linkedDisCo = s.linkedDisCo;
      if (s.linkedDisCoCode) linkedDisCoCode = s.linkedDisCoCode;
      if (typeof s.currentMeterBal === 'number') currentMeterBal = s.currentMeterBal;
      if (typeof s.currentTariffRate === 'number') currentTariffRate = s.currentTariffRate;
      if (s.currentDisplayUnit) currentDisplayUnit = s.currentDisplayUnit;
      if (typeof s.currentDailySpend === 'number') currentDailySpend = s.currentDailySpend;
      if (s.currentInverterPriority) currentInverterPriority = s.currentInverterPriority;
      if (s.powerSetup && typeof s.powerSetup === 'object') {
        powerSetup = {
          hasSolar: 'hasSolar' in s.powerSetup ? !!s.powerSetup.hasSolar : true,
          hasBattery: 'hasBattery' in s.powerSetup ? !!s.powerSetup.hasBattery : true,
          hasGenerator: 'hasGenerator' in s.powerSetup ? !!s.powerSetup.hasGenerator : true
        };
      }
      if (s.telemetryMode === 'meter-only' || s.telemetryMode === 'live') telemetryMode = s.telemetryMode;
      if (s.pairedHardware && typeof s.pairedHardware === 'object') {
        pairedHardware = {
          inverter: !!s.pairedHardware.inverter,
          ctClamp: !!s.pairedHardware.ctClamp,
          smartPlugs: !!s.pairedHardware.smartPlugs
        };
      }
      if ((s.meterType === 'postpaid' || s.meterType === 'prepaid') && typeof onboardMeterType !== 'undefined') {
        onboardMeterType = s.meterType;
      }
      spendCapAutoShed = !!s.spendCapAutoShed;
      isBlackout = !!s.isBlackout;
      isSurge = !!s.isSurge;
      if (s.avatar && (s.avatar.type === 'custom' || s.avatar.type === 'preset')) {
        currentUserAvatar = { type: s.avatar.type, id: s.avatar.id || 'sage-mono', dataUrl: s.avatar.dataUrl || '' };
      } else {
        currentUserAvatar = { type: 'preset', id: 'sage-mono', dataUrl: '' };
      }
      if (Array.isArray(s.devices) && s.devices.length > 0) {
        householdDevices = JSON.parse(JSON.stringify(s.devices));
      }
      if (Array.isArray(s.vendingTransactions)) {
        vendingTransactions = JSON.parse(JSON.stringify(s.vendingTransactions));
      }
      document.getElementById('switchSpendCap')?.classList.toggle('off', !spendCapAutoShed);
      const capEl = document.getElementById('dailySpendValueDisplay');
      if (capEl) capEl.textContent = '₦' + currentDailySpend.toLocaleString();
      renderLinkedPropertiesList();
      syncActiveAccountModalUI();
      if (typeof syncPowerSetupControls === 'function') syncPowerSetupControls();
      return true;
    }

    function saveAppState(skipCloudPush = false) {
      try {
        if (typeof localStorage === 'undefined') return;
        const meterKey = getActiveAccountKey();
        const snapshot = buildAccountSnapshot();
        const db = readAccountsDb();
        db[meterKey] = snapshot;
        writeAccountsDb(db);
        localStorage.setItem(SEE_ACTIVE_METER_KEY, meterKey);
        localStorage.removeItem('see_user_avatar_v1');
        if (!skipCloudPush && typeof window.__seePushAccountRecord === 'function') {
          window.__seePushAccountRecord(meterKey, snapshot);
        }
      } catch (e) {}
    }

    window.__seeHydrateFromCloud = function (meterKey, serverRec, onlyIfNewer = false) {
      try {
        if (!serverRec || !meterKey || getActiveAccountKey() !== meterKey) return false;
        const db = readAccountsDb();
        const localRec = db[meterKey];
        if (onlyIfNewer && localRec?.updatedAt && serverRec.updatedAt) {
          if (new Date(localRec.updatedAt).getTime() >= new Date(serverRec.updatedAt).getTime()) {
            return false;
          }
        }
        hydrateAccountSnapshot(serverRec);
        db[meterKey] = serverRec;
        writeAccountsDb(db);
        if (typeof syncHomeDashboard === 'function') syncHomeDashboard();
        if (typeof syncProfileQuickSpecs === 'function') syncProfileQuickSpecs();
        if (typeof renderInsightsDashboard === 'function') renderInsightsDashboard();
        if (typeof renderVendingHistory === 'function') renderVendingHistory();
        if (typeof renderAllUserAvatars === 'function') renderAllUserAvatars();
        return true;
      } catch (e) {
        return false;
      }
    };

    function loadAppState() {
      try {
        if (typeof localStorage === 'undefined') return false;
        cloneDefaultDevices();
        const activeKey = localStorage.getItem(SEE_ACTIVE_METER_KEY);
        if (activeKey) {
          const rec = readAccountRecord(activeKey);
          if (rec) return hydrateAccountSnapshot(rec);
        }
        const raw = localStorage.getItem(SEE_STORAGE_KEY);
        if (!raw) return false;
        const s = JSON.parse(raw);
        if (!s || s.v !== 1) return false;
        const ok = hydrateAccountSnapshot(s);
        if (ok) {
          saveAppState();
          localStorage.removeItem(SEE_STORAGE_KEY);
        }
        return ok;
      } catch (e) {
        return false;
      }
    }

    function clearLocalCache() {
      currentTariffRate = 209.50;
      currentDailySpend = 5000;
      currentDisplayUnit = 'NGN';
      currentInverterPriority = 'solar';
      powerSetup = { hasSolar: true, hasBattery: true, hasGenerator: true };
      telemetryMode = 'live';
      pairedHardware = { inverter: true, ctClamp: true, smartPlugs: true };
      if (typeof onboardMeterType !== 'undefined') onboardMeterType = 'prepaid';
      spendCapAutoShed = false;
      isBlackout = false;
      isSurge = false;
      activePropertyId = 'primary';
      currentMeterBal = 21000;
      const primaryProp = linkedProperties.find(p => p.id === 'primary');
      if (primaryProp) {
        primaryProp.balance = 21000;
        primaryProp.band = 'A';
        primaryProp.rate = 209.50;
      }
      linkedMeterNumber = '0142 8920 412';
      linkedDisCo = 'Ikeja Electric';
      linkedDisCoCode = 'IKEDC';
      switchActiveMeter('Lekki Main Villa', '0142 8920 412', null);
      if (typeof applyDeviceScene === 'function') applyDeviceScene('normal', null);
      selectDisplayUnit('NGN', document.getElementById('pillUnitNGN'));
      selectTariffBand('A', 209.50, document.getElementById('tariffBandA'));
      if (typeof syncPowerSetupControls === 'function') syncPowerSetupControls();
      closeFunctionalOptionModal('privacy');
      try {
        if (typeof localStorage !== 'undefined') localStorage.removeItem(SEE_STORAGE_KEY);
      } catch (e) {}
      toast('Local cache cleared & factory meter profile restored ✓');
    }

    function getSourceInspectorConfig(sourceKey) {
      const m = typeof getInsightsMetrics === 'function' ? getInsightsMetrics() : { liveKw: houseLoadKw, activeCount: 9, solarOffsetPct: 35 };
      const solarKw = powerSetup.hasSolar ? (isSurge ? 3.4 : 1.2) : 0;
      const loadKw = Math.max(0.1, houseLoadKw);
      const gridKw = (isBlackout || solarKw >= loadKw) ? 0.0 : Math.max(0, parseFloat((loadKw - solarKw).toFixed(1)));
      const effectivePct = Math.max(8, Math.min(100, Math.round(baseBatteryPct + (isSurge ? 4 : (isBlackout ? -6 : 0)) + (currentInverterPriority === 'battery' ? 2 : 0))));
      const reserveKwh = parseFloat(((effectivePct / 100) * batteryCapacityKwh).toFixed(1));
      const backupHrs = (reserveKwh / loadKw);
      const h = Math.floor(backupHrs);
      const mins = Math.round((backupHrs - h) * 60);
      const runway = h > 0 ? `~${h}h ${mins}m` : `~${Math.max(5, mins)}m`;

      const row = (k, v) => `<div style="display:flex; justify-content:space-between; align-items:center; padding:10px 12px; background:#fbfaf7; border:1px solid #e8e4d8; border-radius:10px;"><span style="font-size:12.5px; color:#526057; font-weight:600;">${k}</span><span style="font-size:13px; color:#17231F; font-weight:800;">${v}</span></div>`;

      if (sourceKey === 'solar') {
        return {
          title: 'Solar PV Rooftop Array',
          sub: '5.4 kWp Monocrystalline Array · MPPT Live',
          metricLbl: 'Current PV Generation',
          metricVal: `${solarKw.toFixed(1)} kW`,
          badge: isSurge ? 'PEAK SURGE' : 'ONLINE',
          btnText: isSurge ? 'Return to Nominal (1.2 kW)' : 'Test Solar Peak Surge (3.4 kW)',
          rows: [
            row('Solar Household Coverage', `${m.solarOffsetPct}% of ${loadKw.toFixed(1)} kW draw`),
            row('Lekki Peak Window', '11:30 AM – 2:30 PM Daily'),
            row('Array Priority Rule', currentInverterPriority.toUpperCase())
          ].join('')
        };
      }
      if (sourceKey === 'grid') {
        return {
          title: `${typeof linkedDisCoCode !== 'undefined' ? linkedDisCoCode : 'IKEDC'} Utility Feeder`,
          sub: `Band ${getBandFromRate(currentTariffRate)} · Meter ${typeof linkedMeterNumber !== 'undefined' ? linkedMeterNumber : '0142 8920 412'}`,
          metricLbl: 'Active Grid Import',
          metricVal: isBlackout ? '0.0 kW (Offline)' : `${gridKw.toFixed(1)} kW`,
          badge: isBlackout ? 'OFFLINE' : `BAND ${getBandFromRate(currentTariffRate)}`,
          btnText: isBlackout ? 'Restore Utility Grid (230V)' : 'Simulate Grid Outage',
          rows: [
            row('Tariff Rate', `₦${currentTariffRate.toFixed(2)} / kWh`),
            row('Nominal Frequency', isBlackout ? '0.00 Hz (Islanded)' : '50.04 Hz · 231V'),
            row('Prepaid Meter Credit', `₦${currentMeterBal.toLocaleString()} (~${(currentMeterBal / Math.max(1, currentTariffRate)).toFixed(1)} kWh)`)
          ].join('')
        };
      }
      if (sourceKey === 'generator') {
        const genRunning = isBlackout && (!powerSetup.hasBattery || effectivePct < 20);
        const genHourlyNgn = Math.round(loadKw * 680);
        const gridHourlyNgn = Math.round(loadKw * currentTariffRate);
        return {
          title: '15kVA Standby Diesel Generator',
          sub: 'Automatic Transfer Switch (ATS) · Soundproof',
          metricLbl: 'Fuel Reserve Status',
          metricVal: `${generatorFuelPct}% (~14h Runtime)`,
          badge: genRunning ? 'RUNNING' : 'AUTO STANDBY',
          btnText: 'Adjust Priority in Settings',
          rows: [
            row('ATS Auto-Start Trigger', powerSetup.hasBattery ? 'LFP Battery <= 20% SoC' : 'Grid Outage (> 15s delay)'),
            row('Est. Diesel Burn Cost', `~₦${genHourlyNgn.toLocaleString()}/hr (~₦680/kWh)`),
            row('vs Band ' + getBandFromRate(currentTariffRate) + ' Grid Cost', `₦${gridHourlyNgn.toLocaleString()}/hr (${(680 / Math.max(1, currentTariffRate)).toFixed(1)}× cheaper)`)
          ].join('')
        };
      }
      return {
        title: 'LFP Hybrid Battery Bank',
        sub: '10.0 kWh LiFePO₄ Storage · 98% State of Health',
        metricLbl: 'Usable Backup Reserve',
        metricVal: `${effectivePct}% (${reserveKwh.toFixed(1)} kWh)`,
        badge: isBlackout ? 'DISCHARGING' : (solarKw > loadKw ? 'CHARGING' : 'STANDBY'),
        btnText: currentInverterPriority === 'battery' ? 'Normal Comfort Profile' : 'Enable Battery Saver Mode',
        rows: [
          row('Autonomy at Current Load', `${runway} at ${loadKw.toFixed(1)} kW`),
          row('Minimum Depth Cutoff', '15% Protected Reserve'),
          row('Active Priority Mode', currentInverterPriority.toUpperCase())
        ].join('')
      };
    }

    function openSourceInspectorModal(sourceKey) {
      activeInspectorSource = sourceKey || 'battery';
      const modal = document.getElementById('modalSourceInspector');
      if (!modal) return;
      const cfg = getSourceInspectorConfig(activeInspectorSource);
      document.getElementById('sourceInspectTitle').innerText = cfg.title;
      document.getElementById('sourceInspectSub').innerText = cfg.sub;
      document.getElementById('sourceInspectMetricLbl').innerText = cfg.metricLbl;
      document.getElementById('sourceInspectMetricVal').innerText = cfg.metricVal;
      document.getElementById('sourceInspectBadge').innerText = cfg.badge;
      document.getElementById('sourceInspectRows').innerHTML = cfg.rows;
      document.getElementById('sourceInspectPrimaryBtn').innerText = cfg.btnText;
      modal.classList.add('open');
    }

    function closeSourceInspectorModal() {
      document.getElementById('modalSourceInspector')?.classList.remove('open');
    }

    function runSourceInspectorPrimaryAction() {
      closeSourceInspectorModal();
      if (activeInspectorSource === 'solar') {
        simulateSolarSurge(true);
      } else if (activeInspectorSource === 'grid') {
        simulateOutage(true);
      } else if (activeInspectorSource === 'generator') {
        openFunctionalOptionModal('settings');
      } else {
        if (currentInverterPriority === 'battery') {
          currentInverterPriority = 'solar';
          if (typeof applyDeviceScene === 'function') applyDeviceScene('normal', null);
        } else {
          selectInverterPriority('battery', null);
        }
      }
    }

    function executeHomeAlertAction() {
      if (currentHomeAlertType === 'blackout' || currentHomeAlertType === 'cap') {
        if (typeof applyDeviceScene === 'function') applyDeviceScene('inverter_save', null);
      } else if (typeof householdDevices !== 'undefined') {
        const heavy = householdDevices.find(d => d.state && d.priority === 'shed');
        if (heavy) {
          heavy.state = false;
          recalculateAllHouseholdWatts();
          if (typeof recordActivityEvent === 'function') {
            recordActivityEvent('ok', `Load Shed: ${heavy.name}`, `Trimmed ${heavy.watts.toLocaleString()}W live draw to protect cap.`);
          }
          toast(`Paused ${heavy.name} — saved ${heavy.watts}W immediately`);
        }
      }
    }

    function syncHomeDashboard() {
      const m = typeof getInsightsMetrics === 'function'
        ? getInsightsMetrics()
        : { liveKw: houseLoadKw, activeCount: 0, solarOffsetPct: 35, dailyGridCostNgn: 1975, estimatedRunwayDays: 6.0 };
      const hasSolar = !!powerSetup.hasSolar;
      const hasBat = !!powerSetup.hasBattery;
      const hasGen = !!powerSetup.hasGenerator;

      const solarKw = hasSolar ? (isSurge ? 3.4 : 1.2) : 0;
      const loadKw = Math.max(0, houseLoadKw);
      const gridKw = (isBlackout || solarKw >= loadKw) ? 0.0 : Math.max(0, parseFloat((loadKw - solarKw).toFixed(1)));
      const batDeltaKw = !hasBat ? 0 : (isBlackout
        ? -Math.max(0, parseFloat((loadKw - solarKw).toFixed(1)))
        : (solarKw > loadKw ? parseFloat((solarKw - loadKw).toFixed(1)) : 0));

      // Reconcile instantaneous live power mix (guaranteed to match Energy Flow Live)
      const liveSolarSupply = hasSolar ? Math.min(solarKw, loadKw) : 0;
      const liveSolarPct = (hasSolar && loadKw > 0.05) ? Math.round((liveSolarSupply / loadKw) * 100) : 0;
      const liveGridPct = isBlackout ? 0 : Math.max(0, 100 - liveSolarPct);
      const liveBatPct = (isBlackout && hasBat) ? Math.max(0, 100 - liveSolarPct) : 0;

      const effectivePct = Math.max(8, Math.min(100, Math.round(baseBatteryPct + (isSurge && hasSolar ? 4 : (isBlackout ? -6 : 0)) + (currentInverterPriority === 'battery' ? 2 : 0))));
      const reserveKwh = parseFloat(((effectivePct / 100) * batteryCapacityKwh).toFixed(1));
      const backupHrs = loadKw > 0.05 ? (reserveKwh / loadKw) : 24;
      const hrs = Math.floor(backupHrs);
      const mins = Math.round((backupHrs - hrs) * 60);
      const durText = loadKw <= 0.05 ? '24h+' : (hrs > 0 ? `~${hrs}h ${mins}m` : `~${Math.max(5, mins)}m`);
      const runwayText = isBlackout ? `LFP active · ${durText}` : `If grid drops · ${durText}`;

      const kwhLeft = currentMeterBal / Math.max(1, currentTariffRate);
      const runwayDays = m.dailyGridCostNgn > 0 ? (currentMeterBal / m.dailyGridCostNgn) : 14.0;
      const bandLbl = getBandFromRate(currentTariffRate);

      const titleEl = document.getElementById('homeReserveTitle');
      const pctEl = document.getElementById('homeGaugePct');
      const kwhEl = document.getElementById('homeGaugeKwh');
      const badgeEl = document.getElementById('homeBackupBadge');
      const ringEl = document.getElementById('gaugeArcRing');
      const ringWrap = document.getElementById('homeHeroRingWrap');

      const meterOnlyNotice = document.getElementById('homeMeterOnlyNotice');
      if (meterOnlyNotice) meterOnlyNotice.classList.toggle('visible', telemetryMode === 'meter-only');
      const loadLblEl = document.getElementById('homeLoadLabel');
      if (loadLblEl) loadLblEl.innerText = telemetryMode === 'meter-only' ? 'Est. load' : 'Live load';

      const postpaid = isPostpaidMeter();
      const topupLinkEl = document.getElementById('homeBarTopupLink');
      const meterTextEl = document.getElementById('homeDisCoMeterText');
      if (topupLinkEl) topupLinkEl.innerText = postpaid ? 'Pay Bill →' : 'Buy Units →';
      if (meterTextEl) {
        const discoTagHome = typeof linkedDisCoCode !== 'undefined' ? linkedDisCoCode : 'IKEDC';
        meterTextEl.innerText = `${discoTagHome} Band ${bandLbl} · ${postpaid ? 'Postpaid' : 'Prepaid STS'}`;
      }

      const vesselFillEl = document.getElementById('homeVesselFill');
      const vesselDescEl = document.getElementById('homeVesselDesc');
      const statusPillEl = document.getElementById('homeStatusPillText');
      if (statusPillEl) {
        const discoTagHome = typeof linkedDisCoCode !== 'undefined' ? linkedDisCoCode : 'IKEDC';
        statusPillEl.innerText = isBlackout
          ? `${discoTagHome} Outage · Failover`
          : `${discoTagHome} Band ${bandLbl} · 231V`;
      }

      if (hasBat) {
        if (titleEl) titleEl.innerText = 'LFP Backup Reserve';
        if (pctEl) pctEl.innerText = effectivePct + '%';
        if (kwhEl) {
          kwhEl.innerText = batDeltaKw > 0
            ? `+${batDeltaKw.toFixed(1)} kW PV`
            : (batDeltaKw < 0 ? `${batDeltaKw.toFixed(1)} kW` : `${reserveKwh.toFixed(1)} kWh`);
        }
        if (badgeEl) badgeEl.innerText = runwayText;
        if (vesselFillEl) {
          vesselFillEl.style.height = Math.max(12, Math.min(100, effectivePct)) + '%';
          vesselFillEl.classList.toggle('warn-fill', isBlackout && effectivePct < 35);
        }
        if (vesselDescEl) {
          vesselDescEl.innerText = isBlackout
            ? `Running seamlessly on LFP battery (${durText} remaining).`
            : `Full-home reserve ready for seamless 12ms grid failover.`;
        }
        if (ringWrap) ringWrap.title = 'Inspect LFP Battery Storage';
        if (ringEl) {
          const dashOffset = Math.round(308 * (1 - (effectivePct / 100)));
          const warnState = isBlackout && effectivePct < 35;
          ringEl.setAttribute('stroke-dashoffset', String(dashOffset));
          ringEl.setAttribute('stroke', warnState ? '#B77F66' : '#C6D568');
          ringEl.classList.toggle('ring-warn', warnState);
        }
      } else if (postpaid) {
        const cycleDay = 18;
        const cyclePct = Math.round((cycleDay / 30) * 100);
        const estCycleBill = Math.round(m.dailyGridCostNgn * cycleDay);
        if (titleEl) titleEl.innerText = 'Monthly Bill Cycle';
        if (pctEl) pctEl.innerText = `D${cycleDay}`;
        if (kwhEl) kwhEl.innerText = 'of 30 days';
        if (badgeEl) badgeEl.innerText = `Est. ₦${(estCycleBill / 1000).toFixed(1)}k due`;
        if (vesselFillEl) {
          vesselFillEl.style.height = Math.max(12, cyclePct) + '%';
          vesselFillEl.classList.remove('warn-fill');
        }
        if (vesselDescEl) vesselDescEl.innerText = `Estimated monthly postpaid billing cycle progress.`;
        if (ringWrap) ringWrap.title = 'Pay Postpaid Electricity Bill';
        if (ringEl) {
          const dashOffset = Math.round(308 * (1 - (cyclePct / 100)));
          ringEl.setAttribute('stroke-dashoffset', String(dashOffset));
          ringEl.setAttribute('stroke', '#C6D568');
          ringEl.classList.remove('ring-warn');
        }
        const barBalEl = document.getElementById('homeBarTokenBal');
        const barSubEl = document.getElementById('homeDisCoMeterSub');
        if (barBalEl) barBalEl.innerText = '₦' + estCycleBill.toLocaleString();
        if (barSubEl) barSubEl.innerText = `${typeof linkedMeterNumber !== 'undefined' ? linkedMeterNumber : '0142 8920 412'} · Cycle Day ${cycleDay}/30`;
      } else {
        const meterFillPct = Math.max(6, Math.min(100, Math.round((kwhLeft / 150) * 100)));
        const lowMeter = kwhLeft < 30 || runwayDays < 2.0;
        if (titleEl) titleEl.innerText = 'Prepaid Unit Runway';
        if (pctEl) pctEl.innerText = `${meterFillPct}%`;
        if (kwhEl) kwhEl.innerText = `${kwhLeft.toFixed(0)} kWh`;
        if (badgeEl) badgeEl.innerText = lowMeter ? 'Low credit · Top up' : `~${runwayDays.toFixed(1)} days left`;
        if (vesselFillEl) {
          vesselFillEl.style.height = Math.max(12, meterFillPct) + '%';
          vesselFillEl.classList.toggle('warn-fill', lowMeter);
        }
        if (vesselDescEl) vesselDescEl.innerText = `Prepaid STS credit runway at your current daily draw.`;
        if (ringWrap) ringWrap.title = 'Buy Prepaid STS Units';
        if (ringEl) {
          const dashOffset = Math.round(308 * (1 - (meterFillPct / 100)));
          ringEl.setAttribute('stroke-dashoffset', String(dashOffset));
          ringEl.setAttribute('stroke', lowMeter ? '#B77F66' : '#C6D568');
          ringEl.classList.toggle('ring-warn', lowMeter);
        }
      }

      // Sync sculptural open Hero readout ([ kW | ₦/hr | Units ]) with 60fps spring-rolling numerals
      const bigValEl = document.getElementById('homeHeroBigVal');
      const bigUnitEl = document.getElementById('homeHeroBigUnit');
      if (bigValEl && bigUnitEl) {
        const modeChanged = bigValEl._lastHeroMode !== homeHeroUnitMode;
        bigValEl._lastHeroMode = homeHeroUnitMode;
        if (homeHeroUnitMode === 'burn') {
          const hourlyNgn = Math.round(gridKw * currentTariffRate);
          if (typeof animateSpringNumber === 'function') {
            animateSpringNumber(bigValEl, hourlyNgn, v => '₦' + Math.round(v).toLocaleString(), modeChanged ? 360 : 420, modeChanged ? Math.round(hourlyNgn * 0.72) : undefined);
          } else {
            bigValEl.innerText = '₦' + hourlyNgn.toLocaleString();
          }
          bigUnitEl.innerText = '/hr';
        } else if (homeHeroUnitMode === 'units') {
          if (typeof animateSpringNumber === 'function') {
            animateSpringNumber(bigValEl, kwhLeft, v => v.toFixed(1), modeChanged ? 360 : 420, modeChanged ? kwhLeft * 0.78 : undefined);
          } else {
            bigValEl.innerText = kwhLeft.toFixed(1);
          }
          bigUnitEl.innerText = 'kWh';
        } else {
          if (typeof animateSpringNumber === 'function') {
            animateSpringNumber(bigValEl, loadKw, v => v.toFixed(1), modeChanged ? 360 : 420, modeChanged ? loadKw * 0.72 : undefined);
          } else {
            bigValEl.innerText = loadKw.toFixed(1);
          }
          bigUnitEl.innerText = 'kW';
        }
      }

      const loadEl = document.getElementById('homeLoadStat');
      const mixEl = document.getElementById('homeLoadMixSub');
      const spendEl = document.getElementById('homeSpendStat');
      const capEl = document.getElementById('homeSpendCapSub');
      if (loadEl) loadEl.innerText = loadKw.toFixed(1) + ' kW';
      if (mixEl) mixEl.innerText = `${m.activeCount} active`;
      if (spendEl) {
        if (typeof animateSpringNumber === 'function') {
          animateSpringNumber(spendEl, m.dailyGridCostNgn, v => '₦' + Math.round(v).toLocaleString() + ' today', 420);
        } else {
          spendEl.innerText = '₦' + m.dailyGridCostNgn.toLocaleString() + ' today';
        }
      }
      const bubblesEl = document.getElementById('homeVesselBubbles');
      if (bubblesEl) bubblesEl.classList.toggle('charging', (hasSolar && solarKw > 0.5 && !isBlackout) || isSurge);
      const capShortStr = currentDailySpend >= 1000
        ? '₦' + (currentDailySpend / 1000).toFixed(currentDailySpend % 1000 === 0 ? 0 : 1) + 'k'
        : '₦' + currentDailySpend;
      if (capEl) {
        const capStr = `${capShortStr} cap`;
        capEl.innerText = m.dailyGridCostNgn > currentDailySpend ? `Over ${capStr}` : capStr;
        capEl.style.color = m.dailyGridCostNgn > currentDailySpend ? 'var(--see-alert-warm-text)' : '';
      }

      const mixSummaryEl = document.getElementById('homeLiveMixSummary');
      const hbS = document.getElementById('homeMixBarSolar');
      const hbG = document.getElementById('homeMixBarGrid');
      const hbB = document.getElementById('homeMixBarBattery');

      if (hasSolar) {
        if (mixSummaryEl) {
          mixSummaryEl.innerText = isBlackout
            ? (hasBat ? `${liveSolarPct}% Solar · ${liveBatPct}% LFP` : `${liveSolarPct}% Solar · Grid Offline`)
            : `${liveSolarPct}% Solar · ${liveGridPct}% Grid`;
        }
        if (hbS) { hbS.style.width = liveSolarPct + '%'; hbS.style.display = liveSolarPct > 0 ? '' : 'none'; }
        if (hbG) { hbG.style.width = liveGridPct + '%'; hbG.style.display = liveGridPct > 0 ? '' : 'none'; }
        if (hbB) { hbB.style.width = liveBatPct + '%'; hbB.style.display = liveBatPct > 0 ? '' : 'none'; }
      } else if (hasBat) {
        if (mixSummaryEl) {
          mixSummaryEl.innerText = isBlackout ? '100% LFP Backup · Grid Offline' : '100% Grid · LFP Standby';
        }
        if (hbS) { hbS.style.width = '0%'; hbS.style.display = 'none'; }
        if (hbG) { hbG.style.width = isBlackout ? '0%' : '100%'; hbG.style.display = isBlackout ? 'none' : ''; }
        if (hbB) { hbB.style.width = isBlackout ? '100%' : '0%'; hbB.style.display = isBlackout ? '' : 'none'; }
      } else {
        const budgetPct = Math.min(100, Math.round((m.dailyGridCostNgn / Math.max(500, currentDailySpend)) * 100));
        if (mixSummaryEl) {
          mixSummaryEl.innerText = isBlackout
            ? (hasGen ? 'Grid Offline · Generator Active' : 'Grid Offline · 0.0 kW Supply')
            : `Daily cap ${budgetPct}% · ₦${m.dailyGridCostNgn.toLocaleString()} / ${capShortStr}`;
        }
        const useWarnBar = budgetPct >= 85 || isBlackout;
        if (hbS) { hbS.style.width = !useWarnBar ? budgetPct + '%' : '0%'; hbS.style.display = (!useWarnBar && budgetPct > 0) ? '' : 'none'; }
        if (hbG) { hbG.style.width = '0%'; hbG.style.display = 'none'; }
        if (hbB) { hbB.style.width = useWarnBar ? Math.max(12, budgetPct) + '%' : '0%'; hbB.style.display = useWarnBar ? '' : 'none'; }
      }

      const sourcesStrip = document.getElementById('homeSourcesStrip');
      const cardSolar = document.getElementById('cardSolar');
      const cardGrid = document.getElementById('cardGrid');
      const cardGen = document.getElementById('cardGen');
      const visibleSourceCount = 1 + (hasSolar ? 1 : 0) + (hasGen ? 1 : 0);

      if (cardSolar) cardSolar.classList.toggle('hidden-source', !hasSolar);
      if (cardGen) cardGen.classList.toggle('hidden-source', !hasGen);
      if (sourcesStrip) {
        sourcesStrip.classList.toggle('cols-1', visibleSourceCount === 1);
        sourcesStrip.classList.toggle('cols-2', visibleSourceCount === 2);
      }

      const valSolar = document.getElementById('homeValSolar');
      const tagSolar = document.getElementById('tagSolar');
      if (valSolar) valSolar.innerText = solarKw.toFixed(1) + ' kW';
      if (tagSolar) tagSolar.innerText = isSurge ? 'Peak PV' : 'Online';
      if (cardSolar) cardSolar.classList.remove('standby-state', 'outage-state');

      const nameGrid = document.getElementById('homeNameGrid');
      const valGrid = document.getElementById('homeValGrid');
      const tagGrid = document.getElementById('tagGrid');
      const discoTag = typeof linkedDisCoCode !== 'undefined' ? linkedDisCoCode : 'IKEDC';
      if (nameGrid) nameGrid.innerText = visibleSourceCount === 1 ? `${discoTag} Grid Feeder` : 'Grid';
      if (valGrid) valGrid.innerText = isBlackout ? '0.0 kW' : gridKw.toFixed(1) + ' kW';
      if (tagGrid) {
        tagGrid.innerText = visibleSourceCount === 1
          ? (isBlackout ? 'Offline · No Backup' : `Band ${bandLbl} · 231.2V`)
          : (isBlackout ? 'Offline' : 'Band ' + bandLbl);
      }
      if (cardGrid) {
        cardGrid.classList.toggle('outage-state', isBlackout);
        cardGrid.classList.toggle('standby-state', !isBlackout && gridKw === 0);
      }

      const valGen = document.getElementById('homeValGen');
      const tagGen = document.getElementById('tagGen');
      const genActive = isBlackout && (!hasBat || effectivePct < 20);
      if (valGen) valGen.innerText = genActive ? `${loadKw.toFixed(1)} kW` : `${generatorFuelPct}% Fuel`;
      if (tagGen) tagGen.innerText = genActive ? 'Running' : 'Auto';
      if (cardGen) cardGen.classList.toggle('standby-state', !genActive);

      const greetSub = document.getElementById('homeGreetingSub');
      if (greetSub) {
        if (hasSolar) {
          greetSub.innerText = isBlackout
            ? (hasBat ? 'Grid offline · Running on Solar + LFP' : 'Grid offline · Solar PV active')
            : (isSurge ? `Solar peak · Charging LFP (+${batDeltaKw.toFixed(1)} kW)` : `${liveSolarPct}% Solar live · ${currentInverterPriority.charAt(0).toUpperCase() + currentInverterPriority.slice(1)} priority`);
        } else if (hasBat) {
          greetSub.innerText = isBlackout
            ? `Grid offline · LFP supplying ${loadKw.toFixed(1)} kW`
            : `Band ${bandLbl} Grid · LFP Inverter ready`;
        } else {
          greetSub.innerText = isBlackout
            ? (hasGen ? `Grid offline · Generator supplying ${loadKw.toFixed(1)} kW` : 'Grid offline · No backup storage')
            : `Band ${bandLbl} Grid · ${postpaid ? 'Postpaid meter' : 'Direct STS meter'}`;
        }
      }

      const banner = document.getElementById('homeAlertBanner');
      const copy = document.getElementById('homeAlertCopy');
      const btn = document.getElementById('homeAlertActionBtn');
      const shedHeavy = typeof householdDevices !== 'undefined'
        ? householdDevices.find(d => d.state && d.priority === 'shed' && d.watts >= 1000)
        : null;

      if (banner && copy && btn) {
        if (isBlackout) {
          currentHomeAlertType = 'blackout';
          banner.className = 'home-alert-banner visible alert-warn';
          if (hasBat) {
            copy.innerText = `Grid outage — LFP supplying ${loadKw.toFixed(1)} kW (${durText})`;
            btn.innerText = 'Battery Saver';
          } else if (hasGen) {
            copy.innerText = `Grid outage — Generator supplying ${loadKw.toFixed(1)} kW (${generatorFuelPct}% fuel)`;
            btn.innerText = 'Trim Loads';
          } else {
            copy.innerText = 'Grid outage — Feeder offline (no backup storage)';
            btn.innerText = 'Shed Loads';
          }
        } else if (m.dailyGridCostNgn > currentDailySpend) {
          currentHomeAlertType = 'cap';
          banner.className = 'home-alert-banner visible alert-warn';
          copy.innerText = `Est. ₦${m.dailyGridCostNgn.toLocaleString()} exceeds ₦${currentDailySpend.toLocaleString()} cap`;
          btn.innerText = 'Trim Loads';
        } else if (shedHeavy) {
          currentHomeAlertType = 'shed';
          banner.className = 'home-alert-banner visible alert-warn';
          const shortDevName = shedHeavy.name.replace(/\s*\([^)]*\)/g, '');
          copy.innerText = `High draw: ${shortDevName} (${shedHeavy.watts.toLocaleString()}W)`;
          btn.innerText = 'Shed Load';
        } else {
          currentHomeAlertType = null;
          banner.className = 'home-alert-banner';
        }
      }
    }

    // State
    let currentScreen = 'home';
    let currentTemp = 24;
    let isAcOn = true;
    let isBlackout = false;
    let isSurge = false;
    let selectedAmount = 25000;
    let selectedKwh = 108.1;
    let currentMeterBal = 21000;
    let dailySpend = 782;
    let houseLoadKw = 2.4;

    // View Mode Toggle (Phone vs Board)
    
      // ==============================================================
      // METER ONBOARDING ENGINE
      // ==============================================================
            // -------------------------------------------------------------
      // NIGERIAN DISCO & RESIDENTIAL REGISTRY (PROCEDURAL GENERATOR)
      // -------------------------------------------------------------
      const NIGERIAN_DISCOS = [
        {
          code: 'IKEDC',
          name: 'Ikeja Electric',
          state: 'Lagos State',
          area: 'GRA Ikeja',
          addresses: [
            '12 Isaac John Street, GRA Ikeja, Lagos',
            '45 Opebi Road, Ikeja, Lagos',
            'Plot 8 Magodo Phase 2, Shangisha, Lagos',
            '16 Ajao Estate, Anthony Village, Lagos'
          ],
          feeder: 'Ikeja Industrial 33kV Injection Feeder',
          hotline: '0700-022-5545'
        },
        {
          code: 'EKEDC',
          name: 'Eko Electricity',
          state: 'Lagos State',
          area: 'Lekki Phase 1',
          addresses: [
            'Plot 14 Admiralty Way, Lekki Phase 1, Lagos',
            '7 Banana Island Road, Ikoyi, Lagos',
            '28 Adeola Odeku St, Victoria Island, Lagos',
            'Chevy View Estate, Chevron Drive, Lekki'
          ],
          feeder: 'Admiralty 33kV Express Feeder',
          hotline: '0700-123-5664'
        },
        {
          code: 'AEDC',
          name: 'Abuja Electricity',
          state: 'FCT Abuja',
          area: 'Maitama',
          addresses: [
            '24 Gana Street, Maitama District, Abuja',
            '18 Nelson Mandela St, Asokoro, Abuja',
            '10 Adetokunbo Ademola Cres, Wuse 2, Abuja',
            'Plot 314 4th Avenue, Gwarinpa Estate, Abuja'
          ],
          feeder: 'Maitama 33kV Express Injection Feeder',
          hotline: '0803-907-0070'
        },
        {
          code: 'IBEDC',
          name: 'Ibadan Electricity',
          state: 'Oyo State',
          area: 'Old Bodija',
          addresses: [
            '18 Awolowo Way, Old Bodija, Ibadan',
            'Secretariat Road, Agodi GRA, Ibadan',
            'Ibara Housing Estate, Abeokuta, Ogun State'
          ],
          feeder: 'Bodija 33kV Commercial Feeder',
          hotline: '0700-123-7400'
        },
        {
          code: 'EEDC',
          name: 'Enugu Electricity',
          state: 'Enugu State',
          area: 'Independence Layout',
          addresses: [
            '8 Independence Layout, GRA Enugu',
            '14 Park Avenue, GRA Enugu',
            'Zik Avenue, Fegge, Onitsha, Anambra State'
          ],
          feeder: 'Enugu Central 33kV Feeder',
          hotline: '084-700-100'
        },
        {
          code: 'PHED',
          name: 'Port Harcourt Electric',
          state: 'Rivers State',
          area: 'Trans Amadi',
          addresses: [
            '7 Peter Odili Road, Trans Amadi, Port Harcourt',
            'Forces Avenue, Old GRA, Port Harcourt',
            '19 Olu Obasanjo Road, Port Harcourt'
          ],
          feeder: 'Trans Amadi 33kV Priority Feeder',
          hotline: '081-3983-4000'
        },
        {
          code: 'KEDCO',
          name: 'Kano Electricity',
          state: 'Kano State',
          area: 'Nassarawa GRA',
          addresses: [
            '14 Bompai Road, Nassarawa GRA, Kano',
            '21 Sultan Road, Nassarawa, Kano'
          ],
          feeder: 'Nassarawa 33kV Industrial Feeder',
          hotline: '0700-555-5332'
        },
        {
          code: 'BEDC',
          name: 'Benin Electricity',
          state: 'Edo State',
          area: 'GRA Benin City',
          addresses: [
            '5 Boundary Road, GRA Benin City',
            '12 Airport Road, GRA Benin City',
            'Effurun GRA, Warri, Delta State'
          ],
          feeder: 'Benin Central 33kV Injection Feeder',
          hotline: '0803-901-2332'
        },
        {
          code: 'KAEDCO',
          name: 'Kaduna Electric',
          state: 'Kaduna State',
          area: 'Barnawa',
          addresses: [
            '22 Malali GRA, Kaduna',
            'Barnawa Close, Kaduna South'
          ],
          feeder: 'Kaduna Central 33kV Feeder',
          hotline: '0803-123-4567'
        },
        {
          code: 'JED',
          name: 'Jos Electricity',
          state: 'Plateau State',
          area: 'Rayfield',
          addresses: [
            '11 Rayfield Resort Road, Jos',
            'Anglo Jos Industrial Estate, Jos'
          ],
          feeder: 'Rayfield 33kV Feeder',
          hotline: '0706-900-0533'
        },
        {
          code: 'YEDC',
          name: 'Yola Electricity',
          state: 'Adamawa State',
          area: 'Jimeta',
          addresses: [
            '3 Karewa GRA, Jimeta, Yola',
            'Atiku Abubakar Way, Yola'
          ],
          feeder: 'Jimeta 33kV Feeder',
          hotline: '0803-123-9988'
        }
      ];

      const NIGERIAN_FIRST_NAMES = [
        'Ada', 'Chinedu', 'Olumide', 'Amina', 'Emeka', 'Zainab', 'Babatunde',
        'Ngozi', 'Ibrahim', 'Fatima', 'Oluwaseun', 'Chiamaka', 'Usman', 'Folake',
        'Abubakar', 'Kehinde', 'Ifeanyi', 'Maryam', 'Temitope', 'Obinna',
        'Adeola', 'Damilola', 'Ayomide', 'Taiwo', 'Femi', 'Yewande', 'Nkechi',
        'Chukwuma', 'Uchenna', 'Chinwe', 'Somtochukwu', 'Bello', 'Suleiman',
        'Aliyu', 'Hadiza', 'Farouk', 'Osaze', 'Efe', 'Oghenekaro', 'Itoro'
      ];

      const NIGERIAN_LAST_NAMES = [
        'Okafor', 'Balogun', 'Adeyemi', 'Danjuma', 'Nwosu', 'Bello', 'Ogunleye',
        'Eze', 'Suleiman', 'Adeleke', 'Anyanwu', 'Garba', 'Oladipo', 'Okeke',
        'Shehu', 'Fashola', 'Amadi', 'Aliyu', 'Ajayi', 'Ibrahim',
        'Akinwunmi', 'Bankole', 'Sanwo', 'Okonkwo', 'Ihedioha', 'Nnamani',
        'Mbah', 'Chukwu', 'YarAdua', 'Balarabe', 'Gwadabe', 'Sani', 'Ribadu',
        'Malam', 'Briggs', 'Dokubo', 'Okumagba', 'Igbinedion', 'Ovia', 'Alakija'
      ];

      function hashMeterToProfile(meterDigits, preferredDiscoCode) {
        const clean = (meterDigits || '').replace(/\D/g, '').slice(0, 13);
        const fmt = (d) => d.length <= 4 ? d : (d.length <= 8 ? `${d.slice(0,4)} ${d.slice(4)}` : `${d.slice(0,4)} ${d.slice(4,8)} ${d.slice(8)}`);
        // Canonical demo meter default
        if (clean === '01428920412' || clean.length < 10) {
          return {
            first: 'Ada',
            last: 'Okafor',
            fullName: 'Ada Okafor',
            disco: NIGERIAN_DISCOS[0], // IKEDC
            address: 'Plot 14 Admiralty Way, Lekki Phase 1, Lagos',
            feeder: 'Ikeja 33kV Express · Band A',
            band: 'A',
            rate: 209.50,
            minHours: 20,
            actualHours: 19.4,
            tariffBand: 'Band A (20+ hrs/day)',
            balance: 21000,
            meterRaw: '01428920412',
            meterFormatted: '0142 8920 412'
          };
        }

        // Deterministic 32-bit hash
        let h = 0;
        for (let i = 0; i < clean.length; i++) {
          h = (Math.imul(31, h) + clean.charCodeAt(i)) | 0;
        }
        const absH = Math.abs(h);

        // Respect explicit user-selected DisCo when passed; otherwise derive deterministically
        let disco = preferredDiscoCode ? NIGERIAN_DISCOS.find(d => d.code === preferredDiscoCode) : null;
        if (!disco) {
          if (clean.startsWith('01') || clean.startsWith('11')) disco = NIGERIAN_DISCOS[0];
          else if (clean.startsWith('02') || clean.startsWith('22')) disco = NIGERIAN_DISCOS[1];
          else if (clean.startsWith('03') || clean.startsWith('33')) disco = NIGERIAN_DISCOS[2];
          else if (clean.startsWith('04') || clean.startsWith('44')) disco = NIGERIAN_DISCOS[3];
          else if (clean.startsWith('05') || clean.startsWith('55')) disco = NIGERIAN_DISCOS[4];
          else if (clean.startsWith('06') || clean.startsWith('66')) disco = NIGERIAN_DISCOS[5];
          else if (clean.startsWith('07') || clean.startsWith('77')) disco = NIGERIAN_DISCOS[6];
          else if (clean.startsWith('08') || clean.startsWith('88')) disco = NIGERIAN_DISCOS[7];
          else if (clean.startsWith('09') || clean.startsWith('99')) disco = NIGERIAN_DISCOS[8];
          else if (clean.startsWith('10')) disco = NIGERIAN_DISCOS[9];
          else disco = NIGERIAN_DISCOS[absH % NIGERIAN_DISCOS.length];
        }

        // Deterministic NERC Service Band across ALL 5 bands (A, B, C, D, E)
        // Explicit sample meters map predictably; any arbitrary test meter picks realistically across Bands A–E
        let bandInfo;
        if (clean === '62019482732') bandInfo = NERC_BAND_TABLE.B;
        else if (clean === '4501829310483') bandInfo = NERC_BAND_TABLE.C;
        else if (clean === '33048192014') bandInfo = NERC_BAND_TABLE.D;
        else if (clean === '77059283105') bandInfo = NERC_BAND_TABLE.E;
        else bandInfo = NERC_BAND_LIST[(absH + Number(clean.slice(-2) || 0)) % NERC_BAND_LIST.length];

        const fn = NIGERIAN_FIRST_NAMES[(absH >> 3) % NIGERIAN_FIRST_NAMES.length];
        const ln = NIGERIAN_LAST_NAMES[(absH >> 7) % NIGERIAN_LAST_NAMES.length];
        const addr = disco.addresses[(absH >> 11) % disco.addresses.length];
        const bal = 14000 + ((absH >> 5) % 49) * 500;

        return {
          first: fn,
          last: ln,
          fullName: `${fn} ${ln}`,
          disco: disco,
          address: addr,
          band: bandInfo.band,
          rate: bandInfo.rate,
          minHours: bandInfo.minHours,
          actualHours: bandInfo.actualHours,
          feeder: `${disco.feeder} · Band ${bandInfo.band}`,
          tariffBand: bandInfo.label,
          balance: bal,
          meterRaw: clean,
          meterFormatted: fmt(clean)
        };
      }

      let activeGeneratedProfile = hashMeterToProfile('01428920412');
      let linkedMeterNumber = activeGeneratedProfile.meterFormatted;
      let linkedDisCo = activeGeneratedProfile.disco.name;
      let linkedDisCoCode = activeGeneratedProfile.disco.code;

      let fetchTimer = null;
      let lastFetchedMeter = '';
      let onboardMeterType = 'prepaid'; // 'prepaid' | 'postpaid'
      let onboardVerifiedState = false;
      let userSelectedDisCo = false;

      function formatMeterSpaced(digits) {
        if (digits.length <= 4) return digits;
        if (digits.length <= 8) return digits.slice(0, 4) + ' ' + digits.slice(4);
        return digits.slice(0, 4) + ' ' + digits.slice(4, 8) + ' ' + digits.slice(8, 13);
      }

      function setOnboardMeterType(type) {
        onboardMeterType = type === 'postpaid' ? 'postpaid' : 'prepaid';
        document.getElementById('btnMeterTypePrepaid')?.classList.toggle('active', onboardMeterType === 'prepaid');
        document.getElementById('btnMeterTypePostpaid')?.classList.toggle('active', onboardMeterType === 'postpaid');
        const statusPill = document.getElementById('discoveryStatusPill');
        if (onboardVerifiedState && statusPill) {
          statusPill.innerText = onboardMeterType === 'postpaid' ? 'Verified · Postpaid' : 'Verified · Prepaid STS';
        }
        if (typeof syncHomeDashboard === 'function') syncHomeDashboard();
        if (typeof syncProfileQuickSpecs === 'function') syncProfileQuickSpecs();
        if (typeof renderVendingDashboard === 'function') renderVendingDashboard();
        if (typeof renderAiWelcomeState === 'function') renderAiWelcomeState();
      }

      function toggleOnboardHelp() {
        const help = document.getElementById('onboardHelpDrawer');
        const demo = document.getElementById('onboardDemoDrawer');
        if (demo) demo.classList.remove('open');
        if (help) help.classList.toggle('open');
      }

      function toggleOnboardDemoPicker() {
        const help = document.getElementById('onboardHelpDrawer');
        const demo = document.getElementById('onboardDemoDrawer');
        if (help) help.classList.remove('open');
        if (demo) demo.classList.toggle('open');
      }

      function triggerOnboardCameraScan() {
        const btn = document.getElementById('btnScanMeter');
        if (btn) btn.innerHTML = '<span>Scanning…</span>';
        toast('Optical scanner active — reading meter serial barcode...');
        setTimeout(() => {
          if (btn) {
            btn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><line x1="7" y1="12" x2="17" y2="12"/></svg><span>Scan</span>`;
          }
          fillSampleMeter('01428920412', 'IKEDC', true);
          toast('Scanned meter 0142 8920 412 ✓');
        }, 420);
      }

      function skipOnboardingToDemo() {
        navTo('home');
        toast('Exploring demo residence · Link your meter anytime in Accounts');
      }

      function showOnboardError(msg) {
        const errBox = document.getElementById('onboardErrorBanner');
        const errTxt = document.getElementById('onboardErrorText');
        const wrap = document.getElementById('onboardMeterInputWrap');
        if (errTxt) errTxt.innerText = msg;
        if (errBox) errBox.classList.add('visible');
        if (wrap) wrap.classList.add('has-error');
      }

      function clearOnboardError() {
        document.getElementById('onboardErrorBanner')?.classList.remove('visible');
        document.getElementById('onboardMeterInputWrap')?.classList.remove('has-error');
      }

      function runOnboardVerification(digits, isInstant = false) {
        const card = document.getElementById('onboardDiscoveryCard');
        const fetchingBox = document.getElementById('discoveryFetchingBox');
        const detailsRows = document.getElementById('discoveryDetailsRows');
        const statusPill = document.getElementById('discoveryStatusPill');
        const fetchLbl = document.getElementById('discoveryFetchingLabel');
        const btn = document.getElementById('btnOnboardSubmit');
        const btnText = document.getElementById('btnOnboardSubmitText');
        const discoSel = document.getElementById('selectOnboardDisCo');
        const autoBadge = document.getElementById('labelAutoDetected');

        const isSandboxTestMeter =
          window.__seeVendingConfig?.vtpassLive &&
          window.__seeVendingConfig?.vtpassMode === 'sandbox' &&
          (digits === '1111111111111' || digits === '1010101010101');
        if (!isSandboxTestMeter && /^(\d)\1+$/.test(digits)) {
          onboardVerifiedState = false;
          if (card) card.className = 'onboard-discovery-card';
          showOnboardError('Invalid meter serial detected. Check the 11–13 digit number on your keypad.');
          if (btn) btn.disabled = true;
          if (btnText) btnText.innerText = 'Check meter number';
          return;
        }

        clearOnboardError();
        onboardVerifiedState = false;
        const selectedCode = userSelectedDisCo && discoSel ? discoSel.value : null;

        if (card) card.className = 'onboard-discovery-card fetching';
        if (fetchingBox) fetchingBox.style.display = 'block';
        if (detailsRows) detailsRows.style.display = 'none';
        if (statusPill) statusPill.innerText = 'Verifying…';
        if (fetchLbl) fetchLbl.innerText = `Querying ${selectedCode || 'DisCo'} gateway...`;
        if (btn) btn.disabled = true;
        if (btnText) btnText.innerText = 'Verifying meter…';

        const applyVerifiedProfile = (prof, liveTag) => {
          lastFetchedMeter = digits;
          activeGeneratedProfile = prof;
          onboardVerifiedState = true;

          if (discoSel && !userSelectedDisCo) discoSel.value = prof.disco.code;
          if (autoBadge) {
            autoBadge.innerText = liveTag ? `${prof.disco.code} · ${liveTag}` : `${prof.disco.code} matched`;
            autoBadge.classList.add('ready');
          }

          const holderEl = document.getElementById('onboardHolderName');
          const addrEl = document.getElementById('onboardAddress');
          const bandEl = document.getElementById('onboardTariffBand');
          const balEl = document.getElementById('onboardInitialBal');

          const profRate = prof.rate || currentTariffRate;
          if (holderEl) holderEl.innerText = prof.fullName;
          if (addrEl) addrEl.innerText = prof.address;
          if (bandEl) bandEl.innerText = `${prof.feeder} · ₦${profRate.toFixed(2)}/kWh`;
          if (balEl) {
            balEl.innerText = currentDisplayUnit === 'kWh'
              ? `${(prof.balance / Math.max(1, profRate)).toFixed(1)} kWh`
              : `₦${prof.balance.toLocaleString()}`;
          }

          if (fetchingBox) fetchingBox.style.display = 'none';
          if (detailsRows) detailsRows.style.display = 'block';
          if (card) card.className = 'onboard-discovery-card verified';
          if (statusPill) {
            const typeText = onboardMeterType === 'postpaid' ? 'Postpaid' : 'Prepaid STS';
            statusPill.innerText = liveTag ? `${liveTag} · ${typeText}` : `Verified · ${typeText}`;
          }
          if (btn) btn.disabled = false;
          if (btnText) btnText.innerText = `Create Password & Connect ${prof.first}'s Meter`;
          window.__seeOnboardMeterRegistered = false;
          const lblPw = document.getElementById('labelOnboardPassword');
          const badgePw = document.getElementById('onboardPasswordBadge');
          const inpPw = document.getElementById('inputOnboardPassword');
          const hintPw = document.getElementById('onboardPasswordHint');
          if (lblPw) lblPw.innerText = 'Create account password';
          if (badgePw) badgePw.innerText = 'Min 8 chars';
          if (inpPw) { inpPw.placeholder = 'Create password to protect meter'; inpPw.autocomplete = 'new-password'; }
          if (hintPw) hintPw.innerText = 'Used to sign back in whenever your 3-minute security session expires.';
          if (typeof window.__seeCheckMeterRegistered === 'function') {
            window.__seeCheckMeterRegistered(digits).then((isReg) => {
              if (digits !== lastFetchedMeter) return;
              window.__seeOnboardMeterRegistered = Boolean(isReg);
              if (isReg) {
                if (lblPw) lblPw.innerText = 'Account password (registered meter)';
                if (badgePw) badgePw.innerText = 'Sign in';
                if (inpPw) { inpPw.placeholder = 'Enter your existing password'; inpPw.autocomplete = 'current-password'; }
                if (hintPw) hintPw.innerText = 'This meter is already password-protected. Enter your password to sign in.';
                if (btnText) btnText.innerText = `Sign In & Connect ${prof.first}'s Meter`;
              }
            }).catch(() => {});
          }
        };

        const doResolve = async () => {
          const fallbackProf = hashMeterToProfile(digits, selectedCode);
          // Call live VTpass backend when connected
          if (typeof window.__seeVerifyMeterLive === 'function' && !isInstant) {
            try {
              const targetCode = selectedCode || (discoSel ? discoSel.value : null) || fallbackProf.disco.code;
              const live = await window.__seeVerifyMeterLive({
                discoCode: targetCode,
                meterNumber: digits,
                meterType: onboardMeterType
              });
              if (live && !live.simulated) {
                const nameParts = String(live.customerName || 'Verified Customer').trim().split(/\s+/);
                const matchedDisco = NIGERIAN_DISCOS.find(d => d.code === live.discoCode || (live.discoCode === 'JEDC' && d.code === 'JED')) || fallbackProf.disco;
                const liveBand = live.band || fallbackProf.band;
                const liveProf = {
                  ...fallbackProf,
                  first: nameParts[0] || 'Customer',
                  last: nameParts.slice(1).join(' '),
                  fullName: live.customerName || fallbackProf.fullName,
                  disco: matchedDisco,
                  address: live.address || fallbackProf.address,
                  band: liveBand,
                  rate: live.tariffRate || fallbackProf.rate,
                  minHours: live.minDailyHours || fallbackProf.minHours,
                  feeder: `${live.businessUnit || matchedDisco.feeder} · Band ${liveBand}`,
                  arrearsNgn: live.arrearsNgn || 0,
                  minPurchaseNgn: live.minPurchaseNgn || 500,
                  liveVerified: true,
                  provider: live.provider
                };
                applyVerifiedProfile(liveProf, live.mode === 'live' ? 'LIVE DisCo' : 'VTPass Sandbox');
                return;
              }
            } catch (err) {
              // If VTPass live mode is active, surface the real DisCo error honestly instead of faking a name
              if (window.__seeVendingConfig?.vtpassLive) {
                onboardVerifiedState = false;
                if (fetchingBox) fetchingBox.style.display = 'none';
                if (card) card.className = 'onboard-discovery-card';
                showOnboardError(err.message || 'Meter not found with selected DisCo. Check your meter number & DisCo.');
                if (btn) btn.disabled = true;
                if (btnText) btnText.innerText = 'Verify meter again';
                return;
              }
            }
          }
          applyVerifiedProfile(fallbackProf, '');
        };

        if (isInstant) {
          doResolve();
        } else {
          fetchTimer = setTimeout(doResolve, 320);
        }
      }

      function handleOnboardMeterInput(raw, isInstant = false) {
        const digits = (raw || '').replace(/\D/g, '').slice(0, 13);
        const formatted = formatMeterSpaced(digits);

        const input = document.getElementById('inputOnboardMeter');
        if (input && input.value !== formatted) {
          input.value = formatted;
        }

        const counter = document.getElementById('meterDigitsCounter');
        if (counter) {
          if (digits.length >= 11 && digits.length <= 13) {
            counter.innerText = `${digits.length} digits · Ready`;
            counter.classList.add('ready');
          } else {
            counter.innerText = `${digits.length} / 11–13`;
            counter.classList.remove('ready');
          }
        }

        const card = document.getElementById('onboardDiscoveryCard');
        const btn = document.getElementById('btnOnboardSubmit');
        const btnText = document.getElementById('btnOnboardSubmitText');
        const autoBadge = document.getElementById('labelAutoDetected');

        if (fetchTimer) clearTimeout(fetchTimer);
        clearOnboardError();

        if (digits.length < 11) {
          lastFetchedMeter = '';
          onboardVerifiedState = false;
          if (card) card.className = 'onboard-discovery-card';
          if (btn) btn.disabled = true;
          if (btnText) btnText.innerText = digits.length === 0 ? 'Enter meter number' : `Enter ${11 - digits.length} more digit${11 - digits.length === 1 ? '' : 's'}`;
          if (autoBadge && !userSelectedDisCo) {
            autoBadge.innerText = 'DisCo';
            autoBadge.classList.remove('ready');
          }
          return;
        }

        // Valid 11–13 digit range: enable explicit Verify immediately & debounce auto-lookup
        if (digits === lastFetchedMeter && onboardVerifiedState && !isInstant) return;
        onboardVerifiedState = false;
        if (btn) btn.disabled = false;
        if (btnText) btnText.innerText = 'Verify Meter';

        if (isInstant) {
          runOnboardVerification(digits, true);
        } else {
          // Wait slightly longer (650ms) so 12–13 digit meter users finish typing uninterrupted
          fetchTimer = setTimeout(() => runOnboardVerification(digits, false), digits.length === 13 ? 250 : 650);
        }
      }

      async function handleOnboardPrimaryAction() {
        const input = document.getElementById('inputOnboardMeter');
        const digits = (input?.value || '').replace(/\D/g, '').slice(0, 13);
        if (digits.length < 11) {
          showOnboardError('Enter an 11 to 13 digit meter serial number to continue.');
          return;
        }
        if (!onboardVerifiedState || digits !== lastFetchedMeter) {
          if (fetchTimer) clearTimeout(fetchTimer);
          runOnboardVerification(digits, true);
          return;
        }

        const pwEl = document.getElementById('inputOnboardPassword');
        const password = pwEl ? pwEl.value : '';
        if (!password || password.length < 8) {
          showOnboardError('Enter an account password of at least 8 characters to secure this meter.');
          pwEl?.focus();
          return;
        }

        const btn = document.getElementById('btnOnboardSubmit');
        const btnText = document.getElementById('btnOnboardSubmitText');
        const prevBtnText = btnText ? btnText.innerText : '';
        if (typeof window.__seeAuthenticateOnboardingMeter === 'function') {
          if (btn) btn.disabled = true;
          if (btnText) btnText.innerText = window.__seeOnboardMeterRegistered ? 'Signing in…' : 'Securing account…';
          try {
            const prof = resolveOnboardingProfile();
            await window.__seeAuthenticateOnboardingMeter({
              meterNumber: digits,
              discoCode: prof?.disco?.code || 'IKEDC',
              fullName: prof?.fullName || '',
              password,
              registered: Boolean(window.__seeOnboardMeterRegistered)
            });
            clearOnboardError();
            if (pwEl) pwEl.value = '';
          } catch (err) {
            if (btn) btn.disabled = false;
            if (btnText) btnText.innerText = prevBtnText || 'Continue';
            if (err?.status === 409) {
              window.__seeOnboardMeterRegistered = true;
              const lblPw = document.getElementById('labelOnboardPassword');
              if (lblPw) lblPw.innerText = 'Account password (registered meter)';
            }
            showOnboardError(err?.message || 'Unable to authenticate meter account.');
            return;
          }
        }
        submitOnboardingMeter({ animate: true });
      }

      function fillRandomTestMeter() {
        const randomDisco = NIGERIAN_DISCOS[Math.floor(Math.random() * NIGERIAN_DISCOS.length)];
        let randDigits = '';
        for (let i = 0; i < 11; i++) {
          randDigits += String(Math.floor(Math.random() * 10));
        }
        if (/^(\d)\1+$/.test(randDigits)) randDigits = '41829034712';
        fillSampleMeter(randDigits, randomDisco.code, true);
      }

      function fillSampleMeter(mDigits, discoCode, isInstant = false) {
        const demo = document.getElementById('onboardDemoDrawer');
        if (demo) demo.classList.remove('open');
        const discoSel = document.getElementById('selectOnboardDisCo');
        if (discoCode && discoSel) {
          discoSel.value = discoCode;
          userSelectedDisCo = true;
        }
        const input = document.getElementById('inputOnboardMeter');
        if (input) {
          input.value = mDigits;
          handleOnboardMeterInput(mDigits, isInstant || true);
        }
      }

      function onDisCoSelectChange(val) {
        userSelectedDisCo = true;
        const autoBadge = document.getElementById('labelAutoDetected');
        if (autoBadge) {
          autoBadge.innerText = val;
          autoBadge.classList.add('ready');
        }
        const input = document.getElementById('inputOnboardMeter');
        const digits = (input?.value || '').replace(/\D/g, '');
        if (digits.length >= 11) {
          runOnboardVerification(digits, true);
        } else {
          const dMatch = NIGERIAN_DISCOS.find(d => d.code === val);
          if (dMatch && activeGeneratedProfile) {
            activeGeneratedProfile.disco = dMatch;
            activeGeneratedProfile.address = dMatch.addresses[0];
            activeGeneratedProfile.feeder = `${dMatch.feeder} · Band A`;
          }
          toast('Distribution provider set to ' + val);
        }
      }

      let isMeterConnecting = false;
      let connectHandshakeTimers = [];

      function clearConnectHandshakeTimers() {
        connectHandshakeTimers.forEach(id => clearTimeout(id));
        connectHandshakeTimers = [];
      }

      function resolveOnboardingProfile() {
        const input = document.getElementById('inputOnboardMeter');
        const discoSel = document.getElementById('selectOnboardDisCo');
        let raw = input && input.value ? input.value.replace(/\D/g, '') : '';
        if (!raw && activeGeneratedProfile) raw = activeGeneratedProfile.meterRaw;
        if (!raw) raw = '01428920412';
        const prefDisco = userSelectedDisCo && discoSel ? discoSel.value : null;
        return hashMeterToProfile(raw, prefDisco);
      }

      function applyOnboardingMeterProfile(prof) {
        activeGeneratedProfile = prof;
        cloneDefaultDevices();

        const meterKey = normalizeMeterKey(prof.meterRaw || prof.meterFormatted);
        const existingAccount = readAccountRecord(meterKey);

        const profBand = prof.band || getBandFromRate(prof.rate || currentTariffRate);
        const profMeta = NERC_BAND_TABLE[profBand] || NERC_BAND_TABLE.A;
        const chosenPowerSetup = { ...powerSetup };
        const chosenMeterType = typeof onboardMeterType !== 'undefined' ? onboardMeterType : 'prepaid';

        if (existingAccount) {
          // Returning meter account -> restore ONLY this account's unique saved database record!
          hydrateAccountSnapshot(existingAccount);
          powerSetup = chosenPowerSetup;
          onboardMeterType = chosenMeterType;
        } else {
          // Brand-new meter account -> start 100% clean & isolated (zero leakage from any other account!)
          currentTariffRate = prof.rate || profMeta.rate;
          bandASupplyHours = prof.actualHours || profMeta.actualHours;
          linkedMeterNumber = prof.meterFormatted;
          linkedDisCo = prof.disco.name;
          linkedDisCoCode = prof.disco.code;
          currentMeterBal = prof.balance;
          currentDailySpend = 5000;
          currentDisplayUnit = 'NGN';
          spendCapAutoShed = false;
          isBlackout = false;
          isSurge = false;
          currentUserAvatar = { type: 'preset', id: 'sage-mono', dataUrl: '' };
          linkedProperties = [
            {
              id: 'primary',
              label: `${prof.disco.area.split(',')[0]} Villa`,
              holder: prof.fullName,
              first: prof.first,
              meterNo: prof.meterFormatted,
              discoCode: prof.disco.code,
              discoName: prof.disco.name,
              band: profBand,
              rate: currentTariffRate,
              balance: prof.balance,
              address: prof.address,
              occupancyMode: 'owner-occupied',
              resident: null,
              members: [],
              ownerPin: '2026'
            }
          ];
          activePropertyId = 'primary';
          const freshDevices = cloneDefaultDevices();
          if (freshDevices.length > 0 && typeof householdDevices !== 'undefined') {
            householdDevices = freshDevices;
          }
          if (typeof vendingTransactions !== 'undefined') {
            vendingTransactions = [];
          }
          powerSetup = chosenPowerSetup;
          onboardMeterType = chosenMeterType;
        }

        const activeProp = getActiveProperty();
        const activeBand = activeProp?.band || profBand;
        const billingTag = isPostpaidMeter() ? 'Postpaid' : 'Prepaid STS';

        const profCardSub = document.querySelector('.disco-card-subtitle');
        if (profCardSub) profCardSub.innerText = `${linkedDisCoCode} · Band ${activeBand} · ${billingTag}`;
        const profCardTitle = document.querySelector('.disco-card-title');
        if (profCardTitle) profCardTitle.innerText = linkedDisCo;
        const meterCardSub = document.querySelector('.ikedc-meta');
        if (meterCardSub) meterCardSub.innerText = `${linkedDisCo} · Band ${activeBand} · ${billingTag}`;

        const homeDisCoLogo = document.getElementById('homeDisCoLogo');
        if (homeDisCoLogo) homeDisCoLogo.innerText = linkedDisCoCode.slice(0, 2);
        const homeDisCoMeterText = document.getElementById('homeDisCoMeterText');
        if (homeDisCoMeterText) homeDisCoMeterText.innerText = `${linkedDisCoCode} Band ${activeBand} · ${billingTag}`;
        const homeDisCoMeterSub = document.getElementById('homeDisCoMeterSub');
        if (homeDisCoMeterSub) homeDisCoMeterSub.innerText = linkedMeterNumber;

        const vendName = document.getElementById('vendingDisCoName');
        if (vendName) vendName.innerText = `${linkedDisCo} (${linkedDisCoCode})`;
        const vendMeta = document.getElementById('vendingMeterMeta');
        if (vendMeta) vendMeta.innerText = `Band ${activeBand} · ₦${currentTariffRate.toFixed(2)}/kWh · Meter ${linkedMeterNumber}`;
        if (typeof syncVendingMeterFromProfile === 'function') syncVendingMeterFromProfile(prof);

        if (typeof selectTariffBand === 'function') {
          selectTariffBand(activeBand, currentTariffRate, document.getElementById('tariffBand' + activeBand), true);
        }
        syncActiveAccountModalUI();
        updateTokenBalanceDisplays();
        if (typeof syncPowerSetupControls === 'function') syncPowerSetupControls();
        if (typeof syncHomeDashboard === 'function') syncHomeDashboard();
        if (typeof syncProfileQuickSpecs === 'function') syncProfileQuickSpecs();
        if (typeof renderInsightsDashboard === 'function') renderInsightsDashboard();
        if (typeof renderVendingHistory === 'function') renderVendingHistory();
        if (typeof renderAiWelcomeState === 'function') renderAiWelcomeState();
        if (typeof renderAllUserAvatars === 'function') renderAllUserAvatars();
        // Check Neon Postgres backend before pushing defaults on a fresh login/device
        if (!existingAccount && typeof window.__seeFetchAccountRecord === 'function') {
          if (typeof saveAppState === 'function') saveAppState(true);
          window.__seeFetchAccountRecord(meterKey).then((serverRec) => {
            if (serverRec && getActiveAccountKey() === meterKey) {
              window.__seeHydrateFromCloud(meterKey, serverRec, false);
            } else if (getActiveAccountKey() === meterKey && typeof saveAppState === 'function') {
              saveAppState(false);
            }
          }).catch(() => {
            if (typeof saveAppState === 'function') saveAppState(false);
          });
        } else {
          if (typeof saveAppState === 'function') saveAppState(false);
          if (typeof window.__seeFetchAccountRecord === 'function') {
            window.__seeFetchAccountRecord(meterKey).then((serverRec) => {
              if (serverRec) window.__seeHydrateFromCloud(meterKey, serverRec, true);
            }).catch(() => {});
          }
        }
      }

      let connectGlowRafId = null;

      function stopConnectLogoGlowLoop() {
        if (connectGlowRafId) {
          cancelAnimationFrame(connectGlowRafId);
          connectGlowRafId = null;
        }
      }

      function startConnectLogoGlowLoop() {
        stopConnectLogoGlowLoop();
        const logo = document.getElementById('seeConnectLogoImg');
        const core = document.getElementById('seeConnectHaloCore');
        if (!logo) return;

        const CYCLE_MS = 1500; // 1.5s smooth glow-up & glow-down cycle (2+ full breaths in 3.2s)
        const startTs = performance.now();

        function frame(now) {
          const elapsed = now - startTs;
          const phase = ((elapsed % CYCLE_MS) / CYCLE_MS) * Math.PI * 2;
          // Smooth sinusoidal 0 -> 1 -> 0 wave: starts dim (0), peaks at 750ms (1), dims back at 1500ms (0)
          const glow = 0.5 - 0.5 * Math.cos(phase);
          const isDark = document.body.getAttribute('data-theme') === 'dark'
            || document.querySelector('.phone-screen-viewport')?.getAttribute('data-theme') === 'dark';

          const logoOpacity = 0.24 + glow * 0.76;
          const logoScale = 0.90 + glow * 0.18;
          const logoBright = 0.78 + glow * 0.52;
          const shadowPx = Math.round(glow * 34);
          const shadowAlpha = (glow * (isDark ? 0.78 : 0.65)).toFixed(3);
          const shadowColor = isDark
            ? `rgba(198, 213, 104, ${shadowAlpha})`
            : `rgba(131, 153, 138, ${shadowAlpha})`;

          logo.style.opacity = logoOpacity.toFixed(3);
          logo.style.transform = `scale(${logoScale.toFixed(4)})`;
          logo.style.filter = `brightness(${logoBright.toFixed(3)}) drop-shadow(0 0 ${shadowPx}px ${shadowColor})`;

          if (core) {
            core.style.opacity = (glow * (isDark ? 0.65 : 0.55)).toFixed(3);
            core.style.transform = `scale(${(0.68 + glow * 0.56).toFixed(4)})`;
          }

          connectGlowRafId = requestAnimationFrame(frame);
        }

        connectGlowRafId = requestAnimationFrame(frame);
      }

      function previewConnectOverlay() {
        const ov = document.getElementById('seeConnectOverlay');
        if (!ov) return;
        ov.classList.remove('exiting');
        ov.classList.add('preview-instant', 'active');
        ov.setAttribute('aria-hidden', 'false');
        startConnectLogoGlowLoop();
        if (typeof updateDynamicIslandStatus === 'function') updateDynamicIslandStatus('connecting');
      }

      function runOnboardingConnectHandshake(prof) {
        const ov = document.getElementById('seeConnectOverlay');
        const btn = document.getElementById('btnOnboardSubmit');
        const btnTxt = document.getElementById('btnOnboardSubmitText');
        if (!ov) {
          applyOnboardingMeterProfile(prof);
          navTo('home');
          return;
        }
        if (isMeterConnecting) return;
        isMeterConnecting = true;
        clearConnectHandshakeTimers();

        const setupLbl = typeof getPowerSetupLabel === 'function' ? getPowerSetupLabel() : 'Hybrid Solar';

        if (btn) btn.disabled = true;
        if (btnTxt) btnTxt.innerText = 'Connecting...';

        // Show luminous S.E.E. logo loader & start 60fps glow-up / glow-down loop
        ov.classList.remove('exiting', 'preview-instant');
        ov.classList.add('active');
        ov.setAttribute('aria-hidden', 'false');
        startConnectLogoGlowLoop();
        if (typeof updateDynamicIslandStatus === 'function') updateDynamicIslandStatus('connecting');

        // Apply profile state and wait for document/images readiness behind the overlay
        const syncPromise = Promise.resolve().then(() => {
          applyOnboardingMeterProfile(prof);
          navTo('home');
        });

        const pageReadyPromise = new Promise((resolve) => {
          const finish = () => requestAnimationFrame(() => requestAnimationFrame(resolve));
          if (document.readyState === 'complete') finish();
          else window.addEventListener('load', finish, { once: true });
        });

        // Base aesthetic floor of 3.2s (two+ full 1.5s glow-up & glow-down cycles)
        // regardless of internet speed; stays glowing until the page is completely loaded.
        const MIN_CONNECT_AESTHETIC_MS = 3200;
        const floorPromise = new Promise((resolve) => {
          connectHandshakeTimers.push(setTimeout(resolve, MIN_CONNECT_AESTHETIC_MS));
        });

        Promise.all([floorPromise, syncPromise, pageReadyPromise]).then(() => {
          if (!isMeterConnecting) return;
          const homeEl = document.getElementById('screen-home');
          if (homeEl) {
            homeEl.classList.remove('see-home-reveal');
            homeEl.classList.add('see-home-reveal');
          }
          if (typeof updateDynamicIslandStatus === 'function') updateDynamicIslandStatus('home');
          ov.classList.add('exiting');

          connectHandshakeTimers.push(setTimeout(() => {
            stopConnectLogoGlowLoop();
            ov.classList.remove('active', 'exiting');
            ov.setAttribute('aria-hidden', 'true');
            document.getElementById('screen-home')?.classList.remove('see-home-reveal');
            isMeterConnecting = false;
            if (btn) btn.disabled = false;
            toast(`Meter ${prof.meterFormatted} connected · ${setupLbl} active`);
          }, 340));
        });
      }

      window.__seePlayLogoUnlockTransition = function (behindWorkFn, targetScreen = 'home', doneToast = '') {
        const ov = document.getElementById('seeConnectOverlay');
        if (!ov) {
          return Promise.resolve(typeof behindWorkFn === 'function' ? behindWorkFn() : null).then(() => {
            if (targetScreen) navTo(targetScreen);
            if (doneToast) toast(doneToast);
          });
        }
        ov.style.zIndex = '9800';
        ov.classList.remove('exiting', 'preview-instant');
        ov.classList.add('active');
        ov.setAttribute('aria-hidden', 'false');
        startConnectLogoGlowLoop();
        if (typeof updateDynamicIslandStatus === 'function') updateDynamicIslandStatus('connecting');

        const workPromise = Promise.resolve().then(() => (typeof behindWorkFn === 'function' ? behindWorkFn() : null));
        const floorPromise = new Promise((resolve) => setTimeout(resolve, 2200));

        return Promise.all([floorPromise, workPromise]).then(() => {
          if (targetScreen) navTo(targetScreen);
          const screenEl = document.getElementById('screen-' + (targetScreen || currentScreen || 'home'));
          if (screenEl) {
            screenEl.classList.remove('see-home-reveal');
            screenEl.classList.add('see-home-reveal');
          }
          if (typeof updateDynamicIslandStatus === 'function') updateDynamicIslandStatus(targetScreen || currentScreen || 'home');
          ov.classList.add('exiting');
          return new Promise((resolve) => {
            setTimeout(() => {
              stopConnectLogoGlowLoop();
              ov.classList.remove('active', 'exiting');
              ov.setAttribute('aria-hidden', 'true');
              if (screenEl) screenEl.classList.remove('see-home-reveal');
              if (doneToast) toast(doneToast);
              resolve();
            }, 340);
          });
        });
      };

      function submitOnboardingMeter(opts) {
        const prof = resolveOnboardingProfile();
        if (opts && opts.animate) {
          runOnboardingConnectHandshake(prof);
          return;
        }
        applyOnboardingMeterProfile(prof);
        navTo('home');
        toast(`Meter ${prof.meterFormatted} verified & connected to ${prof.disco.name}! Welcome, ${prof.first}.`);
      }

      
    function toggleFullscreenPhone(forceState) {
      // Production web app is permanently full-screen edge-to-edge; never shrink into prototype phone frame.
      document.body.classList.remove('fullscreen-native-app');
    }

    function exitFullscreenApp() {
      toggleFullscreenPhone(false);
    }

    function switchViewMode(mode) {
      const btnPhone = document.getElementById('btnModePhone');
      const btnBoard = document.getElementById('btnModeBoard');
      const phoneWrap = document.getElementById('viewPhoneContainer');
      const boardWrap = document.getElementById('viewBoardContainer');
      if (!boardWrap) return;

      if (mode === 'phone') {
        btnPhone?.classList.add('active');
        btnBoard?.classList.remove('active');
        if (phoneWrap) phoneWrap.style.display = 'flex';
        boardWrap.classList.remove('active');
      } else {
        btnBoard?.classList.add('active');
        btnPhone?.classList.remove('active');
        if (phoneWrap) phoneWrap.style.display = 'none';
        boardWrap.classList.add('active');
      }
    }

    function openScreenFromBoard(screenId) {
      switchViewMode('phone');
      navTo(screenId);
    }

    // High-DPI 60FPS Harmonic Wave Engine (Screen 3)
    const sineCanvas = document.getElementById('canvasSineEngine');
    const sineCtx = sineCanvas ? sineCanvas.getContext('2d') : null;
    let waveStep = 0;

    // Retina scaling for Canvas (resets transform cleanly whenever Screen 3 opens or resizes)
    function setupRetinaCanvas() {
      if (!sineCanvas || !sineCtx) return;
      const rect = sineCanvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = window.devicePixelRatio || 2;
      sineCanvas.width = Math.round(rect.width * dpr);
      sineCanvas.height = Math.round(rect.height * dpr);
      sineCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener('resize', () => {
      if (currentScreen === 'flow') setupRetinaCanvas();
    });

    function animateSineWave() {
      if (!sineCanvas || !sineCtx) return;
      if (currentScreen === 'flow') {
        const dpr = window.devicePixelRatio || 2;
        const w = sineCanvas.width / dpr;
        const h = sineCanvas.height / dpr;
        if (w > 0 && h > 0) {
          sineCtx.clearRect(0, 0, w, h);
          const cy = h / 2;

          const isDarkTheme = document.body.getAttribute('data-theme') === 'dark'
            || document.querySelector('.phone-screen-viewport')?.getAttribute('data-theme') === 'dark';

          // Subtle oscilloscope grid baselines (±230V peaks and 0V zero-crossing)
          sineCtx.save();
          sineCtx.strokeStyle = isDarkTheme ? 'rgba(198, 213, 104, 0.14)' : 'rgba(23, 35, 31, 0.10)';
          sineCtx.lineWidth = 1;
          sineCtx.setLineDash([4, 4]);
          [cy, cy - h * 0.28, cy + h * 0.28].forEach(gy => {
            sineCtx.beginPath();
            sineCtx.moveTo(0, gy);
            sineCtx.lineTo(w, gy);
            sineCtx.stroke();
          });
          sineCtx.restore();

          const cycles = isBlackout ? 6.5 : 5.5;
          const freq1 = (Math.PI * 2 * cycles) / w;
          const amp1 = isBlackout ? h * 0.30 : (isSurge ? h * 0.32 : h * 0.28);

          // Secondary harmonic wave (phase-shifted 120 deg)
          sineCtx.beginPath();
          for (let x = 0; x <= w; x += 2) {
            const edgeTaper = Math.min(1, x / (w * 0.08), (w - x) / (w * 0.08));
            const y = cy + Math.sin(x * freq1 * 0.5 - waveStep * 0.8 + 2.09) * (amp1 * 0.48) * edgeTaper;
            if (x === 0) sineCtx.moveTo(x, y);
            else sineCtx.lineTo(x, y);
          }
          sineCtx.strokeStyle = isDarkTheme ? '#4F6958' : '#83998A';
          sineCtx.lineWidth = 1.6;
          sineCtx.stroke();

          // Primary 50Hz AC sinusoidal carrier
          sineCtx.beginPath();
          for (let x = 0; x <= w; x += 1.5) {
            const edgeTaper = Math.min(1, x / (w * 0.08), (w - x) / (w * 0.08));
            const ripple = isBlackout ? Math.sin(x * freq1 * 3 + waveStep * 2.2) * (h * 0.05) : 0;
            const y = cy + (Math.sin(x * freq1 - waveStep) * amp1 + ripple) * edgeTaper;
            if (x === 0) sineCtx.moveTo(x, y);
            else sineCtx.lineTo(x, y);
          }
          sineCtx.strokeStyle = isBlackout
            ? '#B77F66'
            : (isDarkTheme ? (isSurge ? '#dff0a2' : '#C6D568') : '#4F6958');
          sineCtx.lineWidth = 2.4;
          sineCtx.stroke();

          waveStep += isBlackout ? 0.14 : 0.085;
        }
      }
      requestAnimationFrame(animateSineWave);
    }
    requestAnimationFrame(animateSineWave);

    function updateFlowTelemetrySummary() {
      const hasSolar = !!powerSetup.hasSolar;
      const hasBat = !!powerSetup.hasBattery;
      const hasGen = !!powerSetup.hasGenerator;
      const bandLbl = getBandFromRate(currentTariffRate);

      const solarKw = hasSolar ? (isSurge ? 3.4 : 1.2) : 0;
      const loadKw = Math.max(0.1, houseLoadKw);
      const remainingKw = Math.max(0, parseFloat((loadKw - solarKw).toFixed(1)));
      const gridKw = (isBlackout || solarKw >= loadKw) ? 0.0 : remainingKw;
      const batDischargeKw = (isBlackout && hasBat) ? remainingKw : 0.0;
      const batChargeKw = (!isBlackout && hasSolar && hasBat && solarKw > loadKw) ? parseFloat((solarKw - loadKw).toFixed(1)) : 0.0;

      const activeCount = typeof householdDevices !== 'undefined' ? householdDevices.filter(d => d.state).length : 8;
      const elSolarStat = document.getElementById('flowSolarStat');
      const elSolarTag = document.getElementById('flowSolarTag');
      const elGridStat = document.getElementById('flowGridStat');
      const elGridTag = document.getElementById('flowGridTag');
      const elBatStat = document.getElementById('flowBatStat');
      const elBatTag = document.getElementById('flowBatTag');
      const elLoadStat = document.getElementById('flowLoadStat');
      const elLoadTag = document.getElementById('flowLoadTag');

      if (elSolarStat) elSolarStat.innerText = solarKw.toFixed(1) + ' kW';
      if (elSolarTag) elSolarTag.innerText = isSurge ? 'Peak' : 'Live';
      if (elGridStat) elGridStat.innerText = gridKw.toFixed(1) + ' kW';
      if (elGridTag) elGridTag.innerText = isBlackout ? 'Offline' : (gridKw === 0 ? 'Idle' : `Band ${bandLbl}`);
      if (elBatTag) elBatTag.innerText = isBlackout ? 'Discharge' : (batChargeKw > 0 ? 'Charging' : 'Standby');
      if (elBatStat) elBatStat.innerText = isBlackout ? `-${batDischargeKw.toFixed(1)} kW` : (batChargeKw > 0 ? `+${batChargeKw.toFixed(1)} kW` : `${baseBatteryPct}%`);
      if (elLoadStat) elLoadStat.innerText = houseLoadKw.toFixed(1) + ' kW';
      if (elLoadTag) elLoadTag.innerText = `${activeCount} on`;

      // Always keep the ultra-sharp 3D architectural villa visible — swap to the
      // solar-free 3D architectural villa when hasSolar is false (zero fake solar panels!)
      const stage = document.getElementById('flowVillaStage');
      if (stage) {
        stage.classList.toggle('outage-active', isBlackout);
        stage.classList.remove('non-solar-stage');
      }
      const villaImg = document.getElementById('flowVillaPhoto');
      if (villaImg) {
        const targetSrc = hasSolar ? '/assets/media/see-villa-3d-hero.jpg' : '/assets/media/see-villa-3d-grid.jpg';
        if (villaImg.getAttribute('src') !== targetSrc) {
          villaImg.setAttribute('src', targetSrc);
        }
        villaImg.alt = hasSolar ? 'S.E.E. 3D Solar Smart Villa' : 'S.E.E. 3D Grid Smart Villa';
      }
      const grpSolar = document.getElementById('flowGroupSolar');
      const pillSolar = document.getElementById('flowPillSolar');
      if (grpSolar) grpSolar.style.display = hasSolar ? '' : 'none';
      if (pillSolar) pillSolar.style.display = hasSolar ? '' : 'none';

      const showBackupNode = hasBat || hasGen;
      const grpBat = document.getElementById('flowGroupBattery');
      const pillBat = document.getElementById('flowPillBattery');
      const pillBatLbl = document.getElementById('flowPillBatteryLabel');
      if (grpBat) grpBat.style.display = showBackupNode ? '' : 'none';
      if (pillBat) pillBat.style.display = showBackupNode ? '' : 'none';
      if (pillBatLbl) pillBatLbl.innerText = hasBat ? 'LFP' : 'GEN';
      const btnSurge = document.getElementById('btnFlowSimSurge');
      if (btnSurge) {
        btnSurge.style.display = hasSolar ? '' : 'none';
        btnSurge.classList.toggle('active-surge', isSurge && hasSolar);
      }
      document.getElementById('btnFlowSimOutage')?.classList.toggle('active-outage', isBlackout);

      const cardSolar = document.getElementById('flowSolarCard');
      const cardBat = document.getElementById('flowBatCard');
      if (cardSolar) {
        cardSolar.classList.toggle('hidden-node', !hasSolar);
        cardSolar.classList.toggle('node-surge', isSurge && hasSolar);
      }
      if (cardBat) {
        cardBat.classList.toggle('hidden-node', !hasBat);
        cardBat.classList.toggle('node-outage', isBlackout && hasBat);
      }
      document.getElementById('flowGridCard')?.classList.toggle('node-outage', isBlackout);

      const nodesRow = document.getElementById('flowNodesRow');
      const visibleFlowNodes = 2 + (hasSolar ? 1 : 0) + (hasBat ? 1 : 0);
      if (nodesRow) {
        nodesRow.classList.toggle('nodes-3', visibleFlowNodes === 3);
        nodesRow.classList.toggle('nodes-2', visibleFlowNodes === 2);
      }

      // Update live status chip honestly per profile
      const statusChip = document.getElementById('flowLiveStatusChip');
      if (statusChip) {
        let chipLabel = 'Solar + Grid Balanced';
        if (isBlackout) {
          chipLabel = hasBat ? 'Grid Outage · LFP Active' : (hasGen ? 'Grid Outage · Generator Active' : 'Grid Outage · Feeder Offline');
        } else if (hasSolar) {
          chipLabel = isSurge ? 'Solar Surplus · Charging LFP' : 'Solar + Grid Balanced';
        } else if (hasBat) {
          chipLabel = `Band ${bandLbl} Grid · LFP Standby`;
        } else {
          chipLabel = `Band ${bandLbl} Direct Grid · Live`;
        }
        if (telemetryMode === 'meter-only') {
          chipLabel = 'Meter-Only · Estimated Flow';
        }
        statusChip.innerHTML = `<img class="v-icon v-icon-sm" src="${SEE_BRAND.symbol}" alt="S.E.E." style="width:14px; height:14px; display:block;"><span>${chipLabel}</span>`;
        statusChip.style.color = isBlackout ? '#E29B6D' : '#C6D568';
        statusChip.style.borderColor = isBlackout ? 'rgba(183, 127, 102, 0.55)' : '#303936';
      }

      // Drive live directional SVG conduits (Hybrid 3D stage)
      const lineSolar = document.getElementById('flowLineSolar');
      const lineGrid = document.getElementById('flowLineGrid');
      const dotGrid = document.getElementById('flowDotGrid');
      const lineBat = document.getElementById('flowLineBattery');
      const dotBat = document.getElementById('flowDotBattery');
      const lineHome = document.getElementById('flowLineHome');

      if (lineSolar) {
        lineSolar.setAttribute('class', isSurge ? 'flow-conduit-active fast' : 'flow-conduit-active');
        lineSolar.setAttribute('stroke', '#C6D568');
      }
      if (lineGrid) {
        if (isBlackout) {
          lineGrid.setAttribute('class', 'flow-conduit-active paused');
          lineGrid.setAttribute('stroke', '#B77F66');
          dotGrid?.setAttribute('fill', '#B77F66');
        } else if (gridKw <= 0.05) {
          lineGrid.setAttribute('class', 'flow-conduit-active paused');
          lineGrid.setAttribute('stroke', '#A5AAA0');
          dotGrid?.setAttribute('fill', '#A5AAA0');
        } else {
          lineGrid.setAttribute('class', 'flow-conduit-active');
          lineGrid.setAttribute('stroke', '#EAE8DC');
          dotGrid?.setAttribute('fill', '#EAE8DC');
        }
      }
      if (lineBat) {
        if (batDischargeKw > 0) {
          lineBat.setAttribute('class', 'flow-conduit-active fast');
          lineBat.setAttribute('stroke', '#B77F66');
          dotBat?.setAttribute('fill', '#B77F66');
        } else if (batChargeKw > 0) {
          lineBat.setAttribute('class', 'flow-conduit-active reverse fast');
          lineBat.setAttribute('stroke', '#C6D568');
          dotBat?.setAttribute('fill', '#C6D568');
        } else {
          lineBat.setAttribute('class', 'flow-conduit-active paused');
          lineBat.setAttribute('stroke', '#6A736E');
          dotBat?.setAttribute('fill', '#6A736E');
        }
      }
      if (lineHome) {
        lineHome.setAttribute('class', loadKw >= 3.0 ? 'flow-conduit-active fast' : 'flow-conduit-active');
        lineHome.setAttribute('stroke', isBlackout ? '#B77F66' : '#C6D568');
      }

      // Drive pure-vector non-solar architectural schematic
      if (!hasSolar) {
        const kwhLeft = (currentMeterBal / Math.max(1, currentTariffRate)).toFixed(1);
        const burnPerHr = Math.round(loadKw * currentTariffRate);
        const setSvgText = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
        setSvgText('nsValGrid', isBlackout ? '0.0 kW' : `${gridKw.toFixed(1)} kW`);
        setSvgText('nsSubGrid', isBlackout ? 'Offline' : `Band ${bandLbl}`);
        setSvgText('nsValMeter', isBlackout ? (hasBat ? '228.4V' : (hasGen ? '229.0V' : '0.0V')) : '231.2V');
        setSvgText('nsValHome', (isBlackout && !hasBat && !hasGen) ? '0.0 kW' : `${loadKw.toFixed(1)} kW`);
        setSvgText('nsSubHome', (isBlackout && !hasBat && !hasGen) ? 'No supply' : `${activeCount} active`);

        const nsDotGrid = document.getElementById('nsDotGrid');
        const nsBoxGrid = document.getElementById('nsBoxGrid');
        const nsLineGrid = document.getElementById('nsLineGrid');
        const nsLineHome = document.getElementById('nsLineHome');
        if (nsDotGrid) nsDotGrid.setAttribute('fill', isBlackout ? '#B77F66' : '#C6D568');
        if (nsBoxGrid) nsBoxGrid.setAttribute('stroke', isBlackout ? '#B77F66' : '#303936');
        if (nsLineGrid) {
          nsLineGrid.setAttribute('class', isBlackout ? 'flow-conduit-active paused' : 'flow-conduit-active');
          nsLineGrid.setAttribute('stroke', isBlackout ? '#B77F66' : '#EAE8DC');
        }
        if (nsLineHome) {
          const homePowered = !isBlackout || hasBat || hasGen;
          nsLineHome.setAttribute('class', !homePowered ? 'flow-conduit-active paused' : (loadKw >= 3.0 ? 'flow-conduit-active fast' : 'flow-conduit-active'));
          nsLineHome.setAttribute('stroke', isBlackout ? '#B77F66' : '#C6D568');
        }

        const brBat = document.getElementById('nsBranchBat');
        const brGen = document.getElementById('nsBranchGen');
        const brDirect = document.getElementById('nsDirectMeta');
        if (brBat) brBat.style.display = hasBat ? '' : 'none';
        if (brGen) brGen.style.display = (!hasBat && hasGen) ? '' : 'none';
        if (brDirect) brDirect.style.display = (!hasBat && !hasGen) ? '' : 'none';

        if (hasBat) {
          setSvgText('nsValBat', isBlackout ? `-${batDischargeKw.toFixed(1)} kW · Active` : `${baseBatteryPct}% · Standby`);
          const nsLineBat = document.getElementById('nsLineBat');
          const nsDotBat = document.getElementById('nsDotBat');
          if (nsLineBat) {
            nsLineBat.setAttribute('class', isBlackout ? 'flow-conduit-active fast' : 'flow-conduit-active paused');
            nsLineBat.setAttribute('stroke', isBlackout ? '#B77F66' : '#6A736E');
          }
          if (nsDotBat) nsDotBat.setAttribute('fill', isBlackout ? '#B77F66' : '#A5AAA0');
        } else if (hasGen) {
          setSvgText('nsValGen', isBlackout ? `${loadKw.toFixed(1)} kW · Active` : `${generatorFuelPct}% · Standby`);
          const nsLineGen = document.getElementById('nsLineGen');
          const nsDotGen = document.getElementById('nsDotGen');
          if (nsLineGen) {
            nsLineGen.setAttribute('class', isBlackout ? 'flow-conduit-active fast' : 'flow-conduit-active paused');
            nsLineGen.setAttribute('stroke', isBlackout ? '#B77F66' : '#6A736E');
          }
          if (nsDotGen) nsDotGen.setAttribute('fill', isBlackout ? '#B77F66' : '#A5AAA0');
        } else {
          setSvgText('nsDirectVal', isBlackout ? 'Grid Feeder Offline · Restore Grid' : `${kwhLeft} kWh left · ₦${burnPerHr.toLocaleString()}/hr burn`);
        }
      }

      // Update compact AC Grid Quality readout
      const sineVal = document.getElementById('sineHzVal');
      if (sineVal) {
        if (isBlackout) {
          sineVal.innerText = hasBat ? '49.92 Hz · 228.4 V · Inverter' : (hasGen ? '49.85 Hz · 229.0 V · Generator' : '0.00 Hz · 0.0 V · Grid Offline');
        } else {
          sineVal.innerText = (isSurge && hasSolar) ? '50.06 Hz · 232.0 V · 0.98 PF' : '50.04 Hz · 231.2 V · 0.96 PF';
        }
        const isDarkTheme = document.body.getAttribute('data-theme') === 'dark'
          || document.querySelector('.phone-screen-viewport')?.getAttribute('data-theme') === 'dark';
        sineVal.style.color = isBlackout ? '#B77F66' : (isDarkTheme ? '#EAE8DC' : '#17231F');
      }

      // Compute exact Live Power Mix percentages summing to 100%
      const solarSupply = hasSolar ? Math.min(solarKw, loadKw) : 0;
      const pctSolar = hasSolar ? Math.round((solarSupply / loadKw) * 100) : 0;
      const pctGrid = isBlackout ? 0 : Math.max(0, 100 - pctSolar);
      const pctBat = (isBlackout && hasBat) ? Math.max(0, 100 - pctSolar) : 0;

      const homeGridEl = document.getElementById('homeValGrid');
      if (homeGridEl) {
        homeGridEl.innerText = isBlackout ? '0.0 kW' : gridKw.toFixed(1) + ' kW';
      }

      const mixTitle = document.getElementById('flowMixTitle');
      const mixSum = document.getElementById('flowMixSummary');
      const barS = document.getElementById('flowMixBarSolar');
      const barG = document.getElementById('flowMixBarGrid');
      const barB = document.getElementById('flowMixBarBattery');

      if (hasSolar) {
        if (mixTitle) mixTitle.innerText = 'LIVE POWER MIX';
        if (mixSum) mixSum.innerText = `${pctSolar}% Solar · ${pctGrid}% Grid · ${pctBat}% LFP`;
        if (barS) barS.style.width = pctSolar + '%';
        if (barG) barG.style.width = pctGrid + '%';
        if (barB) barB.style.width = pctBat + '%';
      } else if (hasBat) {
        if (mixTitle) mixTitle.innerText = 'LIVE POWER MIX';
        if (mixSum) mixSum.innerText = isBlackout ? '0% Grid · 100% LFP Backup' : '100% Grid · 0% LFP';
        if (barS) barS.style.width = '0%';
        if (barG) barG.style.width = isBlackout ? '0%' : '100%';
        if (barB) barB.style.width = isBlackout ? '100%' : '0%';
      } else {
        const burnPerHr = Math.round(loadKw * currentTariffRate);
        const budgetRatio = Math.min(100, Math.round((burnPerHr / Math.max(200, currentDailySpend / 5)) * 100));
        if (mixTitle) mixTitle.innerText = 'LIVE BURN RATE';
        if (mixSum) {
          mixSum.innerText = isBlackout
            ? (hasGen ? 'Generator Active · Grid Offline' : '0.0 kW · Feeder Offline')
            : `₦${burnPerHr.toLocaleString()}/hr · Band ${bandLbl} ₦${currentTariffRate.toFixed(1)}/kWh`;
        }
        if (barS) barS.style.width = (!isBlackout && budgetRatio < 85) ? budgetRatio + '%' : '0%';
        if (barG) barG.style.width = (!isBlackout && budgetRatio < 85) ? Math.max(0, 100 - budgetRatio) + '%' : '0%';
        if (barB) barB.style.width = (isBlackout || budgetRatio >= 85) ? '100%' : '0%';
      }
    }

    // Bulletproof Navigation Engine
    function navTo(screenId) {
      currentScreen = screenId;
      try {
        const persistable = ['home', 'devices', 'flow', 'insights', 'vending', 'ai', 'profile', 'accounts', 'climate'];
        if (persistable.includes(screenId)) {
          localStorage.setItem('see_last_screen', screenId);
          localStorage.setItem('see_onboarded_v2', '1');
        } else if (screenId === 'splash' || screenId === 'onboarding' || screenId === 'onboarding-meter') {
          localStorage.removeItem('see_last_screen');
          if (screenId === 'splash') {
            localStorage.removeItem('see_onboarded_v2');
            localStorage.removeItem('see_onboarded');
          }
        }
      } catch {}

      if (screenId !== 'appliance-4k' && typeof closeCinema4KOverlay === 'function') {
        const focusEl = document.getElementById('cinema4KOverlay');
        if (focusEl && focusEl.classList.contains('active')) {
          closeCinema4KOverlay(true);
        }
      }

      // Ensure all open modal drawers (room detail, tuning sheets) are immediately closed
      document.querySelectorAll('.app-modal-sheet').forEach(m => m.classList.remove('open'));

      // 1. Hide all screens (strict display: none)
      document.querySelectorAll('.app-screen').forEach(s => {
        s.classList.remove('active');
      });

      // 2. Clear jump chips
      document.querySelectorAll('.jump-chip').forEach(c => c.classList.remove('active'));
      const activeChip = document.getElementById('chip-' + screenId);
      if (activeChip) activeChip.classList.add('active');

      // 3. Clear dock tabs
      document.querySelectorAll('.dock-tab').forEach(t => t.classList.remove('active'));

      // 4. Activate target screen
      const target = document.getElementById('screen-' + screenId);
      if (target) {
        target.classList.add('active');
        try { window.scrollTo(0, 0); target.scrollTop = 0; } catch {}
        if (screenId !== 'splash' && screenId !== 'onboarding-meter') {
          target.classList.remove('see-tab-settled');
          target.classList.add('see-tab-enter');
          requestAnimationFrame(() => {
            target.classList.remove('see-tab-enter');
            target.classList.add('see-tab-settled');
          });
        }
      }
      if (typeof syncMotionEnginesForScreen === 'function') syncMotionEnginesForScreen(screenId);

      // 5. Update dock navigation visibility and active tab
      const dockBar = document.getElementById('dockNavBar');
      if (screenId === 'splash' || screenId === 'onboarding-meter') {
        dockBar.classList.add('hidden'); // CRITICAL: NEVER COVER SPLASH/ONBOARDING CTA
      } else {
        dockBar.classList.remove('hidden');
      }
      if (typeof updateDynamicIslandStatus === 'function') updateDynamicIslandStatus(screenId);

      if (screenId === 'home' || screenId === 'flow') document.getElementById('tabHome')?.classList.add('active');
      if (screenId === 'insights') document.getElementById('tabInsights')?.classList.add('active');
      if (screenId === 'devices' || screenId === 'climate' || screenId === 'appliance-4k') document.getElementById('tabDevices')?.classList.add('active');
      if (screenId === 'profile' || screenId === 'vending' || screenId === 'ai') document.getElementById('tabMore')?.classList.add('active');

      // 6. Status bar & dark telemetry chrome adaptation
      const statusBar = document.getElementById('appStatusBar');
      const phoneViewport = document.querySelector('.phone-screen-viewport');
      if (screenId === 'splash') {
        statusBar?.classList.add('dark-mode');
        phoneViewport?.classList.remove('dark-telemetry-mode');
        phoneViewport?.classList.add('splash-mode');
        try {
          if (sessionStorage.getItem('see_splash_visited') === '1') {
            target?.classList.add('splash-returning');
          } else {
            sessionStorage.setItem('see_splash_visited', '1');
          }
        } catch (e) {}
        if (typeof startSplashLivingHero === 'function') startSplashLivingHero();
      } else {
        if (typeof stopSplashLivingHero === 'function') stopSplashLivingHero();
        phoneViewport?.classList.remove('splash-mode');
        phoneViewport?.classList.remove('dark-telemetry-mode');
        const isDark = currentAppTheme === 'dark';
        statusBar?.classList.toggle('dark-mode', isDark);
      }

      if (screenId === 'flow') {
        updateFlowTelemetrySummary();
        requestAnimationFrame(() => setupRetinaCanvas());
      } else if (screenId === 'insights' && typeof renderInsightsDashboard === 'function') {
        renderInsightsDashboard();
      } else if (screenId === 'vending' && typeof renderVendingDashboard === 'function') {
        renderVendingDashboard();
      } else if (screenId === 'ai' && typeof renderAiWelcomeState === 'function') {
        renderAiWelcomeState();
      } else if (screenId === 'profile' && typeof syncProfileQuickSpecs === 'function') {
        syncProfileQuickSpecs();
      }
    }

    // Thermostat Stepper & Recalculation
    function stepTemp(delta) {
      currentTemp = Math.max(16, Math.min(30, currentTemp + delta));
      const textEl = document.getElementById('climateTempText');
      if (textEl) {
        textEl.innerText = currentTemp + '°C';
        textEl.style.transform = 'scale(1.15)';
        setTimeout(() => textEl.style.transform = 'scale(1)', 130);
      }

      // Rotary Arc Calculation
      const pct = (currentTemp - 16) / 14;
      const offset = 477 - (pct * 310);
      document.getElementById('climateArcRing')?.setAttribute('stroke-dashoffset', offset);

      const dev1 = householdDevices.find(d => d.id === 'dev-1');
      if (dev1) {
        dev1.controlVal = currentTemp;
        updateApplianceMotionPhysics(dev1, currentTemp);
      }
      recalculateCompressorWattage();
    }

    function toggleACPower() {
      isAcOn = !isAcOn;
      const sw = document.getElementById('climateToggleSwitch');
      const lbl = document.getElementById('climateStateLabel');
      const arc = document.getElementById('climateArcRing');

      if (isAcOn) {
        sw?.classList.remove('off');
        if (lbl) { lbl.innerText = 'ON'; lbl.style.color = '#C6D568'; }
        if (arc) arc.style.stroke = '#C6D568';
        toast('Living Room AC turned ON (Cooling)');
      } else {
        sw?.classList.add('off');
        if (lbl) { lbl.innerText = 'OFF'; lbl.style.color = '#6e7a72'; }
        if (arc) arc.style.stroke = '#25352a';
        toast('Living Room AC turned OFF');
      }
      const dev1 = householdDevices.find(d => d.id === 'dev-1');
      if (dev1) {
        dev1.state = isAcOn;
        updateApplianceMotionPhysics(dev1, dev1.controlVal);
      }
      recalculateCompressorWattage();
    }

    function setClimateMode(mode) {
      currentClimateMode = (mode === 'eco' || mode === 'dry' || mode === 'fan') ? mode : 'cool';
      ['cool', 'eco', 'dry', 'fan'].forEach(m => {
        const cap = m.charAt(0).toUpperCase() + m.slice(1);
        document.getElementById('climateMode' + cap)?.classList.toggle('active', currentClimateMode === m);
      });
      const modeText = document.getElementById('climateModeText');
      if (modeText) {
        const labels = { cool: 'Cooling', eco: 'Eco 26°C', dry: 'Dehumidify', fan: 'Fan Only' };
        modeText.innerText = isAcOn ? labels[currentClimateMode] : 'Standby';
      }
      if (currentClimateMode === 'eco' && currentTemp !== 26) {
        currentTemp = 26;
        const textEl = document.getElementById('climateTempText');
        if (textEl) textEl.innerText = '26°C';
        const pct = (currentTemp - 16) / 14;
        document.getElementById('climateArcRing')?.setAttribute('stroke-dashoffset', 477 - (pct * 310));
      }
      recalculateCompressorWattage();
      toast(`AC Mode: ${currentClimateMode.toUpperCase()}`);
    }

    function setClimateFan(speed) {
      currentClimateFan = (speed === 'low' || speed === 'med' || speed === 'high') ? speed : 'auto';
      ['auto', 'low', 'med', 'high'].forEach(s => {
        const cap = s.charAt(0).toUpperCase() + s.slice(1);
        document.getElementById('climateFan' + cap)?.classList.toggle('active', currentClimateFan === s);
      });
      toast(`AC Fan Speed: ${currentClimateFan.toUpperCase()}`);
    }

    function recalculateCompressorWattage() {
      const drawEl = document.getElementById('climatePowerDraw');
      const costEl = document.getElementById('climateHourlyCost');
      const dev1 = typeof householdDevices !== 'undefined' ? householdDevices.find(d => d.id === 'dev-1') : null;
      let activeWatts = 0;

      if (dev1) {
        dev1.controlVal = currentTemp;
        dev1.state = isAcOn;
        let computedW = typeof calculateDeviceWattage === 'function'
          ? calculateDeviceWattage(dev1)
          : Math.max(350, Math.round(920 + ((24 - currentTemp) * 65)));
        if (currentClimateMode === 'fan') computedW = 120;
        else if (currentClimateMode === 'dry') computedW = Math.round(computedW * 0.72);
        dev1.watts = computedW;
        dev1.motionDesc = `Active Breeze Louvers · ${currentTemp}°C ${currentClimateMode.toUpperCase()}`;
        activeWatts = isAcOn ? computedW : 0;
      } else if (isAcOn) {
        activeWatts = currentClimateMode === 'fan' ? 120 : Math.max(350, Math.round(920 + ((24 - currentTemp) * 65)));
      }

      if (drawEl) drawEl.innerText = activeWatts + ' W';
      if (costEl) {
        const hrNgn = Math.round((activeWatts / 1000) * currentTariffRate);
        costEl.innerText = isAcOn
          ? `~₦${hrNgn.toLocaleString()}/hr · Band ${getBandFromRate(currentTariffRate)} rate`
          : '₦0/hr · Compressor standby';
      }
      const bannerLed = document.getElementById('climateBannerLed');
      if (bannerLed) {
        bannerLed.innerText = isAcOn ? currentTemp + '°C' : 'OFF';
        bannerLed.style.color = isAcOn ? '#C6D568' : '#7b8a80';
      }
      if (typeof recalculateAllHouseholdWatts === 'function') {
        recalculateAllHouseholdWatts();
        if (currentDevicesView === 'devices' && typeof renderAllDevicesList === 'function') {
          renderAllDevicesList();
        }
      }
    }

    // ==============================================================
    // HOUSEHOLD SMART APPLIANCE DATA STORE & MANAGEMENT
    let currentDevicesView = 'rooms';
    let selectedAddCategory = 'climate';
    let currentActiveDetailRoom = 'Living Room';

    // BASE64 IMAGE DICTIONARY FOR APPLIANCES
    const APPLIANCE_IMAGES = {
      'climate': '/assets/media/media-b671285b9a5e.png',
      'fridge': '/assets/media/media-0a452cbe1ade.jpg',
      'freezer': '/assets/media/media-cac63a30dc40.jpg',
      'pump': '/assets/media/media-658d54a4f910.jpg',
      'heating': '/assets/media/media-cb6d0773fcbb.jpg',
      'tv': '/assets/media/media-53f2114eb04d.jpg',
      'soundbar': '/assets/media/media-5fb537a532bd.jpg',
      'wifi': '/assets/media/media-4bb96d79e6f8.jpg',
      'lighting': '/assets/media/media-8ed393dc6e3f.jpg',
      'ev': '/assets/media/media-ff2627145318.jpg',
      'kitchen': '/assets/media/media-0a452cbe1ade.jpg',
      'utility': '/assets/media/media-4bb96d79e6f8.jpg'
    };

    let currentTuningDeviceId = 'dev-1';

    let householdDevices = [
      { id: 'dev-1', name: 'Inverter Split AC (1.5 HP)', room: 'Living Room', cat: 'climate', imgKey: 'climate', watts: 920, baseWatts: 920, state: true, priority: 'eco', link: 'climate',
        controllable: true, controlType: 'temp_ac', controlVal: 24, controlMin: 16, controlMax: 30, controlStep: 1, controlUnit: '°C', controlLabel: 'Cooling', motionDesc: 'Active Breeze Louvers · 24°C Inverter' },
      { id: 'dev-2', name: '65" 4K OLED Smart TV', room: 'Living Room', cat: 'tv', imgKey: 'tv', watts: 115, baseWatts: 115, state: true, priority: 'eco',
        controllable: true, controlType: 'brightness', controlVal: 75, controlMin: 10, controlMax: 100, controlStep: 5, controlUnit: '%', controlLabel: 'Backlight', motionDesc: '120Hz OLED Display · 75% Backlight' },
      { id: 'dev-11', name: 'Dolby Atmos Hi-Fi Soundbar', room: 'Living Room', cat: 'soundbar', imgKey: 'soundbar', watts: 45, baseWatts: 45, state: true, priority: 'eco',
        controllable: true, controlType: 'volume', controlVal: 50, controlMin: 0, controlMax: 100, controlStep: 5, controlUnit: '%', controlLabel: 'Volume', motionDesc: 'Dolby Atmos 5.1 · 50% Volume' },
      { id: 'dev-3', name: 'Fiber Wi-Fi Gateway & Mesh', room: 'Living Room', cat: 'wifi', imgKey: 'wifi', watts: 25, baseWatts: 25, state: true, priority: 'essential',
        controllable: false, motionDesc: '5GHz Wireless Mesh Propagating' },
      { id: 'dev-4', name: 'Inverter Split AC (1.0 HP)', room: 'Master Bedroom', cat: 'climate', imgKey: 'climate', watts: 280, baseWatts: 280, state: true, priority: 'eco',
        controllable: true, controlType: 'temp_ac', controlVal: 26, controlMin: 16, controlMax: 30, controlStep: 1, controlUnit: '°C', controlLabel: 'Eco Sleep', motionDesc: 'Whisper Eco Sleep Mode (280W)' },
      { id: 'dev-5', name: 'Inverter Refrigerator', room: 'Kitchen', cat: 'fridge', imgKey: 'fridge', watts: 180, baseWatts: 180, state: true, priority: 'essential',
        controllable: true, controlType: 'temp_fridge', controlVal: 4, controlMin: 1, controlMax: 7, controlStep: 1, controlUnit: '°C', controlLabel: 'Cooling', motionDesc: 'Cryogenic Inverter Cycle (4°C)' },
      { id: 'dev-6', name: 'Deep Chest Freezer', room: 'Kitchen', cat: 'freezer', imgKey: 'freezer', watts: 130, baseWatts: 130, state: true, priority: 'essential',
        controllable: true, controlType: 'temp_freezer', controlVal: -18, controlMin: -24, controlMax: -12, controlStep: 1, controlUnit: '°C', controlLabel: 'Deep Frost', motionDesc: 'Deep Frost Conservation (-18°C)' },
      { id: 'dev-7', name: 'Water Booster Pump', room: 'Compound', cat: 'pump', imgKey: 'pump', watts: 450, baseWatts: 450, state: false, priority: 'shed',
        controllable: true, controlType: 'pressure', controlVal: 2.8, controlMin: 1.6, controlMax: 4.4, controlStep: 0.2, controlUnit: ' Bar', controlLabel: 'Pressure', motionDesc: 'Centrifugal Impeller: 1,450 RPM' },
      { id: 'dev-8', name: 'Solar Security Floodlights', room: 'Compound', cat: 'lighting', imgKey: 'lighting', watts: 80, baseWatts: 80, state: true, priority: 'essential',
        controllable: true, controlType: 'brightness', controlVal: 80, controlMin: 10, controlMax: 100, controlStep: 10, controlUnit: '%', controlLabel: 'Lumen', motionDesc: 'COB LED Photometric Beam Active' },
      { id: 'dev-9', name: 'Smart Storage Geyser (100L)', room: 'Kitchen', cat: 'heating', imgKey: 'heating', watts: 1650, baseWatts: 1650, state: true, priority: 'shed',
        controllable: true, controlType: 'temp_heater', controlVal: 65, controlMin: 40, controlMax: 75, controlStep: 5, controlUnit: '°C', controlLabel: 'Hot Water', motionDesc: 'Convective Thermal Rise (65°C)' },
      { id: 'dev-10', name: 'Level 2 Smart EV Wallbox', room: 'Compound', cat: 'ev', imgKey: 'ev', watts: 3680, baseWatts: 3680, state: false, priority: 'shed',
        controllable: true, controlType: 'amps', controlVal: 16, controlMin: 6, controlMax: 32, controlStep: 2, controlUnit: 'A', controlLabel: 'Charge Rate', motionDesc: 'Standby · Solar Surge Charging Ready' }
    ];

    /* ========================================================================
       VOLUMETRIC COOL-AIR MIST ENGINE (60FPS DYSON / APPLE WEATHER FLUID SIM)
       ======================================================================== */
    const _acMistEngine = {
      active: false,
      tempVal: 24,
      rafId: 0,
      lastTs: 0,
      time: 0,
      sprites: {},
      instances: new WeakMap(),
      activeCanvases: new Set()
    };

    function _createAcMistSprite(r, g, b, seed) {
      const sz = 128;
      const c = document.createElement('canvas');
      c.width = sz;
      c.height = sz;
      const ctx = c.getContext('2d');
      if (!ctx) return c;
      // Multi-lobe Gaussian-feathered vapor puff (organic cloud, zero hard circles)
      const lobes = [
        { ox: 0, oy: 0, rad: 46, a: 0.36 },
        { ox: -16 + (seed % 5) * 2, oy: -6, rad: 34, a: 0.24 },
        { ox: 18 - (seed % 4) * 2, oy: -4, rad: 36, a: 0.24 },
        { ox: -10, oy: 12, rad: 30, a: 0.18 },
        { ox: 12, oy: 10, rad: 32, a: 0.18 }
      ];
      lobes.forEach(lb => {
        const cx = sz * 0.5 + lb.ox;
        const cy = sz * 0.5 + lb.oy;
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, lb.rad);
        grad.addColorStop(0, `rgba(${r},${g},${b},${lb.a})`);
        grad.addColorStop(0.38, `rgba(${r},${g},${b},${(lb.a * 0.52).toFixed(3)})`);
        grad.addColorStop(0.72, `rgba(${r},${g},${b},${(lb.a * 0.14).toFixed(3)})`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, lb.rad, 0, Math.PI * 2);
        ctx.fill();
      });
      return c;
    }

    function _getAcMistSpriteBank(isDark) {
      const key = isDark ? 'dark' : 'light';
      if (_acMistEngine.sprites[key]) return _acMistEngine.sprites[key];
      if (isDark) {
        _acMistEngine.sprites[key] = {
          deep: [
            _createAcMistSprite(136, 174, 154, 1),
            _createAcMistSprite(148, 184, 166, 2)
          ],
          mid: [
            _createAcMistSprite(216, 226, 214, 3),
            _createAcMistSprite(192, 212, 198, 4)
          ],
          accent: [
            _createAcMistSprite(198, 213, 104, 5)
          ]
        };
      } else {
        // Airy frosted eucalyptus-sage body + crisp alpine-white scattering on Sand Ivory
        _acMistEngine.sprites[key] = {
          deep: [
            _createAcMistSprite(96, 132, 114, 1),
            _createAcMistSprite(110, 146, 128, 2)
          ],
          mid: [
            _createAcMistSprite(136, 168, 152, 3),
            _createAcMistSprite(154, 182, 168, 4)
          ],
          accent: [
            _createAcMistSprite(255, 255, 255, 5)
          ]
        };
      }
      return _acMistEngine.sprites[key];
    }

    function _spawnAcMistPuff(p, randomLife) {
      // Louver spans x ∈ [0.34, 0.66] of the wide volumetric canvas
      const layerRoll = Math.random();
      p.layer = layerRoll < 0.28 ? 'veil' : (layerRoll < 0.74 ? 'plume' : 'frost');
      const spread = p.layer === 'veil' ? 0.28 : 0.30;
      p.x = 0.5 + (Math.random() - 0.5) * spread;
      p.y = 0.04 + Math.random() * 0.04;
      p.life = randomLife ? Math.random() : 0;
      p.maxLife = p.layer === 'veil'
        ? (1.8 + Math.random() * 0.9)
        : (2.7 + Math.random() * 1.4);
      p.baseVx = (p.x - 0.5) * (0.22 + Math.random() * 0.18);
      p.baseVy = p.layer === 'veil'
        ? (0.14 + Math.random() * 0.07)
        : (0.19 + Math.random() * 0.10);
      p.size = p.layer === 'veil'
        ? (38 + Math.random() * 20)
        : (34 + Math.random() * 24);
      p.aspect = p.layer === 'veil'
        ? (1.95 + Math.random() * 0.45)
        : (1.42 + Math.random() * 0.42);
      p.phase = Math.random() * Math.PI * 2;
      p.curlFreq = 1.15 + Math.random() * 0.85;
      p.rot = (Math.random() - 0.5) * 0.26;
      p.rotSpeed = (Math.random() - 0.5) * 0.14;
      p.spriteIdx = Math.floor(Math.random() * 2);
      p.weight = 0.70 + Math.random() * 0.42;
      return p;
    }

    function _stepAcMistInstance(inst, dt, frost) {
      const speedScale = 0.62 + frost * 0.98;
      const fanBoost = 0.82 + frost * 0.52;
      const t = _acMistEngine.time;
      for (let i = 0; i < inst.puffs.length; i++) {
        const p = inst.puffs[i];
        p.life += (dt * speedScale) / p.maxLife;
        if (p.life >= 1 || p.y > 0.96) {
          _spawnAcMistPuff(p, false);
          continue;
        }
        const decel = 1.0 - p.life * 0.46;
        const curlX = Math.sin(p.y * 5.4 + t * p.curlFreq + p.phase) * 0.036 * (0.35 + p.life);
        const curlY = Math.cos(p.x * 4.8 + t * 0.85 + p.phase) * 0.011;
        p.x += (p.baseVx * fanBoost + curlX) * dt * speedScale;
        p.y += (p.baseVy * decel + curlY) * dt * speedScale;
        p.rot += p.rotSpeed * dt * speedScale;
      }
    }

    function _renderAcMistInstance(canvas, inst) {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, w, h);
      if (!_acMistEngine.active) return;

      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      const bank = _getAcMistSpriteBank(isDark);
      const pct = Math.max(0, Math.min(1, (_acMistEngine.tempVal - 16) / 14));
      const frost = 1 - pct; // 0 at 30°C -> 1 at 16°C
      const intensity = 0.52 + frost * 0.48; // serene at 29°C, rich cool cascade at 16°C

      // 1. Soft focused cool-air discharge core directly beneath the AC louver width
      ctx.save();
      ctx.translate(w * 0.5, h * 0.16);
      ctx.scale(1.25, 0.72);
      const cGrad = ctx.createRadialGradient(0, 0, w * 0.02, 0, 0, w * 0.24);
      if (isDark) {
        cGrad.addColorStop(0, `rgba(164, 198, 178, ${(0.20 * intensity).toFixed(3)})`);
        cGrad.addColorStop(0.55, `rgba(131, 166, 148, ${(0.08 * intensity).toFixed(3)})`);
        cGrad.addColorStop(1, 'rgba(131, 166, 148, 0)');
      } else {
        cGrad.addColorStop(0, `rgba(104, 140, 122, ${(0.18 * intensity).toFixed(3)})`);
        cGrad.addColorStop(0.55, `rgba(130, 164, 146, ${(0.07 * intensity).toFixed(3)})`);
        cGrad.addColorStop(1, 'rgba(130, 164, 146, 0)');
      }
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2. Layered organic volumetric cool-air vapor sheets
      for (let i = 0; i < inst.puffs.length; i++) {
        const p = inst.puffs[i];
        const env = Math.sin(Math.min(1, p.life) * Math.PI);
        const alphaBase = p.layer === 'veil' ? 0.44 : (p.layer === 'plume' ? 0.40 : 0.46);
        const alpha = Math.pow(env, 1.2) * alphaBase * intensity * p.weight;
        if (alpha < 0.006) continue;

        let sprite;
        if (p.layer === 'veil') {
          sprite = bank.deep[p.spriteIdx % bank.deep.length];
        } else if (p.layer === 'plume') {
          sprite = bank.mid[p.spriteIdx % bank.mid.length];
        } else {
          sprite = bank.accent[0];
        }

        const growth = 0.80 + p.life * (p.layer === 'veil' ? 1.25 : 1.65);
        const drawW = p.size * p.aspect * growth;
        const drawH = p.size * (0.70 + p.life * 0.46) * growth;

        ctx.save();
        ctx.globalAlpha = Math.min(0.76, alpha);
        ctx.translate(p.x * w, p.y * h);
        ctx.rotate(p.rot);
        ctx.drawImage(sprite, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
        ctx.restore();
      }

      // 3. Seamless aerodynamic plume mask (guarantees ZERO rectangular canvas edges anywhere!)
      ctx.save();
      ctx.globalCompositeOperation = 'destination-in';
      // Elliptical plume envelope fading cleanly to 0 at top, bottom, left, and right
      ctx.translate(w * 0.5, h * 0.44);
      ctx.scale(1.0, 1.0);
      const maskGrad = ctx.createRadialGradient(0, -h * 0.08, w * 0.06, 0, h * 0.02, w * 0.44);
      maskGrad.addColorStop(0, 'rgba(0,0,0,1)');
      maskGrad.addColorStop(0.48, 'rgba(0,0,0,0.88)');
      maskGrad.addColorStop(0.76, 'rgba(0,0,0,0.34)');
      maskGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = maskGrad;
      ctx.fillRect(-w * 0.5, -h * 0.44, w, h);
      ctx.restore();

      // Extra soft top-louver feather so mist emerges smoothly from under the AC lip
      ctx.save();
      ctx.globalCompositeOperation = 'destination-in';
      const topMask = ctx.createLinearGradient(0, 0, 0, h);
      topMask.addColorStop(0, 'rgba(0,0,0,0)');
      topMask.addColorStop(0.11, 'rgba(0,0,0,1)');
      topMask.addColorStop(0.68, 'rgba(0,0,0,0.82)');
      topMask.addColorStop(0.95, 'rgba(0,0,0,0)');
      topMask.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = topMask;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    function _tickAcMistLoop(ts) {
      if (!_acMistEngine.active) {
        _acMistEngine.rafId = 0;
        return;
      }
      const dt = _acMistEngine.lastTs ? Math.min(0.05, (ts - _acMistEngine.lastTs) / 1000) : 0.016;
      _acMistEngine.lastTs = ts;
      _acMistEngine.time += dt;

      const pct = Math.max(0, Math.min(1, (_acMistEngine.tempVal - 16) / 14));
      const frost = 1 - pct;

      let aliveCount = 0;
      _acMistEngine.activeCanvases.forEach(canvas => {
        if (!canvas.isConnected) {
          _acMistEngine.activeCanvases.delete(canvas);
          return;
        }
        const inst = _acMistEngine.instances.get(canvas);
        if (!inst) return;
        aliveCount++;
        _stepAcMistInstance(inst, dt, frost);
        _renderAcMistInstance(canvas, inst);
      });

      if (aliveCount > 0 && _acMistEngine.active) {
        _acMistEngine.rafId = requestAnimationFrame(_tickAcMistLoop);
      } else {
        _acMistEngine.rafId = 0;
      }
    }

    function syncACVolumetricMist(isOn, tempVal) {
      _acMistEngine.active = !!isOn;
      if (typeof tempVal === 'number' && !Number.isNaN(tempVal)) {
        _acMistEngine.tempVal = tempVal;
      }
      const canvases = document.querySelectorAll('#cinemaMotionOverlay .ac-mist-canvas, #fs4KMotionOverlay .ac-mist-canvas, #tuneModalMotion .ac-mist-canvas');
      const pct = Math.max(0, Math.min(1, (_acMistEngine.tempVal - 16) / 14));
      const frost = 1 - pct;

      canvases.forEach(canvas => {
        let inst = _acMistEngine.instances.get(canvas);
        if (!inst) {
          const puffs = [];
          for (let i = 0; i < 66; i++) {
            puffs.push(_spawnAcMistPuff({}, true));
          }
          inst = { puffs };
          _acMistEngine.instances.set(canvas, inst);
          // Pre-warm fluid simulation so Frame 1 is immediately lush & mid-flow
          for (let k = 0; k < 95; k++) {
            _acMistEngine.time += 0.032;
            _stepAcMistInstance(inst, 0.032, frost);
          }
        }
        _acMistEngine.activeCanvases.add(canvas);
        _renderAcMistInstance(canvas, inst);
      });

      if (_acMistEngine.active && _acMistEngine.activeCanvases.size > 0 && !_acMistEngine.rafId) {
        _acMistEngine.lastTs = 0;
        _acMistEngine.rafId = requestAnimationFrame(_tickAcMistLoop);
      }
    }

    function getApplianceMotionOverlay(cat, state, controlVal) {
      if (cat === 'climate') {
        const tempLabel = state ? ((controlVal ?? 24) + '°C') : 'OFF';
        return `
          <div class="appliance-motion-overlay">
            <div class="ac-live-led"><span class="ac-led-temp">${tempLabel}</span></div>
            <div class="ac-louver-slit" style="${state ? '' : 'opacity:0;'}" aria-hidden="true"></div>
            <div class="ac-breeze-wrap ac-volumetric-wrap" style="${state ? '' : 'opacity:0;'}">
              <canvas class="ac-mist-canvas" width="460" height="340" aria-hidden="true"></canvas>
            </div>
          </div>
        `;
      } else if (cat === 'pump') {
        return `
          <div class="appliance-motion-overlay">
            <div class="pump-impeller-wrap">
              <svg class="pump-rotor-blades" viewBox="0 0 24 24" fill="none" stroke="#C6D568" stroke-width="2.5" shape-rendering="geometricPrecision"><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>
            </div>
          </div>
        `;
      } else if (cat === 'fridge' || cat === 'kitchen' || cat === 'freezer') {
        return `
          <div class="appliance-motion-overlay">
            <div class="fridge-frost-glow"></div>
            <svg class="frost-crystal-sparkle" viewBox="0 0 24 24" fill="currentColor" shape-rendering="geometricPrecision"><path d="M12 2L13.5 8.5L20 10L14.5 14L16 20.5L12 16.5L8 20.5L9.5 14L4 10L10.5 8.5L12 2Z"/></svg>
          </div>
        `;
      } else if (cat === 'tv') {
        return `
          <div class="appliance-motion-overlay">
            <div class="tv-display-wrap">
              <div class="tv-ambient-glow"></div>
              <div class="tv-scan-beam"></div>
            </div>
          </div>
        `;
      } else if (cat === 'soundbar') {
        return `
          <div class="appliance-motion-overlay">
            <div class="soundbar-motion-wrap">
              <div class="soundbar-eq-wrap">
                <div class="soundbar-eq-bar"></div>
                <div class="soundbar-eq-bar"></div>
                <div class="soundbar-eq-bar"></div>
                <div class="soundbar-eq-bar"></div>
                <div class="soundbar-eq-bar"></div>
                <div class="soundbar-eq-bar"></div>
                <div class="soundbar-eq-bar"></div>
              </div>
            </div>
          </div>
        `;
      } else if (cat === 'wifi' || cat === 'utility') {
        return `
          <div class="appliance-motion-overlay">
            <div class="wifi-pulse-radar-wrap">
              <div class="wifi-rf-ring"></div>
              <div class="wifi-rf-ring"></div>
              <div class="wifi-rf-ring"></div>
            </div>
          </div>
        `;
      } else if (cat === 'heating') {
        return `
          <div class="appliance-motion-overlay">
            <div class="heater-heat-wrap">
              <div class="heat-thermal-line"></div>
              <div class="heat-thermal-line"></div>
              <div class="heat-thermal-line"></div>
            </div>
          </div>
        `;
      } else if (cat === 'lighting') {
        return `
          <div class="appliance-motion-overlay">
            <div class="floodlight-beam-aura"></div>
          </div>
        `;
      } else if (cat === 'ev') {
        return `
          <div class="appliance-motion-overlay">
            <div class="ev-electron-border-pulse"></div>
          </div>
        `;
      }
      return '';
    }

    let currentAllDevicesFilter = 'all';

    function switchDevicesView(mode) {
      currentDevicesView = mode;
      const roomsView = document.getElementById('containerRoomsView');
      const filterRow = document.getElementById('devicesFilterRow');
      const devList = document.getElementById('containerAllDevicesList');
      const pillRooms = document.getElementById('pillTabRooms');
      const pillDevices = document.getElementById('pillTabDevices');

      if (mode === 'rooms') {
        if (roomsView) roomsView.style.display = 'block';
        if (filterRow) filterRow.classList.remove('visible');
        if (devList) devList.style.display = 'none';
        pillRooms?.classList.add('active');
        pillDevices?.classList.remove('active');
      } else {
        if (roomsView) roomsView.style.display = 'none';
        if (filterRow) filterRow.classList.add('visible');
        if (devList) devList.style.display = 'flex';
        pillRooms?.classList.remove('active');
        pillDevices?.classList.add('active');
        renderAllDevicesList();
      }
      if (typeof syncSlidingPill === 'function') syncSlidingPill('.devices-tab-pills', '.dev-tab-pill.active');
    }

    function setAllDevicesFilter(filter, el) {
      currentAllDevicesFilter = filter || 'all';
      document.querySelectorAll('#devicesFilterRow .devices-filter-chip').forEach(c => {
        c.classList.toggle('active', c === el || c.dataset.dfilter === currentAllDevicesFilter);
      });
      renderAllDevicesList();
    }

    function getControlStripHTML(d) {
      if (!d.controllable || !d.state) return '';
      return `
        <div class="appliance-control-strip">
          <span class="control-tag-badge">${d.controlLabel}</span>
          <div class="control-stepper-box">
            <button class="btn-step-mini" onclick="event.stopPropagation(); stepDeviceSetting('${d.id}', -1)" title="Decrease ${d.controlLabel}">−</button>
            <span class="control-live-val" id="ctrlVal-${d.id}">${d.controlVal}${d.controlUnit}</span>
            <button class="btn-step-mini" onclick="event.stopPropagation(); stepDeviceSetting('${d.id}', 1)" title="Increase ${d.controlLabel}">+</button>
          </div>
          <button class="btn-tune-open" onclick="event.stopPropagation(); openApplianceFullScreen4K('${d.id}')" title="Precision Control Panel">
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            <span>Tune</span>
          </button>
        </div>
      `;
    }

    function renderAllDevicesList() {
      const container = document.getElementById('containerAllDevicesList');
      const allChip = document.querySelector('#devicesFilterRow [data-dfilter="all"]');
      if (allChip) allChip.innerText = `All (${householdDevices.length})`;
      if (!container) return;

      const filtered = householdDevices.filter(d => {
        if (currentAllDevicesFilter === 'active') return d.state;
        if (currentAllDevicesFilter === 'essential') return d.priority === 'essential';
        if (currentAllDevicesFilter === 'shed') return d.priority === 'shed';
        return true;
      });

      if (filtered.length === 0) {
        container.innerHTML = `<div class="device-item-card see-empty-state" style="cursor:default; color:var(--see-ink-muted); font-size:12px; font-weight:700;"><img class="see-logo-light-only" src="${SEE_BRAND.symbolMonoBlack}" alt="S.E.E."><img class="see-logo-dark-only" src="${SEE_BRAND.symbolMonoWhite}" alt="S.E.E."><span>No appliances match this filter.</span></div>`;
        return;
      }

      container.innerHTML = filtered.map(d => {
        const priorityClass = d.priority === 'essential' ? 'essential' : (d.priority === 'shed' ? 'shed' : '');
        const priorityLabel = d.priority === 'essential' ? 'Essential 24/7' : (d.priority === 'shed' ? 'Shed on Blackout' : 'Eco-Smart');
        const isOff = !d.state ? 'off' : '';
        const linkBtn = d.link ? `<button type="button" style="background:none; border:none; color:#4F6958; font-weight:800; font-size:11px; cursor:pointer;" onclick="event.stopPropagation(); navTo('${d.link}')">Climate Dial ›</button>` : '';
        const imgSrc = APPLIANCE_IMAGES[d.imgKey] || APPLIANCE_IMAGES[d.cat] || APPLIANCE_IMAGES['utility'];
        const transpCls = (typeof isTransparentHardwareAsset === 'function' && isTransparentHardwareAsset(d.cat)) ? 'transparent-asset' : '';
        const motionOverlay = getApplianceMotionOverlay(d.cat, d.state, d.controlVal);

        const motionStatus = d.state ? `
          <span class="live-status-dot active-pulsing"></span>
          <span>${d.motionDesc || 'Active Circuit'}</span>
        ` : `
          <span class="live-status-dot"></span>
          <span>Standby · 0W (Dormant)</span>
        `;

        const controlStrip = getControlStripHTML(d);

        return `
          <div class="device-item-card ${isOff}" onclick="openApplianceFullScreen4K('${d.id}')">
            <div class="device-item-left" style="width:100%;">
              <div class="appliance-visual-container">
                <img class="appliance-product-photo ${transpCls}" src="${imgSrc}" alt="${d.name}">
                ${motionOverlay}
              </div>
              <div style="flex:1;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                  <div>
                    <div class="device-title-text">${d.name}</div>
                    <div class="device-meta-sub">
                      <span style="font-weight:700; color:#17231F;">${d.room}</span> · 
                      <span class="device-priority-tag ${priorityClass}">${priorityLabel}</span>
                      ${linkBtn}
                    </div>
                  </div>
                  <div class="device-item-right">
                    <div class="device-watt-badge" id="wattBadge-${d.id}">${d.state ? d.watts + 'W' : '0W'}</div>
                    <div class="switch-toggle ${isOff}" onclick="event.stopPropagation(); toggleDeviceState('${d.id}')">
                      <div class="switch-thumb"></div>
                    </div>
                  </div>
                </div>

                <div class="device-motion-status-bar">
                  ${motionStatus}
                </div>

                ${controlStrip}
              </div>
            </div>
          </div>
        `;
      }).join('');
    }

    function calculateDeviceWattage(d) {
      if (!d.controllable) return d.watts;
      const val = d.controlVal;
      let newW = d.baseWatts;

      if (d.controlType === 'temp_ac') {
        // 24°C is base; 16°C is max power (+520W), 30°C is min (-320W)
        const diff = 24 - val;
        newW = Math.max(350, Math.round(d.baseWatts + (diff * 65)));
      } else if (d.controlType === 'temp_heater') {
        // 65°C is base; 40°C is 950W, 75°C is 2200W
        const diff = val - 65;
        newW = Math.max(600, Math.round(d.baseWatts + (diff * 40)));
      } else if (d.controlType === 'temp_fridge') {
        // 4°C is base; 1°C is colder (+40W), 7°C is eco (-35W)
        const diff = 4 - val;
        newW = Math.max(120, Math.round(d.baseWatts + (diff * 14)));
      } else if (d.controlType === 'temp_freezer') {
        // -18°C is base; -24°C is colder (+60W), -12°C is eco (-50W)
        const diff = -18 - val;
        newW = Math.max(60, Math.round(d.baseWatts + (diff * 10)));
      } else if (d.controlType === 'pressure') {
        // 2.8 Bar is base 450W
        const diff = val - 2.8;
        newW = Math.max(220, Math.round(d.baseWatts + (diff * 140)));
      } else if (d.controlType === 'brightness') {
        // Backlight / Brightness: TV 115W base, Floodlight 80W base
        newW = Math.max(15, Math.round((d.baseWatts / (d.cat === 'tv' ? 0.75 : 0.8)) * (val / 100)));
      } else if (d.controlType === 'volume') {
        // Soundbar: 45W base at 50% volume; 8W mute, up to 85W max
        newW = (val === 0) ? 8 : Math.max(12, Math.round(15 + (val * 0.7)));
      } else if (d.controlType === 'amps') {
        newW = Math.round(val * 230);
      }
      return newW;
    }

    function stepDeviceSetting(id, delta) {
      const dev = householdDevices.find(d => d.id === id);
      if (!dev || !dev.controllable) return;

      const step = dev.controlStep || 1;
      let nextVal = dev.controlVal + (delta * step);
      if (step < 1) nextVal = Math.round(nextVal * 10) / 10;

      if (nextVal < dev.controlMin) nextVal = dev.controlMin;
      if (nextVal > dev.controlMax) nextVal = dev.controlMax;

      dev.controlVal = nextVal;
      dev.watts = calculateDeviceWattage(dev);

      // Update motion description
      if (dev.cat === 'climate') {
        dev.motionDesc = `Active Breeze Louvers · ${dev.controlVal}°C Inverter`;
        // Synchronize with Climate Screen if it's Living Room AC
        if (dev.id === 'dev-1') {
          currentTemp = dev.controlVal;
          const textEl = document.getElementById('climateTempText');
          if (textEl) textEl.innerText = currentTemp + '°C';
          const pct = (currentTemp - 16) / 14;
          const offset = 477 - (pct * 310);
          document.getElementById('climateArcRing')?.setAttribute('stroke-dashoffset', offset);
          const drawEl = document.getElementById('climatePowerDraw');
          if (drawEl) drawEl.innerText = (dev.state ? dev.watts : 0) + ' W';
        }
      } else if (dev.cat === 'pump') {
        dev.motionDesc = `Centrifugal Impeller: ${Math.round(dev.controlVal * 520)} RPM (${dev.controlVal} Bar)`;
      } else if (dev.cat === 'fridge') {
        dev.motionDesc = `Cryogenic Inverter Cycle (${dev.controlVal}°C)`;
      } else if (dev.cat === 'freezer') {
        dev.motionDesc = `Deep Frost Conservation (${dev.controlVal}°C)`;
      } else if (dev.cat === 'lighting') {
        dev.motionDesc = `COB LED Lumen: ${dev.controlVal}% Brightness`;
      } else if (dev.cat === 'heating') {
        dev.motionDesc = `Convective Thermal Rise (${dev.controlVal}°C)`;
      } else if (dev.cat === 'ev') {
        dev.motionDesc = `High-Current Induction: ${dev.controlVal} Amps`;
      } else if (dev.cat === 'tv') {
        dev.motionDesc = `120Hz OLED Display · ${dev.controlVal}% Backlight`;
      } else if (dev.cat === 'soundbar') {
        dev.motionDesc = (dev.controlVal === 0) ? 'Dolby Atmos: Muted (0 dB)' : `Dolby Atmos 5.1 · ${dev.controlVal}% Volume`;
      }

      updateApplianceMotionPhysics(dev, dev.controlVal);
      // Update DOM displays for All Devices list
      const valEl = document.getElementById('ctrlVal-' + id);
      if (valEl) valEl.innerText = dev.controlVal + dev.controlUnit;

      const wattBadge = document.getElementById('wattBadge-' + id);
      if (wattBadge) wattBadge.innerText = dev.watts + 'W';

      // Update DOM displays for Room Detail Drawer if open
      const roomWatt = document.getElementById('wattBadgeRoom-' + id);
      if (roomWatt) roomWatt.innerText = dev.watts + 'W';

      recalculateAllHouseholdWatts();

      const modalRoom = document.getElementById('modalRoomDetail');
      if (modalRoom && modalRoom.classList.contains('open')) {
        const sub = document.getElementById('roomDetailSub');
        const roomDevs = householdDevices.filter(d => d.room === currentActiveDetailRoom);
        let totalW = 0;
        roomDevs.forEach(d => { if (d.state) totalW += d.watts; });
        if (sub) sub.innerText = `${roomDevs.length} Connected Appliances · ${totalW}W Active`;
      }

      toast(`${dev.name}: Set to ${dev.controlVal}${dev.controlUnit} (${dev.watts}W)`);
    }

    // PRECISION MODAL TUNING FUNCTIONS
    
      // ==============================================================
      // KINETIC ANIMATION DYNAMICS ENGINE (PHYSICS-LINKED SEQUENCE)
      // ==============================================================
      
      // ==============================================================
      // FULL-SCREEN 4K APPLIANCE ENGINE
      // ==============================================================
      let openedFullscreenFromFocus = false;

      function isTransparentHardwareAsset(cat) {
        return cat === 'climate';
      }

      function getDevicePresets(dev) {
        if (!dev) return [];
        if (dev.cat === 'climate') return [{ label: '18°C Max', val: 18 }, { label: '24°C Normal', val: 24 }, { label: '26°C Eco', val: 26 }];
        if (dev.cat === 'pump') return [{ label: '1.8 Bar Eco', val: 1.8 }, { label: '2.8 Bar Normal', val: 2.8 }, { label: '4.0 Bar Boost', val: 4.0 }];
        if (dev.cat === 'fridge') return [{ label: '2°C Deep', val: 2 }, { label: '4°C Fresh', val: 4 }, { label: '6°C Eco', val: 6 }];
        if (dev.cat === 'freezer') return [{ label: '-24°C Fast', val: -24 }, { label: '-18°C Std', val: -18 }, { label: '-14°C Eco', val: -14 }];
        if (dev.cat === 'lighting') return [{ label: '20% Ambient', val: 20 }, { label: '60% Evening', val: 60 }, { label: '100% Full', val: 100 }];
        if (dev.cat === 'heating') return [{ label: '45°C Warm', val: 45 }, { label: '65°C Standard', val: 65 }, { label: '75°C Hot', val: 75 }];
        if (dev.cat === 'tv') return [{ label: 'Night (25%)', val: 25 }, { label: 'Std (65%)', val: 65 }, { label: 'HDR (100%)', val: 100 }];
        if (dev.cat === 'soundbar') return [{ label: 'Mute (0%)', val: 0 }, { label: 'Night (25%)', val: 25 }, { label: 'Voice (50%)', val: 50 }, { label: 'Full (85%)', val: 85 }];
        if (dev.cat === 'ev') return [{ label: '8A Solar', val: 8 }, { label: '16A Std', val: 16 }, { label: '32A Fast', val: 32 }];
        if (!dev.controllable) return [];
        const minV = dev.controlMin ?? 0;
        const maxV = dev.controlMax ?? 100;
        return [{ label: 'Low', val: minV }, { label: 'Med', val: Math.round((minV + maxV) / 2) }, { label: 'Max', val: maxV }];
      }

      function renderPresetButtons(containerEl, dev) {
        if (!containerEl) return;
        const presets = getDevicePresets(dev);
        containerEl.innerHTML = presets.map(p => `
          <button class="btn-precision-preset ${p.val === dev.controlVal ? 'active' : ''}" onclick="setPrecisionPreset(${p.val})">
            ${p.label}
          </button>
        `).join('');
      }

      function openApplianceFullScreen4K(id) {
        currentTuningDeviceId = id;
        const dev = householdDevices.find(d => d.id === id);
        if (!dev) return;

        const ctrlLabel = dev.controlLabel || 'Output';
        const ctrlVal = dev.controlVal ?? 100;
        const ctrlUnit = dev.controlUnit ?? '%';
        const ctrlMin = dev.controlMin ?? 0;
        const ctrlMax = dev.controlMax ?? 100;
        const liveW = dev.state ? dev.watts : 0;
        const isTransp = isTransparentHardwareAsset(dev.cat);

        // Populate Screen 5B (Mobile Appliance Control Stage)
        const title = document.getElementById('fs4KTitle');
        const sub = document.getElementById('fs4KSub');
        const specBadge = document.getElementById('fs4KSpecBadge');
        const statusBadge = document.getElementById('fs4KStatusBadge');
        const statusTxt = document.getElementById('fs4KStatusText');
        const img = document.getElementById('fs4KProductImg');
        const motion = document.getElementById('fs4KMotionOverlay');
        const label = document.getElementById('fs4KControlLabel');
        const valDisp = document.getElementById('fs4KValueDisplay');
        const wattDisp = document.getElementById('fs4KWattDisplay');
        const slider = document.getElementById('fs4KSlider');
        const minLbl = document.getElementById('fs4KSliderMin');
        const maxLbl = document.getElementById('fs4KSliderMax');
        const pwrTxt = document.getElementById('fs4KPowerText');
        const pwrBtn = document.getElementById('fs4KPowerBtn');
        const presetsRow = document.getElementById('fs4KPresetsRow');

        if (title) title.innerText = dev.name;
        if (sub) sub.innerText = `${dev.room} · Live Appliance Control`;
        if (specBadge) {
          const prio = dev.priority === 'essential' ? 'Essential' : (dev.priority === 'shed' ? 'Sheddable' : 'Eco-Smart');
          specBadge.innerText = `${dev.room} · ${prio}`;
        }
        if (statusBadge) statusBadge.classList.toggle('standby', !dev.state);
        if (statusTxt) statusTxt.innerText = dev.state ? 'ACTIVE' : 'STANDBY';

        const imgSrc = APPLIANCE_IMAGES[dev.imgKey] || APPLIANCE_IMAGES[dev.cat] || APPLIANCE_IMAGES['utility'];
        if (img) {
          img.src = imgSrc;
          img.classList.toggle('transparent-asset', isTransp);
          img.style.opacity = dev.state ? '1' : '0.4';
          img.style.filter = dev.state ? '' : 'grayscale(85%)';
        }
        if (motion) motion.innerHTML = getApplianceMotionOverlay(dev.cat, dev.state, ctrlVal);
        if (label) label.innerText = dev.controllable ? `${ctrlLabel.toUpperCase()} LEVEL` : 'CIRCUIT STATUS';
        if (valDisp) valDisp.innerText = dev.controllable ? (ctrlVal + ctrlUnit) : (dev.state ? 'Online' : 'Standby');
        if (wattDisp) wattDisp.innerText = `● ${liveW}W ${dev.state ? 'Active Draw' : 'Standby (0W)'}`;

        if (pwrBtn) pwrBtn.classList.toggle('off', !dev.state);
        if (pwrTxt) pwrTxt.innerText = dev.state ? 'ON' : 'OFF';

        if (slider) {
          slider.disabled = !dev.controllable;
          slider.style.opacity = dev.controllable ? '1' : '0.35';
          slider.min = ctrlMin;
          slider.max = ctrlMax;
          slider.step = dev.controlStep || 1;
          slider.value = ctrlVal;
        }
        if (minLbl) minLbl.innerText = dev.controllable ? `${ctrlMin}${ctrlUnit} (Min)` : 'Fixed Load';
        if (maxLbl) maxLbl.innerText = dev.controllable ? `${ctrlMax}${ctrlUnit} (Max)` : 'Always Ready';

        renderPresetButtons(presetsRow, dev);

        // Immediately close drawers so control screen displays unobstructed
        closeRoomDetailModal();
        closePrecisionTuningModal();
        closeAddDeviceModal();

        updateApplianceMotionPhysics(dev, ctrlVal);
        navTo('appliance-4k');
      }

      function openCinema4KOverlay() {
        const dev = householdDevices.find(d => d.id === currentTuningDeviceId);
        if (!dev) return;

        // Expand into Mobile Fullscreen viewport rather than desktop 100vw modal
        if (!document.body.classList.contains('fullscreen-native-app') && window.innerWidth > 640) {
          openedFullscreenFromFocus = true;
          toggleFullscreenPhone(true);
        }

        const ctrlLabel = dev.controlLabel || 'Output';
        const ctrlVal = dev.controlVal ?? 100;
        const ctrlUnit = dev.controlUnit ?? '%';
        const ctrlMin = dev.controlMin ?? 0;
        const ctrlMax = dev.controlMax ?? 100;
        const liveW = dev.state ? dev.watts : 0;
        const isTransp = isTransparentHardwareAsset(dev.cat);

        const overlay = document.getElementById('cinema4KOverlay');
        const eyebrow = document.getElementById('cinemaStudioEyebrow');
        const wrap = document.getElementById('cinemaProductWrap');
        const img = document.getElementById('cinemaProductImg');
        const motion = document.getElementById('cinemaMotionOverlay');
        const title = document.getElementById('cinemaTitle');
        const sub = document.getElementById('cinemaSub');
        const valDisp = document.getElementById('cinemaValueDisplay');
        const wattDisp = document.getElementById('cinemaWattDisplay');
        const pwrBtn = document.getElementById('cinemaPowerBtn');
        const pwrTxt = document.getElementById('cinemaPowerText');
        const slider = document.getElementById('cinemaSlider');
        const minLbl = document.getElementById('cinemaSliderMin');
        const maxLbl = document.getElementById('cinemaSliderMax');
        const presetsRow = document.getElementById('cinemaPresetsRow');

        if (eyebrow) eyebrow.innerText = `${dev.room.toUpperCase()} · FOCUS VIEW`;
        if (title) title.innerText = dev.name;
        if (sub) sub.innerText = dev.controllable ? `${ctrlLabel} Calibration` : 'Circuit Monitor';
        if (wrap) wrap.classList.toggle('matte-pedestal', !isTransp);

        const imgSrc = APPLIANCE_IMAGES[dev.imgKey] || APPLIANCE_IMAGES[dev.cat] || APPLIANCE_IMAGES['utility'];
        if (img) {
          img.src = imgSrc;
          img.classList.toggle('transparent-asset', isTransp);
          img.style.opacity = dev.state ? '1' : '0.35';
          img.style.filter = dev.state ? '' : 'grayscale(85%)';
        }
        if (motion) motion.innerHTML = getApplianceMotionOverlay(dev.cat, dev.state, ctrlVal);
        if (valDisp) valDisp.innerText = dev.controllable ? (ctrlVal + ctrlUnit) : (dev.state ? 'Online' : 'Standby');
        if (wattDisp) wattDisp.innerText = `${liveW}W ${dev.state ? 'Active' : 'Standby'}`;
        if (pwrBtn) pwrBtn.classList.toggle('off', !dev.state);
        if (pwrTxt) pwrTxt.innerText = dev.state ? 'ON' : 'OFF';

        if (slider) {
          slider.disabled = !dev.controllable;
          slider.style.opacity = dev.controllable ? '1' : '0.35';
          slider.min = ctrlMin;
          slider.max = ctrlMax;
          slider.step = dev.controlStep || 1;
          slider.value = ctrlVal;
        }
        if (minLbl) minLbl.innerText = dev.controllable ? `${ctrlMin}${ctrlUnit} (Min)` : 'Fixed';
        if (maxLbl) maxLbl.innerText = dev.controllable ? `${ctrlMax}${ctrlUnit} (Max)` : 'Always On';

        renderPresetButtons(presetsRow, dev);

        updateApplianceMotionPhysics(dev, ctrlVal);
        document.querySelector('.phone-screen-viewport')?.classList.add('cinema-focus-open');
        document.getElementById('appStatusBar')?.classList.add('dark-mode');
        if (overlay) overlay.classList.add('active');
      }

      function closeCinema4KOverlay(skipRestore) {
        const overlay = document.getElementById('cinema4KOverlay');
        if (overlay) overlay.classList.remove('active');
        document.querySelector('.phone-screen-viewport')?.classList.remove('cinema-focus-open');
        if (currentScreen !== 'flow' && currentScreen !== 'climate' && currentScreen !== 'splash') {
          document.getElementById('appStatusBar')?.classList.remove('dark-mode');
        }
        if (!skipRestore && openedFullscreenFromFocus) {
          openedFullscreenFromFocus = false;
          toggleFullscreenPhone(false);
        } else {
          openedFullscreenFromFocus = false;
        }
      }

      // Close focus mode on Escape key
      window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeCinema4KOverlay();
      });

      function updateApplianceMotionPhysics(dev, val) {
        val = parseFloat(val);
        if (!dev) return;

        const stages = [
          document.getElementById('fs4KHeroStage'),
          document.getElementById('cinemaStageBox'),
          document.getElementById('tune4KHeroStage')
        ].filter(Boolean);

        const telemetryEls = [
          document.getElementById('fs4KPhysicsTelemetry'),
          document.getElementById('cinemaPhysicsTelemetry'),
          document.getElementById('tuneModalPhysicsTelemetry')
        ].filter(Boolean);

        const motionEls = [
          document.getElementById('fs4KMotionOverlay'),
          document.getElementById('cinemaMotionOverlay'),
          document.getElementById('tuneModalMotion')
        ].filter(Boolean);

        const fsBadge = document.getElementById('fs4KStatusBadge');
        const fsTxt = document.getElementById('fs4KStatusText');
        if (fsBadge) fsBadge.classList.toggle('standby', !dev.state);
        if (fsTxt) fsTxt.innerText = dev.state ? 'ACTIVE' : 'STANDBY';

        stages.forEach(st => {
          st.style.transform = 'scale(1.008)';
          setTimeout(() => { st.style.transform = 'scale(1)'; }, 100);
        });

        const setTelemetryText = (text) => {
          telemetryEls.forEach(el => el.innerText = text);
        };

        if (dev.cat === 'climate') {
          document.querySelectorAll('#fs4KMotionOverlay .ac-led-temp, #cinemaMotionOverlay .ac-led-temp').forEach(el => {
            el.innerText = dev.state ? `${Math.round(val)}°C` : 'OFF';
            el.style.color = dev.state ? '#C6D568' : '#6c7a70';
          });
          motionEls.forEach(m => {
            m.querySelectorAll('.ac-breeze-wrap, .ac-louver-slit').forEach(wrap => {
              wrap.style.opacity = dev.state ? '1' : '0';
            });
          });
          if (typeof syncACVolumetricMist === 'function') {
            syncACVolumetricMist(dev.state, val);
          }
        }

        if (!dev.state) {
          setTelemetryText('Standby · 0W · Circuit Idle');
          if (dev.cat !== 'climate') {
            motionEls.forEach(m => m.style.opacity = '0');
          }
          return;
        } else {
          motionEls.forEach(m => m.style.opacity = '1');
        }

        if (dev.cat === 'climate') {
          const pct = Math.max(0, Math.min(1, (val - 16) / 14));
          const frost = 1 - pct; // 1.0 at 16°C -> 0.0 at 30°C
          const speed = (0.92 + pct * 1.48).toFixed(2);
          const alpha = (0.64 + frost * 0.36).toFixed(2);
          const flowM3h = Math.round(950 - pct * 630);
          const rpm = Math.round(4800 - pct * 3600);

          motionEls.forEach(m => {
            m.querySelectorAll('.ac-breeze-wrap, .ac-louver-slit').forEach(wrap => {
              wrap.style.setProperty('--ac-alpha', alpha);
              wrap.style.setProperty('--ac-speed', speed + 's');
              wrap.style.setProperty('--ac-frost', frost.toFixed(2));
            });
          });
          const cinemaStage = document.querySelector('.cinema-stage-box');
          if (cinemaStage) cinemaStage.style.setProperty('--ac-frost', frost.toFixed(2));
          if (typeof syncACVolumetricMist === 'function') {
            syncACVolumetricMist(true, val);
          }
          setTelemetryText(`${rpm.toLocaleString()} RPM · Flow ${flowM3h} m³/h · Frost ${Math.round(frost * 100)}%`);

        } else if (dev.cat === 'pump') {
          // Pressure: 1.6 Bar to 4.4 Bar
          const pct = Math.max(0, Math.min(1, (val - 1.6) / 2.8));
          const duration = Math.max(0.08, (1.6 - pct * 1.48)).toFixed(2); // 1.6s -> 0.12s
          const rpm = Math.round(650 + pct * 2200);
          const flowLmin = (28 + pct * 57).toFixed(1);

          motionEls.forEach(m => {
            const blades = m.querySelector('.pump-rotor-blades');
            if (blades) {
              blades.style.animationDuration = duration + 's';
              blades.style.stroke = pct > 0.65 ? '#ff9800' : '#C6D568';
            }
            const wrap = m.querySelector('.pump-impeller-wrap');
            if (wrap) {
              wrap.style.boxShadow = `0 0 ${Math.round(6 + pct * 16)}px rgba(198, 213, 104, ${(0.4 + pct * 0.55).toFixed(2)})`;
            }
          });
          setTelemetryText(`Turbine: ${rpm.toLocaleString()} RPM · Thrust: ${flowLmin} L/min · Cavitation: ${pct > 0.6 ? 'Rapid' : 'Nominal'}`);

        } else if (dev.cat === 'heating') {
          // Water Heater: 40°C to 75°C
          const pct = Math.max(0, Math.min(1, (val - 40) / 35));
          const duration = (2.4 - pct * 1.95).toFixed(2);
          const duty = Math.round(25 + pct * 75);
          const glowColor = pct > 0.65 ? '#ff5722' : '#B77F66';

          motionEls.forEach(m => {
            m.querySelectorAll('.heat-thermal-line').forEach(el => {
              el.style.animationDuration = duration + 's';
              el.style.background = `linear-gradient(to top, ${glowColor}, transparent)`;
              el.style.filter = `drop-shadow(0 0 ${Math.round(4 + pct * 14)}px ${glowColor})`;
              el.style.transform = `scaleY(${(0.8 + pct * 0.7).toFixed(2)}) translateZ(0)`;
            });
          });
          setTelemetryText(`Heating Element: ${duty}% Duty Cycle · Core Radiance: ${val}°C (${pct > 0.65 ? 'Rapid Scald' : 'Nominal'})`);

        } else if (dev.cat === 'lighting') {
          // Floodlight: 10% to 100%
          const pct = Math.max(0, Math.min(1, (val - 10) / 90));
          const lumens = Math.round(450 + pct * 4350);
          const beamAngle = Math.round(35 + pct * 85);

          motionEls.forEach(m => {
            const aura = m.querySelector('.floodlight-beam-aura');
            if (aura) {
              aura.style.opacity = (0.25 + pct * 0.75).toFixed(2);
              aura.style.transform = `scale(${(0.7 + pct * 0.7).toFixed(2)}) translateZ(0)`;
              aura.style.filter = `drop-shadow(0 0 ${Math.round(8 + pct * 24)}px rgba(245, 185, 35, 0.8))`;
            }
          });
          setTelemetryText(`Photometric Flux: ${lumens.toLocaleString()} lm · Beam Coverage: ${beamAngle}° Daylight`);

        } else if (dev.cat === 'fridge' || dev.cat === 'freezer') {
          // Cold setting
          const pct = dev.cat === 'freezer' ? Math.max(0, Math.min(1, (val - (-24)) / 12)) : Math.max(0, Math.min(1, (val - 1) / 6));
          const pulseSpeed = (0.8 + pct * 2.2).toFixed(2);
          motionEls.forEach(m => {
            const glow = m.querySelector('.fridge-frost-glow');
            if (glow) glow.style.animationDuration = pulseSpeed + 's';
            const sparkle = m.querySelector('.frost-crystal-sparkle');
            if (sparkle) sparkle.style.animationDuration = (pulseSpeed * 0.75).toFixed(2) + 's';
          });
          setTelemetryText(`Cryogenic Loop: ${val}°C · Inverter Speed: ${Math.round(90 - pct * 55)}% · Cold Guard`);

        } else if (dev.cat === 'tv') {
          // 4K OLED Smart TV: Backlight 10% to 100%
          const pct = Math.max(0, Math.min(1, (val - 10) / 90));
          const nits = Math.round(150 + (pct * 850));
          const scanSpeed = (3.6 - (pct * 2.6)).toFixed(2);
          motionEls.forEach(m => {
            const glow = m.querySelector('.tv-ambient-glow');
            if (glow) {
              glow.style.opacity = (0.25 + (pct * 0.75)).toFixed(2);
              glow.style.boxShadow = `inset 0 0 ${Math.round(8 + pct * 14)}px rgba(198, 213, 104, ${(0.3 + pct * 0.5).toFixed(2)}), 0 0 ${Math.round(10 + pct * 18)}px rgba(198, 213, 104, ${(0.2 + pct * 0.5).toFixed(2)})`;
            }
            const beam = m.querySelector('.tv-scan-beam');
            if (beam) {
              beam.style.animationDuration = Math.max(0.7, parseFloat(scanSpeed)) + 's';
            }
          });
          setTelemetryText(`OLED Panel Luminance: ${nits} nits · Refresh: 120Hz ProMotion · ${val > 80 ? 'HDR10+ Dynamic' : 'Rec.709 Eco'}`);

        } else if (dev.cat === 'soundbar') {
          // Dolby Atmos Soundbar: Volume 0% to 100%
          const pct = Math.max(0, Math.min(1, val / 100));
          const db = Math.round(val === 0 ? 0 : (28 + pct * 67));
          motionEls.forEach(m => {
            m.querySelectorAll('.soundbar-eq-bar').forEach(el => {
              if (val === 0) {
                el.style.transform = 'scaleY(0.08) translateZ(0)';
                el.style.animationPlayState = 'paused';
              } else {
                el.style.animationPlayState = 'running';
                el.style.animationDuration = (0.95 - (pct * 0.65)).toFixed(2) + 's';
                el.style.transform = `scaleY(${(0.2 + pct * 1.15).toFixed(2)}) translateZ(0)`;
              }
            });
          });
          setTelemetryText((val === 0) ? 'Dolby Atmos: Muted (0 dB) · Standby 8W' : `Dolby Atmos 5.1: ${db} dB · 7-Channel Equalizer · ${val > 70 ? 'Bass Boosted +6dB' : 'Clear Voice'}`);

        } else if (dev.cat === 'ev') {
          // EV Charge: 6A to 32A
          const pct = Math.max(0, Math.min(1, (val - 6) / 26));
          const spinSpeed = (4.0 - pct * 3.6).toFixed(2);
          const kwRate = (val * 0.23).toFixed(1);
          motionEls.forEach(m => {
            const pulse = m.querySelector('.ev-electron-border-pulse');
            if (pulse) {
              pulse.style.animationDuration = Math.max(0.25, parseFloat(spinSpeed)) + 's';
              pulse.style.borderColor = pct > 0.6 ? '#C6D568' : '#4F6958';
            }
          });
          setTelemetryText(`Charge Transfer: ${val}A (${kwRate} kW) · +${Math.round(val * 4.4)} km/h Rate`);

        } else if (dev.cat === 'wifi') {
          // Wi-Fi RF Power: 20% to 100%
          const pct = Math.max(0, Math.min(1, (val - 20) / 80));
          const waveSpeed = (2.8 - pct * 2.0).toFixed(2);
          motionEls.forEach(m => {
            m.querySelectorAll('.wifi-rf-ring').forEach(el => {
              el.style.animationDuration = waveSpeed + 's';
            });
          });
          setTelemetryText(`RF Tx Power: ${val}% (23 dBm) · 160 MHz Channel · Beamforming Active`);
        }
      }

      function openPrecisionTuningModal(id) {
      currentTuningDeviceId = id;
      const dev = householdDevices.find(d => d.id === id);
      if (!dev) return;

      const modal = document.getElementById('modalPrecisionControl');
      const title = document.getElementById('tuneModalTitle');
      const sub = document.getElementById('tuneModalSub');
      const img = document.getElementById('tuneModalImg');
      const motion = document.getElementById('tuneModalMotion');
      const label = document.getElementById('tuneModalLabel');
      const valDisp = document.getElementById('tuneModalValueDisplay');
      const wattDisp = document.getElementById('tuneModalWattDisplay');
      const slider = document.getElementById('tuneModalSlider');
      const minLbl = document.getElementById('tuneSliderMin');
      const maxLbl = document.getElementById('tuneSliderMax');
      const presetsRow = document.getElementById('tunePresetsRow');

      const ctrlLabel = dev.controlLabel || 'Output';
      const ctrlVal = dev.controlVal ?? 100;
      const ctrlUnit = dev.controlUnit ?? '%';
      const ctrlMin = dev.controlMin ?? 0;
      const ctrlMax = dev.controlMax ?? 100;
      const liveW = dev.state ? dev.watts : 0;

      if (title) title.innerText = dev.name;
      if (sub) sub.innerText = `${dev.room} · ${ctrlLabel} Calibration`;
      if (img) img.src = APPLIANCE_IMAGES[dev.imgKey] || APPLIANCE_IMAGES[dev.cat] || APPLIANCE_IMAGES['utility'];
      if (motion) motion.innerHTML = getApplianceMotionOverlay(dev.cat, dev.state, ctrlVal);
      if (label) label.innerText = ctrlLabel.toUpperCase() + ' LEVEL';
      if (valDisp) valDisp.innerText = ctrlVal + ctrlUnit;
      if (wattDisp) wattDisp.innerText = `● ${liveW}W ${dev.state ? 'Active Draw' : 'Standby (0W)'}`;

      if (slider) {
        slider.min = ctrlMin;
        slider.max = ctrlMax;
        slider.step = dev.controlStep || 1;
        slider.value = ctrlVal;
      }
      if (minLbl) minLbl.innerText = `${ctrlMin}${ctrlUnit} (Min)`;
      if (maxLbl) maxLbl.innerText = `${ctrlMax}${ctrlUnit} (Max)`;

      renderPresetButtons(presetsRow, dev);

      updateApplianceMotionPhysics(dev, ctrlVal);
      if (modal) modal.classList.add('open');
    }


    function toggleTuningDevicePower() {
      const dev = householdDevices.find(d => d.id === currentTuningDeviceId);
      if (!dev) return;
      dev.state = !dev.state;
      
      const pwrBtn = document.getElementById('tuneModalPowerBtn');
      const pwrTxt = document.getElementById('tuneModalPowerText');
      if (pwrBtn) pwrBtn.classList.toggle('off', !dev.state);
      if (pwrTxt) pwrTxt.innerText = dev.state ? 'ON' : 'OFF';

      const img = document.getElementById('tuneModalImg');
      if (img) {
        img.style.opacity = dev.state ? '1' : '0.35';
        img.style.filter = dev.state ? 'drop-shadow(0 10px 18px rgba(0,0,0,0.12))' : 'grayscale(90%) contrast(85%)';
      }

      // Sync Mobile Control Stage power button & image
      const fsPwrBtn = document.getElementById('fs4KPowerBtn');
      const fsPwrTxt = document.getElementById('fs4KPowerText');
      if (fsPwrBtn) fsPwrBtn.classList.toggle('off', !dev.state);
      if (fsPwrTxt) fsPwrTxt.innerText = dev.state ? 'ON' : 'OFF';

      const fsImg = document.getElementById('fs4KProductImg');
      if (fsImg) {
        fsImg.style.opacity = dev.state ? '1' : '0.4';
        fsImg.style.filter = dev.state ? '' : 'grayscale(85%)';
      }

      // Sync Focus Studio power button & image
      const cinPwrBtn = document.getElementById('cinemaPowerBtn');
      const cinPwrTxt = document.getElementById('cinemaPowerText');
      if (cinPwrBtn) cinPwrBtn.classList.toggle('off', !dev.state);
      if (cinPwrTxt) cinPwrTxt.innerText = dev.state ? 'ON' : 'OFF';

      const cinImg = document.getElementById('cinemaProductImg');
      if (cinImg) {
        cinImg.style.opacity = dev.state ? '1' : '0.35';
        cinImg.style.filter = dev.state ? '' : 'grayscale(85%)';
      }

      dev.watts = calculateDeviceWattage(dev);
      const liveW = dev.state ? dev.watts : 0;
      const wattDisp = document.getElementById('tuneModalWattDisplay');
      if (wattDisp) wattDisp.innerText = `● ${liveW}W ${dev.state ? 'Active Draw' : 'Standby (0W)'}`;

      const fsWatt = document.getElementById('fs4KWattDisplay');
      if (fsWatt) fsWatt.innerText = `● ${liveW}W ${dev.state ? 'Active Draw' : 'Standby (0W)'}`;

      const cinWatt = document.getElementById('cinemaWattDisplay');
      if (cinWatt) cinWatt.innerText = `${liveW}W ${dev.state ? 'Active' : 'Standby'}`;

      if (dev.id === 'dev-1') {
        isAcOn = dev.state;
        const sw = document.getElementById('climateToggleSwitch');
        const lbl = document.getElementById('climateStateLabel');
        const arc = document.getElementById('climateArcRing');
        const drawEl = document.getElementById('climatePowerDraw');
        const bannerLed = document.getElementById('climateBannerLed');
        sw?.classList.toggle('off', !isAcOn);
        if (lbl) { lbl.innerText = isAcOn ? 'ON' : 'OFF'; lbl.style.color = isAcOn ? '#C6D568' : '#6e7a72'; }
        if (arc) arc.style.stroke = isAcOn ? '#C6D568' : '#25352a';
        if (drawEl) drawEl.innerText = liveW + ' W';
        if (bannerLed) {
          bannerLed.innerText = isAcOn ? (dev.controlVal + '°C') : 'OFF';
          bannerLed.style.color = isAcOn ? '#C6D568' : '#7b8a80';
        }
      }

      updateApplianceMotionPhysics(dev, dev.controlVal);
      recalculateAllHouseholdWatts();
      if (currentDevicesView === 'devices') renderAllDevicesList();
      toast(`${dev.name} powered ${dev.state ? 'ON' : 'OFF'}`);
    }

    function closePrecisionTuningModal() {
      const modal = document.getElementById('modalPrecisionControl');
      if (modal) modal.classList.remove('open');
    }

    function onPrecisionSliderInput(val) {
      const dev = householdDevices.find(d => d.id === currentTuningDeviceId);
      if (!dev || !dev.controllable) return;

      dev.controlVal = (dev.controlStep < 1) ? Math.round(parseFloat(val) * 10) / 10 : parseInt(val);
      dev.watts = calculateDeviceWattage(dev);
      const liveW = dev.state ? dev.watts : 0;

      const tmVal = document.getElementById('tuneModalValueDisplay');
      const tmWatt = document.getElementById('tuneModalWattDisplay');
      if (tmVal) tmVal.innerText = dev.controlVal + dev.controlUnit;
      if (tmWatt) tmWatt.innerText = `● ${liveW}W ${dev.state ? 'Active Draw' : 'Standby (0W)'}`;

      const fsVal = document.getElementById('fs4KValueDisplay');
      const fsWatt = document.getElementById('fs4KWattDisplay');
      const fsSlider = document.getElementById('fs4KSlider');
      if (fsVal) fsVal.innerText = dev.controlVal + dev.controlUnit;
      if (fsWatt) fsWatt.innerText = `● ${liveW}W ${dev.state ? 'Active Draw' : 'Standby (0W)'}`;
      if (fsSlider && fsSlider.value != dev.controlVal) fsSlider.value = dev.controlVal;

      const cinVal = document.getElementById('cinemaValueDisplay');
      const cinWatt = document.getElementById('cinemaWattDisplay');
      const cinSlider = document.getElementById('cinemaSlider');
      if (cinVal) cinVal.innerText = dev.controlVal + dev.controlUnit;
      if (cinWatt) cinWatt.innerText = `${liveW}W ${dev.state ? 'Active' : 'Standby'}`;
      if (cinSlider && cinSlider.value != dev.controlVal) cinSlider.value = dev.controlVal;

      if (dev.id === 'dev-1') {
        currentTemp = dev.controlVal;
        const textEl = document.getElementById('climateTempText');
        if (textEl) textEl.innerText = currentTemp + '°C';
        const pct = (currentTemp - 16) / 14;
        document.getElementById('climateArcRing')?.setAttribute('stroke-dashoffset', 477 - (pct * 310));
        const drawEl = document.getElementById('climatePowerDraw');
        if (drawEl) drawEl.innerText = liveW + ' W';
        const bannerLed = document.getElementById('climateBannerLed');
        if (bannerLed) bannerLed.innerText = dev.state ? (currentTemp + '°C') : 'OFF';
      }

      document.querySelectorAll('.btn-precision-preset').forEach(btn => {
        btn.classList.toggle('active', btn.innerText.includes(dev.controlVal + ''));
      });
      updateApplianceMotionPhysics(dev, dev.controlVal);
      recalculateAllHouseholdWatts();
    }

    function setPrecisionPreset(val) {
      const slider = document.getElementById('tuneModalSlider');
      if (slider) slider.value = val;
      onPrecisionSliderInput(val);
    }

    function applyPrecisionSettings() {
      const dev = householdDevices.find(d => d.id === currentTuningDeviceId);
      if (!dev) return;

      // Sync with climate screen if dev-1
      if (dev.id === 'dev-1') {
        currentTemp = dev.controlVal;
        const textEl = document.getElementById('climateTempText');
        if (textEl) textEl.innerText = currentTemp + '°C';
        const pct = (currentTemp - 16) / 14;
        const offset = 477 - (pct * 310);
        document.getElementById('climateArcRing')?.setAttribute('stroke-dashoffset', offset);
        const drawEl = document.getElementById('climatePowerDraw');
        if (drawEl) drawEl.innerText = (dev.state ? dev.watts : 0) + ' W';
      }

      recalculateAllHouseholdWatts();
      if (currentDevicesView === 'devices') {
        renderAllDevicesList();
      }
      const modalRoom = document.getElementById('modalRoomDetail');
      if (modalRoom && modalRoom.classList.contains('open')) {
        openRoomDetailModal(currentActiveDetailRoom);
      }
      closePrecisionTuningModal();
      toast(`Calibrated ${dev.name}: ${dev.controlVal}${dev.controlUnit} (${dev.watts}W)`);
    }

    function toggleDeviceState(id) {
      const dev = householdDevices.find(d => d.id === id);
      if (!dev) return;
      dev.state = !dev.state;
      if (dev.state && (!dev.watts || dev.watts <= 0)) {
        dev.watts = (typeof calculateDeviceWattage === 'function' ? calculateDeviceWattage(dev) : 0) || dev.baseWatts || 100;
      }
      if (dev.id === 'dev-1') {
        isAcOn = dev.state;
        const sw = document.getElementById('climateToggleSwitch');
        const lbl = document.getElementById('climateStateLabel');
        const arc = document.getElementById('climateArcRing');
        const drawEl = document.getElementById('climatePowerDraw');
        const bannerLed = document.getElementById('climateBannerLed');
        sw?.classList.toggle('off', !isAcOn);
        if (lbl) { lbl.innerText = isAcOn ? 'ON' : 'OFF'; lbl.style.color = isAcOn ? '#C6D568' : '#6e7a72'; }
        if (arc) arc.style.stroke = isAcOn ? '#C6D568' : '#25352a';
        if (drawEl) drawEl.innerText = (isAcOn ? dev.watts : 0) + ' W';
        if (bannerLed) {
          bannerLed.innerText = isAcOn ? (dev.controlVal + '°C') : 'OFF';
          bannerLed.style.color = isAcOn ? '#C6D568' : '#7b8a80';
        }
      }
      recalculateAllHouseholdWatts();
      if (currentDevicesView === 'devices') {
        renderAllDevicesList();
      }
      toast(`${dev.name} (${dev.room}): ${dev.state ? 'ACTIVE (' + dev.watts + 'W · Motion Live)' : 'POWERED OFF'}`);
    }

    // Dynamic Island Status Controller: never display live kW during pre-link onboarding/splash
    function updateDynamicIslandStatus(screenOverride) {
      const islandText = document.getElementById('islandStatText');
      if (!islandText) return;
      const scr = screenOverride || currentScreen;
      if (scr === 'connecting') {
        islandText.innerHTML = `<img class="v-icon v-icon-sm" src="${SEE_BRAND.symbol}" alt="S.E.E." style="width:14px; height:14px; display:block;"><span>Syncing</span>`;
        return;
      }
      if (scr === 'onboarding-meter') {
        islandText.innerHTML = `<img class="v-icon v-icon-sm" src="${SEE_BRAND.symbol}" alt="S.E.E." style="width:14px; height:14px; display:block;"><span>Setup</span>`;
        return;
      }
      if (scr === 'splash') {
        islandText.innerHTML = `<img class="v-icon v-icon-sm" src="${SEE_BRAND.symbol}" alt="S.E.E." style="width:14px; height:14px; display:block;"><span>S.E.E.</span>`;
        return;
      }
      const kwText = (typeof houseLoadKw === 'number' ? houseLoadKw : 3.4).toFixed(1) + ' kW';
      islandText.innerHTML = `<img class="v-icon v-icon-sm" src="${SEE_BRAND.symbol}" alt="S.E.E." style="width:14px; height:14px; display:block;"><span>${kwText}</span>`;
    }

    function recalculateAllHouseholdWatts() {
      let total = 0;
      let activeCount = 0;
      householdDevices.forEach(d => {
        if (d.state) {
          total += d.watts;
          activeCount++;
        }
      });

      houseLoadKw = parseFloat((total / 1000).toFixed(1));
      const kwFormatted = houseLoadKw.toFixed(1) + ' kW';
      const countText = `${activeCount} Active Appliances · ${kwFormatted} Active`;
      const summaryEl = document.getElementById('deviceSummarySub');
      if (summaryEl) summaryEl.innerText = countText;

      const homeLoadEl = document.getElementById('homeLoadStat');
      if (homeLoadEl) homeLoadEl.innerText = kwFormatted;

      const pillCountEl = document.getElementById('pillDevCount');
      if (pillCountEl) pillCountEl.innerText = householdDevices.length;

      // Update Dynamic Island text if present
      updateDynamicIslandStatus();

      // Update room subtitles, Flow telemetry, Insights & unified Home dashboard
      updateRoomGridSubtags();
      updateFlowTelemetrySummary();
      if (typeof renderInsightsDashboard === 'function') {
        renderInsightsDashboard();
      }
      if (typeof syncHomeDashboard === 'function') {
        syncHomeDashboard();
      }
      if (typeof enforceSpendCapPolicy === 'function' && spendCapAutoShed) {
        enforceSpendCapPolicy();
      }
      if (typeof saveAppState === 'function') {
        saveAppState();
      }
    }

    function updateRoomGridSubtags() {
      const zoneCfg = [
        { room: 'Living Room', statId: 'roomStatLiving', badgeId: 'roomBadgeLiving', swId: 'roomSwLiving', cardId: 'roomCardLiving', barId: 'zoneBarLiving', shareId: 'zoneShareLiving' },
        { room: 'Master Bedroom', statId: 'roomStatBedroom', badgeId: 'roomBadgeBedroom', swId: 'roomSwBedroom', cardId: 'roomCardBedroom', barId: 'zoneBarBedroom', shareId: 'zoneShareBedroom' },
        { room: 'Kitchen', statId: 'roomStatKitchen', badgeId: 'roomBadgeKitchen', swId: 'roomSwKitchen', cardId: 'roomCardKitchen', barId: 'zoneBarKitchen', shareId: 'zoneShareKitchen' },
        { room: 'Compound', statId: 'roomStatCompound', badgeId: 'roomBadgeCompound', swId: 'roomSwCompound', cardId: 'roomCardCompound', barId: 'zoneBarCompound', shareId: 'zoneShareCompound' }
      ];

      const totalHomeWatts = householdDevices.reduce((sum, d) => sum + (d.state ? d.watts : 0), 0);
      const anyActiveHome = householdDevices.some(d => d.state);

      const masterSw = document.getElementById('masterSwitch');
      const masterLbl = document.getElementById('masterSwitchLabel');
      if (masterSw) masterSw.classList.toggle('off', !anyActiveHome);
      if (masterLbl) masterLbl.innerText = anyActiveHome ? 'All Circuits' : 'All Off';

      const cntEss = householdDevices.filter(d => d.priority === 'essential').length;
      const cntEco = householdDevices.filter(d => d.priority === 'eco').length;
      const cntShed = householdDevices.filter(d => d.priority === 'shed').length;
      const policyEl = document.getElementById('zonePolicySummary');
      if (policyEl) policyEl.innerText = `${cntEss} Essential · ${cntEco} Eco · ${cntShed} Sheddable`;

      const totalShareLbl = document.getElementById('zoneTotalShareLabel');
      if (totalShareLbl) totalShareLbl.innerText = `${totalHomeWatts.toLocaleString()}W Total`;

      zoneCfg.forEach(cfg => {
        const roomDevs = householdDevices.filter(d => d.room === cfg.room);
        let roomWatts = 0;
        let activeDevs = 0;
        roomDevs.forEach(d => {
          if (d.state) {
            roomWatts += d.watts;
            activeDevs++;
          }
        });

        const statEl = document.getElementById(cfg.statId);
        const badgeEl = document.getElementById(cfg.badgeId);
        const swEl = document.getElementById(cfg.swId);
        const cardEl = document.getElementById(cfg.cardId);
        const barEl = document.getElementById(cfg.barId);
        const shareEl = document.getElementById(cfg.shareId);

        const sharePct = totalHomeWatts > 0 && roomWatts > 0 ? Math.round((roomWatts / totalHomeWatts) * 100) : 0;

        if (statEl) statEl.innerText = activeDevs > 0 ? `${activeDevs} Active · ${roomWatts.toLocaleString()}W` : `Standby · 0W`;
        if (badgeEl) badgeEl.innerText = `${activeDevs} / ${roomDevs.length} ON`;
        if (swEl) swEl.classList.toggle('off', activeDevs === 0);
        if (cardEl) cardEl.classList.toggle('all-off', activeDevs === 0);
        if (barEl) barEl.style.width = sharePct + '%';
        if (shareEl) shareEl.innerText = `${sharePct}% (${roomWatts.toLocaleString()}W)`;
      });
    }

    function openAddDeviceModal(presetRoom) {
      if (presetRoom) {
        const roomSel = document.getElementById('inputDevRoom');
        if (roomSel) roomSel.value = presetRoom;
      }
      updateModalAppliancePreview();
      const modal = document.getElementById('modalAddDevice');
      if (modal) modal.classList.add('open');
    }

    function closeAddDeviceModal() {
      const modal = document.getElementById('modalAddDevice');
      if (modal) modal.classList.remove('open');
    }

    function selectDeviceCategory(cat, el) {
      selectedAddCategory = cat;
      document.querySelectorAll('.cat-select-btn').forEach(b => b.classList.remove('selected'));
      if (el) el.classList.add('selected');
      updateModalAppliancePreview();
    }

    function updateModalAppliancePreview() {
      const previewImg = document.getElementById('modalDevPreviewImg');
      if (previewImg) {
        const src = APPLIANCE_IMAGES[selectedAddCategory] || APPLIANCE_IMAGES['utility'];
        previewImg.src = src;
      }
    }

    function setWattPreset(val, el) {
      const input = document.getElementById('inputDevWatts');
      if (input) input.value = val;
      document.querySelectorAll('.preset-watt-chip').forEach(c => c.classList.remove('selected'));
      if (el) el.classList.add('selected');
    }

    function submitNewDevice() {
      const nameInput = document.getElementById('inputDevName');
      const roomSelect = document.getElementById('inputDevRoom');
      const wattsInput = document.getElementById('inputDevWatts');
      const policySelect = document.getElementById('inputDevPolicy');

      const name = nameInput.value.trim() || 'New Smart Appliance';
      const room = roomSelect.value;
      const watts = parseInt(wattsInput.value) || 500;
      const policy = policySelect.value;

      const motions = {
        'climate': 'Inverter Cooling Breeze Oscillating',
        'fridge': 'Cryogenic Cold Preservation Active',
        'freezer': 'Deep Freeze Compressor Cycling',
        'pump': 'Impeller Rotor Spinning (1,450 RPM)',
        'heating': 'Convective Heating Waves Ascending',
        'tv': '120Hz OLED Display · Ambient HDR Radiance',
        'soundbar': 'Dolby Atmos 5.1 · Dynamic Acoustic Waves',
        'wifi': 'RF Wave Radiation Active',
        'lighting': 'Photometric Beam Cone Shining',
        'ev': 'High-Power Electron Flowing'
      };

      const controlSpecs = {
        'climate': { controllable: true, controlType: 'temp_ac', controlVal: 24, controlMin: 16, controlMax: 30, controlStep: 1, controlUnit: '°C', controlLabel: 'Cooling' },
        'heating': { controllable: true, controlType: 'temp_heater', controlVal: 65, controlMin: 40, controlMax: 75, controlStep: 5, controlUnit: '°C', controlLabel: 'Hot Water' },
        'pump': { controllable: true, controlType: 'pressure', controlVal: 2.8, controlMin: 1.6, controlMax: 4.4, controlStep: 0.2, controlUnit: ' Bar', controlLabel: 'Pressure' },
        'lighting': { controllable: true, controlType: 'brightness', controlVal: 80, controlMin: 10, controlMax: 100, controlStep: 10, controlUnit: '%', controlLabel: 'Lumen' },
        'tv': { controllable: true, controlType: 'brightness', controlVal: 75, controlMin: 10, controlMax: 100, controlStep: 5, controlUnit: '%', controlLabel: 'Backlight' },
        'soundbar': { controllable: true, controlType: 'volume', controlVal: 50, controlMin: 0, controlMax: 100, controlStep: 5, controlUnit: '%', controlLabel: 'Volume' },
        'fridge': { controllable: true, controlType: 'temp_fridge', controlVal: 4, controlMin: 1, controlMax: 7, controlStep: 1, controlUnit: '°C', controlLabel: 'Cooling' },
        'freezer': { controllable: true, controlType: 'temp_freezer', controlVal: -18, controlMin: -24, controlMax: -12, controlStep: 1, controlUnit: '°C', controlLabel: 'Deep Frost' },
        'ev': { controllable: true, controlType: 'amps', controlVal: 16, controlMin: 6, controlMax: 32, controlStep: 2, controlUnit: 'A', controlLabel: 'Charge Rate' }
      };

      const spec = controlSpecs[selectedAddCategory] || { controllable: false };

      const newId = 'dev-' + (householdDevices.length + 1);
      const newDev = {
        id: newId,
        name: name,
        room: room,
        cat: selectedAddCategory,
        imgKey: selectedAddCategory,
        watts: watts,
        baseWatts: watts,
        state: true,
        priority: policy,
        motionDesc: motions[selectedAddCategory] || 'Active Circuit Connected',
        controllable: spec.controllable || false,
        controlType: spec.controlType,
        controlVal: spec.controlVal,
        controlMin: spec.controlMin,
        controlMax: spec.controlMax,
        controlStep: spec.controlStep,
        controlUnit: spec.controlUnit,
        controlLabel: spec.controlLabel
      };

      householdDevices.push(newDev);
      recalculateAllHouseholdWatts();
      if (currentDevicesView === 'devices') {
        renderAllDevicesList();
      }

      closeAddDeviceModal();
      nameInput.value = '';
      toast(`Connected ${name} (${watts}W) with live motion animation to ${room}!`);
    }

    function openRoomDetailModal(roomName) {
      currentActiveDetailRoom = roomName;
      const modal = document.getElementById('modalRoomDetail');
      const title = document.getElementById('roomDetailTitle');
      const sub = document.getElementById('roomDetailSub');
      const list = document.getElementById('roomDetailDeviceList');

      if (title) title.innerText = roomName;
      const roomDevs = householdDevices.filter(d => d.room === roomName);
      let totalW = 0;
      roomDevs.forEach(d => { if (d.state) totalW += d.watts; });

      if (sub) sub.innerText = `${roomDevs.length} Connected Appliances · ${totalW}W Active`;

      if (list) {
        if (roomDevs.length === 0) {
          list.innerHTML = `<div class="see-empty-state" style="color:var(--see-ink-muted); font-size:12px; font-weight:700;"><img class="see-logo-light-only" src="${SEE_BRAND.symbolMonoBlack}" alt="S.E.E."><img class="see-logo-dark-only" src="${SEE_BRAND.symbolMonoWhite}" alt="S.E.E."><span>No appliances added to this room yet.</span></div>`;
        } else {
          list.innerHTML = roomDevs.map(d => {
            const priorityClass = d.priority === 'essential' ? 'essential' : (d.priority === 'shed' ? 'shed' : '');
            const priorityLabel = d.priority === 'essential' ? 'Essential 24/7' : (d.priority === 'shed' ? 'Shed on Blackout' : 'Eco-Smart');
            const isOff = !d.state ? 'off' : '';
            const climateLink = (d.cat === 'climate' && d.link) ? `<button style="background:none; border:none; color:#4F6958; font-weight:800; font-size:11px; cursor:pointer;" onclick="event.stopPropagation(); closeRoomDetailModal(); navTo('climate');">Climate Dial ›</button>` : '';
            const imgSrc = APPLIANCE_IMAGES[d.imgKey] || APPLIANCE_IMAGES[d.cat] || APPLIANCE_IMAGES['utility'];
            const motionOverlay = getApplianceMotionOverlay(d.cat, d.state);

            const motionStatus = d.state ? `
              <span class="live-status-dot active-pulsing"></span>
              <span>${d.motionDesc || 'Active Circuit'}</span>
            ` : `
              <span class="live-status-dot"></span>
              <span>Standby · 0W (Dormant)</span>
            `;

            const controlStrip = getControlStripHTML(d);

            return `
              <div class="device-item-card ${isOff}" onclick="openApplianceFullScreen4K('${d.id}')">
                <div class="device-item-left" style="width:100%;">
                  <div class="appliance-visual-container">
                    <img class="appliance-product-photo" src="${imgSrc}" alt="${d.name}">
                    ${motionOverlay}
                  </div>
                  <div style="flex:1;">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start;">
                      <div>
                        <div class="device-title-text">${d.name}</div>
                        <div class="device-meta-sub">
                          <span class="device-priority-tag ${priorityClass}">${priorityLabel}</span>
                          ${climateLink}
                        </div>
                      </div>
                      <div class="device-item-right">
                        <div class="device-watt-badge" id="wattBadgeRoom-${d.id}">${d.state ? d.watts + 'W' : '0W'}</div>
                        <div class="switch-toggle ${isOff}" onclick="event.stopPropagation(); toggleDeviceState('${d.id}')">
                          <div class="switch-thumb"></div>
                        </div>
                      </div>
                    </div>

                    <div class="device-motion-status-bar">
                      ${motionStatus}
                    </div>

                    ${controlStrip}
                  </div>
                </div>
              </div>
            `;
          }).join('');
        }
      }

      if (modal) modal.classList.add('open');
    }

    function closeOnBackdrop(e, el) {
      if (e.target === el) {
        el.classList.remove('open');
      }
    }

    function closeRoomDetailModal() {
      const modal = document.getElementById('modalRoomDetail');
      if (modal) modal.classList.remove('open');
    }

    function syncClimateFromDev1() {
      const dev1 = householdDevices.find(d => d.id === 'dev-1');
      if (!dev1) return;
      isAcOn = !!dev1.state;
      currentTemp = dev1.controlVal || 24;
      const sw = document.getElementById('climateToggleSwitch');
      const lbl = document.getElementById('climateStateLabel');
      const arc = document.getElementById('climateArcRing');
      const drawEl = document.getElementById('climatePowerDraw');
      const tempText = document.getElementById('climateTempText');
      const bannerLed = document.getElementById('climateBannerLed');
      sw?.classList.toggle('off', !isAcOn);
      if (lbl) { lbl.innerText = isAcOn ? 'ON' : 'OFF'; lbl.style.color = isAcOn ? '#C6D568' : '#6e7a72'; }
      if (arc) {
        arc.style.stroke = isAcOn ? '#C6D568' : '#25352a';
        const pct = (currentTemp - 16) / 14;
        arc.setAttribute('stroke-dashoffset', String(477 - (pct * 310)));
      }
      if (tempText) tempText.innerText = currentTemp + '°C';
      if (drawEl) drawEl.innerText = (isAcOn ? dev1.watts : 0) + ' W';
      if (bannerLed) {
        bannerLed.innerText = isAcOn ? (currentTemp + '°C') : 'OFF';
        bannerLed.style.color = isAcOn ? '#C6D568' : '#7b8a80';
      }
    }

    // Master Household Appliance Toggle Switch
    function toggleMasterSwitch(el) {
      const anyActive = householdDevices.some(d => d.state);
      const nextState = !anyActive;
      householdDevices.forEach(d => {
        d.state = nextState;
        if (nextState && (!d.watts || d.watts <= 0)) {
          d.watts = calculateDeviceWattage(d) || d.baseWatts || 100;
        }
      });
      syncClimateFromDev1();
      recalculateAllHouseholdWatts();
      if (currentDevicesView === 'devices') renderAllDevicesList();
      toast(nextState ? 'All home circuits restored ON' : 'All home circuits powered OFF (0W)');
    }

    function toggleRoom(el, name) {
      const roomDevs = householdDevices.filter(d => d.room === name);
      if (roomDevs.length === 0) return;

      const roomHasActive = roomDevs.some(d => d.state);
      const nextState = !roomHasActive;
      let totalRoomWatts = 0;

      roomDevs.forEach(d => {
        d.state = nextState;
        if (nextState) {
          d.watts = calculateDeviceWattage(d) || d.baseWatts || d.watts;
          totalRoomWatts += d.watts;
        }
      });

      syncClimateFromDev1();
      recalculateAllHouseholdWatts();
      if (currentDevicesView === 'devices') renderAllDevicesList();
      toast(nextState
        ? `${name}: ${roomDevs.length} circuits ON (${totalRoomWatts.toLocaleString()}W)`
        : `${name}: Powered OFF (0W)`
      );
    }

    function applyDeviceScene(scene, el) {
      document.querySelectorAll('#zoneScenesRow .zone-scene-btn').forEach(b => {
        b.classList.toggle('active', b === el || b.dataset.scene === scene);
      });

      if (scene === 'inverter_save') {
        householdDevices.forEach(d => {
          d.state = d.priority !== 'shed';
          if (d.cat === 'climate' && d.state) {
            d.controlVal = 26;
            d.watts = calculateDeviceWattage(d);
            d.motionDesc = 'Active Breeze Louvers · 26°C Eco';
          }
        });
        toast('Inverter Save: Shed heavy draw & ACs set to 26°C Eco');
      } else if (scene === 'away') {
        householdDevices.forEach(d => {
          d.state = d.priority === 'essential';
          if (d.state && (!d.watts || d.watts <= 0)) {
            d.watts = calculateDeviceWattage(d) || d.baseWatts;
          }
        });
        toast('Away Mode: Only Essential 24/7 circuits active');
      } else {
        householdDevices.forEach(d => {
          if (d.priority !== 'shed' || d.id === 'dev-9') {
            d.state = true;
            if (d.id === 'dev-1') {
              d.controlVal = 24;
              d.watts = calculateDeviceWattage(d);
              d.motionDesc = 'Active Breeze Louvers · 24°C Inverter';
            }
          } else {
            d.state = false;
          }
        });
        toast('Home Comfort: Standard residential profile restored');
      }

      syncClimateFromDev1();
      recalculateAllHouseholdWatts();
      if (currentDevicesView === 'devices') renderAllDevicesList();
    }

    // Grid Outage Scenario
    function simulateOutage(stayInPlace) {
      isBlackout = !isBlackout;

      if (isBlackout) {
        bandASupplyHours = Math.max(12.0, parseFloat((bandASupplyHours - 0.4).toFixed(1)));
        if (typeof recordActivityEvent === 'function') {
          recordActivityEvent('warn', `${linkedDisCoCode || 'IKEDC'} Grid Outage`, powerSetup.hasBattery ? `Switched seamlessly to LFP backup (${houseLoadKw.toFixed(1)} kW).` : (powerSetup.hasGenerator ? `ATS Generator engaged (${houseLoadKw.toFixed(1)} kW).` : 'Feeder offline — no backup storage.'));
        }
        if (powerSetup.hasBattery) {
          toast(`Grid Outage! ${powerSetup.hasSolar ? 'Solar & LFP' : 'LFP Inverter'} supplying ${houseLoadKw.toFixed(1)} kW.`);
        } else if (powerSetup.hasGenerator) {
          toast(`Grid Outage! ATS Generator supplying ${houseLoadKw.toFixed(1)} kW.`);
        } else {
          toast('Grid Outage! Utility feeder offline (no backup storage installed).');
        }
      } else {
        if (typeof recordActivityEvent === 'function') {
          recordActivityEvent('ok', `${linkedDisCoCode || 'IKEDC'} Grid Restored`, `Utility feeder back to nominal 231V · 50.0 Hz.`);
        }
        toast(`Grid Band ${getBandFromRate(currentTariffRate)} power restored to nominal (230V, 50Hz).`);
      }
      updateFlowTelemetrySummary();
      if (typeof renderInsightsDashboard === 'function') renderInsightsDashboard();
      if (typeof syncHomeDashboard === 'function') syncHomeDashboard();
      if (typeof saveAppState === 'function') saveAppState();
      if (!stayInPlace) navTo('flow');
    }

    // Solar Peak Surge
    function simulateSolarSurge(stayInPlace) {
      if (!powerSetup.hasSolar) {
        toast('Solar PV is not enabled in your current power profile.');
        return;
      }
      isSurge = !isSurge;

      if (isSurge) {
        toast('Solar Surge: 3.4 kW peak generation charging battery!');
      } else {
        toast('Solar returned to nominal conditions (1.2 kW).');
      }
      updateFlowTelemetrySummary();
      if (typeof renderInsightsDashboard === 'function') renderInsightsDashboard();
      if (typeof syncHomeDashboard === 'function') syncHomeDashboard();
      if (typeof saveAppState === 'function') saveAppState();
      if (!stayInPlace) navTo('flow');
    }

    // ==============================================================
    // STS PREPAID ELECTRICITY VENDING, CHECKOUT & HISTORY ENGINE
    // ==============================================================
    let vendingMode = 'ngn'; // 'ngn' or 'kwh'
    let vendingPayMethod = 'transfer'; // 'transfer', 'card', 'ussd', 'wallet'
    let walletBalanceNgn = 84500;
    let homeReserveKwh = 2.8;
    let homeGaugeReservePct = 72;
    let latestVendingTxId = null;

    let vendingActiveMeter = {
      discoCode: 'IKEDC',
      discoName: 'Ikeja Electric',
      meterNo: '0142 8920 412',
      holder: 'Ada Okafor',
      arrearsNgn: 0,
      band: 'Band A'
    };

    const DISCO_NAME_MAP = {
      IKEDC: 'Ikeja Electric',
      EKEDC: 'Eko Electric',
      AEDC: 'Abuja Electric',
      IBEDC: 'Ibadan Electric',
      EEDC: 'Enugu Electric',
      PHED: 'Port Harcourt Electric',
      KEDCO: 'Kano Electric',
      BEDC: 'Benin Electric',
      KAEDCO: 'Kaduna Electric',
      JED: 'Jos Electric',
      JEDC: 'Jos Electric',
      YEDC: 'Yola Electric'
    };

    let vendingTransactions = [
      {
        id: 'SEE-88412',
        dateLabel: '18 Nov · 14:22',
        discoCode: 'IKEDC',
        meterNo: '0142 8920 412',
        amountNgn: 25000,
        feeNgn: 100,
        kwh: 111.0,
        method: 'Bank Transfer',
        token: '4819 2048 9182 0491 3382',
        applied: true
      },
      {
        id: 'SEE-87904',
        dateLabel: '03 Nov · 09:05',
        discoCode: 'IKEDC',
        meterNo: '0142 8920 412',
        amountNgn: 10000,
        feeNgn: 0,
        kwh: 44.4,
        method: 'S.E.E. Wallet',
        token: '9104 7721 6389 1024 5518',
        applied: true
      }
    ];

    function syncVendingMeterFromProfile(prof) {
      if (!prof) return;
      vendingActiveMeter = {
        discoCode: prof.disco.code,
        discoName: prof.disco.name,
        meterNo: prof.meterFormatted,
        holder: prof.fullName,
        arrearsNgn: 0,
        band: vendingActiveMeter.band || 'Band A'
      };
      const sel = document.getElementById('vendingDiscoSelect');
      if (sel) sel.value = prof.disco.code;
      renderVendingDashboard();
    }

    function toggleVendingMeterDrawer() {
      const drawer = document.getElementById('vendingMeterDrawer');
      if (!drawer) return;
      drawer.classList.toggle('open');
      if (drawer.classList.contains('open')) {
        const input = document.getElementById('vendingCustomMeterInput');
        if (input) input.value = vendingActiveMeter.meterNo;
      }
    }

    function formatMeterNumberGroups(digits) {
      return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
    }

    async function verifyCustomVendingMeter() {
      const sel = document.getElementById('vendingDiscoSelect');
      const input = document.getElementById('vendingCustomMeterInput');
      if (!input) return;
      const digits = input.value.replace(/\D/g, '');
      if (digits.length < 11 || digits.length > 13) {
        toast('Enter a valid 11 to 13-digit prepaid meter number');
        return;
      }
      const code = (sel && sel.value) || 'IKEDC';
      const formatted = formatMeterNumberGroups(digits);
      const meterType = typeof isPostpaidMeter === 'function' && isPostpaidMeter() ? 'postpaid' : 'prepaid';

      if (typeof window.__seeVerifyMeterLive === 'function') {
        try {
          toast(`Verifying ${formatted} with ${code}…`);
          const live = await window.__seeVerifyMeterLive({ discoCode: code, meterNumber: digits, meterType });
          if (live && !live.simulated) {
            vendingActiveMeter = {
              discoCode: code,
              discoName: live.discoName || DISCO_NAME_MAP[code] || code,
              meterNo: live.meterNumber || formatted,
              holder: live.customerName || 'Verified Customer',
              arrearsNgn: Number(live.arrearsNgn || 0),
              band: live.band ? `Band ${live.band}` : (vendingActiveMeter.band || 'Band A'),
              liveVerified: true,
              provider: live.provider
            };
            document.getElementById('vendingMeterDrawer')?.classList.remove('open');
            renderVendingMeterBanner();
            toast(`LIVE Verified: ${vendingActiveMeter.holder} (${code}) ✓`);
            return;
          }
        } catch (err) {
          if (window.__seeVendingConfig?.vtpassLive) {
            toast(err.message || `Could not verify ${formatted} on ${code}`);
            return;
          }
        }
      }

      const prof = typeof hashMeterToProfile === 'function' ? hashMeterToProfile(digits, code) : null;
      vendingActiveMeter = {
        discoCode: code,
        discoName: DISCO_NAME_MAP[code] || code,
        meterNo: formatted,
        holder: prof ? prof.fullName : 'Verified Customer',
        arrearsNgn: 0,
        band: vendingActiveMeter.band || 'Band A'
      };
      document.getElementById('vendingMeterDrawer')?.classList.remove('open');
      renderVendingMeterBanner();
      toast(`Verified ${formatted} (${vendingActiveMeter.holder}) · ${code}`);
    }

    function restorePrimaryVendingMeter() {
      const primaryMeter = typeof linkedMeterNumber !== 'undefined' && linkedMeterNumber ? linkedMeterNumber : '0142 8920 412';
      const primaryHolder = (typeof activeGeneratedProfile !== 'undefined' && activeGeneratedProfile) ? activeGeneratedProfile.fullName : 'Ada Okafor';
      const primaryCode = typeof linkedDisCoCode !== 'undefined' && linkedDisCoCode ? linkedDisCoCode : 'IKEDC';
      vendingActiveMeter = {
        discoCode: primaryCode,
        discoName: DISCO_NAME_MAP[primaryCode] || 'Ikeja Electric',
        meterNo: primaryMeter,
        holder: primaryHolder,
        arrearsNgn: 0,
        band: vendingActiveMeter.band || 'Band A'
      };
      document.getElementById('vendingMeterDrawer')?.classList.remove('open');
      renderVendingMeterBanner();
      toast(`Switched to primary meter ${primaryMeter}`);
    }

    function selectPresetGuestMeter() {
      vendingActiveMeter = {
        discoCode: 'EKEDC',
        discoName: 'Eko Electric',
        meterNo: '5419 0284 711',
        holder: 'Chinedu Eze (Guest Flat)',
        arrearsNgn: 0,
        band: vendingActiveMeter.band || 'Band A'
      };
      document.getElementById('vendingMeterDrawer')?.classList.remove('open');
      renderVendingMeterBanner();
      toast('Verified Guest Flat meter (EKEDC)');
    }

    function renderVendingMeterBanner(bandOverride) {
      if (bandOverride) {
        vendingActiveMeter.band = 'Band ' + bandOverride;
      } else {
        vendingActiveMeter.band = 'Band ' + getBandFromRate(currentTariffRate);
      }
      const nameEl = document.getElementById('vendingDisCoName');
      const metaEl = document.getElementById('vendingMeterMeta');
      const holderEl = document.getElementById('vendingAccountHolder');
      const titleEl = document.getElementById('vendingScreenTitle');
      const typePillEl = document.getElementById('vendingTypePill');
      const postpaid = typeof isPostpaidMeter === 'function' && isPostpaidMeter();
      if (titleEl) titleEl.innerText = postpaid ? 'Pay Electricity Bill' : 'Buy Electricity Units';
      if (typePillEl) typePillEl.innerText = postpaid ? 'Postpaid' : 'Prepaid STS';
      if (nameEl) nameEl.innerText = `${vendingActiveMeter.discoName} (${vendingActiveMeter.discoCode})`;
      if (metaEl) metaEl.innerText = `${vendingActiveMeter.band} · ₦${currentTariffRate.toFixed(2)}/kWh · Meter ${vendingActiveMeter.meterNo}`;
      if (holderEl) {
        const safeHolder = escapeInsightsHtml(vendingActiveMeter.holder);
        holderEl.innerHTML = `
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
          <span>${safeHolder} · ${postpaid ? 'Postpaid Account' : 'Prepaid STS'} · ₦${vendingActiveMeter.arrearsNgn.toFixed(2)} Debt</span>
        `;
      }
    }

    function computeVendingQuote() {
      const inputEl = document.getElementById('vendingCustomInput');
      const rawVal = inputEl ? parseFloat(inputEl.value) : selectedAmount;
      const numVal = isNaN(rawVal) || rawVal < 0 ? 0 : rawVal;

      let energyPurchaseNgn = 0;
      let baseNgn = 0;
      let vatNgn = 0;
      let kwhCredited = 0;

      if (vendingMode === 'ngn') {
        energyPurchaseNgn = numVal;
        baseNgn = energyPurchaseNgn / 1.075;
        vatNgn = energyPurchaseNgn - baseNgn;
        kwhCredited = currentTariffRate > 0 ? (baseNgn / currentTariffRate) : 0;
      } else {
        kwhCredited = numVal;
        baseNgn = kwhCredited * currentTariffRate;
        vatNgn = baseNgn * 0.075;
        energyPurchaseNgn = baseNgn + vatNgn;
      }

      const feeNgn = vendingPayMethod === 'wallet' ? 0 : 100;
      const arrearsNgn = vendingActiveMeter.arrearsNgn || 0;
      const totalPayableNgn = energyPurchaseNgn > 0 ? (energyPurchaseNgn + feeNgn) : 0;
      const amountInBounds = energyPurchaseNgn >= 500 && energyPurchaseNgn <= 500000;
      const walletInsufficient = vendingPayMethod === 'wallet' && totalPayableNgn > walletBalanceNgn;
      const isValid = amountInBounds && !walletInsufficient;

      return {
        rawVal: numVal,
        energyPurchaseNgn,
        baseNgn,
        vatNgn,
        feeNgn,
        arrearsNgn,
        kwhCredited,
        totalPayableNgn,
        amountInBounds,
        walletInsufficient,
        isValid
      };
    }

    function setVendingMode(mode, el) {
      const prevQuote = computeVendingQuote();
      vendingMode = mode === 'kwh' ? 'kwh' : 'ngn';
      document.getElementById('vendingModeNgn')?.classList.toggle('active', vendingMode === 'ngn');
      document.getElementById('vendingModeKwh')?.classList.toggle('active', vendingMode === 'kwh');

      const prefixEl = document.getElementById('vendingInputPrefix');
      const inputEl = document.getElementById('vendingCustomInput');
      if (vendingMode === 'ngn') {
        if (prefixEl) prefixEl.innerText = '₦';
        if (inputEl) {
          inputEl.min = '500';
          inputEl.max = '500000';
          inputEl.step = '100';
          inputEl.value = Math.max(500, Math.round(prevQuote.energyPurchaseNgn || 25000));
        }
      } else {
        if (prefixEl) prefixEl.innerText = 'kWh';
        if (inputEl) {
          inputEl.min = '2.5';
          inputEl.max = '2500';
          inputEl.step = '5';
          inputEl.value = Math.max(2.5, parseFloat((prevQuote.kwhCredited || 111.0).toFixed(1)));
        }
      }
      renderVendingCalculator();
    }

    function onVendingCustomInput(val) {
      renderVendingCalculator();
    }

    function selectRechargeTier(value, _unusedKwh, el) {
      const inputEl = document.getElementById('vendingCustomInput');
      if (inputEl) inputEl.value = value;
      renderVendingCalculator();
    }

    function setVendingPayMethod(method, el) {
      vendingPayMethod = method || 'transfer';
      document.querySelectorAll('#vendingPayMethods .vending-pay-opt').forEach(b => {
        b.classList.toggle('active', b === el || b.dataset.method === vendingPayMethod);
      });
      renderVendingCalculator();
    }

    function renderVendingPresets(quote) {
      const grid = document.getElementById('vendingChipsGrid');
      if (!grid) return;

      if (vendingMode === 'ngn') {
        const ngnPresets = [
          { val: 5000, tag: '' },
          { val: 10000, tag: '' },
          { val: 25000, tag: ' (Popular)' },
          { val: 50000, tag: '' }
        ];
        grid.innerHTML = ngnPresets.map(p => {
          const estKwh = ((p.val / 1.075) / currentTariffRate).toFixed(1);
          const isAct = Math.round(quote.energyPurchaseNgn) === p.val;
          return `
            <button type="button" class="vending-chip ${isAct ? 'active' : ''}" onclick="selectRechargeTier(${p.val}, ${estKwh}, this)">
              <div class="vending-chip-amt">₦${p.val.toLocaleString()}</div>
              <div class="vending-chip-kwh">+${estKwh} kWh${p.tag}</div>
            </button>
          `;
        }).join('');
      } else {
        const kwhPresets = [
          { val: 25, tag: '' },
          { val: 50, tag: '' },
          { val: 100, tag: ' (Popular)' },
          { val: 250, tag: '' }
        ];
        grid.innerHTML = kwhPresets.map(p => {
          const estNgn = Math.round(p.val * currentTariffRate * 1.075);
          const isAct = Math.abs(quote.kwhCredited - p.val) < 0.05;
          return `
            <button type="button" class="vending-chip ${isAct ? 'active' : ''}" onclick="selectRechargeTier(${p.val}, ${p.val}, this)">
              <div class="vending-chip-amt">${p.val} kWh</div>
              <div class="vending-chip-kwh">₦${estNgn.toLocaleString()}${p.tag}</div>
            </button>
          `;
        }).join('');
      }
    }

    function renderVendingMethodDetail(quote) {
      const box = document.getElementById('vendingMethodDetail');
      const walletLbl = document.getElementById('vendingWalletBalLbl');
      if (walletLbl) walletLbl.innerText = `₦${walletBalanceNgn.toLocaleString()} · ₦0 Fee`;
      if (!box) return;

      const amtInt = Math.max(0, Math.round(quote.totalPayableNgn));
      const shortMeter = vendingActiveMeter.meterNo.replace(/\s+/g, '').slice(0, 6);
      if (vendingPayMethod === 'transfer') {
        box.innerHTML = `<strong>Virtual NIP Account:</strong> Wema Bank · <span style="font-family:'JetBrains Mono',monospace; font-weight:800;">8024 9103 44</span> (S.E.E. Energy · Auto-verifies transfer of ₦${amtInt.toLocaleString()})`;
      } else if (vendingPayMethod === 'card') {
        box.innerHTML = `<strong>Card Rail:</strong> Verve Debit <span style="font-family:'JetBrains Mono',monospace; font-weight:800;">•••• 4821</span> · Secured by Paystack SafeToken (Exp 08/28)`;
      } else if (vendingPayMethod === 'ussd') {
        box.innerHTML = `<strong>Instant Bank USSD:</strong> Dial <span style="font-family:'JetBrains Mono',monospace; font-weight:800;">*737*50*${amtInt}*${shortMeter}#</span> (GTB / Zenith / Access Bank)`;
      } else {
        const rem = walletBalanceNgn - amtInt;
        box.innerHTML = rem >= 0
          ? `<strong>S.E.E. Wallet:</strong> Instant zero-fee settlement · Balance after vend: <strong>₦${rem.toLocaleString()}</strong>`
          : `<strong style="color:#995730;">Insufficient Wallet Balance:</strong> ₦${walletBalanceNgn.toLocaleString()} available vs ₦${amtInt.toLocaleString()} required.`;
      }
    }

    function renderVendingForecast(kwhCredited) {
      const el = document.getElementById('vendingForecastText');
      if (!el) return;
      let dailyGridKwh = 9.4;
      let liveKw = typeof houseLoadKw === 'number' ? houseLoadKw : 3.4;
      if (typeof getInsightsMetrics === 'function') {
        const m = getInsightsMetrics();
        dailyGridKwh = m.days > 0 ? Math.max(0.8, m.periodGridKwh / m.days) : 9.4;
        liveKw = m.liveKw;
      }
      if (kwhCredited <= 0) {
        el.innerText = 'Enter a purchase amount above ₦500 to preview runtime.';
        return;
      }
      const estDays = kwhCredited / Math.max(1.2, dailyGridKwh);
      const daysFmt = estDays >= 2 ? `~${estDays.toFixed(1)} days` : `~${Math.max(1, Math.round(estDays * 24))} hours`;
      const sourceCtx = (typeof powerSetup !== 'undefined' && powerSetup.hasSolar)
        ? `${dailyGridKwh.toFixed(1)} kWh/day net of solar`
        : `${dailyGridKwh.toFixed(1)} kWh/day Band ${getBandFromRate(currentTariffRate)} grid draw`;
      el.innerText = `Forecast: ${daysFmt} of grid supply at current ${liveKw.toFixed(1)} kW draw (${sourceCtx}).`;
    }

    function formatCurrencyNgn(val) {
      return '₦' + Number(val || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function renderVendingCalculator() {
      const q = computeVendingQuote();
      selectedAmount = Math.round(q.energyPurchaseNgn);
      selectedKwh = parseFloat(q.kwhCredited.toFixed(1));

      const equivEl = document.getElementById('vendingEquivPill');
      const boxEl = document.getElementById('vendingAmountBox');
      const msgEl = document.getElementById('vendingValidationMsg');
      const baseEl = document.getElementById('vendingBaseReceipt');
      const vatEl = document.getElementById('vendingVatReceipt');
      const feeEl = document.getElementById('vendingFeeReceipt');
      const arrEl = document.getElementById('vendingArrearsReceipt');
      const unitsEl = document.getElementById('vendingUnitsReceipt');
      const totEl = document.getElementById('vendingTotalReceipt');
      const payBtn = document.getElementById('vendingPayBtn');

      if (equivEl) {
        equivEl.innerText = vendingMode === 'ngn'
          ? `≈ ${q.kwhCredited.toFixed(1)} kWh`
          : `= ₦${Math.round(q.energyPurchaseNgn).toLocaleString()}`;
      }
      if (boxEl) boxEl.classList.toggle('invalid', !q.isValid);
      if (msgEl) {
        if (!q.amountInBounds) {
          msgEl.classList.add('error');
          msgEl.innerText = 'Enter between ₦500 and ₦500,000 worth of electricity units.';
        } else if (q.walletInsufficient) {
          msgEl.classList.add('error');
          msgEl.innerText = 'Insufficient S.E.E. Wallet funds. Select Transfer, Card, or lower amount.';
        } else {
          msgEl.classList.remove('error');
          msgEl.innerText = `Min ₦500 · Max ₦500,000 · Rate ₦${currentTariffRate.toFixed(2)}/kWh`;
        }
      }

      if (baseEl) baseEl.innerText = formatCurrencyNgn(q.baseNgn);
      if (vatEl) vatEl.innerText = formatCurrencyNgn(q.vatNgn);
      if (feeEl) feeEl.innerText = formatCurrencyNgn(q.feeNgn) + (q.feeNgn === 0 ? ' (Free)' : '');
      if (arrEl) arrEl.innerText = formatCurrencyNgn(q.arrearsNgn);
      if (unitsEl) unitsEl.innerText = q.kwhCredited.toFixed(1) + ' kWh';
      if (totEl) totEl.innerText = formatCurrencyNgn(q.totalPayableNgn);

      if (payBtn) {
        const postpaid = typeof isPostpaidMeter === 'function' && isPostpaidMeter();
        payBtn.disabled = !q.isValid;
        payBtn.innerText = q.isValid
          ? (postpaid ? `Pay ${formatCurrencyNgn(q.totalPayableNgn)} Bill →` : `Pay ${formatCurrencyNgn(q.totalPayableNgn)} & Vend Token →`)
          : 'Enter Valid Purchase Amount';
      }

      renderVendingPresets(q);
      renderVendingMethodDetail(q);
      renderVendingForecast(q.kwhCredited);
    }

    function renderVendingHistory() {
      const listEl = document.getElementById('vendingHistoryList');
      const countEl = document.getElementById('vendingHistoryCount');
      if (countEl) countEl.innerText = `${vendingTransactions.length} Receipts`;
      if (!listEl) return;

      listEl.innerHTML = vendingTransactions.map(tx => {
        const safeMeter = escapeInsightsHtml(tx.meterNo);
        const safeDisco = escapeInsightsHtml(tx.discoCode);
        const safeMethod = escapeInsightsHtml(tx.method);
        const safeToken = escapeInsightsHtml(tx.token);
        const safeDate = escapeInsightsHtml(tx.dateLabel);
        return `
          <div class="vending-history-card">
            <div class="vending-history-top">
              <div>
                <div style="font-size:13px; font-weight:800; color:#17231F;">₦${tx.amountNgn.toLocaleString()} · +${tx.kwh.toFixed(1)} kWh</div>
                <div style="font-size:12px; font-weight:600; color:#55625a; margin-top:1px;">${safeDate} · ${safeDisco} ${safeMeter} · ${safeMethod}</div>
              </div>
              <span class="vending-history-status ${tx.applied ? '' : 'pending'}">${tx.applied ? 'Applied' : 'Ready to Load'}</span>
            </div>
            <div class="vending-history-token-row">
              <span>${safeToken}</span>
              <span style="font-family:'Plus Jakarta Sans',sans-serif; font-size:11px; color:#55625a;">${tx.id}</span>
            </div>
            <div class="vending-history-actions">
              <button type="button" class="vending-history-btn" onclick="copyHistoryToken('${tx.id}')">Copy Token</button>
              <button type="button" class="vending-history-btn" onclick="copyHistoryRef('${tx.id}')">Copy Ref ID</button>
              <button type="button" class="vending-history-btn" onclick="rebuyTransaction('${tx.id}')">Buy Again (₦${tx.amountNgn.toLocaleString()})</button>
            </div>
          </div>
        `;
      }).join('');
    }

    function renderVendingDashboard(bandOverride) {
      renderVendingMeterBanner(bandOverride);
      renderVendingCalculator();
      renderVendingHistory();
    }

    function executeSTSPayment() {
      const q = computeVendingQuote();
      if (!q.isValid) {
        toast(!q.amountInBounds ? 'Amount must be between ₦500 and ₦500,000' : 'Insufficient S.E.E. Wallet balance');
        return;
      }

      const p1 = Math.floor(1000 + Math.random() * 9000);
      const p2 = Math.floor(1000 + Math.random() * 9000);
      const p3 = Math.floor(1000 + Math.random() * 9000);
      const p4 = Math.floor(1000 + Math.random() * 9000);
      const p5 = Math.floor(1000 + Math.random() * 9000);
      const token = `${p1} ${p2} ${p3} ${p4} ${p5}`;
      const txId = 'SEE-' + Math.floor(10000 + Math.random() * 89999);
      const methodNames = { transfer: 'Bank Transfer', card: 'Debit Card', ussd: 'Bank USSD', wallet: 'S.E.E. Wallet' };
      const methodLabel = methodNames[vendingPayMethod] || 'Bank Transfer';

      if (vendingPayMethod === 'wallet') {
        walletBalanceNgn = Math.max(0, Math.round(walletBalanceNgn - q.totalPayableNgn));
      }

      selectedAmount = Math.round(q.energyPurchaseNgn);
      selectedKwh = parseFloat(q.kwhCredited.toFixed(1));
      latestVendingTxId = txId;

      vendingTransactions.unshift({
        id: txId,
        dateLabel: 'Just now',
        discoCode: vendingActiveMeter.discoCode,
        meterNo: vendingActiveMeter.meterNo,
        amountNgn: selectedAmount,
        feeNgn: q.feeNgn,
        kwh: selectedKwh,
        method: methodLabel,
        token: token,
        applied: false
      });

      const subEl = document.getElementById('vaultSubHeader');
      const tokEl = document.getElementById('vaultTokenNumber');
      const metaEl = document.getElementById('vaultMetaSummary');
      const applyEl = document.getElementById('vaultApplyUnitsText');
      if (subEl) subEl.innerText = `Enter this 20-digit token into ${vendingActiveMeter.discoCode} Meter ${vendingActiveMeter.meterNo}:`;
      if (tokEl) tokEl.innerText = token;
      if (metaEl) metaEl.innerText = `Paid ${formatCurrencyNgn(q.totalPayableNgn)} via ${methodLabel} · Ref ${txId}`;
      if (applyEl) applyEl.innerText = `Apply to Meter (+${selectedKwh.toFixed(1)} kWh)`;

      renderVendingCalculator();
      renderVendingHistory();
      document.getElementById('stsVaultModal')?.classList.add('active');
      if (typeof animateStsVaultReveal === 'function') animateStsVaultReveal(token);
    }

    function closeStsVaultModal() {
      document.getElementById('stsVaultModal')?.classList.remove('active');
    }

    function copyTokenToClipboard() {
      const token = (document.getElementById('vaultTokenNumber')?.dataset?.fullToken || document.getElementById('vaultTokenNumber')?.innerText || '').trim();
      navigator.clipboard?.writeText(token);
      const copyBtn = document.getElementById('vaultCopyTokenBtn');
      const copyLbl = document.getElementById('vaultCopyBtnLabel');
      if (copyBtn && copyLbl) {
        copyBtn.classList.add('copy-confirmed');
        copyLbl.innerText = 'Copied ✓';
        clearTimeout(copyBtn._copyTimer);
        copyBtn._copyTimer = setTimeout(() => {
          copyBtn.classList.remove('copy-confirmed');
          copyLbl.innerText = 'Copy Token';
        }, 1800);
      }
      toast('Copied token to clipboard: ' + token);
    }

    function shareStsReceipt() {
      const token = document.getElementById('vaultTokenNumber')?.innerText || '';
      const contact = document.getElementById('vendingContactInput')?.value?.trim() || 'your contact';
      const summary = `S.E.E. STS Receipt · ${vendingActiveMeter.discoCode} ${vendingActiveMeter.meterNo} · +${selectedKwh.toFixed(1)} kWh · Token: ${token}`;
      navigator.clipboard?.writeText(summary);
      toast(`Receipt copied & queued for ${contact}`);
    }

    function copyHistoryToken(txId) {
      const tx = vendingTransactions.find(t => t.id === txId);
      if (!tx) return;
      navigator.clipboard?.writeText(tx.token);
      toast(`Copied ${tx.id} token: ${tx.token}`);
    }

    function copyHistoryRef(txId) {
      const tx = vendingTransactions.find(t => t.id === txId);
      if (!tx) return;
      navigator.clipboard?.writeText(tx.id);
      toast(`Copied Request ID: ${tx.id}`);
    }

    window.__seeGetVendingContext = function () {
      const q = computeVendingQuote();
      return {
        isValid: q.isValid,
        amountNgn: Math.round(q.energyPurchaseNgn || selectedAmount || 0),
        totalPayableNgn: Math.round(q.totalPayableNgn || q.energyPurchaseNgn || 0),
        discoCode: vendingActiveMeter.discoCode,
        discoName: vendingActiveMeter.discoName,
        meterNumber: vendingActiveMeter.meterNo,
        meterType: typeof isPostpaidMeter === 'function' && isPostpaidMeter() ? 'postpaid' : 'prepaid'
      };
    };

    window.__seeRecordLiveVendReceipt = function (rcp, methodLabel) {
      if (!rcp) return;
      const amt = Math.round(Number(rcp.amountNgn || selectedAmount || 0));
      const kwh = Number(rcp.kwhCredited || selectedKwh || 0);
      selectedAmount = amt;
      selectedKwh = parseFloat(kwh.toFixed(1));
      latestVendingTxId = rcp.txId;

      vendingTransactions.unshift({
        id: rcp.txId,
        dateLabel: 'Just now',
        discoCode: rcp.discoCode || vendingActiveMeter.discoCode,
        meterNo: rcp.meterNumber || vendingActiveMeter.meterNo,
        amountNgn: amt,
        feeNgn: 0,
        kwh: selectedKwh,
        method: methodLabel || rcp.provider || 'Paystack Live',
        token: rcp.token || 'TOKEN-ISSUED',
        applied: false
      });

      const subEl = document.getElementById('vaultSubHeader');
      const tokEl = document.getElementById('vaultTokenNumber');
      const metaEl = document.getElementById('vaultMetaSummary');
      const applyEl = document.getElementById('vaultApplyUnitsText');
      if (subEl) subEl.innerText = `Enter this 20-digit token into ${rcp.discoCode || vendingActiveMeter.discoCode} Meter ${rcp.meterNumber || vendingActiveMeter.meterNo}:`;
      if (tokEl) {
        tokEl.dataset.fullToken = rcp.token || '';
        tokEl.innerText = rcp.token || '';
      }
      if (metaEl) metaEl.innerText = `Paid ₦${amt.toLocaleString()} · ${rcp.provider || 'VTPass'} · Request ID: ${rcp.txId}`;
      if (applyEl) applyEl.innerText = `Apply to Meter (+${selectedKwh.toFixed(1)} kWh)`;

      renderVendingCalculator();
      renderVendingHistory();
      if (typeof saveAppState === 'function') saveAppState();
      document.getElementById('stsVaultModal')?.classList.add('active');
      if (typeof animateStsVaultReveal === 'function') animateStsVaultReveal(rcp.token || '');
    };

    function rebuyTransaction(txId) {
      const tx = vendingTransactions.find(t => t.id === txId);
      if (!tx) return;
      setVendingMode('ngn');
      const inputEl = document.getElementById('vendingCustomInput');
      if (inputEl) inputEl.value = tx.amountNgn;
      renderVendingCalculator();
      toast(`Loaded ₦${tx.amountNgn.toLocaleString()} repeat purchase`);
    }

    function creditTokenToLiveApp() {
      document.getElementById('stsVaultModal')?.classList.remove('active');
      currentMeterBal += selectedAmount;
      const curProp = linkedProperties.find(p => p.id === activePropertyId);
      if (curProp) curProp.balance = currentMeterBal;
      updateTokenBalanceDisplays();
      if (typeof syncHomeDashboard === 'function') syncHomeDashboard();

      if (latestVendingTxId) {
        const tx = vendingTransactions.find(t => t.id === latestVendingTxId);
        if (tx) tx.applied = true;
        renderVendingHistory();
      }
      if (typeof saveAppState === 'function') saveAppState();

      toast(`Success! +${selectedKwh.toFixed(1)} kWh credited to meter!`);
      navTo('home');
    }

    // ==============================================================
    // REAL-TIME ANALYTICS & ALL-APPLIANCE INSIGHTS ENGINE
    // ==============================================================
    let currentInsightsPeriod = 'week';
    let currentInsightsDevFilter = 'all';
    let selectedInsightsPointIdx = null;
    let currentInsightsSmartAction = { type: 'flow', deviceId: null };

    const APPLIANCE_DUTY_HOURS = {
      climate: 6.5,
      heating: 2.2,
      fridge: 10.0,
      freezer: 10.0,
      tv: 4.5,
      soundbar: 4.0,
      wifi: 24.0,
      lighting: 10.0,
      pump: 1.5,
      ev: 2.5
    };

    function escapeInsightsHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function getApplianceIconSvg(cat) {
      const icons = {
        climate: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="4" width="20" height="9" rx="2"/><line x1="6" y1="9" x2="18" y2="9"/><path d="M7 16c1 1.5 2 1.5 3 0s2-1.5 3 0"/></svg>',
        heating: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="3" width="14" height="18" rx="3"/><path d="M12 8c-1.5 1.8-1.5 3.2 0 4.5 1.5 1.2 1.5 2.5 0 3.5"/></svg>',
        fridge: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="2" width="14" height="20" rx="2.5"/><line x1="5" y1="10" x2="19" y2="10"/><line x1="8" y1="5" x2="8" y2="8"/><line x1="8" y1="13" x2="8" y2="17"/></svg>',
        freezer: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="6" width="18" height="14" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="12" y1="12" x2="12" y2="18"/><line x1="9" y1="15" x2="15" y2="15"/></svg>',
        tv: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="4" width="20" height="13" rx="2"/><line x1="8" y1="20" x2="16" y2="20"/><line x1="12" y1="17" x2="12" y2="20"/></svg>',
        soundbar: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="8" width="20" height="8" rx="2"/><circle cx="7" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="17" cy="12" r="1.5"/></svg>',
        wifi: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="19.5" r="1"/></svg>',
        lighting: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.7.5 1 1.2 1 2.3h6c0-1.1.3-1.8 1-2.3A7 7 0 0 0 12 2z"/></svg>',
        pump: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="7"/><path d="M12 5v14M5 12h14"/><path d="M3 7h4M17 17h4"/></svg>',
        ev: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="3" width="12" height="18" rx="2"/><path d="M10 8l-2 4h4l-2 4"/><path d="M16 9h3a2 2 0 0 1 2 2v6"/></svg>'
      };
      return icons[cat] || '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2L3 14h8l-1 8 10-12h-8l1-8z"/></svg>';
    }

    function getInsightsMetrics() {
      const devices = typeof householdDevices !== 'undefined' ? householdDevices : [];
      const days = currentInsightsPeriod === 'day' ? 1 : (currentInsightsPeriod === 'month' ? 30 : 7);

      let totalActiveWatts = 0;
      let activeCount = 0;
      let standbyCount = 0;
      let dailyGrossKwh = 0;

      devices.forEach(d => {
        const w = d.state ? (d.watts || 0) : 0;
        if (d.state) {
          totalActiveWatts += w;
          activeCount++;
          const dutyHours = APPLIANCE_DUTY_HOURS[d.cat] || 4.0;
          dailyGrossKwh += (w / 1000) * dutyHours;
        } else {
          standbyCount++;
        }
      });

      const dailySolarYieldKwh = powerSetup.hasSolar ? (isSurge ? 18.0 : 7.2) : 0;
      const periodGrossKwh = dailyGrossKwh * days;
      const periodSolarKwh = Math.min(periodGrossKwh, dailySolarYieldKwh * days);
      const periodGridKwh = isBlackout ? 0 : Math.max(0, periodGrossKwh - periodSolarKwh);

      const dailyGridKwh = isBlackout ? 0 : Math.max(0, dailyGrossKwh - Math.min(dailyGrossKwh, dailySolarYieldKwh));
      const dailyGridCostNgn = Math.round(dailyGridKwh * currentTariffRate);
      const periodCostNgn = Math.round(periodGridKwh * currentTariffRate);
      const estimatedRunwayDays = dailyGridCostNgn > 0 ? parseFloat((currentMeterBal / dailyGridCostNgn).toFixed(1)) : 14.0;

      const solarOffsetPct = powerSetup.hasSolar
        ? (periodGrossKwh > 0 ? Math.min(100, Math.round((periodSolarKwh / periodGrossKwh) * 100)) : (isSurge ? 100 : 0))
        : 0;

      const enrichedDevices = devices.map(d => {
        const liveWatts = d.state ? (d.watts || 0) : 0;
        const dutyHours = APPLIANCE_DUTY_HOURS[d.cat] || 4.0;
        const devDailyKwh = d.state ? ((liveWatts / 1000) * dutyHours) : 0;
        const devPeriodKwh = devDailyKwh * days;
        const devGridFactor = isBlackout ? 0 : (1 - (solarOffsetPct / 100));
        const devPeriodCostNgn = Math.round(devPeriodKwh * devGridFactor * currentTariffRate);
        const devDailyCostNgn = Math.round(devDailyKwh * devGridFactor * currentTariffRate);
        const sharePct = totalActiveWatts > 0 && d.state
          ? Math.round((liveWatts / totalActiveWatts) * 100)
          : 0;

        let tierClass = 'standby';
        if (d.state) {
          if (liveWatts >= 700) tierClass = 'heavy';
          else if (liveWatts >= 200) tierClass = 'moderate';
          else tierClass = 'baseline';
        }

        return {
          ...d,
          liveWatts,
          ratedWatts: d.watts || d.baseWatts || 0,
          sharePct,
          periodKwh: devPeriodKwh,
          dailyKwh: devDailyKwh,
          periodCostNgn: devPeriodCostNgn,
          dailyCostNgn: devDailyCostNgn,
          tierClass
        };
      });

      const targetDailyKwh = 14.5;
      const targetDeltaPct = totalActiveWatts === 0
        ? -100
        : Math.round(((dailyGrossKwh - targetDailyKwh) / targetDailyKwh) * 100);

      return {
        days,
        totalActiveWatts,
        liveKw: totalActiveWatts / 1000,
        activeCount,
        standbyCount,
        totalCount: devices.length,
        dailyGrossKwh,
        dailyGridCostNgn,
        periodGrossKwh,
        periodGridKwh,
        periodCostNgn,
        solarOffsetPct,
        estimatedRunwayDays,
        targetDeltaPct,
        enrichedDevices
      };
    }

    function buildSmoothSvgPath(pts) {
      if (!pts.length) return '';
      if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
      let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const cx = ((p0.x + p1.x) / 2).toFixed(1);
        d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
      }
      return d;
    }

    function renderInsightsChart(metrics) {
      const gridEl = document.getElementById('insightsChartGrid');
      const areaEl = document.getElementById('chartWaveArea');
      const lineEl = document.getElementById('chartWaveLine');
      const pointsEl = document.getElementById('insightsChartPoints');
      const labelsEl = document.getElementById('insightsChartLabels');
      const readoutEl = document.getElementById('insightsPointReadout');
      const peakPillEl = document.getElementById('insightsPeakPill');
      if (!areaEl || !lineEl || !pointsEl || !labelsEl) return;

      const profiles = {
        day: {
          labels: ['00h', '04h', '08h', '12h', '16h', '20h', 'Now'],
          weights: [0.55, 0.45, 0.78, 1.06, 1.15, 1.56, 1.45]
        },
        week: {
          labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
          weights: [0.88, 0.94, 0.91, 1.02, 1.09, 1.20, 0.96]
        },
        month: {
          labels: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'],
          weights: [0.91, 0.98, 1.09, 1.02]
        }
      };

      const cfg = profiles[currentInsightsPeriod] || profiles.week;
      const weightSum = cfg.weights.reduce((a, b) => a + b, 0);
      const slotKwhValues = cfg.weights.map(w => (metrics.periodGrossKwh * (w / weightSum)));
      const maxVal = Math.max(0.5, ...slotKwhValues);
      const minVal = Math.min(...slotKwhValues);
      const yBase = Math.max(0, minVal * 0.58);
      const spanVal = Math.max(0.25, maxVal - yBase);

      const xMin = 18;
      const xMax = 302;
      const yTop = 20;
      const yBottom = 92;

      if (gridEl) {
        gridEl.innerHTML = [24, 58, 92].map(y =>
          `<line x1="10" y1="${y}" x2="310" y2="${y}" stroke="#efeae0" stroke-width="1" stroke-dasharray="3 3"/>`
        ).join('');
      }

      const coords = slotKwhValues.map((val, idx) => {
        const x = cfg.labels.length === 1
          ? 160
          : xMin + (idx / (cfg.labels.length - 1)) * (xMax - xMin);
        const ratio = metrics.totalActiveWatts === 0 ? 0 : ((val - yBase) / spanVal);
        const y = metrics.totalActiveWatts === 0 ? yBottom : (yBottom - (ratio * (yBottom - yTop)));
        const gridRatio = isBlackout ? 0 : (1 - (metrics.solarOffsetPct / 100));
        const costNgn = Math.round(val * gridRatio * currentTariffRate);
        return { x, y, val, costNgn, label: cfg.labels[idx] };
      });

      let peakIdx = 0;
      slotKwhValues.forEach((v, i) => {
        if (v > slotKwhValues[peakIdx]) peakIdx = i;
      });
      if (selectedInsightsPointIdx === null || selectedInsightsPointIdx >= coords.length) {
        selectedInsightsPointIdx = peakIdx;
      }

      const linePath = buildSmoothSvgPath(coords);
      const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${yBottom} L ${coords[0].x.toFixed(1)} ${yBottom} Z`;
      const shapeKey = `${currentInsightsPeriod}:${slotKwhValues.map(v => v.toFixed(2)).join(',')}`;
      const shapeChanged = lineEl._lastShapeKey !== shapeKey;
      lineEl._lastShapeKey = shapeKey;

      if (shapeChanged && typeof morphInsightsCurve === 'function') {
        morphInsightsCurve(lineEl, areaEl, coords, yBottom);
      } else {
        lineEl.setAttribute('d', linePath);
        areaEl.setAttribute('d', areaPath);
      }

      window._insightsChartCoords = coords;
      window._insightsChartYBottom = yBottom;

      const renderActiveOverlay = (selIdx, customPt) => {
        const pt = customPt || coords[selIdx] || coords[0];
        pointsEl.innerHTML = coords.map((c, i) => {
          const isSel = !customPt && i === selIdx;
          return `
            <g>
              ${isSel ? `<line x1="${c.x.toFixed(1)}" y1="${c.y.toFixed(1)}" x2="${c.x.toFixed(1)}" y2="${yBottom}" stroke="#4F6958" stroke-width="1.5" stroke-dasharray="2 2"/>` : ''}
              ${isSel ? `<circle class="chart-point-halo" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="10"/>` : ''}
              <circle class="chart-point-dot" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${isSel ? 5.5 : 3.5}" fill="${isSel ? '#C6D568' : '#ffffff'}" stroke="${isSel ? '#17231F' : '#4F6958'}" stroke-width="${isSel ? 2.5 : 2}"/>
            </g>
          `;
        }).join('') + (customPt ? `
          <g>
            <line x1="${pt.x.toFixed(1)}" y1="${pt.y.toFixed(1)}" x2="${pt.x.toFixed(1)}" y2="${yBottom}" stroke="#4F6958" stroke-width="1.5" stroke-dasharray="2 2"/>
            <circle class="chart-point-halo" cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="10"/>
            <circle class="chart-point-dot" cx="${pt.x.toFixed(1)}" cy="${pt.y.toFixed(1)}" r="5.5" fill="#C6D568" stroke="#17231F" stroke-width="2.5"/>
          </g>
        ` : '');

        labelsEl.innerHTML = cfg.labels.map((lbl, i) =>
          `<span class="${i === selIdx ? 'selected' : ''}" onclick="selectInsightsPoint(${i})">${lbl}</span>`
        ).join('');

        if (readoutEl && pt) {
          readoutEl.innerText = `${pt.label} · ${pt.val.toFixed(1)} kWh · ₦${pt.costNgn.toLocaleString()}`;
        }
        const tipEl = document.getElementById('insightsScrubTooltip');
        if (tipEl && pt) {
          const pctX = Math.max(14, Math.min(86, (pt.x / 320) * 100));
          tipEl.style.left = pctX.toFixed(1) + '%';
          tipEl.innerHTML = `<span class="scrub-amt">₦${pt.costNgn.toLocaleString()}</span><span class="scrub-sep">·</span><span>${pt.val.toFixed(1)} kWh</span>`;
        }
      };

      window._renderInsightsChartOverlay = renderActiveOverlay;
      renderActiveOverlay(selectedInsightsPointIdx, null);

      if (peakPillEl) {
        const bandLabel = 'Band ' + getBandFromRate(currentTariffRate);
        peakPillEl.innerText = isBlackout ? 'Grid Offline · Inverter' : `${bandLabel} · ₦${currentTariffRate.toFixed(1)}/kWh`;
      }

      // Bind full-surface touch / click / drag scrubbing anywhere across the chart (once)
      const stageEl = document.getElementById('insightsChartStage');
      if (stageEl && !stageEl._scrubBound) {
        stageEl._scrubBound = true;
        let isDragging = false;
        const scrubAtClientX = (clientX, snapToNearest) => {
          const liveCoords = window._insightsChartCoords;
          const svg = document.getElementById('insightsChartSvg');
          if (!liveCoords || liveCoords.length < 2 || !svg) return;
          const rect = svg.getBoundingClientRect();
          if (!rect.width) return;
          const svgX = Math.max(liveCoords[0].x, Math.min(liveCoords[liveCoords.length - 1].x, ((clientX - rect.left) / rect.width) * 320));

          // Find nearest index + continuous segment interpolation along the curve
          let nearestIdx = 0;
          let bestDist = Infinity;
          for (let i = 0; i < liveCoords.length; i++) {
            const d = Math.abs(liveCoords[i].x - svgX);
            if (d < bestDist) { bestDist = d; nearestIdx = i; }
          }
          selectedInsightsPointIdx = nearestIdx;

          if (snapToNearest || bestDist < 10) {
            window._renderInsightsChartOverlay?.(nearestIdx, null);
            return;
          }
          // Smoothly interpolate exact value & amount right where the user touches between dots
          let seg = 0;
          for (let i = 0; i < liveCoords.length - 1; i++) {
            if (svgX >= liveCoords[i].x && svgX <= liveCoords[i + 1].x) { seg = i; break; }
          }
          const a = liveCoords[seg];
          const b = liveCoords[Math.min(liveCoords.length - 1, seg + 1)];
          const frac = Math.max(0, Math.min(1, (svgX - a.x) / Math.max(0.01, b.x - a.x)));
          const interpPt = {
            x: svgX,
            y: a.y + (b.y - a.y) * frac,
            val: a.val + (b.val - a.val) * frac,
            costNgn: Math.round(a.costNgn + (b.costNgn - a.costNgn) * frac),
            label: liveCoords[nearestIdx].label
          };
          window._renderInsightsChartOverlay?.(nearestIdx, interpPt);
        };

        stageEl.addEventListener('pointerdown', (e) => {
          isDragging = true;
          scrubAtClientX(e.clientX, false);
        });
        stageEl.addEventListener('pointermove', (e) => {
          if (isDragging || e.pointerType === 'mouse') {
            scrubAtClientX(e.clientX, false);
          }
        });
        window.addEventListener('pointerup', () => { isDragging = false; });
        stageEl.addEventListener('click', (e) => {
          scrubAtClientX(e.clientX, false);
        });
      }
    }

    function updateInsightsSmartTip(metrics) {
      const titleEl = document.getElementById('insightsTipTitle');
      const subEl = document.getElementById('insightsTipSub');
      const btnLblEl = document.getElementById('insightsTipBtnLabel');
      if (!titleEl || !subEl || !btnLblEl) return;

      const activeSheddables = metrics.enrichedDevices
        .filter(d => d.state && d.priority !== 'essential')
        .sort((a, b) => b.liveWatts - a.liveWatts);

      const heavyDraw = activeSheddables.find(d => d.priority === 'shed' && d.liveWatts >= 400);
      const coolableAc = metrics.enrichedDevices
        .filter(d => d.state && d.cat === 'climate' && d.controlVal < 26)
        .sort((a, b) => b.liveWatts - a.liveWatts)[0];

      if (heavyDraw) {
        currentInsightsSmartAction = { type: 'shed', deviceId: heavyDraw.id };
        titleEl.innerText = `Peak Draw: ${heavyDraw.name}`;
        subEl.innerText = `${heavyDraw.sharePct}% share (${heavyDraw.liveWatts}W). Pause to save ₦${heavyDraw.dailyCostNgn.toLocaleString()}/day.`;
        btnLblEl.innerText = 'Shed Load';
      } else if (coolableAc) {
        currentInsightsSmartAction = { type: 'eco_ac', deviceId: coolableAc.id };
        titleEl.innerText = `Eco Tune: ${coolableAc.name}`;
        subEl.innerText = `Set at ${coolableAc.controlVal}°C (${coolableAc.liveWatts}W). Raise +2°C to trim compressor load.`;
        btnLblEl.innerText = 'Set +2°C';
      } else if (metrics.activeCount === 0) {
        currentInsightsSmartAction = { type: 'restore_all', deviceId: null };
        titleEl.innerText = 'All Home Circuits Standby';
        subEl.innerText = '0W active draw. Tap restore to resume essential circuits.';
        btnLblEl.innerText = 'Restore';
      } else {
        currentInsightsSmartAction = { type: 'flow', deviceId: null };
        titleEl.innerText = powerSetup.hasSolar
          ? `Balanced Load (${metrics.solarOffsetPct}% Solar)`
          : `Balanced Band ${getBandFromRate(currentTariffRate)} Load`;
        subEl.innerText = `${metrics.activeCount} active appliances running smoothly at ${metrics.liveKw.toFixed(1)} kW.`;
        btnLblEl.innerText = 'View Flow';
      }
    }

    function renderInsightsBreakdown(metrics) {
      const summaryEl = document.getElementById('insightsBreakdownSummary');
      const listEl = document.getElementById('insightsApplianceList');
      const cntAll = document.getElementById('insightsCountAll');
      const cntAct = document.getElementById('insightsCountActive');
      const cntStd = document.getElementById('insightsCountStandby');

      if (cntAll) cntAll.innerText = metrics.totalCount;
      if (cntAct) cntAct.innerText = metrics.activeCount;
      if (cntStd) cntStd.innerText = metrics.standbyCount;
      if (summaryEl) {
        summaryEl.innerText = `${metrics.activeCount} / ${metrics.totalCount} Active · ${metrics.totalActiveWatts.toLocaleString()}W`;
      }
      if (!listEl) return;

      const sorted = [...metrics.enrichedDevices].sort((a, b) => {
        if (b.liveWatts !== a.liveWatts) return b.liveWatts - a.liveWatts;
        return b.ratedWatts - a.ratedWatts;
      });

      const filtered = sorted.filter(d => {
        if (currentInsightsDevFilter === 'active') return d.state;
        if (currentInsightsDevFilter === 'standby') return !d.state;
        return true;
      });

      if (filtered.length === 0) {
        listEl.innerHTML = `<div class="appliance-item standby see-empty-state" style="cursor:default; color:var(--see-ink-muted); font-size:12px; font-weight:700;"><img class="see-logo-light-only" src="${SEE_BRAND.symbolMonoBlack}" alt="S.E.E."><img class="see-logo-dark-only" src="${SEE_BRAND.symbolMonoWhite}" alt="S.E.E."><span>No appliances in this filter state.</span></div>`;
        return;
      }

      const periodShort = currentInsightsPeriod === 'day' ? 'day' : (currentInsightsPeriod === 'month' ? 'mo' : 'wk');

      listEl.innerHTML = filtered.map(d => {
        const iconHtml = getApplianceIconSvg(d.cat);
        const safeName = escapeInsightsHtml(d.name);
        const safeRoom = escapeInsightsHtml(d.room);
        const policyTxt = d.priority === 'essential' ? 'Essential' : (d.priority === 'shed' ? 'Sheddable' : 'Eco-Smart');
        const subMeta = d.state
          ? `${safeRoom} · ${policyTxt} · ${d.periodKwh.toFixed(1)} kWh`
          : `${safeRoom} · Standby (${d.ratedWatts.toLocaleString()}W rated)`;
        const rightMain = d.state ? `${d.sharePct}% (${d.liveWatts.toLocaleString()}W)` : 'Standby (0W)';
        const rightCost = d.state ? `₦${d.periodCostNgn.toLocaleString()}/${periodShort}` : '₦0';
        const barW = d.state ? Math.max(4, d.sharePct) : 0;

        return `
          <div class="appliance-item ${d.state ? '' : 'standby'}" onclick="openApplianceFullScreen4K('${d.id}')">
            <div class="appliance-meta">
              <div class="appliance-name-left">
                <div class="appliance-icon-badge">${iconHtml}</div>
                <div class="appliance-title-block">
                  <div class="appliance-title-name">${safeName}</div>
                  <div class="appliance-sub-meta">${subMeta}</div>
                </div>
              </div>
              <div class="appliance-right-controls">
                <div class="appliance-watt-stat">
                  <div class="appliance-watt-main">${rightMain}</div>
                  <div class="appliance-watt-sub">${rightCost}</div>
                </div>
                <button type="button" class="insights-row-toggle ${d.state ? '' : 'off'}" aria-label="Toggle ${safeName}" onclick="event.stopPropagation(); toggleDeviceFromInsights('${d.id}')">
                  <span class="insights-row-toggle-dot"></span>
                </button>
              </div>
            </div>
            <div class="progress-track">
              <div class="progress-fill ${d.tierClass}" style="width:${barW}%;"></div>
            </div>
          </div>
        `;
      }).join('');
    }

    function renderInsightsDashboard() {
      const metrics = getInsightsMetrics();

      const periodLabelEl = document.getElementById('insightsTotalLabel');
      const totalValEl = document.getElementById('insightsTotalVal');
      const deltaBadgeEl = document.getElementById('insightsDeltaBadge');
      const kpiLiveKwEl = document.getElementById('insightsKpiLiveKw');
      const kpiCostEl = document.getElementById('insightsKpiCost');
      const kpiSolarEl = document.getElementById('insightsKpiSolar');
      const kpiThirdLblEl = document.getElementById('insightsKpiThirdLbl');
      const upgradeCard = document.getElementById('insightsSolarUpgradeCard');
      const upgradeSub = document.getElementById('insightsSolarUpgradeSub');
      const homeSpendEl = document.getElementById('homeSpendStat');

      const periodTitles = {
        day: 'EST. DAILY ENERGY USAGE',
        week: 'EST. WEEKLY ENERGY USAGE',
        month: 'EST. 30-DAY ENERGY USAGE'
      };
      if (periodLabelEl) periodLabelEl.innerText = periodTitles[currentInsightsPeriod] || periodTitles.week;
      if (totalValEl) {
        if (typeof animateSpringNumber === 'function') {
          animateSpringNumber(totalValEl, metrics.periodGrossKwh, v => v.toFixed(1) + ' kWh', 400);
        } else {
          totalValEl.innerText = metrics.periodGrossKwh.toFixed(1) + ' kWh';
        }
      }

      if (deltaBadgeEl) {
        if (metrics.totalActiveWatts === 0) {
          deltaBadgeEl.classList.remove('up');
          deltaBadgeEl.innerText = 'Standby 0W';
        } else if (metrics.targetDeltaPct > 0) {
          deltaBadgeEl.classList.add('up');
          deltaBadgeEl.innerText = `↑ ${metrics.targetDeltaPct}% vs target`;
        } else {
          deltaBadgeEl.classList.remove('up');
          deltaBadgeEl.innerText = `↓ ${Math.abs(metrics.targetDeltaPct)}% under target`;
        }
      }

      if (kpiLiveKwEl) {
        if (typeof animateSpringNumber === 'function') {
          animateSpringNumber(kpiLiveKwEl, metrics.liveKw, v => v.toFixed(1) + ' kW', 360);
        } else {
          kpiLiveKwEl.innerText = metrics.liveKw.toFixed(1) + ' kW';
        }
      }
      if (kpiCostEl) {
        if (typeof animateSpringNumber === 'function') {
          animateSpringNumber(kpiCostEl, metrics.periodCostNgn, v => '₦' + Math.round(v).toLocaleString(), 400);
        } else {
          kpiCostEl.innerText = '₦' + metrics.periodCostNgn.toLocaleString();
        }
      }
      if (kpiThirdLblEl) kpiThirdLblEl.innerText = powerSetup.hasSolar ? 'Solar Offset' : 'Meter Runway';
      if (kpiSolarEl) {
        kpiSolarEl.innerText = powerSetup.hasSolar
          ? (metrics.solarOffsetPct + '%')
          : `~${(metrics.estimatedRunwayDays || 6.0).toFixed(1)}d`;
      }
      if (upgradeCard) {
        upgradeCard.classList.toggle('visible', !powerSetup.hasSolar);
        if (!powerSetup.hasSolar && upgradeSub) {
          const monthlyGridNgn = Math.round(metrics.dailyGridCostNgn * 30);
          const estMonthlySave = Math.round(monthlyGridNgn * 0.43);
          const bandLbl = getBandFromRate(currentTariffRate);
          upgradeSub.innerText = `Band ${bandLbl} grid spend is ~₦${monthlyGridNgn.toLocaleString()}/mo. Adding 5kW Solar + LFP could cut ~₦${estMonthlySave.toLocaleString()}/mo.`;
        }
      }
      if (homeSpendEl) homeSpendEl.innerText = '₦' + metrics.dailyGridCostNgn.toLocaleString();

      renderInsightsChart(metrics);
      updateInsightsSmartTip(metrics);
      renderInsightsBreakdown(metrics);
    }

    function setInsightsFilter(type, el) {
      currentInsightsPeriod = (type === 'day' || type === 'month') ? type : 'week';
      selectedInsightsPointIdx = null;
      document.querySelectorAll('.insights-tab-btn').forEach(b => {
        b.classList.toggle('active', b === el || b.dataset.period === currentInsightsPeriod);
      });
      if (typeof syncSlidingPill === 'function') syncSlidingPill('.insights-tabs-bar', '.insights-tab-btn.active');
      renderInsightsDashboard();
      if (el) toast(`Switched analytics window to ${currentInsightsPeriod.toUpperCase()}`);
    }

    function setInsightsDeviceFilter(filter, el) {
      currentInsightsDevFilter = (filter === 'active' || filter === 'standby') ? filter : 'all';
      document.querySelectorAll('.insights-filter-chip').forEach(c => {
        c.classList.toggle('active', c === el || c.dataset.devfilter === currentInsightsDevFilter);
      });
      const metrics = getInsightsMetrics();
      renderInsightsBreakdown(metrics);
    }

    function selectInsightsPoint(idx) {
      selectedInsightsPointIdx = idx;
      const metrics = getInsightsMetrics();
      renderInsightsChart(metrics);
    }

    function toggleDeviceFromInsights(id) {
      toggleDeviceState(id);
    }

    function executeInsightsSmartAction() {
      const act = currentInsightsSmartAction || {};
      if (act.type === 'shed' && act.deviceId) {
        const dev = householdDevices.find(d => d.id === act.deviceId && d.state);
        if (dev) {
          toggleDeviceState(dev.id);
          return;
        }
      } else if (act.type === 'eco_ac' && act.deviceId) {
        const dev = householdDevices.find(d => d.id === act.deviceId && d.state);
        if (dev) {
          stepDeviceSetting(dev.id, 2);
          toast(`${dev.name} tuned to ${dev.controlVal}°C (${dev.watts}W)`);
          return;
        }
      } else if (act.type === 'restore_all') {
        const master = document.querySelector('#screen-devices .switch-toggle');
        if (master) {
          toggleMasterSwitch(master);
        } else {
          householdDevices.forEach(d => { if (d.priority === 'essential') d.state = true; });
          recalculateAllHouseholdWatts();
        }
        return;
      }
      navTo('flow');
    }

    // Conversational AI Assistant
    function triggerEcoPrompt() {
      const dev1 = typeof householdDevices !== 'undefined' ? householdDevices.find(d => d.id === 'dev-1') : null;
      const ecoEl = document.getElementById('ecoTriggeredMsg');
      if (dev1) {
        const prevWatts = dev1.state ? dev1.watts : 0;
        dev1.state = true;
        dev1.controlVal = 26;
        dev1.watts = calculateDeviceWattage(dev1);
        dev1.motionDesc = 'Active Breeze Louvers · 26°C Eco';
        const savedWatts = Math.max(0, prevWatts - dev1.watts);
        if (ecoEl) {
          ecoEl.style.display = 'block';
          ecoEl.innerHTML = savedWatts > 0
            ? `<strong>Done!</strong> Living Room AC switched from <strong>${prevWatts}W</strong> to <strong>26°C Eco (${dev1.watts}W)</strong> — saving <strong>${savedWatts}W</strong> immediately.`
            : `<strong>Done!</strong> Living Room AC locked to <strong>26°C Eco (${dev1.watts}W)</strong> for peak solar preservation.`;
        }
        syncClimateFromDev1();
        recalculateAllHouseholdWatts();
        if (typeof renderAllDevicesList === 'function' && currentDevicesView === 'devices') {
          renderAllDevicesList();
        }
        toast(`Living Room AC set to 26°C Eco (${dev1.watts}W)`);
      } else {
        if (ecoEl) ecoEl.style.display = 'block';
        stepTemp(2);
        toast('Living Room AC set to 26°C Eco mode');
      }
    }

    function buildAiAssistantReply(rawText) {
      const q = String(rawText || '').toLowerCase();
      const m = typeof getInsightsMetrics === 'function'
        ? getInsightsMetrics()
        : { liveKw: houseLoadKw.toFixed(1), totalActiveWatts: Math.round(houseLoadKw * 1000), activeCount: 0, solarOffsetPct: 68, dailyGridCostNgn: 1850, enrichedDevices: [] };
      const kwhLeft = (currentMeterBal / Math.max(1, currentTariffRate)).toFixed(1);
      const activeList = (typeof householdDevices !== 'undefined' ? householdDevices : [])
        .filter(d => d.state)
        .sort((a, b) => b.watts - a.watts);
      const topDev = activeList[0];

      if (q.includes('balance') || q.includes('token') || q.includes('meter') || q.includes('kwh') || q.includes('top up')) {
        const balPrimary = (currentDisplayUnit === 'kWh')
          ? `${kwhLeft} kWh (₦${currentMeterBal.toLocaleString()})`
          : `₦${currentMeterBal.toLocaleString()} (approx. ${kwhLeft} kWh at ₦${currentTariffRate}/kWh)`;
        const estDays = m.dailyGridCostNgn > 0 ? Math.max(1, Math.round(currentMeterBal / m.dailyGridCostNgn)) : 14;
        return `Your prepaid meter balance is ${balPrimary}. At your current ${m.liveKw} kW household draw (~₦${m.dailyGridCostNgn.toLocaleString()}/day grid cost), estimated runway is ~${estDays} days.`;
      }

      if (q.includes('most') || q.includes('draw') || q.includes('heavy') || q.includes('watts') || q.includes('appliance') || q.includes('load') || q.includes('using')) {
        if (!topDev) {
          return `All 11 household circuits are currently in standby (0.0 kW live draw). Tap Home Comfort in Rooms to restore essential circuits.`;
        }
        const share = m.totalActiveWatts > 0 ? Math.round((topDev.watts / m.totalActiveWatts) * 100) : 0;
        const runner = activeList[1];
        const runnerText = runner ? ` Next highest is ${runner.name} at ${runner.watts}W.` : '';
        return `Right now ${activeList.length} appliances draw ${m.liveKw} kW total. Highest load: ${topDev.name} in ${topDev.room} at ${topDev.watts}W (${share}% share).${runnerText}`;
      }

      if (q.includes('eco') || q.includes('ac') || q.includes('save') || q.includes('cool')) {
        const dev1 = activeList.find(d => d.id === 'dev-1') || (typeof householdDevices !== 'undefined' ? householdDevices.find(d => d.id === 'dev-1') : null);
        const acNote = dev1
          ? `Living Room AC is at ${dev1.controlVal}°C (${dev1.state ? dev1.watts + 'W' : 'OFF'}). Setting 26°C Eco trims consumption to 790W.`
          : '';
        if (powerSetup.hasSolar) {
          return `Live solar offset is ${m.solarOffsetPct}%. ${acNote} Enabling Inverter Save in Devices cuts heavy sheddable draw automatically.`;
        }
        return `Your home runs on Band ${getBandFromRate(currentTariffRate)} grid (~₦${m.dailyGridCostNgn.toLocaleString()}/day). ${acNote} Shedding heavy appliances extends your ${kwhLeft} kWh meter runway.`;
      }

      if (q.includes('solar') || q.includes('peak') || q.includes('sun') || q.includes('inverter') || q.includes('grid')) {
        if (!powerSetup.hasSolar) {
          const monthlyGridNgn = Math.round(m.dailyGridCostNgn * 30);
          const estSave = Math.round(monthlyGridNgn * 0.43);
          const backupStr = powerSetup.hasBattery ? 'with LFP inverter backup' : (powerSetup.hasGenerator ? 'with standby generator' : 'with direct STS grid supply');
          return `Your profile is configured as ${getPowerSetupLabel()} (${backupStr}, no solar PV). At ~₦${monthlyGridNgn.toLocaleString()}/month on Band ${getBandFromRate(currentTariffRate)}, adding a 5kW solar array could save ~₦${estSave.toLocaleString()}/month.`;
        }
        const gridNote = isBlackout
          ? 'Grid is currently offline — home is running on inverter battery islanding.'
          : (isSurge ? 'Solar peak surge active (high PV harvest).' : 'Normal Lekki Band A grid + solar hybrid operation.');
        return `${gridNote} Peak solar harvest occurs between 11:30 AM and 2:30 PM, covering ${m.solarOffsetPct}% of your current ${m.liveKw} kW load.`;
      }

      const leadSummary = topDev ? ` Top consumer is ${topDev.name} (${topDev.watts}W).` : '';
      const sourceNote = powerSetup.hasSolar
        ? `${m.solarOffsetPct}% solar offset`
        : `${getPowerSetupLabel()} · ~₦${m.dailyGridCostNgn.toLocaleString()}/day`;
      return `Live telemetry: ${m.liveKw} kW across ${m.activeCount} active appliances (${sourceNote}) and ${kwhLeft} kWh meter reserve.${leadSummary}`;
    }

    function sendQuickPrompt(text) {
      appendChatMessage(text, true);
      setTimeout(() => {
        appendChatMessage(buildAiAssistantReply(text), false);
      }, 320);
    }

    function sendChatMsg() {
      const input = document.getElementById('chatTextInput');
      if (!input) return;
      const val = input.value.trim();
      if (!val) return;
      appendChatMessage(val, true);
      input.value = '';
      setTimeout(() => {
        appendChatMessage(buildAiAssistantReply(val), false);
      }, 360);
    }

    function appendChatMessage(msg, isUser) {
      const feed = document.getElementById('aiChatFeed');
      if (!feed) return;
      const div = document.createElement('div');
      div.className = isUser ? 'chat-msg-user' : 'chat-msg-ai';
      const cleanText = String(msg ?? '').replace(/^\s*S\.E\.E\.\s*AI:\s*/i, '');
      const safeMsg = escapeInsightsHtml(cleanText);
      div.innerHTML = isUser ? safeMsg : `<strong>S.E.E. AI:</strong> ${safeMsg}`;
      feed.appendChild(div);
      feed.scrollTop = feed.scrollHeight;
    }

    // Guided Auto-Play Tour
    let isTourRunning = false;
    async function runAppGuidedTour() {
      if (isTourRunning) return;
      isTourRunning = true;
      const tourBtn = document.getElementById('btnTour');
      tourBtn.innerHTML = `<svg class="v-icon v-icon-sm" viewBox="0 0 24 24" fill="#C6D568"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg><span>Tour Playing...</span>`;

      const tourSteps = [
        { screen: 'splash', time: 1800, tip: 'Step 1: Solar Villa Onboarding Splash' },
        { screen: 'home', time: 2400, tip: 'Step 2: Home Dashboard with 4-Source Grid' },
        { screen: 'flow', time: 2800, tip: 'Step 3: 3D Villa with live pulsing green conduits & 60fps wave' },
        { screen: 'insights', time: 2200, tip: 'Step 4: Insights & Appliance Breakdown' },
        { screen: 'devices', time: 2200, tip: 'Step 5: Rooms & Individual Controls' },
        { screen: 'climate', time: 2600, tip: 'Step 6: Glowing Green 24°C Rotary Dial & Steppers' },
        { screen: 'ai', time: 2200, tip: 'Step 7: Conversational Energy Assistant' },
        { screen: 'profile', time: 2200, tip: 'Step 8: Utility Specs & DisCo Prepaid Meter' },
        { screen: 'vending', time: 2600, tip: 'Step 9: Buy Electricity & STS Token Generation' }
      ];

      for (let step of tourSteps) {
        navTo(step.screen);
        toast(step.tip);
        if (step.screen === 'climate') {
          stepTemp(1);
          await new Promise(r => setTimeout(r, 600));
          stepTemp(1);
        }
        await new Promise(r => setTimeout(r, step.time));
      }

      tourBtn.innerHTML = `<svg class="v-icon v-icon-sm" viewBox="0 0 24 24" fill="#4F6958"><path d="M8 5v14l11-7z"/></svg><span>Auto-Play Tour</span>`;
      isTourRunning = false;
      navTo('home');
      toast('Tour complete! All features active and functional.');
    }

    // In-App Toast Engine
    function toast(message) {
      const t = document.getElementById('appToast');
      t.innerText = message;
      t.classList.add('show');
      clearTimeout(window.toastTimer);
      window.toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
    }

    // Window Load Init with Deep-Linking & Hash/Query Routing
    window.addEventListener('DOMContentLoaded', () => {
      let viewParam = null;
      let screenParam = null;
      let tabParam = null;
      let tuneParam = null;
      let roomParam = null;
      let modeParam = null;

      function extractRouteParams(p) {
        if (!p) return;
        const v = p.get('view');
        const s = p.get('screen');
        const fs = p.get('fullscreen');
        if (v === 'phone' || v === 'board' || v === 'fullscreen' || v === 'mobile') {
          modeParam = modeParam || v;
        } else if (v) {
          viewParam = viewParam || v;
          screenParam = screenParam || v;
        }
        if (fs === 'true' || fs === '1') {
          modeParam = modeParam || 'fullscreen';
        }
        if (s) {
          viewParam = viewParam || s;
          screenParam = screenParam || s;
        }
        tabParam = tabParam || p.get('tab');
        tuneParam = tuneParam || p.get('tune');
        roomParam = roomParam || p.get('room');
        modeParam = modeParam || p.get('mode');
      }

      if (window.location.search) extractRouteParams(new URLSearchParams(window.location.search));
      if (window.location.hash) {
        const hashClean = window.location.hash.replace(/^#\/?/, '').replace(/&amp;/g, '&');
        if (hashClean.includes('=')) {
          extractRouteParams(new URLSearchParams(hashClean));
        } else if (hashClean) {
          if (hashClean === 'phone' || hashClean === 'board') {
            modeParam = modeParam || hashClean;
          } else {
            viewParam = viewParam || hashClean;
            screenParam = screenParam || hashClean;
          }
        }
      }

      if (modeParam === 'fullscreen' || modeParam === 'mobile' || window.innerWidth <= 640) {
        toggleFullscreenPhone(true);
      }
      if (modeParam === 'board') {
        switchViewMode('board');
      } else {
        switchViewMode('phone');
      }

      if (typeof loadAppState === 'function') {
        loadAppState();
      }
      let themeParam = null;
      if (window.location.search) themeParam = new URLSearchParams(window.location.search).get('theme');
      if (window.location.hash) {
        const cleanH = window.location.hash.replace(/^#\/?/, '').replace(/&amp;/g, '&');
        if (cleanH.includes('=')) themeParam = themeParam || new URLSearchParams(cleanH).get('theme');
      }
      if (themeParam === 'dark' || themeParam === 'light') {
        setAppTheme(themeParam, true);
      } else {
        setAppTheme(currentAppTheme, true);
      }
      let powerParam = null;
      if (window.location.search) powerParam = new URLSearchParams(window.location.search).get('power');
      if (window.location.hash) {
        const cleanH = window.location.hash.replace(/^#\/?/, '').replace(/&amp;/g, '&');
        if (cleanH.includes('=')) powerParam = powerParam || new URLSearchParams(cleanH).get('power');
      }
      if (powerParam === 'grid-only' || powerParam === 'grid-inverter' || powerParam === 'grid-gen' || powerParam === 'hybrid') {
        applyPowerPreset(powerParam, true);
      } else if (typeof syncPowerSetupControls === 'function') {
        syncPowerSetupControls();
      }
      let telParam = null;
      let meterTypeParam = null;
      let modalParam = null;
      if (window.location.search) {
        const sp = new URLSearchParams(window.location.search);
        telParam = sp.get('telemetry');
        meterTypeParam = sp.get('meter_type');
        modalParam = sp.get('modal');
      }
      if (window.location.hash) {
        const cleanH = window.location.hash.replace(/^#\/?/, '').replace(/&amp;/g, '&');
        if (cleanH.includes('=')) {
          const hp = new URLSearchParams(cleanH);
          telParam = telParam || hp.get('telemetry');
          meterTypeParam = meterTypeParam || hp.get('meter_type');
          modalParam = modalParam || hp.get('modal');
        }
      }
      if (meterTypeParam === 'postpaid' || meterTypeParam === 'prepaid') {
        if (typeof setOnboardMeterType === 'function') setOnboardMeterType(meterTypeParam);
      }
      if (telParam === 'meter-only' || telParam === 'live') {
        setTelemetryMode(telParam, true);
      }
      if (typeof syncProfileQuickSpecs === 'function') syncProfileQuickSpecs();
      if (typeof renderAiWelcomeState === 'function') renderAiWelcomeState();
      if (typeof updateTokenBalanceDisplays === 'function') {
        updateTokenBalanceDisplays();
      }
      if (typeof recalculateAllHouseholdWatts === 'function') {
        recalculateAllHouseholdWatts();
      }
      if (typeof syncHomeDashboard === 'function') {
        syncHomeDashboard();
      }
      if (typeof renderVendingDashboard === 'function') {
        renderVendingDashboard();
      }
      if (typeof setInterval === 'function') {
        setInterval(() => {
          if (currentScreen !== 'flow' && currentScreen !== 'home') return;
          const sineEl = document.getElementById('sineHzVal');
          if (sineEl) {
            const hz = isBlackout ? (powerSetup.hasBattery ? (49.90 + Math.random() * 0.06).toFixed(2) : (powerSetup.hasGenerator ? '49.85' : '0.00')) : (50.01 + Math.random() * 0.05).toFixed(2);
            const volts = isBlackout ? (powerSetup.hasBattery ? (228.0 + Math.random() * 0.9).toFixed(1) : (powerSetup.hasGenerator ? '229.0' : '0.0')) : (230.6 + Math.random() * 1.4).toFixed(1);
            const srcLabel = powerSetup.hasBattery ? 'Inverter' : (powerSetup.hasGenerator ? 'Generator' : 'Grid Offline');
            sineEl.innerText = isBlackout ? `${hz} Hz · ${volts} V · ${srcLabel}` : `${hz} Hz · ${volts} V · 0.96 PF`;
          }
        }, 4000);
      }

      let persistedScreen = null;
      let shouldLockImmediately = false;
      try {
        const isOnboarded = localStorage.getItem('see_onboarded_v2') === '1';
        const savedScreen = localStorage.getItem('see_last_screen');
        const allowedScreens = ['home', 'devices', 'flow', 'insights', 'vending', 'ai', 'profile', 'accounts', 'climate'];
        if (isOnboarded) {
          persistedScreen = allowedScreens.includes(savedScreen) ? savedScreen : 'home';
          const authMeter = localStorage.getItem('see_auth_meter') || '';
          const authEmail = localStorage.getItem('see_auth_email') || '';
          const savedExp = Number(localStorage.getItem('see_session_expires_at') || '0');
          if ((authMeter || authEmail) && (!savedExp || Date.now() >= savedExp)) {
            shouldLockImmediately = true;
            const ov = document.getElementById('seeSessionLockOverlay');
            const badge = document.getElementById('seeLockIdentityBadge');
            if (badge) {
              badge.innerText = authMeter
                ? `Meter: ${authMeter.replace(/(\d{4})(\d{4})(\d+)/, '$1 $2 $3').trim()}`
                : `Account: ${authEmail}`;
            }
            if (ov) ov.style.display = 'flex';
          }
        }
      } catch {}
      const initView = screenParam || persistedScreen || 'splash';
      navTo(initView);
      if (shouldLockImmediately) {
        setTimeout(() => document.getElementById('seeLockPasswordInput')?.focus(), 80);
      }

      if (tabParam === 'devices') {
        switchDevicesView('devices');
      }
      let valParam = null;
      if (window.location.search) {
        valParam = new URLSearchParams(window.location.search).get('val');
      }
      if (window.location.hash) {
        const cleanH = window.location.hash.replace(/^#\/?/, '').replace(/&amp;/g, '&');
        if (cleanH.includes('=')) {
          valParam = valParam || new URLSearchParams(cleanH).get('val');
        }
      }
      let cinemaParam = null;
      if (window.location.search) cinemaParam = new URLSearchParams(window.location.search).get('cinema');
      if (window.location.hash) {
        const cleanH = window.location.hash.replace(/^#\/?/, '').replace(/&amp;/g, '&');
        if (cleanH.includes('=')) cinemaParam = cinemaParam || new URLSearchParams(cleanH).get('cinema');
      }

      if (tuneParam) {
        setTimeout(() => {
          openApplianceFullScreen4K(tuneParam);
          if (valParam) {
            setPrecisionPreset(parseFloat(valParam));
          }
          if (cinemaParam === 'true') {
            openCinema4KOverlay();
          }
        }, 120);
      }
      if (roomParam) {
        setTimeout(() => openRoomDetailModal(roomParam), 100);
      }
      let optionsParam = null;
      if (window.location.search) optionsParam = new URLSearchParams(window.location.search).get('options');
      if (window.location.hash) {
        const cleanH = window.location.hash.replace(/^#\/?/, '').replace(/&amp;/g, '&');
        if (cleanH.includes('=')) optionsParam = optionsParam || new URLSearchParams(cleanH).get('options');
      }
      if (optionsParam) {
        setTimeout(() => openFunctionalOptionModal(optionsParam), 120);
      }
      let unitParam = null;
      if (window.location.search) unitParam = new URLSearchParams(window.location.search).get('unit');
      if (window.location.hash) {
        const cleanH = window.location.hash.replace(/^#\/?/, '').replace(/&amp;/g, '&');
        if (cleanH.includes('=')) unitParam = unitParam || new URLSearchParams(cleanH).get('unit');
      }
      if (unitParam && unitParam.toLowerCase() === 'kwh') {
        const kwhPill = document.getElementById('pillUnitKWH');
        selectDisplayUnit('kWh', kwhPill);
      }
      let meterParam = null;
      if (window.location.search) meterParam = new URLSearchParams(window.location.search).get('meter');
      if (window.location.hash) {
        const cleanH = window.location.hash.replace(/^#\/?/, '').replace(/&amp;/g, '&');
        if (cleanH.includes('=')) meterParam = meterParam || new URLSearchParams(cleanH).get('meter');
      }
      if (meterParam) {
        handleOnboardMeterInput(meterParam, true);
        let connectParam = null;
        if (window.location.search) connectParam = new URLSearchParams(window.location.search).get('connect');
        if (window.location.hash) {
          const cleanH = window.location.hash.replace(/^#\/?/, '').replace(/&amp;/g, '&');
          if (cleanH.includes('=')) connectParam = connectParam || new URLSearchParams(cleanH).get('connect');
        }
        if (connectParam === '1' || connectParam === 'true' || (initView && initView !== 'onboarding-meter')) {
          submitOnboardingMeter();
          navTo(initView);
        }
      }
      let connectPreviewParam = null;
      if (window.location.search) connectPreviewParam = new URLSearchParams(window.location.search).get('connect_preview');
      if (window.location.hash) {
        const cleanH = window.location.hash.replace(/^#\/?/, '').replace(/&amp;/g, '&');
        if (cleanH.includes('=')) connectPreviewParam = connectPreviewParam || new URLSearchParams(cleanH).get('connect_preview');
      }
      if (connectPreviewParam === '1' || connectPreviewParam === 'locked') {
        previewConnectOverlay(null, connectPreviewParam === 'locked');
      }
      if (modalParam === 'hardware') {
        setTimeout(() => openHardwarePairingModal(), 60);
      } else if (modalParam === 'activity') {
        setTimeout(() => openActivityLogModal(), 60);
      } else if (modalParam === 'avatar') {
        setTimeout(() => openAvatarPickerModal(), 60);
      }
      console.log('S.E.E. Real App Initialized in mode:', modeParam || 'phone', 'view:', initView, 'theme:', currentAppTheme, 'power:', getPowerSetupLabel());
      if (typeof syncActiveAccountModalUI === 'function') syncActiveAccountModalUI();
      if (typeof renderAllUserAvatars === 'function') renderAllUserAvatars();
    });

    // ==============================================================
    // SLEEK USER AVATAR & CUSTOM PHOTO UPLOAD SYSTEM
    // ==============================================================
    const AVATAR_STORAGE_KEY = 'see_user_avatar_v1';
    let currentUserAvatar = { type: 'preset', id: 'sage-mono', dataUrl: '' };

    function getUserInitials() {
      const prop = typeof getActiveProperty === 'function' ? getActiveProperty() : null;
      if (prop && prop.resident && prop.resident.name && prop.resident.name.trim()) {
        return getInitialsFromName(prop.resident.name);
      }
      const raw = (prop && prop.holder)
        ? prop.holder.trim()
        : ((activeGeneratedProfile && activeGeneratedProfile.fullName)
          ? activeGeneratedProfile.fullName.trim()
          : ((typeof linkedHolderName === 'string' && linkedHolderName.trim()) ? linkedHolderName.trim() : 'Ada Okafor'));
      const parts = raw.split(/\s+/).filter(Boolean);
      if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
      return raw.slice(0, 2).toUpperCase();
    }

    function buildAvatarSvg(presetId, initials) {
      const safeInit = String(initials || 'AO').replace(/[<>&"]/g, '').slice(0, 2);
      switch (presetId) {
        case 'onyx-mono':
          return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><rect width="80" height="80" fill="#17231F"/><circle cx="40" cy="40" r="34" fill="none" stroke="#303936" stroke-width="1.5"/><text x="40" y="49" text-anchor="middle" fill="#C6D568" font-family="-apple-system,BlinkMacSystemFont,Inter,sans-serif" font-size="27" font-weight="600" letter-spacing="-0.6">${safeInit}</text></svg>`;
        case 'copper-mono':
          return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><rect width="80" height="80" fill="#B77F66"/><circle cx="40" cy="40" r="34" fill="none" stroke="rgba(248,247,242,0.28)" stroke-width="1.5"/><text x="40" y="49" text-anchor="middle" fill="#F8F7F2" font-family="-apple-system,BlinkMacSystemFont,Inter,sans-serif" font-size="27" font-weight="600" letter-spacing="-0.6">${safeInit}</text></svg>`;
        case 'sand-mono':
          return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><rect width="80" height="80" fill="#EAE8DC"/><circle cx="40" cy="40" r="34" fill="none" stroke="rgba(23,35,31,0.14)" stroke-width="1.5"/><text x="40" y="49" text-anchor="middle" fill="#17231F" font-family="-apple-system,BlinkMacSystemFont,Inter,sans-serif" font-size="27" font-weight="600" letter-spacing="-0.6">${safeInit}</text></svg>`;
        case 'solar-horizon':
          return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><rect width="80" height="80" fill="#17231F"/><circle cx="40" cy="40" r="18" fill="#C6D568"/><rect x="0" y="44" width="80" height="36" fill="#202C28"/><line x1="16" y1="44" x2="64" y2="44" stroke="#EAE8DC" stroke-width="2" stroke-linecap="round"/><line x1="24" y1="53" x2="56" y2="53" stroke="#83998A" stroke-width="2" stroke-linecap="round"/></svg>`;
        case 'see-prism':
          return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><rect width="80" height="80" fill="#202C28"/><polygon points="40,14 63,27 63,53 40,66 17,53 17,27" fill="none" stroke="#83998A" stroke-width="2.5"/><polygon points="40,22 55,31 55,49 40,58 25,49 25,31" fill="#17231F" stroke="#C6D568" stroke-width="2.2"/><circle cx="40" cy="40" r="6" fill="#C6D568"/></svg>`;
        case 'wave-pulse':
          return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><rect width="80" height="80" fill="#303936"/><path d="M12 42 Q22 22 32 42 T52 42 T68 42" fill="none" stroke="#C6D568" stroke-width="3.5" stroke-linecap="round"/><path d="M12 52 Q22 36 32 52 T52 52 T68 52" fill="none" stroke="#83998A" stroke-width="2" stroke-linecap="round" opacity="0.8"/></svg>`;
        case 'arch-home':
          return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><rect width="80" height="80" fill="#17231F"/><path d="M18 39 L40 21 L62 39" fill="none" stroke="#C6D568" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M25 36 V57 H55 V36" fill="none" stroke="#EAE8DC" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><rect x="35" y="44" width="10" height="13" rx="2" fill="#83998A"/></svg>`;
        case 'sage-mono':
        default:
          return `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><rect width="80" height="80" fill="#4F6958"/><circle cx="40" cy="40" r="34" fill="none" stroke="rgba(248,247,242,0.22)" stroke-width="1.5"/><text x="40" y="49" text-anchor="middle" fill="#F8F7F2" font-family="-apple-system,BlinkMacSystemFont,Inter,sans-serif" font-size="27" font-weight="600" letter-spacing="-0.6">${safeInit}</text></svg>`;
      }
    }

    const SEE_AVATAR_PRESETS = [
      { id: 'sage-mono', label: 'Sage' },
      { id: 'onyx-mono', label: 'Onyx' },
      { id: 'copper-mono', label: 'Copper' },
      { id: 'sand-mono', label: 'Ivory' },
      { id: 'solar-horizon', label: 'Horizon' },
      { id: 'see-prism', label: 'Prism' },
      { id: 'wave-pulse', label: 'Wave' },
      { id: 'arch-home', label: 'Home' }
    ];

    function loadSavedAvatar() {
      try {
        const rec = readAccountRecord(getActiveAccountKey());
        if (rec && rec.avatar && (rec.avatar.type === 'custom' || rec.avatar.type === 'preset')) {
          currentUserAvatar = { type: rec.avatar.type, id: rec.avatar.id || 'sage-mono', dataUrl: rec.avatar.dataUrl || '' };
        } else {
          currentUserAvatar = { type: 'preset', id: 'sage-mono', dataUrl: '' };
        }
      } catch {
        currentUserAvatar = { type: 'preset', id: 'sage-mono', dataUrl: '' };
      }
    }

    function saveCurrentAvatar() {
      try {
        saveAppState();
      } catch {}
    }

    function renderAllUserAvatars() {
      loadSavedAvatar();
      const initials = getUserInitials();
      const markup = (currentUserAvatar.type === 'custom' && currentUserAvatar.dataUrl)
        ? `<img src="${currentUserAvatar.dataUrl}" alt="Profile Photo">`
        : buildAvatarSvg(currentUserAvatar.id || 'sage-mono', initials);
      document.querySelectorAll('.see-user-avatar-slot').forEach((slot) => {
        slot.innerHTML = markup;
      });
      const removeBtn = document.getElementById('btnRemoveCustomAvatar');
      if (removeBtn) {
        removeBtn.style.display = currentUserAvatar.type === 'custom' ? 'inline-flex' : 'none';
      }
      renderAvatarPickerGrid();
    }

    function renderAvatarPickerGrid() {
      const grid = document.getElementById('avatarPickerGrid');
      if (!grid) return;
      const initials = getUserInitials();
      grid.innerHTML = SEE_AVATAR_PRESETS.map((p) => {
        const isActive = currentUserAvatar.type === 'preset' && currentUserAvatar.id === p.id;
        return `
          <button type="button" class="avatar-choice-btn ${isActive ? 'active' : ''}" onclick="selectAvatarPreset('${p.id}')">
            <span class="avatar-choice-circle">${buildAvatarSvg(p.id, initials)}</span>
            <span class="avatar-choice-name">${p.label}</span>
          </button>
        `;
      }).join('');
    }

    function openAvatarPickerModal() {
      renderAllUserAvatars();
      document.getElementById('modalAvatarPicker')?.classList.add('open');
    }

    function closeAvatarPickerModal() {
      document.getElementById('modalAvatarPicker')?.classList.remove('open');
    }

    function selectAvatarPreset(presetId) {
      currentUserAvatar = { type: 'preset', id: presetId, dataUrl: '' };
      saveCurrentAvatar();
      renderAllUserAvatars();
      if (typeof toast === 'function') toast('Profile avatar updated');
    }

    function handleAvatarFileUpload(event) {
      const file = event?.target?.files?.[0];
      if (!file || !file.type.startsWith('image/')) {
        if (typeof toast === 'function') toast('Please choose a valid image file.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const size = 256;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          const minDim = Math.min(img.width, img.height);
          const sx = (img.width - minDim) / 2;
          const sy = (img.height - minDim) / 2;
          ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
          currentUserAvatar = { type: 'custom', id: 'custom', dataUrl };
          saveCurrentAvatar();
          renderAllUserAvatars();
          if (typeof toast === 'function') toast('Profile photo updated');
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
      event.target.value = '';
    }

    /* ========================================================================
       LIVING ARCHITECTURAL SPLASH HERO (60FPS KEN BURNS + PARALLAX + GLASS PINS)
       ======================================================================== */
    const _splashHeroState = {
      running: false,
      rafId: 0,
      startTs: 0,
      targetPx: 0,
      targetPy: 0,
      curPx: 0,
      curPy: 0,
      tickTimer: null,
      sheenTimer: null,
      tickStep: 0,
      boundMove: null,
      boundLeave: null
    };

    function _triggerSplashSheen() {
      const btn = document.getElementById('btnGetStarted');
      if (!btn || !_splashHeroState.running) return;
      btn.classList.remove('sheen-sweep');
      void btn.offsetWidth;
      btn.classList.add('sheen-sweep');
      setTimeout(() => btn.classList.remove('sheen-sweep'), 960);
    }

    function _tickSplashHeroTelemetry() {
      if (!_splashHeroState.running) return;
      const solarSeq = ['3.4 kW', '3.5 kW', '3.6 kW', '3.4 kW', '3.3 kW', '3.5 kW'];
      const reserveSeq = ['78% LFP', '79% LFP', '79% LFP', '78% LFP', '78% LFP', '80% LFP'];
      _splashHeroState.tickStep = (_splashHeroState.tickStep + 1) % solarSeq.length;
      const solarEl = document.getElementById('splashPinSolarVal');
      const resEl = document.getElementById('splashPinReserveVal');
      if (solarEl) solarEl.innerText = solarSeq[_splashHeroState.tickStep];
      if (resEl) resEl.innerText = reserveSeq[_splashHeroState.tickStep];
    }

    function _loopSplashLivingHero(ts) {
      if (!_splashHeroState.running) {
        _splashHeroState.rafId = 0;
        return;
      }
      if (!_splashHeroState.startTs) _splashHeroState.startTs = ts;
      const elapsed = (ts - _splashHeroState.startTs) / 1000;

      // Smooth spring-damped pointer parallax
      _splashHeroState.curPx += (_splashHeroState.targetPx - _splashHeroState.curPx) * 0.06;
      _splashHeroState.curPy += (_splashHeroState.targetPy - _splashHeroState.curPy) * 0.06;

      // 1. Slow cinematic Ken Burns architectural camera drift on the dusk villa
      const img = document.getElementById('seeSplashHeroImg');
      if (img) {
        const scale = 1.036 + Math.sin(elapsed * 0.26) * 0.022;
        const driftX = Math.sin(elapsed * 0.21) * 8 - _splashHeroState.curPx * 9;
        const driftY = Math.cos(elapsed * 0.17) * 5 - _splashHeroState.curPy * 6;
        img.style.transform = `translate3d(${driftX.toFixed(2)}px, ${driftY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
      }

      // 2. Gentle breathing pulse on live lime beacons
      const dotScale = 0.90 + 0.18 * (0.5 + 0.5 * Math.sin(elapsed * 2.5));
      document.querySelectorAll('#screen-splash .see-pin-beacon').forEach((dot, idx) => {
        const p = 0.52 + 0.48 * (0.5 + 0.5 * Math.sin(elapsed * 2.4 + idx * 1.1));
        dot.style.opacity = p.toFixed(3);
        dot.style.transform = `scale(${dotScale.toFixed(3)})`;
      });

      // 3. Staggered floating motion + subtle depth parallax on the 3 glass telemetry pins
      if (elapsed > 1.55) {
        const blend = Math.min(1, (elapsed - 1.55) / 0.85);
        document.querySelectorAll('#seeSplashPins .see-hero-pin').forEach((pin, idx) => {
          if (pin.style.transition !== 'none') pin.style.transition = 'none';
          const floatY = Math.sin(elapsed * 1.05 + idx * 1.95) * 4.5 * blend;
          const floatX = Math.cos(elapsed * 0.72 + idx * 1.4) * 2.0 * blend;
          const px = (_splashHeroState.curPx * (11 + idx * 2.5)) * blend;
          const py = (_splashHeroState.curPy * (8 + idx * 1.8)) * blend;
          pin.style.transform = `translate3d(${(floatX + px).toFixed(2)}px, ${(floatY + py).toFixed(2)}px, 0)`;
        });
      }

      _splashHeroState.rafId = requestAnimationFrame(_loopSplashLivingHero);
    }

    function startSplashLivingHero() {
      const splash = document.getElementById('screen-splash');
      if (!splash) return;
      stopSplashLivingHero();
      _splashHeroState.running = true;
      _splashHeroState.startTs = 0;
      _splashHeroState.targetPx = 0;
      _splashHeroState.targetPy = 0;
      _splashHeroState.curPx = 0;
      _splashHeroState.curPy = 0;

      // Choreographed staggered reveal (works smoothly regardless of OS reduced-motion)
      splash.classList.remove('splash-choreo-ready');
      splash.classList.add('splash-choreo-init');
      document.querySelectorAll('#seeSplashPins .see-hero-pin').forEach(p => {
        p.style.transition = '';
        p.style.transform = '';
      });
      void splash.offsetWidth;
      requestAnimationFrame(() => {
        if (!_splashHeroState.running) return;
        splash.classList.remove('splash-choreo-init');
        splash.classList.add('splash-choreo-ready');
      });

      // Desktop subtle cursor depth parallax
      _splashHeroState.boundMove = (e) => {
        if (!window.matchMedia('(pointer: fine)').matches) return;
        const rect = splash.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        _splashHeroState.targetPx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        _splashHeroState.targetPy = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      };
      _splashHeroState.boundLeave = () => {
        _splashHeroState.targetPx = 0;
        _splashHeroState.targetPy = 0;
      };
      splash.addEventListener('pointermove', _splashHeroState.boundMove, { passive: true });
      splash.addEventListener('pointerleave', _splashHeroState.boundLeave, { passive: true });

      _splashHeroState.rafId = requestAnimationFrame(_loopSplashLivingHero);
      _splashHeroState.tickTimer = setInterval(_tickSplashHeroTelemetry, 3400);
      _splashHeroState.sheenTimer = setInterval(_triggerSplashSheen, 6600);
      setTimeout(_triggerSplashSheen, 1800);
    }

    function stopSplashLivingHero() {
      _splashHeroState.running = false;
      if (_splashHeroState.rafId) {
        cancelAnimationFrame(_splashHeroState.rafId);
        _splashHeroState.rafId = 0;
      }
      if (_splashHeroState.tickTimer) {
        clearInterval(_splashHeroState.tickTimer);
        _splashHeroState.tickTimer = null;
      }
      if (_splashHeroState.sheenTimer) {
        clearInterval(_splashHeroState.sheenTimer);
        _splashHeroState.sheenTimer = null;
      }
      const splash = document.getElementById('screen-splash');
      if (splash && _splashHeroState.boundMove) {
        splash.removeEventListener('pointermove', _splashHeroState.boundMove);
        splash.removeEventListener('pointerleave', _splashHeroState.boundLeave);
        _splashHeroState.boundMove = null;
        _splashHeroState.boundLeave = null;
      }
    }

    /* ========================================================================
       SIGNATURE IN-APP MOTION SUITE (ALL 6 FLAGSHIP 60FPS INTERACTION ENGINES)
       ======================================================================== */

    // 1. 60fps Spring-Rolling Telemetry Numerals
    function animateSpringNumber(el, targetVal, formatter, durationMs = 400, overrideStartVal) {
      if (!el || typeof targetVal !== 'number' || Number.isNaN(targetVal)) return;
      const fmt = typeof formatter === 'function' ? formatter : (v => String(v));
      if (el._springRaf) {
        cancelAnimationFrame(el._springRaf);
        el._springRaf = 0;
      }
      const hasPrev = typeof el._springVal === 'number' && !Number.isNaN(el._springVal);
      const startVal = (typeof overrideStartVal === 'number')
        ? overrideStartVal
        : (hasPrev ? el._springVal : targetVal);

      if (Math.abs(targetVal - startVal) < 0.001) {
        el._springVal = targetVal;
        el.innerText = fmt(targetVal);
        return;
      }
      const startTs = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - startTs) / Math.max(120, durationMs));
        // Smooth cubic-out spring settle
        const eased = 1 - Math.pow(1 - t, 3);
        const cur = startVal + (targetVal - startVal) * eased;
        el._springVal = cur;
        el.innerText = fmt(cur);
        if (t < 1) {
          el._springRaf = requestAnimationFrame(step);
        } else {
          el._springVal = targetVal;
          el.innerText = fmt(targetVal);
          el._springRaf = 0;
        }
      };
      el._springRaf = requestAnimationFrame(step);
    }

    // 2. Tactile Sliding Spring Glass Pill on Segmented Controls
    function syncSlidingPill(containerSelector, activeSelector) {
      const container = document.querySelector(containerSelector);
      if (!container) return;
      const activeEl = container.querySelector(activeSelector);
      if (!activeEl) return;
      let pill = container.querySelector(':scope > .see-slide-pill');
      if (!pill) {
        pill = document.createElement('div');
        pill.className = 'see-slide-pill';
        pill.setAttribute('aria-hidden', 'true');
        container.prepend(pill);
        container.classList.add('has-slide-pill');
      }
      const left = activeEl.offsetLeft;
      const width = activeEl.offsetWidth;
      if (width > 0) {
        pill.style.width = width + 'px';
        pill.style.transform = `translate3d(${left}px, 0, 0)`;
      }
    }

    function syncAllSlidingPills() {
      syncSlidingPill('.f-seg-switch', '.f-seg-btn.active');
      syncSlidingPill('.insights-tabs-bar', '.insights-tab-btn.active');
      syncSlidingPill('.devices-tab-pills', '.dev-tab-pill.active');
    }

    // 3. Living Liquid Surface Wave + Micro-Bubbles inside Home Energy Vessel
    const _vesselWaveEngine = { running: false, rafId: 0, startTs: 0 };

    function _loopVesselWave(ts) {
      if (!_vesselWaveEngine.running) {
        _vesselWaveEngine.rafId = 0;
        return;
      }
      if (!_vesselWaveEngine.startTs) _vesselWaveEngine.startTs = ts;
      const t = (ts - _vesselWaveEngine.startTs) / 1000;

      const backEl = document.getElementById('homeVesselWaveBack');
      const frontEl = document.getElementById('homeVesselWaveFront');
      const loadFactor = Math.min(2.0, 0.75 + (typeof houseLoadKw === 'number' ? houseLoadKw * 0.22 : 0.4) + (typeof isSurge !== 'undefined' && isSurge ? 0.45 : 0));
      const amp = 2.6 + Math.min(1.6, loadFactor * 0.55);

      if (frontEl && backEl) {
        const p1 = t * (1.85 * loadFactor);
        const p2 = t * (1.32 * loadFactor) + 1.8;
        const y0 = 9.5 + Math.sin(p1) * amp;
        const yc1 = 9.5 + Math.sin(p1 + 1.55) * (amp * 1.25);
        const ym = 9.5 + Math.sin(p1 + 3.14) * amp;
        const yc2 = 9.5 + Math.sin(p1 + 4.71) * (amp * 1.25);
        const y2 = 9.5 + Math.sin(p1 + 6.28) * amp;
        frontEl.setAttribute('d', `M 0 ${y0.toFixed(2)} Q 30 ${yc1.toFixed(2)}, 60 ${ym.toFixed(2)} Q 90 ${yc2.toFixed(2)}, 120 ${y2.toFixed(2)} L 120 18 L 0 18 Z`);

        const b0 = 8.8 + Math.sin(p2) * (amp * 0.85);
        const bc1 = 8.8 + Math.sin(p2 + 1.55) * (amp * 1.05);
        const bm = 8.8 + Math.sin(p2 + 3.14) * (amp * 0.85);
        const bc2 = 8.8 + Math.sin(p2 + 4.71) * (amp * 1.05);
        const b2 = 8.8 + Math.sin(p2 + 6.28) * (amp * 0.85);
        backEl.setAttribute('d', `M 0 ${b0.toFixed(2)} Q 30 ${bc1.toFixed(2)}, 60 ${bm.toFixed(2)} Q 90 ${bc2.toFixed(2)}, 120 ${b2.toFixed(2)} L 120 18 L 0 18 Z`);
      }

      // Delicate rising micro-bubbles when solar is charging
      const bubblesWrap = document.getElementById('homeVesselBubbles');
      if (bubblesWrap && bubblesWrap.classList.contains('charging')) {
        const bubs = bubblesWrap.querySelectorAll('.f-v-bub');
        bubs.forEach((b, idx) => {
          const cycle = ((t * (0.38 + idx * 0.09) + idx * 0.27) % 1);
          const yOff = -cycle * 86;
          const xSway = Math.sin(t * 2.2 + idx * 1.9) * 3.5;
          const op = Math.sin(cycle * Math.PI) * 0.68;
          b.style.transform = `translate3d(${xSway.toFixed(1)}px, ${yOff.toFixed(1)}px, 0)`;
          b.style.opacity = op.toFixed(3);
        });
      }

      _vesselWaveEngine.rafId = requestAnimationFrame(_loopVesselWave);
    }

    function startHomeVesselWave() {
      if (_vesselWaveEngine.running) return;
      _vesselWaveEngine.running = true;
      _vesselWaveEngine.startTs = 0;
      _vesselWaveEngine.rafId = requestAnimationFrame(_loopVesselWave);
    }

    function stopHomeVesselWave() {
      _vesselWaveEngine.running = false;
      if (_vesselWaveEngine.rafId) {
        cancelAnimationFrame(_vesselWaveEngine.rafId);
        _vesselWaveEngine.rafId = 0;
      }
    }

    // 4. 60fps Traveling Energy Photon Packets Along 3D Villa Conduits
    const _flowPhotonEngine = { running: false, rafId: 0, startTs: 0, nodes: [] };

    function _ensureFlowPhotonNodes(layer) {
      if (_flowPhotonEngine.nodes.length > 0 && layer.childElementCount > 0) return;
      layer.innerHTML = '';
      _flowPhotonEngine.nodes = [];
      const routes = [
        { key: 'solar', pathId: 'flowLineSolar', count: 3, color: '#C6D568' },
        { key: 'grid',  pathId: 'flowLineGrid',  count: 3, color: '#EAE8DC' },
        { key: 'bat',   pathId: 'flowLineBattery', count: 3, color: '#B77F66' },
        { key: 'home',  pathId: 'flowLineHome',  count: 4, color: '#C6D568' }
      ];
      const svgNS = 'http://www.w3.org/2000/svg';
      routes.forEach(rt => {
        for (let i = 0; i < rt.count; i++) {
          const tail2 = document.createElementNS(svgNS, 'circle');
          tail2.setAttribute('r', '2.1');
          const tail1 = document.createElementNS(svgNS, 'circle');
          tail1.setAttribute('r', '3.0');
          const head = document.createElementNS(svgNS, 'circle');
          head.setAttribute('r', '4.2');
          layer.appendChild(tail2);
          layer.appendChild(tail1);
          layer.appendChild(head);
          _flowPhotonEngine.nodes.push({
            key: rt.key,
            pathId: rt.pathId,
            color: rt.color,
            phase: i / rt.count,
            head, tail1, tail2
          });
        }
      });
    }

    function _loopFlowPhotons(ts) {
      if (!_flowPhotonEngine.running) {
        _flowPhotonEngine.rafId = 0;
        return;
      }
      if (!_flowPhotonEngine.startTs) _flowPhotonEngine.startTs = ts;
      const t = (ts - _flowPhotonEngine.startTs) / 1000;

      const layer = document.getElementById('flowPhotonLayer');
      if (layer) {
        _ensureFlowPhotonNodes(layer);
        const hasSolar = typeof powerSetup !== 'undefined' && !!powerSetup.hasSolar;
        const hasBat = typeof powerSetup !== 'undefined' && !!powerSetup.hasBattery;
        const surge = typeof isSurge !== 'undefined' && !!isSurge;
        const outage = typeof isBlackout !== 'undefined' && !!isBlackout;
        const load = typeof houseLoadKw === 'number' ? houseLoadKw : 3.4;

        const speeds = {
          solar: hasSolar ? (surge ? 0.62 : 0.36) : 0,
          grid:  outage ? 0 : Math.max(0.18, Math.min(0.55, load * 0.11)),
          bat:   (hasBat && outage) ? 0.54 : ((hasBat && surge && hasSolar) ? -0.34 : 0),
          home:  load > 0.05 ? Math.max(0.28, Math.min(0.65, load * 0.14)) : 0
        };

        for (let i = 0; i < _flowPhotonEngine.nodes.length; i++) {
          const n = _flowPhotonEngine.nodes[i];
          const spd = speeds[n.key];
          const pathEl = document.getElementById(n.pathId);
          if (!pathEl || Math.abs(spd) < 0.01 || pathEl.classList.contains('paused')) {
            n.head.style.opacity = '0';
            n.tail1.style.opacity = '0';
            n.tail2.style.opacity = '0';
            continue;
          }
          const len = pathEl.getTotalLength();
          if (!len) continue;
          const reverse = spd < 0;
          const rawProg = ((t * Math.abs(spd) + n.phase) % 1);
          const prog = reverse ? (1 - rawProg) : rawProg;
          const stepBack = reverse ? 0.036 : -0.036;

          const pHead = pathEl.getPointAtLength(Math.max(0, Math.min(1, prog)) * len);
          const pT1 = pathEl.getPointAtLength(Math.max(0, Math.min(1, prog + stepBack)) * len);
          const pT2 = pathEl.getPointAtLength(Math.max(0, Math.min(1, prog + stepBack * 2)) * len);
          const edgeFade = Math.sin(rawProg * Math.PI);
          const col = (n.key === 'bat' && reverse) ? '#C6D568' : (pathEl.getAttribute('stroke') || n.color);

          n.head.setAttribute('cx', pHead.x.toFixed(1));
          n.head.setAttribute('cy', pHead.y.toFixed(1));
          n.head.setAttribute('fill', col);
          n.head.style.opacity = (0.95 * edgeFade).toFixed(3);

          n.tail1.setAttribute('cx', pT1.x.toFixed(1));
          n.tail1.setAttribute('cy', pT1.y.toFixed(1));
          n.tail1.setAttribute('fill', col);
          n.tail1.style.opacity = (0.48 * edgeFade).toFixed(3);

          n.tail2.setAttribute('cx', pT2.x.toFixed(1));
          n.tail2.setAttribute('cy', pT2.y.toFixed(1));
          n.tail2.setAttribute('fill', col);
          n.tail2.style.opacity = (0.20 * edgeFade).toFixed(3);
        }

        const hubCore = document.querySelector('#flowStageHud .flow-hub-core');
        if (hubCore) {
          const s = 1 + Math.sin(t * 2.8) * 0.07;
          hubCore.style.transform = `translate(-50%, -50%) scale(${s.toFixed(3)})`;
        }
      }

      _flowPhotonEngine.rafId = requestAnimationFrame(_loopFlowPhotons);
    }

    function startFlowPhotons() {
      if (_flowPhotonEngine.running) return;
      _flowPhotonEngine.running = true;
      _flowPhotonEngine.startTs = 0;
      _flowPhotonEngine.rafId = requestAnimationFrame(_loopFlowPhotons);
    }

    function stopFlowPhotons() {
      _flowPhotonEngine.running = false;
      if (_flowPhotonEngine.rafId) {
        cancelAnimationFrame(_flowPhotonEngine.rafId);
        _flowPhotonEngine.rafId = 0;
      }
    }

    // 5. Smooth Morphing Insights SVG Curve (Day <-> Week <-> Month)
    let _prevInsightsSamples = null;
    let _insightsMorphRaf = 0;

    function _resampleChartCoords(coords, count = 13) {
      if (!coords || coords.length === 0) return [];
      const out = [];
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1);
        const fIdx = u * (coords.length - 1);
        const lo = Math.floor(fIdx);
        const hi = Math.min(coords.length - 1, lo + 1);
        const frac = fIdx - lo;
        out.push({
          x: coords[lo].x + (coords[hi].x - coords[lo].x) * frac,
          y: coords[lo].y + (coords[hi].y - coords[lo].y) * frac
        });
      }
      return out;
    }

    function morphInsightsCurve(lineEl, areaEl, targetCoords, yBottom) {
      if (!lineEl || !areaEl || !targetCoords || targetCoords.length < 2) return;
      const targetSamples = _resampleChartCoords(targetCoords, 13);
      if (!_prevInsightsSamples) {
        const d = buildSmoothSvgPath(targetCoords);
        lineEl.setAttribute('d', d);
        areaEl.setAttribute('d', `${d} L ${targetCoords[targetCoords.length - 1].x.toFixed(1)} ${yBottom} L ${targetCoords[0].x.toFixed(1)} ${yBottom} Z`);
        _prevInsightsSamples = targetSamples;
        return;
      }
      if (_insightsMorphRaf) cancelAnimationFrame(_insightsMorphRaf);
      const fromSamples = _prevInsightsSamples;
      const startTs = performance.now();
      const duration = 300;
      const step = (now) => {
        const raw = Math.min(1, (now - startTs) / duration);
        const ease = 1 - Math.pow(1 - raw, 3);
        const cur = targetSamples.map((pt, i) => ({
          x: fromSamples[i].x + (pt.x - fromSamples[i].x) * ease,
          y: fromSamples[i].y + (pt.y - fromSamples[i].y) * ease
        }));
        const d = buildSmoothSvgPath(cur);
        lineEl.setAttribute('d', d);
        areaEl.setAttribute('d', `${d} L ${cur[cur.length - 1].x.toFixed(1)} ${yBottom} L ${cur[0].x.toFixed(1)} ${yBottom} Z`);
        _prevInsightsSamples = cur;
        if (raw < 1) {
          _insightsMorphRaf = requestAnimationFrame(step);
        } else {
          const finalD = buildSmoothSvgPath(targetCoords);
          lineEl.setAttribute('d', finalD);
          areaEl.setAttribute('d', `${finalD} L ${targetCoords[targetCoords.length - 1].x.toFixed(1)} ${yBottom} L ${targetCoords[0].x.toFixed(1)} ${yBottom} Z`);
          _prevInsightsSamples = targetSamples;
          _insightsMorphRaf = 0;
        }
      };
      _insightsMorphRaf = requestAnimationFrame(step);
    }

    // 6. Tactile STS Token Vault Unlock Reveal (Self-Drawing Check + Staggered Cipher Settle)
    let _vaultRevealTimer = null;

    function animateStsVaultReveal(fullToken) {
      const emblem = document.getElementById('vaultVerifiedEmblem');
      const tokEl = document.getElementById('vaultTokenNumber');
      if (emblem) {
        emblem.classList.remove('draw-active');
        void emblem.offsetWidth;
        requestAnimationFrame(() => emblem.classList.add('draw-active'));
      }
      if (!tokEl || !fullToken) return;
      tokEl.dataset.fullToken = fullToken;
      const groups = String(fullToken).trim().split(/\s+/);
      tokEl.innerHTML = groups.map((g, idx) => `<span class="vault-tok-group scrambling" data-idx="${idx}">${g}</span>`).join('');
      const spans = Array.from(tokEl.querySelectorAll('.vault-tok-group'));

      if (_vaultRevealTimer) clearInterval(_vaultRevealTimer);
      const startTs = performance.now();
      _vaultRevealTimer = setInterval(() => {
        const elapsed = performance.now() - startTs;
        let allLocked = true;
        spans.forEach((sp, idx) => {
          const lockAt = 160 + idx * 110;
          if (elapsed >= lockAt) {
            sp.innerText = groups[idx];
            sp.classList.remove('scrambling');
            sp.classList.add('locked');
          } else {
            allLocked = false;
            sp.innerText = String(Math.floor(1000 + Math.random() * 9000));
          }
        });
        if (allLocked) {
          clearInterval(_vaultRevealTimer);
          _vaultRevealTimer = null;
        }
      }, 36);
    }

    // Screen-Aware Lifecycle Coordinator (zero wasted CPU on inactive tabs)
    function syncMotionEnginesForScreen(screenId) {
      if (screenId === 'home') startHomeVesselWave();
      else stopHomeVesselWave();

      if (screenId === 'flow') startFlowPhotons();
      else stopFlowPhotons();

      requestAnimationFrame(() => {
        syncAllSlidingPills();
      });
    }

    window.addEventListener('resize', () => {
      syncAllSlidingPills();
    }, { passive: true });
    window.addEventListener('load', () => {
      setTimeout(() => {
        syncAllSlidingPills();
        if (typeof currentScreen === 'string') syncMotionEnginesForScreen(currentScreen);
      }, 80);
    });

    // Global tactile touch illumination delegate (covers every button, modal, card, and interactive control)
    const _TOUCH_GLOW_SEL = 'button:not(:disabled), [onclick], .flagship-avatar-btn, .flagship-status-pill, .flagship-icon-btn, .source-col, .home-alert-banner, .home-alert-btn, .home-disco-bar, .f-energy-capsule, .f-vs-row, .f-pill-primary, .f-pill-mid, .f-pill-sec, .appliance-item, .room-photo-card, .zone-scene-btn, .zone-legend-item, .device-item-card, .flow-stage-pill, .flow-node-card, .flow-sim-pill, .profile-spec-cell, .disco-menu-board-row, .vending-preset-btn, .vending-pay-opt, .vending-pay-cta, .vending-history-card, .option-selection-card, .back-btn-pill, .dock-tab, .dock-leaf-btn, .pill-threshold, .pill-channel, .avatar-choice-btn';
    document.addEventListener('pointerdown', (e) => {
      const target = e.target?.closest?.(_TOUCH_GLOW_SEL);
      if (!target) return;
      target.classList.add('see-touch-active');
      clearTimeout(target._touchGlowTimer);
      target._touchGlowTimer = setTimeout(() => target.classList.remove('see-touch-active'), 220);
    }, { passive: true });
