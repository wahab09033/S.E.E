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

  function connectTelemetryStream() {
    if (typeof EventSource === 'undefined') return;
    if (bridgeState.sse) bridgeState.sse.close();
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
        if (!bridgeState.pollTimer) {
          bridgeState.pollTimer = setInterval(() => {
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

  async function refreshAuthUI() {
    try {
      const me = await apiFetch('/api/auth/me');
      bridgeState.auth = me;
      const statusEl = document.getElementById('seeAuthStatusText');
      const badgeEl = document.getElementById('seeAuthRoleBadge');
      const guestForms = document.getElementById('seeAuthGuestForms');
      const signedActions = document.getElementById('seeAuthSignedInActions');
      const delPw = document.getElementById('seeDeletePasswordInput');

      if (!me.isDemo && me.user?.email) {
        if (statusEl) statusEl.innerText = me.user.email;
        if (badgeEl) badgeEl.innerText = String(me.user.role || 'owner').toUpperCase();
        if (guestForms) guestForms.style.display = 'none';
        if (signedActions) signedActions.style.display = 'flex';
        if (delPw) delPw.style.display = 'block';
      } else {
        if (statusEl) statusEl.innerText = 'Guest Preview Session (Sign in to sync privately)';
        if (badgeEl) badgeEl.innerText = 'DEMO';
        if (guestForms) guestForms.style.display = 'flex';
        if (signedActions) signedActions.style.display = 'none';
        if (delPw) delPw.style.display = 'none';
      }
    } catch {
      // Ignore if offline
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

    if (loginBtn && !loginBtn.dataset.wired) {
      loginBtn.dataset.wired = '1';
      loginBtn.addEventListener('click', async () => {
        const email = (document.getElementById('seeAuthEmailInput')?.value || '').trim();
        const password = document.getElementById('seeAuthPasswordInput')?.value || '';
        try {
          const resp = await apiFetch('/api/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
          });
          if (document.getElementById('seeAuthPasswordInput')) document.getElementById('seeAuthPasswordInput').value = '';
          await refreshAuthUI();
          if (typeof window.toast === 'function') window.toast(`Signed in as ${resp.user.email} (${resp.user.role})`);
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
            body: JSON.stringify({ email, password, role })
          });
          if (document.getElementById('seeAuthPasswordInput')) document.getElementById('seeAuthPasswordInput').value = '';
          await refreshAuthUI();
          if (typeof window.toast === 'function') window.toast(`Account created for ${resp.user.email}`);
        } catch (err) {
          if (typeof window.toast === 'function') window.toast(err.message || 'Registration failed.');
        }
      });
    }

    if (logoutBtn && !logoutBtn.dataset.wired) {
      logoutBtn.dataset.wired = '1';
      logoutBtn.addEventListener('click', async () => {
        try {
          await apiFetch('/api/auth/logout', { method: 'POST', body: '{}' });
          // Re-establish clean scoped demo session so app UI remains usable
          await apiFetch('/api/auth/session', { method: 'POST', body: '{}' });
          await refreshAuthUI();
          if (typeof window.toast === 'function') window.toast('Signed out — session revoked on server.');
        } catch (err) {
          if (typeof window.toast === 'function') window.toast(err.message || 'Sign-out failed.');
        }
      });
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
            body: JSON.stringify({ password })
          });
          try {
            localStorage.removeItem('see_active_meter_v2');
            localStorage.removeItem('see_last_screen');
            localStorage.removeItem('see_onboarded');
            localStorage.removeItem('see_onboarded_v2');
          } catch {}
          if (delDrawer) delDrawer.style.display = 'none';
          if (typeof window.closeFunctionalOptionModal === 'function') window.closeFunctionalOptionModal('privacy');
          if (typeof window.toast === 'function') window.toast('Account & linked meter data permanently deleted.');
          await apiFetch('/api/auth/session', { method: 'POST', body: '{}' }).catch(() => {});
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
      // Establish or reuse signed HttpOnly SameSite=Strict session cookie before reading state
      await apiFetch('/api/auth/session', { method: 'POST', body: '{}' });
      const data = await apiFetch('/api/state');
      bridgeState.connected = true;
      bridgeState.adapters = data.adapters || bridgeState.adapters;
      bridgeState.hardwareBindings = data.state?.hardwareBindings || bridgeState.hardwareBindings;
      try {
        const vCfg = await apiFetch('/api/vending/config');
        bridgeState.vendingConfig = vCfg;
        window.__seeVendingConfig = vCfg;
      } catch {}
      injectHardwareBridgePanel();
      wireSecurityVaultControls();
      refreshAuthUI();
      wrapAppMutations();
      connectTelemetryStream();
      if (data.telemetry) applyTelemetryFrame(data.telemetry);
      // Sync active meter account from persistent cloud database across devices/logins (only after onboarding)
      try {
        const isOnboarded = localStorage.getItem('see_onboarded_v2') === '1';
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
