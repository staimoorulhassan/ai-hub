# Quantum AI Hub — System Architecture & API Documentation
## Quantum Horizons Pvt Ltd | Production-Grade AI Hub & Credit-Governed API Gateway

---

## 1. SYSTEM ARCHITECTURE

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                              QUANTUM AI HUB ARCHITECTURE                             │
│                         Quantum Horizons Pvt Ltd — Internal Platform                 │
├─────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                     │
│  ┌─────────────┐     ┌──────────────────────────────────────────────────────────┐  │
│  │   FRONTEND   │     │                    API GATEWAY LAYER                      │  │
│  │  (Next.js)   │────▶│  ┌─────────────┐  ┌──────────┐  ┌───────────────────┐  │  │
│  │              │     │  │ Auth        │  │ Rate     │  │ Model Router      │  │  │
│  │  Dashboard   │     │  │ Middleware  │─▶│ Limiter  │─▶│ (OpenAI Compat.)  │  │  │
│  │  Tasks       │     │  │ (JWT/Key)   │  │ (Redis)  │  │                   │  │  │
│  │  API Keys    │     │  └─────────────┘  └──────────┘  └────────┬──────────┘  │  │
│  │  Providers   │     │                                           │              │  │
│  │  Gateway     │     │  ┌─────────────────────────────────────────┤              │  │
│  │  Social      │     │  │           CREDIT LEDGER ENGINE          │              │  │
│  │  Audit       │     │  │  ┌──────────┐  ┌──────────┐  ┌──────┐ │              │  │
│  │  Settings    │     │  │  │ Preflight│─▶│ Reserve  │─▶│ Debit│ │              │  │
│  └─────────────┘     │  │  │ Check    │  │ (Lock)   │  │      │ │              │  │
│                       │  │  └──────────┘  └──────────┘  └──┬───┘ │              │  │
│                       │  └──────────────────────────────────┼─────┘              │  │
│                       └─────────────────────────────────────┼────────────────────┘  │
│                                                             │                       │
│  ┌──────────────────────────────────────────────────────────┼──────────────────┐   │
│  │              PROVIDER ADAPTER LAYER                      │                   │   │
│  │                                                          ▼                   │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │   │
│  │  │  Anthropic   │  │   OpenAI     │  │    Qwen      │  │  Seedance    │   │   │
│  │  │  Adapter     │  │   Adapter    │  │   Adapter    │  │  2.5 Adapter │   │   │
│  │  │              │  │              │  │              │  │              │   │   │
│  │  │ OAuth/Browser│  │ OAuth        │  │ API Key      │  │ Browser Sess │   │   │
│  │  │ Claude models│  │ GPT/O1/O3   │  │ Qwen models  │  │ Video Gen    │   │   │
│  │  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘   │   │
│  │         │                  │                  │                  │           │   │
│  └─────────┼──────────────────┼──────────────────┼──────────────────┼───────────┘   │
│            │                  │                  │                  │               │
│  ┌─────────┴──────────────────┴──────────────────┴──────────────────┴───────────┐   │
│  │                     ENCRYPTED CREDENTIAL VAULT (AES-256-GCM)                  │   │
│  │  ┌────────────────┐  ┌────────────────┐  ┌────────────────────────────────┐  │   │
│  │  │ OAuth Tokens   │  │ Session Cookies│  │ API Keys (BYOK)               │  │   │
│  │  │ (Encrypted)    │  │ (Playwright)   │  │ (Encrypted at rest)           │  │   │
│  │  └────────────────┘  └────────────────┘  └────────────────────────────────┘  │   │
│  └──────────────────────────────────────────────────────────────────────────────┘   │
│                                                                                     │
│  ┌─────────────────────────────────────┐  ┌─────────────────────────────────────┐  │
│  │    PLAYWRIGHT WORKER POOL           │  │     SOCIAL PUBLISHING MODULE        │  │
│  │  ┌──────────────────────────────┐   │  │  ┌─────────────────────────────┐   │  │
│  │  │ Isolated Chromium Instances  │   │  │  │ Meta Graph API Connector    │   │  │
│  │  │ Session Health Monitoring    │   │  │  │ FB Pages + IG Professional  │   │  │
│  │  │ Auto-Refresh Before Expiry   │   │  │  │ OAuth + Reel Publishing     │   │  │
│  │  │ Cookie Capture + Encryption  │   │  │  │ Approval Workflow           │   │  │
│  │  └──────────────────────────────┘   │  │  └─────────────────────────────┘   │  │
│  └─────────────────────────────────────┘  └─────────────────────────────────────┘  │
│                                                                                     │
│  ┌─────────────────────────────────────────────────────────────────────────────┐    │
│  │                      AUDIT ENGINE (Append-Only, Immutable)                  │    │
│  │  Every request logged: timestamp, user, key, task, provider, model,        │    │
│  │  auth method, tokens/duration, credits reserved/spent/refunded,            │    │
│  │  latency, HTTP status, artifact reference                                  │    │
│  │                                                                            │    │
│  │  Monthly Reports: PDF/CSV/XLSX export with spend breakdown,               │    │
│  │  subscription utilization, cost-per-deliverable, error analysis            │    │
│  └─────────────────────────────────────────────────────────────────────────────┘    │
│                                                                                     │
│  ┌──────────────────────┐  ┌──────────────────────┐  ┌──────────────────────┐     │
│  │   PostgreSQL 16      │  │   Redis 7            │  │   BullMQ Workers     │     │
│  │   - Users & RBAC     │  │   - Rate Limits      │  │   - Video Jobs       │     │
│  │   - Credit Ledger    │  │   - Job Queues       │  │   - Webhook Delivery │     │
│  │   - Audit Logs       │  │   - Session Locks    │  │   - Caption Gen      │     │
│  │   - Media Jobs       │  │   - Credit Locks     │  │                      │     │
│  └──────────────────────┘  └──────────────────────┘  └──────────────────────┘     │
│                                                                                     │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. API CONTRACT SPECIFICATION

### Base URL
```
https://ai-hub.quantumhorizons.com/v1
```

### Authentication
All requests require a scoped Virtual API Key in the `Authorization` header:
```
Authorization: Bearer qh_live_<key>
```

---

### 2.1 Chat Completions (OpenAI-Compatible)

**Endpoint:** `POST /v1/chat/completions`

**cURL Example:**
```bash
curl -X POST "https://ai-hub.quantumhorizons.com/v1/chat/completions" \
  -H "Authorization: Bearer qh_live_eng_support_x9d2m1" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "claude-sonnet-4-20250514",
    "messages": [
      {"role": "system", "content": "You are a helpful support assistant."},
      {"role": "user", "content": "How do I reset my password?"}
    ],
    "max_tokens": 200,
    "temperature": 0.7
  }'
```

**Response (200 OK):**
```json
{
  "id": "qh_cc_8f3a2b1c",
  "object": "chat.completion",
  "created": 1705276800,
  "model": "claude-sonnet-4-20250514",
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "To reset your password, go to Settings > Security > Change Password..."
      },
      "finish_reason": "stop"
    }
  ],
  "usage": {
    "prompt_tokens": 28,
    "completion_tokens": 45,
    "total_tokens": 73
  }
}
```

---

### 2.2 Video Generation (Seedance 2.5)

**Endpoint:** `POST /v1/videos`

**cURL Example (100-credit, 2-reel workflow):**
```bash
# Reel 1: Product Showcase
curl -X POST "https://ai-hub.quantumhorizons.com/v1/videos" \
  -H "Authorization: Bearer qh_live_mkt_reels_b1_a8f3k2" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: idem_reel_batch1_001" \
  -d '{
    "prompt": "Elegant product showcase of quantum computing device with holographic UI, smooth camera orbit, dark background with blue accent lighting",
    "duration": 15,
    "resolution": "1080p",
    "aspect_ratio": "9:16",
    "webhook_url": "https://hooks.quantumhorizons.com/video-callback"
  }'
```

**Response (202 Accepted):**
```json
{
  "task_id": "vid_task_9x8k2m",
  "status": "queued",
  "estimated_completion": "2026-01-15T15:45:00Z",
  "credits_reserved": 48
}
```

**Poll Status:**
```bash
curl -X GET "https://ai-hub.quantumhorizons.com/v1/videos/vid_task_9x8k2m" \
  -H "Authorization: Bearer qh_live_mkt_reels_b1_a8f3k2"
```

**Completed Response:**
```json
{
  "task_id": "vid_task_9x8k2m",
  "status": "completed",
  "output_url": "https://cdn.quantumhorizons.com/videos/vid_task_9x8k2m.mp4",
  "thumbnail_url": "https://cdn.quantumhorizons.com/videos/vid_task_9x8k2m_thumb.jpg",
  "duration": 15,
  "resolution": "1080p",
  "aspect_ratio": "9:16",
  "credits_spent": 48,
  "created_at": "2026-01-15T15:30:00Z",
  "completed_at": "2026-01-15T15:44:32Z"
}
```

**Attempting 3rd Reel (Cap = 2) → 402 Error:**
```bash
# This will be rejected:
curl -X POST "https://ai-hub.quantumhorizons.com/v1/videos" \
  -H "Authorization: Bearer qh_live_mkt_reels_b1_a8f3k2" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: idem_reel_batch1_003" \
  -d '{"prompt": "...", "duration": 15, "resolution": "1080p", "aspect_ratio": "9:16"}'
```

```json
// HTTP 402 Payment Required
{
  "error": {
    "type": "quota_exceeded",
    "message": "Deliverable cap reached (2/2). Task 'FB & IG Reels Campaign - Batch 1' has exhausted its deliverable limit.",
    "task_id": "t1",
    "credits_remaining": 4,
    "deliverables_used": 2,
    "deliverable_cap": 2
  }
}
```

---

### 2.3 List Models

**Endpoint:** `GET /v1/models`

```bash
curl -X GET "https://ai-hub.quantumhorizons.com/v1/models" \
  -H "Authorization: Bearer qh_live_mkt_reels_b1_a8f3k2"
```

---

## 3. CREDIT RESERVATION MIDDLEWARE (Core Logic)

```typescript
// Credit Reservation Middleware — Atomic Ledger Transaction
async function processRequest(req: GatewayRequest): Promise<GatewayResponse> {
  // 1. Authenticate virtual key
  const key = await validateVirtualKey(req.headers.authorization);
  if (!key) throw new AuthError('Invalid or revoked key');
  
  // 2. Check model permissions
  if (!key.allowedModels.includes(req.body.model)) {
    throw new ForbiddenError(`Model ${req.body.model} not permitted for this key`);
  }
  
  // 3. Rate limit check (Redis)
  const rateOk = await checkRateLimit(key.id, key.rateLimitPerMin);
  if (!rateOk) throw new RateLimitError('Rate limit exceeded');
  
  // 4. Estimate credits
  const estimatedCredits = req.isVideo 
    ? estimateVideoCredits(req.body.model, req.body.duration, req.body.resolution)
    : estimateLLMCredits(req.body.model, req.body.max_tokens || 1000);
  
  // 5. Preflight check (credit + deliverable cap)
  const task = await getTask(key.taskId);
  const preflight = preflightCheck(task, estimatedCredits, req.isVideo);
  if (!preflight.allowed) {
    throw new QuotaExceededError(preflight.reason, {
      credits_remaining: task.totalCredits - task.usedCredits - task.reservedCredits,
      deliverables_used: task.deliverablesUsed,
      deliverable_cap: task.deliverableCap,
    });
  }
  
  // 6. ATOMIC: Reserve credits (PostgreSQL transaction)
  await db.transaction(async (tx) => {
    // Lock the task row
    const lockedTask = await tx.task.findUnique({
      where: { id: task.id },
      forUpdate: true,
    });
    
    // Create reservation ledger entry
    await tx.creditLedger.create({
      data: {
        taskId: task.id,
        virtualKeyId: key.id,
        entryType: 'reservation',
        amount: estimatedCredits,
        status: 'pending',
        provider: task.provider,
        model: task.model,
        description: `Reserved for ${req.isVideo ? 'video generation' : 'chat completion'}`,
        idempotencyKey: req.headers['idempotency-key'],
      },
    });
    
    // Update reserved credits
    await tx.task.update({
      where: { id: task.id },
      data: { reservedCredits: { increment: estimatedCredits } },
    });
    
    // Update key usage
    await tx.virtualApiKey.update({
      where: { id: key.id },
      data: { creditUsed: { increment: estimatedCredits } },
    });
  });
  
  // 7. Dispatch to provider adapter
  try {
    const result = await providerAdapter.dispatch(task.provider, task.model, req.body);
    
    // 8. Finalize: Convert reservation to debit
    await db.transaction(async (tx) => {
      await tx.creditLedger.update({
        where: { idempotencyKey: req.headers['idempotency-key'] },
        data: { 
          entryType: 'debit', 
          status: 'completed',
          completedAt: new Date(),
        },
      });
      
      await tx.task.update({
        where: { id: task.id },
        data: {
          usedCredits: { increment: estimatedCredits },
          reservedCredits: { decrement: estimatedCredits },
          ...(req.isVideo && { deliverablesUsed: { increment: 1 } }),
        },
      });
    });
    
    // 9. Log to audit
    await auditEngine.log({ ... });
    
    return result;
  } catch (error) {
    // 10. AUTO-REFUND on failure
    await db.transaction(async (tx) => {
      await tx.creditLedger.create({
        data: {
          taskId: task.id,
          virtualKeyId: key.id,
          entryType: 'refund',
          amount: estimatedCredits,
          status: 'refunded',
          description: `Auto-refund: ${error.message}`,
        },
      });
      
      await tx.task.update({
        where: { id: task.id },
        data: { reservedCredits: { decrement: estimatedCredits } },
      });
    });
    
    throw error;
  }
}
```

---

## 4. MONTHLY AUDIT AGGREGATION QUERY

```sql
-- Monthly Tools Audit Report Query
SELECT
    DATE_TRUNC('month', al.timestamp) AS report_month,
    al.provider,
    al.model,
    al.auth_method,
    u.department,
    t.name AS task_name,
    -- Spend metrics
    SUM(COALESCE(al.credits_spent, 0)) AS total_credits_spent,
    SUM(COALESCE(al.credits_reserved, 0)) AS total_credits_reserved,
    SUM(COALESCE(al.credits_refunded, 0)) AS total_credits_refunded,
    -- Request metrics
    COUNT(*) AS total_requests,
    COUNT(CASE WHEN al.http_status >= 400 THEN 1 END) AS failed_requests,
    AVG(al.latency_ms) AS avg_latency_ms,
    -- Token metrics (LLM)
    SUM(COALESCE(al.input_tokens, 0)) AS total_input_tokens,
    SUM(COALESCE(al.output_tokens, 0)) AS total_output_tokens,
    -- Video metrics
    SUM(COALESCE(al.video_duration_seconds, 0)) AS total_video_seconds,
    COUNT(CASE WHEN al.action = 'video.create' THEN 1 END) AS video_jobs
FROM audit_logs al
LEFT JOIN users u ON al.user_id = u.id
LEFT JOIN tasks t ON al.task_id = t.id
WHERE al.timestamp >= DATE_TRUNC('month', CURRENT_DATE - INTERVAL '1 month')
  AND al.timestamp < DATE_TRUNC('month', CURRENT_DATE)
GROUP BY report_month, al.provider, al.model, al.auth_method, u.department, t.name
ORDER BY total_credits_spent DESC;
```

---

## 5. DEPLOYMENT & SECURITY HARDENING CHECKLIST

### Phase 1: Infrastructure Setup
- [ ] Provision VPS/cloud instance (min 4 vCPU, 16GB RAM)
- [ ] Install Docker Engine + Docker Compose
- [ ] Configure DNS: `ai-hub.quantumhorizons.com` → server IP
- [ ] Obtain SSL certificate (Let's Encrypt / Cloudflare)
- [ ] Configure firewall (UFW): Allow 80, 443, deny all else

### Phase 2: Secrets Management
- [ ] Generate `VAULT_MASTER_KEY` (32-byte random key)
- [ ] Generate `JWT_SECRET` (64-byte random key)
- [ ] Set PostgreSQL password (strong, unique)
- [ ] Store all secrets in `.env` file (never commit)
- [ ] Configure `.env` file permissions: `chmod 600 .env`

### Phase 3: Database Initialization
- [ ] Run `docker compose up postgres` first
- [ ] Execute schema.sql via init script
- [ ] Verify tables created: `docker exec postgres psql -U quantum -d quantum_hub -c "\dt"`
- [ ] Create initial super admin user

### Phase 4: Application Deployment
- [ ] Build all Docker images: `docker compose build`
- [ ] Start services: `docker compose up -d`
- [ ] Verify health: `curl http://localhost:4000/health`
- [ ] Verify frontend: `curl http://localhost:3000`
- [ ] Test API gateway with sample virtual key

### Phase 5: Security Hardening
- [ ] Enable audit log immutability (PostgreSQL triggers)
- [ ] Configure Redis AUTH password
- [ ] Enable PostgreSQL SSL connections
- [ ] Set up automated backups (pg_dump cron job)
- [ ] Configure fail2ban for brute-force protection
- [ ] Enable CORS restriction to internal domains only
- [ ] Set up monitoring (Prometheus + Grafana or Datadog)
- [ ] Configure log rotation (max 1GB per log file)
- [ ] Set up alerting for: session expiry, credit threshold, error spikes

### Phase 6: Provider Connections
- [ ] Connect Anthropic via OAuth (Sign in with Claude)
- [ ] Connect OpenAI via OAuth (Sign in with ChatGPT)
- [ ] Connect Qwen via API key (DashScope console)
- [ ] Connect Seedance via browser session (Playwright)
- [ ] Connect Meta via OAuth (Facebook Business)
- [ ] Verify all health checks passing
- [ ] Test each provider with a small credit task

### Phase 7: Go-Live
- [ ] Create department tasks with credit budgets
- [ ] Issue virtual API keys to team members
- [ ] Distribute Base URL + keys to developers
- [ ] Train team managers on approval workflow
- [ ] Schedule monthly audit report generation (1st of month)
- [ ] Document internal runbook for common issues

---

## 6. TECHNOLOGY STACK SUMMARY

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Frontend | Next.js 14 (App Router) | Dashboard UI |
| Styling | Tailwind CSS + shadcn/ui | Component library |
| Charts | Recharts | Audit analytics |
| Backend | Fastify (Node.js) | API Gateway |
| Database | PostgreSQL 16 | ACID ledger + audit |
| ORM | Prisma | Type-safe DB access |
| Cache | Redis 7 | Rate limits + queues |
| Queue | BullMQ | Async video jobs |
| Browser | Playwright | Session bridge |
| Encryption | AES-256-GCM | Credential vault |
| Proxy | Nginx | SSL termination |
| Deploy | Docker Compose | Self-hosted |

---

*Document Version: 1.0.0 | Last Updated: January 2026*
*Quantum Horizons Pvt Ltd — Confidential*
