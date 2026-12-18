-- ============================================================
-- Quantum AI Hub — PostgreSQL Database Schema
-- Quantum Horizons Pvt Ltd
-- ============================================================
-- ACID-compliant credit ledger with append-only audit logs
-- From the repository root, apply to an empty PostgreSQL database:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f docs/schema.sql
-- Compose applies this file automatically when initializing a fresh Postgres volume.
-- After the base schema, apply the router migration separately:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f docs/migrations/002_router_backends.sql
-- ============================================================

-- ========================================
-- 1. USERS & RBAC
-- ========================================
CREATE TYPE user_role AS ENUM ('super_admin', 'team_manager', 'operator', 'auditor');

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    role user_role NOT NULL DEFAULT 'operator',
    department VARCHAR(100) NOT NULL,
    avatar_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    last_login_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_department ON users(department);

-- ========================================
-- 2. PROVIDER ACCOUNTS
-- ========================================
CREATE TYPE provider_type AS ENUM ('anthropic', 'openai', 'qwen', 'seedance', 'meta');
CREATE TYPE auth_method AS ENUM ('oauth', 'browser_session', 'api_key');
CREATE TYPE session_status AS ENUM ('active', 'expired', 'refreshing', 'disconnected');

CREATE TABLE provider_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider provider_type NOT NULL,
    label VARCHAR(255) NOT NULL,
    auth_method auth_method NOT NULL,
    status session_status NOT NULL DEFAULT 'active',
    -- Encrypted credentials (AES-256-GCM)
    encrypted_credentials BYTEA,
    encryption_nonce BYTEA,
    -- OAuth specific
    oauth_access_token BYTEA,
    oauth_refresh_token BYTEA,
    oauth_token_expiry TIMESTAMPTZ,
    -- Browser session specific
    session_cookie_hash VARCHAR(255),
    last_health_check TIMESTAMPTZ,
    next_refresh_due TIMESTAMPTZ,
    -- Metadata
    models JSONB NOT NULL DEFAULT '[]',
    config JSONB NOT NULL DEFAULT '{}',
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_provider_accounts_provider ON provider_accounts(provider);
CREATE INDEX idx_provider_accounts_status ON provider_accounts(status);

-- ========================================
-- 3. ENCRYPTED SESSION VAULT
-- ========================================
CREATE TABLE encrypted_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider_account_id UUID NOT NULL REFERENCES provider_accounts(id) ON DELETE CASCADE,
    session_type VARCHAR(50) NOT NULL, -- 'cookies', 'tokens', 'api_key'
    encrypted_data BYTEA NOT NULL, -- AES-256-GCM encrypted blob
    encryption_key_id VARCHAR(100) NOT NULL, -- Reference to KMS key
    iv BYTEA NOT NULL, -- Initialization vector
    auth_tag BYTEA NOT NULL, -- GCM authentication tag
    expires_at TIMESTAMPTZ,
    is_valid BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    rotated_at TIMESTAMPTZ
);

CREATE INDEX idx_encrypted_sessions_account ON encrypted_sessions(provider_account_id);

-- ========================================
-- 4. TASKS (Credit-Governed Work Units)
-- ========================================
CREATE TYPE task_status AS ENUM ('active', 'completed', 'paused', 'exhausted');

CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(500) NOT NULL,
    description TEXT,
    provider provider_type NOT NULL,
    model VARCHAR(100) NOT NULL,
    -- Credit budget
    total_credits INTEGER NOT NULL,
    used_credits INTEGER NOT NULL DEFAULT 0,
    reserved_credits INTEGER NOT NULL DEFAULT 0,
    -- Deliverable limits
    deliverable_cap INTEGER NOT NULL,
    deliverables_used INTEGER NOT NULL DEFAULT 0,
    -- Video-specific constraints
    aspect_ratio VARCHAR(10),
    resolution VARCHAR(20),
    duration_seconds INTEGER,
    -- Governance
    status task_status NOT NULL DEFAULT 'active',
    department VARCHAR(100) NOT NULL,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Constraints
    CONSTRAINT chk_credits CHECK (used_credits + reserved_credits <= total_credits),
    CONSTRAINT chk_deliverables CHECK (deliverables_used <= deliverable_cap)
);

CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_department ON tasks(department);
CREATE INDEX idx_tasks_created_by ON tasks(created_by);

-- ========================================
-- 5. VIRTUAL API KEYS
-- ========================================
CREATE TABLE virtual_api_keys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key_hash VARCHAR(255) UNIQUE NOT NULL, -- Hashed key (qh_live_...)
    key_prefix VARCHAR(20) NOT NULL, -- First 12 chars for display
    label VARCHAR(255) NOT NULL,
    task_id UUID NOT NULL REFERENCES tasks(id),
    user_id UUID NOT NULL REFERENCES users(id),
    -- Permissions
    allowed_models JSONB NOT NULL DEFAULT '[]',
    rate_limit_per_min INTEGER NOT NULL DEFAULT 10,
    -- Credit & deliverable caps (inherited from task but can be lower)
    credit_cap INTEGER NOT NULL,
    credit_used INTEGER NOT NULL DEFAULT 0,
    deliverable_cap INTEGER NOT NULL,
    deliverables_used INTEGER NOT NULL DEFAULT 0,
    -- Lifecycle
    expires_at TIMESTAMPTZ NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT true,
    revoked_at TIMESTAMPTZ,
    revoked_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_used_at TIMESTAMPTZ
);

CREATE INDEX idx_virtual_keys_task ON virtual_api_keys(task_id);
CREATE INDEX idx_virtual_keys_user ON virtual_api_keys(user_id);
CREATE INDEX idx_virtual_keys_active ON virtual_api_keys(is_active) WHERE is_active = true;
CREATE INDEX idx_virtual_keys_prefix ON virtual_api_keys(key_prefix);

-- ========================================
-- 6. CREDIT LEDGER (Double-Entry)
-- ========================================
CREATE TYPE ledger_entry_type AS ENUM ('reservation', 'debit', 'refund', 'credit_mint', 'transfer');
CREATE TYPE ledger_status AS ENUM ('pending', 'completed', 'refunded', 'failed');

CREATE TABLE credit_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES tasks(id),
    virtual_key_id UUID REFERENCES virtual_api_keys(id),
    entry_type ledger_entry_type NOT NULL,
    amount INTEGER NOT NULL, -- Positive = credit in, Negative = credit out
    status ledger_status NOT NULL DEFAULT 'pending',
    -- Context
    provider provider_type,
    model VARCHAR(100),
    auth_method auth_method,
    description TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}',
    -- Idempotency
    idempotency_key VARCHAR(255),
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    -- Constraints
    CONSTRAINT chk_amount_positive CHECK (amount > 0)
);

CREATE INDEX idx_ledger_task ON credit_ledger(task_id);
CREATE INDEX idx_ledger_key ON credit_ledger(virtual_key_id);
CREATE INDEX idx_ledger_type ON credit_ledger(entry_type);
CREATE INDEX idx_ledger_created ON credit_ledger(created_at);
CREATE INDEX idx_ledger_idempotency ON credit_ledger(idempotency_key) WHERE idempotency_key IS NOT NULL;

-- ========================================
-- 7. MEDIA JOBS (Video Generation)
-- ========================================
CREATE TYPE job_status AS ENUM ('queued', 'processing', 'completed', 'failed', 'cancelled');

CREATE TABLE media_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES tasks(id),
    virtual_key_id UUID NOT NULL REFERENCES virtual_api_keys(id),
    provider provider_type NOT NULL DEFAULT 'seedance',
    model VARCHAR(100) NOT NULL,
    -- Job parameters
    prompt TEXT NOT NULL,
    duration_seconds INTEGER,
    resolution VARCHAR(20),
    aspect_ratio VARCHAR(10),
    reference_image_url TEXT,
    reference_video_url TEXT,
    -- Status
    status job_status NOT NULL DEFAULT 'queued',
    upstream_task_id VARCHAR(255), -- Provider's task ID
    -- Credits
    credits_reserved INTEGER NOT NULL,
    credits_spent INTEGER NOT NULL DEFAULT 0,
    -- Output
    output_url TEXT,
    thumbnail_url TEXT,
    output_metadata JSONB DEFAULT '{}',
    -- Idempotency & Webhooks
    idempotency_key VARCHAR(255) UNIQUE NOT NULL,
    webhook_url TEXT,
    webhook_delivered BOOLEAN DEFAULT false,
    -- Error handling
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    estimated_completion TIMESTAMPTZ
);

CREATE INDEX idx_media_jobs_task ON media_jobs(task_id);
CREATE INDEX idx_media_jobs_status ON media_jobs(status);
CREATE INDEX idx_media_jobs_idempotency ON media_jobs(idempotency_key);

-- ========================================
-- 8. SOCIAL POSTS
-- ========================================
CREATE TYPE social_platform AS ENUM ('facebook', 'instagram');
CREATE TYPE post_status AS ENUM ('draft', 'pending_approval', 'approved', 'scheduled', 'published', 'failed');

CREATE TABLE social_posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    media_job_id UUID NOT NULL REFERENCES media_jobs(id),
    task_id UUID NOT NULL REFERENCES tasks(id),
    platform social_platform NOT NULL,
    -- Content
    caption TEXT,
    hashtags TEXT[] DEFAULT '{}',
    -- Workflow
    status post_status NOT NULL DEFAULT 'draft',
    approved_by UUID REFERENCES users(id),
    approved_at TIMESTAMPTZ,
    scheduled_at TIMESTAMPTZ,
    -- Publishing result
    platform_post_id VARCHAR(255),
    published_url TEXT,
    published_at TIMESTAMPTZ,
    error_message TEXT,
    -- Meta API
    meta_container_id VARCHAR(255),
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_social_posts_task ON social_posts(task_id);
CREATE INDEX idx_social_posts_status ON social_posts(status);
CREATE INDEX idx_social_posts_platform ON social_posts(platform);

-- ========================================
-- 9. AUDIT LOGS (Append-Only, Immutable)
-- ========================================
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Actor
    user_id UUID REFERENCES users(id),
    user_name VARCHAR(255),
    ip_address INET,
    user_agent TEXT,
    -- Context
    virtual_key_id UUID,
    task_id UUID,
    -- Action
    action VARCHAR(100) NOT NULL,
    provider provider_type,
    model VARCHAR(100),
    auth_method auth_method,
    -- Metrics
    input_tokens INTEGER,
    output_tokens INTEGER,
    video_duration_seconds INTEGER,
    credits_reserved INTEGER,
    credits_spent INTEGER,
    credits_refunded INTEGER,
    latency_ms INTEGER,
    http_status INTEGER,
    -- Details
    error_message TEXT,
    artifact_ref TEXT,
    metadata JSONB DEFAULT '{}',
    -- Immutability: No UPDATE or DELETE permissions
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Append-only enforcement via triggers
CREATE OR REPLACE FUNCTION prevent_audit_modification()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Audit logs are immutable. UPDATE and DELETE are not permitted.';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_prevent_audit_update
    BEFORE UPDATE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION prevent_audit_modification();

CREATE TRIGGER trg_prevent_audit_delete
    BEFORE DELETE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION prevent_audit_modification();

CREATE INDEX idx_audit_logs_timestamp ON audit_logs(timestamp DESC);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_task ON audit_logs(task_id);
CREATE INDEX idx_audit_logs_action ON audit_logs(action);
CREATE INDEX idx_audit_logs_provider ON audit_logs(provider);

-- ========================================
-- 10. RATE LIMITING (Redis-backed, schema for reference)
-- ========================================
-- Rate limits are enforced via Redis (not PostgreSQL)
-- Schema here documents the configuration:
-- Key pattern: ratelimit:{virtual_key_id}:{minute_bucket}
-- TTL: 60 seconds
-- Max requests: defined per virtual_api_keys.rate_limit_per_min

-- ========================================
-- VIEWS & AGGREGATIONS
-- ========================================

-- Monthly spend summary view
CREATE OR REPLACE VIEW monthly_spend_summary AS
SELECT
    DATE_TRUNC('month', cl.created_at) AS month,
    cl.provider,
    cl.model,
    t.department,
    t.name AS task_name,
    SUM(CASE WHEN cl.entry_type = 'debit' THEN cl.amount ELSE 0 END) AS total_credits_spent,
    SUM(CASE WHEN cl.entry_type = 'refund' THEN cl.amount ELSE 0 END) AS total_credits_refunded,
    COUNT(*) AS total_entries,
    COUNT(CASE WHEN cl.status = 'failed' THEN 1 END) AS failed_entries
FROM credit_ledger cl
JOIN tasks t ON cl.task_id = t.id
GROUP BY month, cl.provider, cl.model, t.department, t.name;

-- Provider utilization for providers with at least one active account.
-- Ledger entries do not identify the serving account.
CREATE OR REPLACE VIEW subscription_utilization AS
SELECT
    active.provider,
    COALESCE(SUM(cl.amount) FILTER (
        WHERE cl.entry_type = 'debit' AND cl.status = 'completed'
    ), 0) AS monthly_credits_used,
    COUNT(DISTINCT cl.task_id) AS active_tasks,
    COUNT(DISTINCT vak.id) AS active_keys
FROM (SELECT DISTINCT provider FROM provider_accounts WHERE status = 'active') active
LEFT JOIN credit_ledger cl ON cl.provider = active.provider
    AND cl.created_at >= DATE_TRUNC('month', CURRENT_DATE)
LEFT JOIN virtual_api_keys vak ON vak.id = cl.virtual_key_id AND vak.is_active = true
GROUP BY active.provider;
