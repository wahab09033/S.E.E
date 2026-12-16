# S.E.E. (See Everything Energy) — Security, NIST Alignment & Disaster Recovery Runbook

## 1. NIST Alignment Matrix

| Framework | Control Area | Implementation in S.E.E. |
| --- | --- | --- |
| **NIST SP 800-63B** | Credential Hashing & Strength | `crypto.scryptSync` (`N=16384, r=8, p=1`, 64-byte derived key, 16-byte random salt) + `timingSafeEqual` verification + weak-password denylist (`>= 8` chars) in `apps/api/src/security.mjs`. |
| **NIST SP 800-63B** | Brute-Force Throttling | Account lockout after 5 consecutive failed logins (15-minute cooldown, HTTP `423`) + distributed Postgres rate limiting (`see_rate_limits`). |
| **NIST SP 800-63B** | Session Management & Revocation | HMAC-SHA256 signed `HttpOnly; SameSite=Strict; Secure` cookies carrying a unique `jti`. Server-side revocation persisted in `see_sessions` on `POST /api/auth/logout` and account deletion. |
| **NIST SP 800-38D** | Encryption at Rest & Transit | TLS 1.3 + HSTS (`max-age=63072000; includeSubDomains; preload`) on Vercel Edge; Neon Postgres disk encryption; `encryptAtRest` / `decryptAtRest` (AES-256-GCM) helper for sensitive fields. |
| **NIST CSF 2.0 (PR.AA)** | Access Control (RBAC & IDOR) | Server-side Owner vs. Tenant RBAC enforcement (`requireRole`) + strict `owner_user_id` ownership verification on `GET/PUT/DELETE /api/accounts/:meterDigits`. |
| **NIST CSF 2.0 (DE.CM)** | Audit Logging & Observability | Structured JSON security logs (`emitSecurityLog`), `see_audit_logs` Postgres table, `X-Request-Id`, and `X-Response-Time-Ms` response telemetry. |
| **NDPA 2023 (Nigeria)** | Transparency & Right to Erasure | Public `/privacy` and `/terms` pages, CSV data export, and full self-service deletion (`DELETE /api/auth/account` + `DELETE /api/accounts/:meterDigits`). |

---

## 2. Environments (Production vs. Staging)

- **Production:** `main` branch auto-deploys to `https://myseehub.vercel.app` (Vercel Production environment variables).
- **Staging / Preview:** Push to a `staging` branch or open a GitHub Pull Request — Vercel automatically creates an isolated Preview Deployment URL using Vercel Preview env vars (configured with VTpass Sandbox + Paystack Test keys + a separate Neon Postgres branch).
- **Safety Lock:** Production API refuses `sk_live_` Paystack charges (`HTTP 409`) whenever `VTPASS_MODE=sandbox`.

---

## 3. Automated CI/CD Pipeline

- Defined in `.github/workflows/ci.yml`:
  1. Syntax validation across `api/index.mjs`, `apps/api/src/**`, and `apps/web/src/**`.
  2. Full unit, integration, and security test suite (`npm test`).
  3. Concurrent load & latency smoke test (`node scripts/load-test.mjs`, asserting `0` errors and `p95 < 500ms`).
  4. Production dependency vulnerability gate (`npm audit --omit=dev --workspaces=false --audit-level=high`).

---

## 4. Database Backups & Point-in-Time Recovery (Neon Postgres)

- **Automated Backups:** Neon Postgres retains continuous WAL history for Point-in-Time Recovery (PITR).
- **Recovery Drill (RTO < 15 min, RPO < 1 min):**
  1. Open Neon Console → Project `s-e-e-db` → **Branches → Create Branch → From Point in Time** (select timestamp before incident).
  2. Test the restored branch connection string in Vercel Preview / local CLI against `GET /api/health` and verify `see_users` / `see_accounts` row integrity.
  3. Promote the restored branch or update `DATABASE_URL` in Vercel Production and redeploy.

---

## 5. Instant Application Rollback (Vercel)

If a production deployment introduces a regression:
1. Open Vercel Dashboard → Project `s-e-e` → **Deployments**.
2. Locate the previous healthy green deployment → click `⋯` → **Instant Rollback** (takes < 5 seconds, zero rebuild delay).
3. Alternatively via CLI: `vercel rollback` or `git revert <commit> && git push origin main`.

---

## 6. Uptime & Performance Monitoring

- **Health Endpoint:** `GET https://myseehub.vercel.app/api/health` returns HTTP `200`, database backend status (`neon-postgres`), adapter status, and security capability flags.
- **Recommended External Monitor:** Configure UptimeRobot or Better Stack to poll `GET https://myseehub.vercel.app/api/health` every 60 seconds with email alerts to `wahabolaniyi1@gmail.com` on non-200 responses or latency > 2,000ms.
- **Vercel Speed Insights / Logs:** Review structured JSON logs (`event`, `requestId`, `X-Response-Time-Ms`) under Vercel → Project `s-e-e` → **Logs**.
