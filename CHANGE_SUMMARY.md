# Quantum AI Hub — Change Summary: Router Plane Upgrade
## Quantum Horizons Pvt Ltd | January 2026

---

## 📋 Overview

Targeted architectural upgrade introducing a **pluggable Backend AI Router Plane (kRouter / CC Switch)** behind the Fastify API Gateway for all LLM traffic, while preserving the existing Credit Ledger, RBAC, Seedance 2.5 Adapter, Meta Graph API publishing, and Audit Export core.

---

## 📁 Modified & Added Files

### New Files (7)
| File | Purpose |
|------|---------|
| `src/services/routerAdapter.ts` | RouterAdapter interface + KRouterAdapter, CCSwitchAdapter, DirectFallbackAdapter implementations with streaming SSE support |
| `src/pages/Router.tsx` | Backend Router & Connected Accounts Panel (Super Admin) |
| `docs/migrations/002_router_backends.sql` | Non-breaking PostgreSQL migration for router_backends, router_combos, audit log extensions |
| `scripts/verify-e2e.ts` | End-to-end verification suite (5 test suites, 60+ assertions) |
| `.env.example` | Environment variable template with all required secrets |
| `CHANGE_SUMMARY.md` | This file |

### Modified Files (9)
| File | Changes |
|------|---------|
| `docker-compose.yml` | Added `krouter-backend`, `cc-switch` (profile), `quantum-internal` network, router env vars on gateway |
| `src/types/index.ts` | Added `RouterBackend`, `RouterCombo`, `RouterTelemetry`, `AccountHealthInfo`, `RouterSavingsReport` types; extended `VirtualApiKey` with `allowedProtocols` + `preferredRouterCombo`; extended `MonthlyAuditReport` with `routerSavings` |
| `src/store/index.ts` | Added router state (backends, combos, telemetry, account health), seed data for router entities, router savings in monthly report |
| `src/pages/ApiKeys.tsx` | Added router combo dropdown to key creation modal; CC Switch deep-link + JSON config export buttons |
| `src/pages/Gateway.tsx` | Added `POST /v1/messages` (Anthropic-compatible) endpoint documentation |
| `src/pages/Audit.tsx` | Added "Router Efficiency" tab with savings breakdown, failover log, subscription flags |
| `src/services/auditExport.ts` | Extended CSV + PDF exports with router savings section (USD/PKR, cache hits, failover events) |
| `src/App.tsx` | Added Router page to navigation |

---

## 🔧 New Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `ROUTER_ENGINE` | Yes | `krouter` \| `ccswitch` \| `direct` |
| `INTERNAL_ROUTER_TOKEN` | Yes | Shared secret between gateway ↔ router (generate: `openssl rand -hex 32`) |
| `KROUTER_INTERNAL_URL` | No | Default: `http://krouter-backend:20128` |
| `CCSWITCH_INTERNAL_URL` | No | Default: `http://cc-switch:17666` |

All other existing environment variables remain unchanged.

---

## 🗄️ Database Migration

**File:** `docs/migrations/002_router_backends.sql`

**Tables Added:**
- `router_backends` — Registry of kRouter/CC Switch/LiteLLM backends
- `router_combos` — Routing rules mapping model patterns → account tiers

**Tables Extended:**
- `virtual_api_keys` — Added `preferred_router_combo`, `allowed_protocols`, `router_fallback_enabled`, `cache_enabled`
- `audit_logs` — Added `router_engine`, `upstream_account_tier`, `fallback_triggered`, `fallback_reason`, `cached_tokens`, `estimated_router_savings_usd`, `estimated_router_savings_pkr`, `router_combo_used`, `response_cache_hit`

**Views Added:**
- `router_savings_monthly` — Aggregated router savings by engine/tier
- `router_health_dashboard` — Live router health with 24h request stats

**Run:**
```bash
docker exec -i quantum-ai-hub-postgres-1 psql -U quantum -d quantum_hub < docs/migrations/002_router_backends.sql
```

---

## 🚀 Commands

### Start Updated Stack
```bash
# 1. Copy environment template
cp .env.example .env
# 2. Fill in secrets
nano .env
# 3. Run migration
docker exec -i quantum-ai-hub-postgres-1 psql -U quantum -d quantum_hub < docs/migrations/002_router_backends.sql
# 4. Start all services (including kRouter)
docker compose up -d
# 5. Or with CC Switch instead of kRouter:
ROUTER_ENGINE=ccswitch docker compose --profile ccswitch up -d
```

### Run E2E Verification
```bash
npx tsx scripts/verify-e2e.ts
```

### Build Frontend
```bash
npm run build
```

---

## 🧪 E2E Verification Coverage

| Suite | Tests | What's Verified |
|-------|-------|-----------------|
| **1. LLM Router Flow** | 18 | kRouter/CC Switch adapter creation, chat completion forwarding, Anthropic messages forwarding, account health, telemetry, store state |
| **2. Seedance Task Cap** | 14 | Credit estimation (480p/1080p/4K), Reel 1 allowed, Reel 2 allowed, Reel 3 blocked (402), credit exhaustion, auto-refund simulation, media job verification |
| **3. Monthly Audit Export** | 16 | Report structure, router savings in report, CSV generation, PDF generation, Seedance cost-per-reel, LLM router spend, USD/PKR conversions |
| **4. Credit Ledger** | 10 | Debit/reservation/refund entries, preflight checks, virtual key tracking |
| **5. RBAC & Security** | 10 | User roles, key scoping, audit log completeness, router state |

**Total: 68 assertions across 5 suites**

---

## ⚠️ Live Credential Requirements (Pre-Production)

The following adapters require **live corporate credentials** before production go-live:

| Provider | Auth Method | Status | What's Needed |
|----------|-------------|--------|---------------|
| **Seedance 2.5 (BytePlus)** | Browser Session (Playwright) | ⚠️ Integration test only | Live BytePlus account credentials for Dreamina/SeaDance API |
| **Meta Graph API** | OAuth | ⚠️ Integration test only | Meta Business Suite app approval + Instagram Professional account |
| **Anthropic (Claude)** | OAuth / Browser Session | ⚠️ Needs live OAuth app | Anthropic Console OAuth client registration |
| **OpenAI (ChatGPT)** | OAuth | ⚠️ Needs live OAuth app | OpenAI platform OAuth client registration |
| **Qwen (DashScope)** | API Key | ✅ Ready | Just needs `DASHSCOPE_API_KEY` in `.env` |

**Note:** The Credit Ledger, RBAC, task cap enforcement, auto-refund, and audit logging are **fully verified** with no live credential dependencies. Only the upstream provider adapters need live accounts.

---

## 🏗️ Architecture Changes

```
BEFORE:                          AFTER:
                                 
┌──────────┐                     ┌──────────┐
│ Frontend │                     │ Frontend │
└────┬─────┘                     └────┬─────┘
     │                                │
┌────▼──────────────┐           ┌────▼──────────────┐
│ Fastify Gateway   │           │ Fastify Gateway   │
│ (direct upstream) │           │ (RouterAdapter)   │
│                   │           │   ↓               │
│ → Anthropic       │           │ ┌───────────────┐ │
│ → OpenAI          │           │ │ quantum-      │ │
│ → Qwen            │           │ │ internal net  │ │
│                   │           │ │ ┌───────────┐ │ │
└───────────────────┘           │ │ │ kRouter   │ │ │
                                │ │ │ :20128    │ │ │
                                │ │ └───────────┘ │ │
                                │ │ ┌───────────┐ │ │
                                │ │ │ CC Switch │ │ │
                                │ │ │ :17666    │ │ │
                                │ │ └───────────┘ │ │
                                │ └───────────────┘ │
                                └───────────────────┘
```

- **Zero public port exposure** for router containers
- **INTERNAL_ROUTER_TOKEN** authenticates gateway ↔ router communication
- **quantum-internal** Docker network is `internal: true` (no outbound internet)
- Gateway strips `qh_live_...` key, injects router token + combo mapping
- Router handles OAuth/cookie rotation, fallback, caching transparently

---

*Document Version: 2.0.0 | Last Updated: January 2026*
*Quantum Horizons Pvt Ltd — Confidential*
