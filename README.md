# 🔮 Quantum AI Hub
### Credit-Governed API Gateway for Quantum Horizons Pvt Ltd

A production-grade, self-hosted internal **AI Hub & Credit-Governed API Gateway** that allows company administrators to connect all corporate AI accounts, expose a unified API with scoped virtual keys, enforce per-task credit budgets, integrate automated social publishing, and generate comprehensive Monthly Tools Audit reports.

---

## 🏗️ System Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                     QUANTUM AI HUB                                    │
├──────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  Frontend (React/TS)          API Gateway (Fastify)                  │
│  ├── Dashboard                ├── Auth Middleware (JWT/Key)          │
│  ├── Tasks & Budgets          ├── Rate Limiter (Redis)               │
│  ├── Virtual API Keys         ├── Credit Ledger Engine               │
│  ├── Provider Connections     ├── Model Router                       │
│  ├── API Gateway Docs         │   ├── Anthropic Adapter              │
│  ├── Social Publishing        │   ├── OpenAI Adapter                 │
│  ├── Monthly Audit            │   ├── Qwen Adapter                   │
│  └── Settings/RBAC            │   └── Seedance 2.5 Adapter           │
│                               └── Audit Engine (Append-Only)         │
│                                                                      │
│  Credential Vault (AES-256-GCM)    PostgreSQL (ACID Ledger)          │
│  Playwright Workers (Sessions)     Redis (Rate Limits + Queues)      │
│  Meta Graph API (FB/IG Reels)      BullMQ (Async Video Jobs)         │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘
```

---

## ✨ Features

### 1. Multi-Provider AI Connector
- **Claude (Anthropic)** — OAuth 2.0 / Browser Session
- **ChatGPT (OpenAI)** — OAuth 2.0 / PKCE
- **Qwen (DashScope)** — API Key (BYOK)
- **Seedance 2.5 (ByteDance)** — Browser Session Bridge (Playwright)
- **Meta (Facebook/Instagram)** — OAuth for social publishing

### 2. Dual-Layer Authentication
- **Browser-Based Sign-In (Primary):** OAuth 2.0/PKCE + Isolated Chromium sessions via Playwright
- **API Key Fallback:** BYOK for high-throughput production workloads
- **AES-256-GCM Encrypted Credential Vault** with auto-refresh alerts

### 3. Unified API Gateway
- **Base URL:** `https://ai-hub.quantumhorizons.com/v1`
- **OpenAI-Compatible:** `POST /v1/chat/completions`, `GET /v1/models`
- **Video Generation:** `POST /v1/videos` (async, 202 Accepted), `GET /v1/videos/:id`
- **Scoped Virtual Keys:** `qh_live_...` prefix, locked to tasks/models/credits

### 4. Credit-Governed Task System
- Double-entry credit ledger with ACID transactions
- Pre-flight credit reservation before dispatch
- Auto-refund on upstream failure
- Hard deliverable caps (e.g., max 2 reels per task)
- HTTP 402 when quota exceeded

### 5. Social Media Publishing
- Meta Graph API integration (Facebook Pages + Instagram Professional)
- AI-generated captions via low-credit sub-tasks
- Manager approval workflow
- Direct publishing to FB/IG Reels
- Audit trail with published URLs

### 6. Monthly Tools Audit
- Immutable append-only audit logs
- Spend breakdown by provider/model/department/task
- Subscription utilization with recommendations
- Cost-per-deliverable analytics
- Error, refund & waste analysis
- Security & session compliance log
- Export to PDF, CSV, XLSX

### 7. RBAC
| Role | Permissions |
|------|-------------|
| Super Admin | Full vault access, credit minting, audit exports |
| Team Manager | Create task keys, approve posts, team analytics |
| Operator | Use assigned keys, view own logs |
| Auditor | Read-only audit access, export reports |

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- Docker & Docker Compose (for full deployment)

### Development
```bash
npm install
npm run dev
```

### Production (Docker)
```bash
# Set environment variables
export VAULT_MASTER_KEY=$(openssl rand -hex 32)
export JWT_SECRET=$(openssl rand -hex 64)

# Start all services
docker compose up -d
```

---

## 📡 API Usage

### Chat Completion (routes to Claude)
```bash
curl -X POST "https://ai-hub.quantumhorizons.com/v1/chat/completions" \
  -H "Authorization: Bearer qh_live_eng_support_x9d2m1" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "claude-sonnet-4-20250514",
    "messages": [{"role": "user", "content": "Hello!"}],
    "max_tokens": 200
  }'
```

### Video Generation (Seedance 2.5)
```bash
curl -X POST "https://ai-hub.quantumhorizons.com/v1/videos" \
  -H "Authorization: Bearer qh_live_mkt_reels_b1_a8f3k2" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: idem_reel_001" \
  -d '{
    "prompt": "Product showcase with holographic UI",
    "duration": 15,
    "resolution": "1080p",
    "aspect_ratio": "9:16"
  }'
# Returns: HTTP 202 { "task_id": "...", "credits_reserved": 48 }
```

---

## 💎 Credit System

| Model | Unit | Credits |
|-------|------|---------|
| Seedance 2.5 | 1080p / 15s | 48 QC |
| Seedance 2.5 | 4K / 15s | 120 QC |
| Claude Sonnet 4 | per 1K tokens | 2 QC |
| Claude Opus 4 | per 1K tokens | 5 QC |
| GPT-4o | per 1K tokens | 2.5 QC |
| GPT-4o-mini | per 1K tokens | 0.5 QC |
| Qwen Max | per 1K tokens | 1.5 QC |

**1 QC = $0.50 USD = ₨140 PKR**

---

## 📂 Project Structure

```
quantum-ai-hub/
├── src/
│   ├── App.tsx                    # Main app with sidebar layout
│   ├── types/index.ts             # TypeScript type definitions
│   ├── store/index.ts             # Zustand state management
│   ├── services/
│   │   ├── creditLedger.ts        # Credit estimation & preflight
│   │   ├── seedanceAdapter.ts     # Seedance 2.5 video adapter
│   │   └── auditExport.ts         # PDF/CSV report generation
│   ├── components/
│   │   └── ui.tsx                 # Shared UI components
│   └── pages/
│       ├── Dashboard.tsx          # Overview with charts
│       ├── Tasks.tsx              # Task & budget management
│       ├── ApiKeys.tsx            # Virtual key management
│       ├── Providers.tsx          # Provider connections
│       ├── Gateway.tsx            # API documentation
│       ├── Social.tsx             # Social publishing
│       ├── Audit.tsx              # Monthly audit reports
│       └── Settings.tsx           # RBAC & configuration
├── docs/
│   ├── schema.sql                 # PostgreSQL database schema
│   └── ARCHITECTURE.md            # Full architecture documentation
├── docker-compose.yml             # Production deployment
└── package.json
```

---

## 🔒 Security

- AES-256-GCM encryption for all stored credentials
- Immutable audit logs (PostgreSQL triggers prevent modification)
- Virtual keys never expose upstream credentials
- Rate limiting per key via Redis
- CORS restricted to internal domains
- Session health monitoring with auto-refresh alerts

---

## 📋 Deployment Checklist

1. ✅ Provision VPS with Docker
2. ✅ Configure DNS + SSL
3. ✅ Generate secrets (VAULT_MASTER_KEY, JWT_SECRET)
4. ✅ Initialize PostgreSQL with schema
5. ✅ Start all services via Docker Compose
6. ✅ Connect AI providers (OAuth/API Key/Browser)
7. ✅ Create tasks with credit budgets
8. ✅ Issue virtual API keys to teams
9. ✅ Configure monthly audit schedule
10. ✅ Set up monitoring & alerting

---

*Built for Quantum Horizons Pvt Ltd — January 2026*
