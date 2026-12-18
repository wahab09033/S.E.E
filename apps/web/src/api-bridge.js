/**
 * S.E.E. Live Backend & Hardware Bridge
 * Connects the S.E.E. frontend to the real Node.js backend:
 *  - Server-Sent Events (/api/telemetry/stream) for real-time Tuya CT Clamp & Solarman Inverter data
 *  - REST commands for Tuya smart plugs/20A breakers, Tuya AC IR blasters & VTPass DisCo STS vending
 *  - Live Hardware ID binding UI inside the Hardware & Sensor Hub modal
 */
(function initSeeLiveBridge() {
  if (typeof window === 'undefined' || !window.location.protocol.startsWith('http')) return;

  const bridgeState = {
    connected: false,
    adapters: { tuya: 'simulator', solarman: 'simulator', vtpass: 'simulator' },
    vendingConfig: { vtpassLive: false, vtpassMode: 'simulator', paystackEnabled: false, paystackPublicKey: '', requirePaymentProof: false },
    hardwareBindings: { ctClampDeviceId: '', solarmanStationId: '', irBlasterId: '', acRemoteId: '', deviceMap: {} },
    sse: null,
    syncingFromServer: false
  };

  function loadPaystackInlineScript() {
    if (typeof window.PaystackPop !== 'undefined') return Promise.resolve();
    return new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-see-paystack]');
      if (existing) {
        existing.addEventListener('load', resolve, { once: true });
        existing.addEventListener('error', reject, { once: true });
        return;
      }
      const sc = document.createElement('script');
      sc.src = 'https://js.paystack.co/v1/inline.js';
      sc.async = true;
      sc.dataset.seePaystack = '1';
      sc.onload = resolve;
      sc.onerror = () => reject(new Error('Failed to load Paystack checkout script.'));
      document.head.appendChild(sc);
    });
  }

  window.__seeVerifyMeterLive = async function ({ discoCode, meterNumber, meterType }) {
    if (!bridgeState.connected) return null;
    const resp = await apiFetch('/api/meters/verify', {
      method: 'POST',
      body: JSON.stringify({ discoCode, meterNumber, meterType })
    });
    return resp?.verification || null;
  };

  async function apiFetch(url, opts = {}) {
    const res = await fetch(url, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
      ...opts
    });
    const data = await res.json();
    if (!res.ok || data.ok === false) {
      const err = new Error(data.error || `HTTP ${res.status}`);
      err.status = res.status;
      err.data = data;
      if (res.status === 401 && !opts.skipAutoLock && !url.startsWith('/api/auth/')) {
        if (typeof triggerLockIfRegistered === 'function') {
          triggerLockIfRegistered(data.error || 'Session expired (3 min timeout). Re-enter your password.');
        }
      }
      throw err;
    }
    return data;
  }

  function injectHardwareBridgePanel() {
    const modalContent = document.querySelector('#modalHardwarePairing .modal-sheet-content');
    if (!modalContent || document.getElementById('seeLiveBridgePanel')) return;

    const panel = document.createElement('div');
    panel.id = 'seeLiveBridgePanel';
    panel.style.cssText = 'margin-top:12px; padding:12px; background:#17231F; color:#EAE8DC; border-radius:14px; border:1px solid #303936;';
    panel.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
        <span style="font-size:12px; font-weight:800; color:#C6D568; text-transform:uppercase; letter-spacing:0.5px;">Live Backend Bridge</span>
        <span id="bridgeConnPill" style="font-size:12px; font-weight:800; color:#C6D568;">Connected</span>
      </div>
      <div id="bridgeAdapterBadges" style="display:grid; grid-template-columns:repeat(3,1fr); gap:6px; margin-bottom:10px; font-size:12px;">
        <div style="background:#202C28; border:1px solid #303936; border-radius:8px; padding:6px; text-align:center;">
          <div style="color:#A5AAA0; font-size:11px;">Tuya IoT</div>
          <div id="badgeTuyaStatus" style="font-weight:800; color:#EAE8DC;">Simulator</div>
        </div>
        <div style="background:#202C28; border:1px solid #303936; border-radius:8px; padding:6px; text-align:center;">
          <div style="color:#A5AAA0; font-size:11px;">Solarman</div>
          <div id="badgeSolarmanStatus" style="font-weight:800; color:#EAE8DC;">Simulator</div>
        </div>
        <div style="background:#202C28; border:1px solid #303936; border-radius:8px; padding:6px; text-align:center;">
          <div style="color:#A5AAA0; font-size:11px;">VTPass STS</div>
          <div id="badgeVtpassStatus" style="font-weight:800; color:#EAE8DC;">Simulator</div>
        </div>
      </div>
      <div style="display:flex; flex-direction:column; gap:6px; margin-bottom:8px;">
        <input id="inputBindClampId" type="text" placeholder="Tuya DB CT Clamp Device ID (optional)" style="width:100%; padding:8px 10px; border-radius:8px; border:1px solid #303936; background:#202C28; color:#EAE8DC; font-size:12px; font-family:'JetBrains Mono',monospace;">
        <input id="inputBindStationId" type="text" placeholder="Solarman Inverter Station ID (optional)" style="width:100%; padding:8px 10px; border-radius:8px; border:1px solid #303936; background:#202C28; color:#EAE8DC; font-size:12px; font-family:'JetBrains Mono',monospace;">
        <input id="inputBindGeyserId" type="text" placeholder="Tuya 20A Geyser Breaker ID (dev-9)" style="width:100%; padding:8px 10px; border-radius:8px; border:1px solid #303936; background:#202C28; color:#EAE8DC; font-size:12px; font-family:'JetBrains Mono',monospace;">
      </div>
      <button type="button" id="btnSaveHardwareBindings" style="width:100%; padding:8px 10px; border-radius:9px; border:none; background:#C6D568; color:#17231F; font-size:12px; font-weight:800; cursor:pointer;">
        Save Real Hardware IDs
      </button>
    `;

    const doneBtn = modalContent.querySelector('button.btn-get-started');
    if (doneBtn) {
      modalContent.insertBefore(panel, doneBtn);
    } else {
      modalContent.appendChild(panel);
    }

    document.getElementById('btnSaveHardwareBindings')?.addEventListener('click', async () => {
      const ctClampDeviceId = (document.getElementById('inputBindClampId')?.value || '').trim();
      const solarmanStationId = (document.getElementById('inputBindStationId')?.value || '').trim();
      const geyserTuyaId = (document.getElementById('inputBindGeyserId')?.value || '').trim();
      try {
        await apiFetch('/api/system/config', {
          method: 'PATCH',
          body: JSON.stringify({
            hardwareBindings: { ctClampDeviceId, solarmanStationId }
          })
        });
        if (geyserTuyaId) {
          await apiFetch('/api/devices/dev-9/bind', {
            method: 'POST',
            body: JSON.stringify({ tuyaDeviceId: geyserTuyaId, switchCode: 'switch_1' })
          });
        }
        if (typeof window.toast === 'function') window.toast('Hardware IDs saved to S.E.E. server ✓');
      } catch (err) {
        if (typeof window.toast === 'function') window.toast('Failed to save bindings: ' + err.message);
      }
    });

    updateBridgeStatusUI();
  }

  function updateBridgeStatusUI() {
    const setBadge = (id, status) => {
      const el = document.getElementById(id);
      if (!el) return;
      const isLive = String(status).startsWith('live');
      el.innerText = isLive ? 'LIVE' : 'Simulator';
      el.style.color = isLive ? '#C6D568' : '#EAE8DC';
    };
    setBadge('badgeTuyaStatus', bridgeState.adapters.tuya);
    setBadge('badgeSolarmanStatus', bridgeState.adapters.solarman);
    setBadge('badgeVtpassStatus', bridgeState.adapters.vtpass);

    const b = bridgeState.hardwareBindings || {};
    const clampIn = document.getElementById('inputBindClampId');
    const stIn = document.getElementById('inputBindStationId');
    const geyIn = document.getElementById('inputBindGeyserId');
    if (clampIn && !clampIn.value && b.ctClampDeviceId) clampIn.value = b.ctClampDeviceId;
    if (stIn && !stIn.value && b.solarmanStationId) stIn.value = b.solarmanStationId;
    if (geyIn && !geyIn.value && b.deviceMap?.['dev-9']?.tuyaDeviceId) geyIn.value = b.deviceMap['dev-9'].tuyaDeviceId;
  }

  function applyTelemetryFrame(frame) {
    if (!frame || typeof frame !== 'object') return;
    bridgeState.syncingFromServer = true;
    try {
      const sineEl = document.getElementById('sineHzVal');
      if (sineEl && typeof frame.frequencyHz === 'number' && typeof frame.voltageV === 'number') {
        const tag = frame.isBlackout
          ? (frame.powerSetup?.hasBattery ? 'Inverter' : (frame.powerSetup?.hasGenerator ? 'Generator' : 'Grid Offline'))
          : (frame.source === 'simulator' ? '0.96 PF' : frame.source.toUpperCase());
        sineEl.innerText = `${frame.frequencyHz.toFixed(2)} Hz · ${frame.voltageV.toFixed(1)} V · ${tag}`;
      }
    } finally {
      bridgeState.syncingFromServer = false;
    }
  }

  function pauseBackgroundSync() {
    if (bridgeState.sse) {
      try { bridgeState.sse.close(); } catch {}
      bridgeState.sse = null;
    }
    if (bridgeState.pollTimer) {
      clearInterval(bridgeState.pollTimer);
      bridgeState.pollTimer = null;
    }
  }

  function connectTelemetryStream() {
    if (typeof EventSource === 'undefined') return;
    pauseBackgroundSync();
    let sseErrors = 0;
    const es = new EventSource('/api/telemetry/stream');
    es.addEventListener('telemetry', (evt) => {
      sseErrors = 0;
      try {
        const frame = JSON.parse(evt.data);
        applyTelemetryFrame(frame);
      } catch {}
    });
    es.onerror = () => {
      sseErrors++;
      if (sseErrors >= 2) {
        es.close();
        bridgeState.sse = null;
        if (!bridgeState.pollTimer) {
          bridgeState.pollTimer = setInterval(() => {
            const lockOv = document.getElementById('seeSessionLockOverlay');
            if (lockOv && lockOv.style.display === 'flex') return;
            apiFetch('/api/state').then((d) => {
              if (d?.telemetry) applyTelemetryFrame(d.telemetry);
            }).catch(() => {});
          }, 8000);
        }
        const pill = document.getElementById('bridgeConnPill');
        if (pill) { pill.innerText = 'Connected (Sync)'; pill.style.color = '#C6D568'; }
      } else {
        const pill = document.getElementById('bridgeConnPill');
        if (pill) { pill.innerText = 'Reconnecting…'; pill.style.color = '#E29B6D'; }
      }
    };
    es.onopen = () => {
      sseErrors = 0;
      const pill = document.getElementById('bridgeConnPill');
      if (pill) { pill.innerText = 'Connected'; pill.style.color = '#C6D568'; }
    };
    bridgeState.sse = es;
  }

  function wrapAppMutations() {
    if (bridgeState.mutationsWrapped) return;
    bridgeState.mutationsWrapped = true;
    // 1. Device toggle -> real Tuya plug / 20A breaker command
    if (typeof window.toggleDeviceState === 'function') {
      const origToggle = window.toggleDeviceState;
      window.toggleDeviceState = function (id) {
        const res = origToggle.apply(this, arguments);
        if (!bridgeState.syncingFromServer) {
          const dev = typeof window.householdDevices !== 'undefined'
            ? window.householdDevices.find(d => d.id === id)
            : null;
          apiFetch(`/api/devices/${encodeURIComponent(id)}/toggle`, {
            method: 'POST',
            body: JSON.stringify({ state: dev ? !!dev.state : undefined, confirmEssential: true })
          }).catch((err) => {
            if (err?.status === 429 && typeof window.toast === 'function') {
              window.toast(err.message);
            }
          });
        }
        return res;
      };
    }

    // 2. Climate control -> real Tuya Smart IR Blaster command
    const pushClimate = () => {
      if (bridgeState.syncingFromServer) return;
      apiFetch('/api/climate/control', {
        method: 'POST',
        body: JSON.stringify({
          power: typeof window.isAcOn !== 'undefined' ? window.isAcOn : true,
          temp: typeof window.currentTemp !== 'undefined' ? window.currentTemp : 24,
          mode: typeof window.currentClimateMode !== 'undefined' ? window.currentClimateMode : 'cool',
          fan: typeof window.currentClimateFan !== 'undefined' ? window.currentClimateFan : 'auto'
        })
      }).catch(() => {});
    };
    ['stepTemp', 'toggleACPower', 'setClimateMode', 'setClimateFan'].forEach(fnName => {
      if (typeof window[fnName] === 'function') {
        const orig = window[fnName];
        window[fnName] = function () {
          const r = orig.apply(this, arguments);
          pushClimate();
          return r;
        };
      }
    });

    // 3. System configuration sync (Power Setup, Telemetry Mode, Outages)
    const pushConfig = () => {
      if (bridgeState.syncingFromServer) return;
      apiFetch('/api/system/config', {
        method: 'PATCH',
        body: JSON.stringify({
          powerSetup: typeof window.powerSetup !== 'undefined' ? window.powerSetup : undefined,
          telemetryMode: typeof window.telemetryMode !== 'undefined' ? window.telemetryMode : undefined,
          pairedHardware: typeof window.pairedHardware !== 'undefined' ? window.pairedHardware : undefined,
          meterType: typeof window.onboardMeterType !== 'undefined' ? window.onboardMeterType : undefined,
          isBlackout: typeof window.isBlackout !== 'undefined' ? window.isBlackout : undefined,
          isSurge: typeof window.isSurge !== 'undefined' ? window.isSurge : undefined
        })
      }).catch(() => {});
    };
    ['setPowerSetup', 'setTelemetryMode', 'toggleHardwareDevice', 'simulateOutage', 'simulateSolarSurge', 'setOnboardMeterType'].forEach(fnName => {
      if (typeof window[fnName] === 'function') {
        const orig = window[fnName];
        window[fnName] = function () {
          const r = orig.apply(this, arguments);
          pushConfig();
          return r;
        };
      }
    });

    // 3b. Meter Onboarding completion -> persist to backend & localStorage
    if (typeof window.submitOnboardingMeter === 'function') {
      const origOnboard = window.submitOnboardingMeter;
      window.submitOnboardingMeter = function () {
        const r = origOnboard.apply(this, arguments);
        try { localStorage.setItem('see_onboarded_v2', '1'); } catch {}
        pushConfig();
        return r;
      };
    }

    // 4. Hardware Pairing Modal hook
    if (typeof window.openHardwarePairingModal === 'function') {
      const origOpen = window.openHardwarePairingModal;
      window.openHardwarePairingModal = function () {
        const r = origOpen.apply(this, arguments);
        injectHardwareBridgePanel();
        updateBridgeStatusUI();
        return r;
      };
    }

    // 5. Phase 1 Production VTPass + Paystack STS Vending Bridge
    if (typeof window.executeSTSPayment === 'function') {
      const origPay = window.executeSTSPayment;
      window.executeSTSPayment = async function () {
        const vc = bridgeState.vendingConfig || {};
        const vctx = typeof window.__seeGetVendingContext === 'function'
          ? window.__seeGetVendingContext()
          : { isValid: true, amountNgn: 5000, discoCode: 'IKEDC', meterNumber: '0142 8920 412', meterType: 'prepaid' };
        if (!vctx.isValid || vctx.amountNgn < 500) {
          if (typeof window.toast === 'function') window.toast('Enter a valid amount between ₦500 and ₦500,000.');
          return;
        }
        const amountNgn = vctx.amountNgn;
        const meterNumber = vctx.meterNumber;
        const discoCode = vctx.discoCode;
        const meterType = vctx.meterType;
        const contactInput = (document.getElementById('vendingContactInput')?.value || '').trim();
        const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactInput) ? contactInput : 'customer@myseehub.app';
        const phone = contactInput.replace(/[^0-9+]/g, '').length >= 10 ? contactInput.replace(/[^0-9+]/g, '') : '08011111111';

        // LIVE MODE (VTPass Live/Sandbox + Paystack Checkout)
        if (bridgeState.connected && vc.requirePaymentProof) {
          if (!vc.paystackEnabled) {
            if (typeof window.toast === 'function') {
              window.toast('Live vending requires PAYSTACK_PUBLIC_KEY & PAYSTACK_SECRET_KEY configured on the server.');
            }
            return;
          }
          const payBtn = document.getElementById('vendingPayBtn');
          if (payBtn) { payBtn.disabled = true; payBtn.innerText = 'Opening Secure Paystack Checkout…'; }
          try {
            const init = await apiFetch('/api/vending/paystack/initialize', {
              method: 'POST',
              body: JSON.stringify({ amountNgn, email, discoCode, meterNumber, meterType })
            });
            await loadPaystackInlineScript();
            const handlePaystackSuccess = async (psResp) => {
              try {
                if (typeof window.toast === 'function') window.toast(`Payment confirmed — vending ${discoCode} ${meterNumber}…`);
                await apiFetch('/api/vending/paystack/verify', {
                  method: 'POST',
                  body: JSON.stringify({ reference: psResp.reference })
                });
                const idemKey = `vend-live-${psResp.reference}`;
                const vendResp = await apiFetch('/api/vending/pay', {
                  method: 'POST',
                  headers: { 'Idempotency-Key': idemKey },
                  body: JSON.stringify({
                    discoCode,
                    meterNumber,
                    meterType,
                    amountNgn,
                    phone,
                    paymentReference: psResp.reference,
                    method: vc.vtpassMode === 'sandbox' ? 'Paystack Test' : 'Paystack Live'
                  })
                });
                const rcp = vendResp?.receipt;
                if (rcp && typeof window.__seeRecordLiveVendReceipt === 'function') {
                  window.__seeRecordLiveVendReceipt(rcp, vc.vtpassMode === 'sandbox' ? 'Paystack Test' : 'Paystack Live');
                }
              } catch (err) {
                console.error('[S.E.E. Live Vend Error]', err);
                if (typeof window.toast === 'function') window.toast(err.message || 'Token vending failed for ' + discoCode + ' ' + meterNumber);
              } finally {
                if (typeof window.renderVendingCalculator === 'function') window.renderVendingCalculator();
              }
            };

            const handler = window.PaystackPop.setup({
              key: init.publicKey || vc.paystackPublicKey,
              email,
              amount: Math.round(amountNgn * 100),
              currency: 'NGN',
              ref: init.reference,
              onClose: function () {
                if (typeof window.renderVendingCalculator === 'function') window.renderVendingCalculator();
                if (typeof window.toast === 'function') window.toast('Payment window closed.');
              },
              callback: function (psResp) {
                handlePaystackSuccess(psResp);
              }
            });
            handler.openIframe();
          } catch (err) {
            if (typeof window.renderVendingCalculator === 'function') window.renderVendingCalculator();
            if (typeof window.toast === 'function') window.toast(err.message || 'Unable to start Paystack checkout.');
          }
          return;
        }

        // SIMULATOR MODE (No VTPass/Paystack keys set yet)
        const r = origPay.apply(this, arguments);
        const idemKey = `vend-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        apiFetch('/api/vending/pay', {
          method: 'POST',
          headers: { 'Idempotency-Key': idemKey },
          body: JSON.stringify({ discoCode, meterNumber, meterType, amountNgn, phone })
        }).then((resp) => {
          if (resp?.receipt?.token) {
            const tokEl = document.getElementById('vaultTokenNumber');
            const metaEl = document.getElementById('vaultMetaSummary');
            if (tokEl) tokEl.innerText = resp.receipt.token;
            if (metaEl) metaEl.innerText = `Paid ₦${resp.receipt.amountNgn.toLocaleString()} · ${resp.receipt.provider} · Request ID: ${resp.receipt.txId}`;
          }
        }).catch(() => {});
        return r;
      };
    }
  }

  let accountPushTimer = null;
  window.__seePushAccountRecord = function (meterKey, snapshot) {
    if (!bridgeState.connected || !meterKey) return;
    const digits = String(meterKey).replace(/\D/g, '').slice(0, 13);
    if (digits.length < 11) return;
    if (accountPushTimer) clearTimeout(accountPushTimer);
    accountPushTimer = setTimeout(() => {
      apiFetch(`/api/accounts/${digits}`, {
        method: 'PUT',
        body: JSON.stringify(snapshot)
      }).catch(() => {});
    }, 180);
  };

  window.__seeFetchAccountRecord = async function (meterKey) {
    if (!bridgeState.connected || !meterKey) return null;
    const digits = String(meterKey).replace(/\D/g, '').slice(0, 13);
    if (digits.length < 11) return null;
    try {
      const resp = await apiFetch(`/api/accounts/${digits}`);
      return resp?.found ? resp.account : null;
    } catch {
      return null;
    }
  };

  window.__seeDeleteMeterAccount = async function (meterKey) {
    if (!bridgeState.connected || !meterKey) return false;
    const digits = String(meterKey).replace(/\D/g, '').slice(0, 13);
    if (digits.length < 11) return false;
    await apiFetch(`/api/accounts/${digits}`, { method: 'DELETE' });
    return true;
  };

  /* ── Selectable Auto-Lock Timeout (3m / 15m / 1h / 24h) & Inactivity Refresh ── */
  const ALLOWED_TIMEOUT_MINS = [3, 15, 60, 1440];
  let sessionCountdownTimer = null;
  let sessionExpiresAtMs = 0;
  let lastSlideRefreshMs = 0;

  function getSelectedTimeoutMin() {
    try {
      const saved = parseInt(localStorage.getItem('see_session_timeout_min') || '3', 10);
      return ALLOWED_TIMEOUT_MINS.includes(saved) ? saved : 3;
    } catch {
      return 3;
    }
  }

  function formatTimeoutLabel(mins) {
    if (mins >= 1440) return '24 hours';
    if (mins >= 60) return '1 hour';
    return `${mins} min`;
  }

  function syncTimeoutSelectorUI() {
    const activeMin = getSelectedTimeoutMin();
    document.querySelectorAll('#seeTimeoutSelector .see-timeout-pill').forEach((btn) => {
      const val = parseInt(btn.getAttribute('data-timeout-min') || '0', 10);
      btn.classList.toggle('active', val === activeMin);
    });
  }

  function slideSessionOnActivity() {
    if (!sessionExpiresAtMs || Date.now() >= sessionExpiresAtMs) return;
    const { hasRegistered } = getStoredAuthIdentity();
    if (!hasRegistered) return;
    const now = Date.now();
    // Refresh server session silently at most once every 45s while user is actively interacting
    if (now - lastSlideRefreshMs < 45_000) return;
    lastSlideRefreshMs = now;
    const mins = getSelectedTimeoutMin();
    apiFetch('/api/auth/session-timeout', {
      method: 'POST',
      skipAutoLock: true,
      body: JSON.stringify({ sessionTimeoutMin: mins })
    }).then((resp) => {
      if (resp?.sessionExpiresAt) {
        sessionExpiresAtMs = resp.sessionExpiresAt;
        try { localStorage.setItem('see_session_expires_at', String(resp.sessionExpiresAt)); } catch {}
      }
    }).catch(() => {});
  }

  ['pointerdown', 'keydown'].forEach((evtName) => {
    window.addEventListener(evtName, slideSessionOnActivity, { passive: true });
  });

  function formatSpacedMeter(digits) {
    const clean = String(digits || '').replace(/\D/g, '').slice(0, 13);
    return clean.replace(/(\d{4})(\d{4})(\d+)/, '$1 $2 $3').trim();
  }

  function getStoredAuthIdentity() {
    try {
      const meter = localStorage.getItem('see_auth_meter') || '';
      const email = localStorage.getItem('see_auth_email') || '';
      return { meter, email, hasRegistered: Boolean(meter || email) };
    } catch {
      return { meter: '', email: '', hasRegistered: false };
    }
  }

  function persistAuthSessionMeta(user, expiresAt) {
    const exp = Number(expiresAt) || (Date.now() + getSelectedTimeoutMin() * 60 * 1000);
    sessionExpiresAtMs = exp;
    lastSlideRefreshMs = Date.now();
    try {
      if (user?.meterKey) {
        localStorage.setItem('see_auth_meter', user.meterKey);
        localStorage.removeItem('see_auth_email');
      } else if (user?.email) {
        localStorage.setItem('see_auth_email', user.email);
        localStorage.removeItem('see_auth_meter');
      }
      localStorage.setItem('see_session_expires_at', String(exp));
    } catch {}
    startSessionCountdown(exp);
  }

  function stopSessionCountdown() {
    if (sessionCountdownTimer) {
      clearInterval(sessionCountdownTimer);
      sessionCountdownTimer = null;
    }
    sessionExpiresAtMs = 0;
  }

  function showSessionLockOverlay(reasonMsg, headingTitle) {
    const overlay = document.getElementById('seeSessionLockOverlay');
    if (!overlay) return;
    pauseBackgroundSync();
    // If already open, never wipe the user's in-progress password input!
    if (overlay.style.display === 'flex') return;
    const { meter, email } = getStoredAuthIdentity();
    const badge = document.getElementById('seeLockIdentityBadge');
    const titleEl = document.getElementById('seeLockTitle');
    const errEl = document.getElementById('seeLockErrorText');
    const pwEl = document.getElementById('seeLockPasswordInput');
    if (titleEl) titleEl.innerText = headingTitle || 'Welcome Back';
    if (badge) {
      badge.innerText = meter
        ? `Meter: ${formatSpacedMeter(meter)}`
        : (email ? `Account: ${email}` : 'Protected S.E.E. Account');
    }
    if (errEl) {
      if (reasonMsg) {
        errEl.innerText = reasonMsg;
        errEl.style.display = 'block';
      } else {
        errEl.style.display = 'none';
      }
    }
    if (pwEl && document.activeElement !== pwEl && !pwEl.value) pwEl.value = '';
    overlay.style.display = 'flex';
    setTimeout(() => pwEl?.focus(), 60);
  }

  function hideSessionLockOverlay() {
    const overlay = document.getElementById('seeSessionLockOverlay');
    if (overlay) overlay.style.display = 'none';
    const errEl = document.getElementById('seeLockErrorText');
    if (errEl) errEl.style.display = 'none';
  }

  function triggerLockIfRegistered(reasonMsg) {
    const { hasRegistered } = getStoredAuthIdentity();
    if (!hasRegistered) return;
    stopSessionCountdown();
    showSessionLockOverlay(reasonMsg || '');
  }

  function tickSessionCountdown() {
    if (!sessionExpiresAtMs) return;
    if (Date.now() >= sessionExpiresAtMs) {
      stopSessionCountdown();
      const { hasRegistered } = getStoredAuthIdentity();
      if (hasRegistered) {
        showSessionLockOverlay(`Session locked after ${formatTimeoutLabel(getSelectedTimeoutMin())} of inactivity.`, 'Session Locked');
      }
    }
  }

  function startSessionCountdown(expiresAtMs) {
    if (sessionCountdownTimer) clearInterval(sessionCountdownTimer);
    sessionExpiresAtMs = Number(expiresAtMs) || (Date.now() + getSelectedTimeoutMin() * 60 * 1000);
    tickSessionCountdown();
    sessionCountdownTimer = setInterval(tickSessionCountdown, 1000);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && sessionExpiresAtMs > 0) {
      tickSessionCountdown();
    }
  });
  window.addEventListener('focus', () => {
    if (sessionExpiresAtMs > 0) tickSessionCountdown();
  });

  window.__seeCheckMeterRegistered = async function (digits) {
    const clean = String(digits || '').replace(/\D/g, '').slice(0, 13);
    if (clean.length < 11) return false;
    try {
      const resp = await apiFetch('/api/auth/meter-status', {
        method: 'POST',
        skipAutoLock: true,
        body: JSON.stringify({ meterNumber: clean })
      });
      return Boolean(resp?.registered);
    } catch {
      return false;
    }
  };

  window.__seeAuthenticateOnboardingMeter = async function ({ meterNumber, discoCode, fullName, password, registered }) {
    const endpoint = registered ? '/api/auth/meter-login' : '/api/auth/meter-register';
    const resp = await apiFetch(endpoint, {
      method: 'POST',
      skipAutoLock: true,
      body: JSON.stringify({ meterNumber, discoCode, fullName, password, sessionTimeoutMin: getSelectedTimeoutMin() })
    });
    persistAuthSessionMeta(resp.user, resp.sessionExpiresAt);
    hideSessionLockOverlay();
    await refreshAuthUI();
    return resp;
  };

  window.__seeOpenMeterSignInModal = function () {
    const modal = document.getElementById('modalMeterSignIn');
    if (!modal) return;
    const errEl = document.getElementById('signInModalError');
    if (errEl) errEl.style.display = 'none';
    const meterIn = document.getElementById('inputSignInMeter');
    const pwIn = document.getElementById('inputSignInPassword');
    const { meter } = getStoredAuthIdentity();
    if (meterIn && !meterIn.value && meter) meterIn.value = formatSpacedMeter(meter);
    if (pwIn) pwIn.value = '';
    modal.classList.add('open');
    setTimeout(() => (meterIn?.value ? pwIn : meterIn)?.focus(), 60);
  };

  // Log out (keeps onboarded meter saved so user only re-enters password next time; pass switchMeter=true to reset to Splash/Onboarding)
  window.__seeLogoutNow = async function (switchMeter = false) {
    stopSessionCountdown();
    pauseBackgroundSync();
    try {
      await apiFetch('/api/auth/logout', { method: 'POST', skipAutoLock: true, body: '{}' });
    } catch {}
    if (typeof window.closeFunctionalOptionModal === 'function') {
      try { window.closeFunctionalOptionModal('privacy'); } catch {}
    }

    const { hasRegistered } = getStoredAuthIdentity();
    if (!switchMeter && hasRegistered) {
      try { localStorage.removeItem('see_session_expires_at'); } catch {}
      showSessionLockOverlay('You logged out. Enter your password to sign back in.', 'Signed Out');
      if (typeof window.toast === 'function') window.toast('Logged out — session revoked.');
      return;
    }

    hideSessionLockOverlay();
    try {
      localStorage.removeItem('see_onboarded');
      localStorage.removeItem('see_onboarded_v2');
      localStorage.removeItem('see_last_screen');
      localStorage.removeItem('see_auth_meter');
      localStorage.removeItem('see_auth_email');
      localStorage.removeItem('see_session_expires_at');
      localStorage.removeItem('see_active_meter_v2');
    } catch {}
    // Re-create scoped preview session so Splash/Onboarding meter verification works
    try { await apiFetch('/api/auth/session', { method: 'POST', skipAutoLock: true, body: '{}' }); } catch {}
    await refreshAuthUI();
    if (typeof window.navTo === 'function') window.navTo('splash');
    if (typeof window.toast === 'function') window.toast('Switched out — ready to link a meter.');
  };

  async function refreshAuthUI() {
    try {
      const me = await apiFetch('/api/auth/me', { skipAutoLock: true });
      bridgeState.auth = me;
      const statusEl = document.getElementById('seeAuthStatusText');
      const badgeEl = document.getElementById('seeAuthRoleBadge');
      const guestForms = document.getElementById('seeAuthGuestForms');
      const signedActions = document.getElementById('seeAuthSignedInActions');
      const delPw = document.getElementById('seeDeletePasswordInput');

      if (!me.isDemo && (me.user?.meterKey || me.user?.email)) {
        const displayId = me.user.meterKey ? `Meter ${formatSpacedMeter(me.user.meterKey)}` : me.user.email;
        if (statusEl) statusEl.innerText = displayId;
        if (badgeEl) badgeEl.innerText = String(me.user.role || 'owner').toUpperCase();
        if (guestForms) guestForms.style.display = 'none';
        if (signedActions) signedActions.style.display = 'flex';
        if (delPw) delPw.style.display = 'block';
        if (me.sessionExpiresAt) persistAuthSessionMeta(me.user, me.sessionExpiresAt);
      } else {
        if (statusEl) statusEl.innerText = 'Not signed in (Sign in to protect your meter)';
        if (badgeEl) badgeEl.innerText = 'GUEST';
        if (guestForms) guestForms.style.display = 'flex';
        if (signedActions) signedActions.style.display = 'none';
        if (delPw) delPw.style.display = 'none';
      }
      return me;
    } catch (err) {
      return null;
    }
  }

  function wireSecurityVaultControls() {
    const loginBtn = document.getElementById('btnSeeAuthLogin');
    const regBtn = document.getElementById('btnSeeAuthRegister');
    const logoutBtn = document.getElementById('btnSeeAuthLogout');
    const toggleDelBtn = document.getElementById('btnToggleDeleteAccount');
    const cancelDelBtn = document.getElementById('btnCancelDeleteAccount');
    const confirmDelBtn = document.getElementById('btnConfirmDeleteAccount');
    const delDrawer = document.getElementById('seeDeleteAccountDrawer');

    // Auto-Lock Timeout selector in Security & Privacy Vault
    syncTimeoutSelectorUI();
    document.querySelectorAll('#seeTimeoutSelector .see-timeout-pill').forEach((btn) => {
      if (btn.dataset.wired) return;
      btn.dataset.wired = '1';
      btn.addEventListener('click', async () => {
        const mins = parseInt(btn.getAttribute('data-timeout-min') || '3', 10);
        if (!ALLOWED_TIMEOUT_MINS.includes(mins)) return;
        try { localStorage.setItem('see_session_timeout_min', String(mins)); } catch {}
        syncTimeoutSelectorUI();
        if (bridgeState.connected && getStoredAuthIdentity().hasRegistered) {
          try {
            const resp = await apiFetch('/api/auth/session-timeout', {
              method: 'POST',
              skipAutoLock: true,
              body: JSON.stringify({ sessionTimeoutMin: mins })
            });
            if (resp?.sessionExpiresAt) {
              sessionExpiresAtMs = resp.sessionExpiresAt;
              try { localStorage.setItem('see_session_expires_at', String(resp.sessionExpiresAt)); } catch {}
              startSessionCountdown(resp.sessionExpiresAt);
            }
          } catch {}
        }
        if (typeof window.toast === 'function') {
          window.toast(`Auto-lock timeout set to ${formatTimeoutLabel(mins)}`);
        }
      });
    });

    // Meter Sign-In Modal submit
    const signInForm = document.getElementById('formMeterSignIn');
    if (signInForm && !signInForm.dataset.wired) {
      signInForm.dataset.wired = '1';
      signInForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const meterRaw = (document.getElementById('inputSignInMeter')?.value || '').trim();
        const password = document.getElementById('inputSignInPassword')?.value || '';
        const errEl = document.getElementById('signInModalError');
        const submitBtn = document.getElementById('btnMeterSignInSubmit');
        if (errEl) errEl.style.display = 'none';
        const digits = meterRaw.replace(/\D/g, '').slice(0, 13);
        if (digits.length < 11) {
          if (errEl) { errEl.innerText = 'Enter a valid 11 to 13 digit meter number.'; errEl.style.display = 'block'; }
          return;
        }
        if (!password) {
          if (errEl) { errEl.innerText = 'Enter your account password.'; errEl.style.display = 'block'; }
          return;
        }
        if (submitBtn) { submitBtn.disabled = true; submitBtn.innerText = 'Signing in…'; }
        try {
          const resp = await apiFetch('/api/auth/meter-login', {
            method: 'POST',
            skipAutoLock: true,
            body: JSON.stringify({ meterNumber: digits, password, sessionTimeoutMin: getSelectedTimeoutMin() })
          });
          persistAuthSessionMeta(resp.user, resp.sessionExpiresAt);
          try {
            localStorage.setItem('see_onboarded_v2', '1');
            localStorage.setItem('see_active_meter_v2', digits);
          } catch {}
          if (document.getElementById('inputSignInPassword')) document.getElementById('inputSignInPassword').value = '';
          document.getElementById('modalMeterSignIn')?.classList.remove('open');
          hideSessionLockOverlay();
          bridgeState.connected = true;
          const loadBehindLogo = async () => {
            try {
              const stData = await apiFetch('/api/state', { skipAutoLock: true });
              bridgeState.adapters = stData.adapters || bridgeState.adapters;
              if (stData.telemetry) applyTelemetryFrame(stData.telemetry);
            } catch {}
            const serverRec = await window.__seeFetchAccountRecord(digits);
            if (serverRec && typeof window.__seeHydrateFromCloud === 'function') {
              window.__seeHydrateFromCloud(digits, serverRec, false);
            }
            await refreshAuthUI();
            connectTelemetryStream();
          };
          if (typeof window.__seePlayLogoUnlockTransition === 'function') {
            await window.__seePlayLogoUnlockTransition(loadBehindLogo, 'home', 'Signed in · Session active for 3 minutes');
          } else {
            await loadBehindLogo();
            if (typeof window.navTo === 'function') window.navTo('home');
            if (typeof window.toast === 'function') window.toast('Signed in · Session active for 3 minutes');
          }
        } catch (err) {
          if (errEl) { errEl.innerText = err.message || 'Sign-in failed.'; errEl.style.display = 'block'; }
        } finally {
          if (submitBtn) { submitBtn.disabled = false; submitBtn.innerText = 'Sign In'; }
        }
      });
    }

    // 3-Minute Lock Overlay Unlock & Logout handlers
    const unlockForm = document.getElementById('formSessionUnlock');
    if (unlockForm && !unlockForm.dataset.wired) {
      unlockForm.dataset.wired = '1';
      unlockForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const pwEl = document.getElementById('seeLockPasswordInput');
        const errEl = document.getElementById('seeLockErrorText');
        const btn = document.getElementById('btnSeeLockUnlock');
        const password = pwEl ? pwEl.value : '';
        if (errEl) errEl.style.display = 'none';
        if (!password) {
          if (errEl) { errEl.innerText = 'Enter your password to unlock.'; errEl.style.display = 'block'; }
          return;
        }
        const { meter, email } = getStoredAuthIdentity();
        if (btn) { btn.disabled = true; btn.innerText = 'Verifying…'; }
        try {
          const resp = meter
            ? await apiFetch('/api/auth/meter-login', {
                method: 'POST',
                skipAutoLock: true,
                body: JSON.stringify({ meterNumber: meter, password, sessionTimeoutMin: getSelectedTimeoutMin() })
              })
            : await apiFetch('/api/auth/login', {
                method: 'POST',
                skipAutoLock: true,
                body: JSON.stringify({ email, password, sessionTimeoutMin: getSelectedTimeoutMin() })
              });
          if (pwEl) pwEl.value = '';
          persistAuthSessionMeta(resp.user, resp.sessionExpiresAt);
          bridgeState.connected = true;
          const resumeTarget = (() => {
            try {
              const s = localStorage.getItem('see_last_screen');
              const allowed = ['home', 'devices', 'flow', 'insights', 'vending', 'ai', 'profile', 'accounts', 'climate'];
              return allowed.includes(s) ? s : 'home';
            } catch { return 'home'; }
          })();
          const hydrateBehindLogo = async () => {
            hideSessionLockOverlay();
            try {
              const stData = await apiFetch('/api/state', { skipAutoLock: true });
              bridgeState.adapters = stData.adapters || bridgeState.adapters;
              bridgeState.hardwareBindings = stData.state?.hardwareBindings || bridgeState.hardwareBindings;
              if (stData.telemetry) applyTelemetryFrame(stData.telemetry);
            } catch {}
            if (meter) {
              const serverRec = await window.__seeFetchAccountRecord(meter);
              if (serverRec && typeof window.__seeHydrateFromCloud === 'function') {
                window.__seeHydrateFromCloud(meter, serverRec, true);
              }
            }
            injectHardwareBridgePanel();
            wrapAppMutations();
            connectTelemetryStream();
            await refreshAuthUI();
          };
          if (typeof window.__seePlayLogoUnlockTransition === 'function') {
            await window.__seePlayLogoUnlockTransition(hydrateBehindLogo, resumeTarget, 'Session unlocked · Active for 3 minutes');
          } else {
            await hydrateBehindLogo();
            if (typeof window.toast === 'function') window.toast('Session unlocked · Active for 3 minutes');
          }
        } catch (err) {
          if (errEl) { errEl.innerText = err.message || 'Incorrect password.'; errEl.style.display = 'block'; }
        } finally {
          if (btn) { btn.disabled = false; btn.innerText = 'Unlock Account'; }
        }
      });
    }

    const lockLogoutBtn = document.getElementById('btnSeeLockLogout');
    if (lockLogoutBtn && !lockLogoutBtn.dataset.wired) {
      lockLogoutBtn.dataset.wired = '1';
      lockLogoutBtn.addEventListener('click', () => window.__seeLogoutNow(true));
    }

    if (loginBtn && !loginBtn.dataset.wired) {
      loginBtn.dataset.wired = '1';
      loginBtn.addEventListener('click', async () => {
        const email = (document.getElementById('seeAuthEmailInput')?.value || '').trim();
        const password = document.getElementById('seeAuthPasswordInput')?.value || '';
        try {
          const resp = await apiFetch('/api/auth/login', {
            method: 'POST',
            skipAutoLock: true,
            body: JSON.stringify({ email, password })
          });
          if (document.getElementById('seeAuthPasswordInput')) document.getElementById('seeAuthPasswordInput').value = '';
          persistAuthSessionMeta(resp.user, resp.sessionExpiresAt);
          await refreshAuthUI();
          if (typeof window.toast === 'function') window.toast(`Signed in as ${resp.user.email} (3 min session)`);
        } catch (err) {
          if (typeof window.toast === 'function') window.toast(err.message || 'Sign-in failed.');
        }
      });
    }

    if (regBtn && !regBtn.dataset.wired) {
      regBtn.dataset.wired = '1';
      regBtn.addEventListener('click', async () => {
        const email = (document.getElementById('seeAuthEmailInput')?.value || '').trim();
        const password = document.getElementById('seeAuthPasswordInput')?.value || '';
        const role = document.getElementById('seeAuthRoleSelect')?.value || 'owner';
        try {
          const resp = await apiFetch('/api/auth/register', {
            method: 'POST',
            skipAutoLock: true,
            body: JSON.stringify({ email, password, role })
          });
          if (document.getElementById('seeAuthPasswordInput')) document.getElementById('seeAuthPasswordInput').value = '';
          persistAuthSessionMeta(resp.user, resp.sessionExpiresAt);
          await refreshAuthUI();
          if (typeof window.toast === 'function') window.toast(`Account created for ${resp.user.email} (3 min session)`);
        } catch (err) {
          if (typeof window.toast === 'function') window.toast(err.message || 'Registration failed.');
        }
      });
    }

    if (logoutBtn && !logoutBtn.dataset.wired) {
      logoutBtn.dataset.wired = '1';
      logoutBtn.addEventListener('click', () => window.__seeLogoutNow(false));
    }

    if (toggleDelBtn && !toggleDelBtn.dataset.wired) {
      toggleDelBtn.dataset.wired = '1';
      toggleDelBtn.addEventListener('click', () => {
        if (delDrawer) delDrawer.style.display = delDrawer.style.display === 'flex' ? 'none' : 'flex';
      });
    }
    if (cancelDelBtn && !cancelDelBtn.dataset.wired) {
      cancelDelBtn.dataset.wired = '1';
      cancelDelBtn.addEventListener('click', () => {
        if (delDrawer) delDrawer.style.display = 'none';
      });
    }
    if (confirmDelBtn && !confirmDelBtn.dataset.wired) {
      confirmDelBtn.dataset.wired = '1';
      confirmDelBtn.addEventListener('click', async () => {
        const password = document.getElementById('seeDeletePasswordInput')?.value || '';
        try {
          await apiFetch('/api/auth/account', {
            method: 'DELETE',
            skipAutoLock: true,
            body: JSON.stringify({ password })
          });
          stopSessionCountdown();
          hideSessionLockOverlay();
          try {
            localStorage.removeItem('see_active_meter_v2');
            localStorage.removeItem('see_last_screen');
            localStorage.removeItem('see_onboarded');
            localStorage.removeItem('see_onboarded_v2');
            localStorage.removeItem('see_auth_meter');
            localStorage.removeItem('see_auth_email');
            localStorage.removeItem('see_session_expires_at');
          } catch {}
          if (delDrawer) delDrawer.style.display = 'none';
          if (typeof window.closeFunctionalOptionModal === 'function') window.closeFunctionalOptionModal('privacy');
          if (typeof window.toast === 'function') window.toast('Account & linked meter data permanently deleted.');
          await apiFetch('/api/auth/session', { method: 'POST', skipAutoLock: true, body: '{}' }).catch(() => {});
          await refreshAuthUI();
          if (typeof window.navTo === 'function') window.navTo('splash');
        } catch (err) {
          if (typeof window.toast === 'function') window.toast(err.message || 'Account deletion failed.');
        }
      });
    }
  }

  async function bootBridge() {
    try {
      wireSecurityVaultControls();
      const { hasRegistered } = getStoredAuthIdentity();
      let isOnboarded = false;
      try { isOnboarded = localStorage.getItem('see_onboarded_v2') === '1'; } catch {}

      // If this browser has an existing registered account inside the app, verify its 3-min session FIRST!
      if (isOnboarded && hasRegistered) {
        try {
          const me = await apiFetch('/api/auth/me', { skipAutoLock: true });
          if (me && !me.isDemo && me.sessionExpiresAt && me.sessionExpiresAt > Date.now()) {
            persistAuthSessionMeta(me.user, me.sessionExpiresAt);
          } else {
            showSessionLockOverlay('Your 3-minute session expired. Enter your password to continue.');
            return;
          }
        } catch (err) {
          if (err?.status === 401) {
            showSessionLockOverlay('Your 3-minute session expired. Enter your password to continue.');
            return;
          }
        }
      } else {
        // Unregistered visitor on Splash / Onboarding: establish scoped preview session for DisCo verification
        await apiFetch('/api/auth/session', { method: 'POST', skipAutoLock: true, body: '{}' });
      }

      const data = await apiFetch('/api/state', { skipAutoLock: true });
      bridgeState.connected = true;
      bridgeState.adapters = data.adapters || bridgeState.adapters;
      bridgeState.hardwareBindings = data.state?.hardwareBindings || bridgeState.hardwareBindings;
      try {
        const vCfg = await apiFetch('/api/vending/config', { skipAutoLock: true });
        bridgeState.vendingConfig = vCfg;
        window.__seeVendingConfig = vCfg;
      } catch {}
      injectHardwareBridgePanel();
      await refreshAuthUI();
      wrapAppMutations();
      connectTelemetryStream();
      if (data.telemetry) applyTelemetryFrame(data.telemetry);
      // Sync active meter account from persistent cloud database across devices/logins (only after onboarding)
      try {
        const activeMeterKey = localStorage.getItem('see_active_meter_v2');
        if (isOnboarded && activeMeterKey && typeof window.__seeFetchAccountRecord === 'function') {
          const serverRec = await window.__seeFetchAccountRecord(activeMeterKey);
          if (serverRec && typeof window.__seeHydrateFromCloud === 'function') {
            window.__seeHydrateFromCloud(activeMeterKey, serverRec, true);
          }
        }
      } catch {}
      console.log('S.E.E. Live Backend Bridge connected (authenticated):', bridgeState.adapters);
    } catch (err) {
      console.warn('S.E.E. running standalone (backend bridge unavailable):', err.message);
    }
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => setTimeout(bootBridge, 80));
  } else {
    setTimeout(bootBridge, 80);
  }
})();
