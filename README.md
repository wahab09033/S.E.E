# S.E.E. — See Everything Energy (Monorepo)

Smart Nigerian energy telemetry, hybrid solar/LFP/generator monitoring, Tuya IoT appliance control, and DisCo STS vending across **Web/PWA, iOS, Android, and Tablets**.

---

## Where Everything Lives (10-Second Map)

```text
see-monorepo/
├── .env.example                 # Safe placeholder template (real .env is gitignored)
├── .gitignore                   # Blocks .env*, runtime DBs, keys, certs, node_modules
├── package.json                 # npm workspaces root (start, dev, test)
│
├── packages/
│   ├── tokens/                  # @see/tokens — Light/Dark flat palette & CSS variables
│   │   └── src/
│   │       ├── colors.mjs       # JS/React Native palette (Deep Onyx, Sand Ivory, Lime, Copper)
│   │       └── tokens.css       # Semantic CSS custom properties for apps/web
│   │
│   └── core/                    # @see/core — Pure business logic shared by Web & Mobile
│       ├── src/
│       │   ├── tariff.mjs       # NERC Band A–D rates, 7.5% VAT STS quotes, ₦680/kWh gen math
│       │   ├── powerSetup.mjs   # Hybrid Solar / Grid+LFP / Grid+Gen / Grid Only matrix
│       │   ├── insights.mjs     # Consumption, cost, runway & solar ROI calculator
│       │   └── apiClient.mjs    # Authenticated REST + SSE client with Idempotency-Key
│       └── tests/core.test.mjs  # Pure domain unit tests
│
├── apps/
│   ├── api/                     # @see/api — Hardened Node.js v22 backend (zero deps)
│   │   ├── src/
│   │   │   ├── server.mjs       # Composition root (~180 lines)
│   │   │   ├── config.mjs       # Env loader & safe defaults
│   │   │   ├── security.mjs     # Signed HttpOnly sessions, CSRF, rate limits, Paystack HMAC
│   │   │   ├── store/stateStore.mjs
│   │   │   ├── adapters/        # Real cloud hardware bridges (graceful simulator fallback)
│   │   │   │   ├── tuya.mjs     # Tuya IoT Cloud v2.0 (HMAC-SHA256)
│   │   │   │   ├── solarman.mjs # Solarman / Deye / Felicity Open API v1.0
│   │   │   │   └── vtpass.mjs   # Nigerian DisCo meter lookup & STS vending
│   │   │   └── routes/          # 1 clean file per domain
│   │   │       ├── devices.mjs  # Switch control + essential lockout + 180s AC cooldown
│   │   │       ├── climate.mjs  # Smart IR AC control
│   │   │       ├── system.mjs   # Household power setup & hardware ID binding
│   │   │       ├── vending.mjs  # Paystack webhook gate + idempotent DisCo vending
│   │   │       ├── telemetry.mjs# Authenticated /api/state & 2.5s SSE stream
│   │   │       └── static.mjs   # Serves apps/web and /packages/* safely
│   │   └── tests/
│   │       ├── api.test.mjs     # Full end-to-end REST + SSE + static tests
│   │       └── security.test.mjs# Pentest regression suite (auth, CSRF, HMAC, lockout)
│   │
│   ├── web/                     # @see/web — Exact S.E.E. Web/PWA extracted cleanly from see-real-app
│   │   ├── index.html           # Exact S.E.E. UI screens (Splash, Onboarding, Home, 3D Flow, AI, Climate, Vending, Profile)
│   │   ├── assets/              # S.E.E. brand icons & 36 extracted high-res room/appliance media files
│   │   └── src/
│   │       ├── styles/see-design.css # Exact S.E.E. styles & animations
│   │       ├── app-logic.js     # Exact interactive screen logic & animations
│   │       └── api-bridge.js    # Authenticated live SSE & REST bridge to @see/api
│   │
│   └── mobile/                  # @see/mobile — Expo React Native (iOS, Android & Tablets)
│       ├── app.json             # Bundle IDs, tablet support, BLE & Camera permissions
│       ├── App.tsx              # Adaptive phone dock + tablet (>=768px) split layout
│       └── src/screens/         # HomeScreen, FlowScreen, DevicesScreen, ProfileScreen
```

---

## Quick Start

```bash
# 1. Run the full test suite (Core math + API integration + Security hardening)
npm test

# 2. Start the local server (serves API + modular Web PWA on http://127.0.0.1:3400)
npm start
```

### Connecting Real Home Hardware (Optional)
1. Copy `.env.example` to `.env` (`.env` is gitignored — **never commit real keys**).
2. Add your `TUYA_CLIENT_ID` / `TUYA_CLIENT_SECRET`, `SOLARMAN_*`, `VTPASS_*`, and `PAYSTACK_SECRET_KEY`.
3. Restart `npm start`. Adapters switch automatically from `simulator` to `live`.
