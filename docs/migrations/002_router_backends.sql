-- ============================================================
-- Quantum AI Hub — Migration: Router Backend Plane
-- Adds kRouter/CC Switch support + Router Telemetry
-- Non-breaking: extends existing tables, adds new ones
-- ============================================================
-- Run after initial schema.sql
-- ============================================================

-- ========================================
-- 1. ROUTER BACKENDS TABLE
-- ========================================
CREATE TYPE router_engine_type AS ENUM ('krouter', 'ccswitch', 'litellm', 'direct');

CREATE TABLE router_backends (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    engine_type router_engine_type NOT NULL,
    internal_url VARCHAR(500) NOT NULL,
    -- Encrypted admin token for internal auth
    encrypted_admin_token BYTEA,
    encryption_nonce BYTEA,
    -- Health tracking
    is_active BOOLEAN NOT NULL DEFAULT true,
    health_status VARCHAR(50) NOT NULL DEFAULT 'unknown',
    last_heartbeat_at TIMESTAMPTZ,
    -- Capabilities
    supported_providers JSONB NOT NULL DEFAULT '[]',
    supported_protocols JSONB NOT NULL DEFAULT '["openai"]',
    max_concurrent_requests INTEGER NOT NULL DEFAULT 50,
    -- Configuration
    config JSONB NOT NULL DEFAULT '{}',
    -- Timestamps
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_router_backends_engine ON router_backends(engine_type);
CREATE INDEX idx_router_backends_active ON router_backends(is_active) WHERE is_active = true;

-- ========================================
-- 2. EXTEND VIRTUAL API KEYS
-- ========================================
-- Add router preference and protocol support
ALTER TABLE virtual_api_keys
    ADD COLUMN preferred_router_combo VARCHAR(100),
    ADD COLUMN allowed_protocols JSONB NOT NULL DEFAULT '["openai"]',
    ADD COLUMN router_fallback_enabled BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN cache_enabled BOOLEAN NOT NULL DEFAULT true;

-- Create index for router combo lookups
CREATE INDEX idx_virtual_keys_router_combo ON virtual_api_keys(preferred_router_combo) WHERE preferred_router_combo IS NOT NULL;

-- ========================================
-- 3. EXTEND AUDIT LOGS (Router Telemetry)
-- ========================================
-- Preserve existing immutability triggers
ALTER TABLE audit_logs
    ADD COLUMN router_engine VARCHAR(50),
    ADD COLUMN upstream_account_tier VARCHAR(50),
    ADD COLUMN fallback_triggered BOOLEAN DEFAULT false,
    ADD COLUMN fallback_reason TEXT,
    ADD COLUMN cached_tokens INTEGER DEFAULT 0,
    ADD COLUMN estimated_router_savings_usd NUMERIC(10,4) DEFAULT 0,
    ADD COLUMN estimated_router_savings_pkr NUMERIC(10,2) DEFAULT 0,
    ADD COLUMN router_combo_used VARCHAR(100),
    ADD COLUMN response_cache_hit BOOLEAN DEFAULT false;

-- Indexes for router telemetry queries
CREATE INDEX idx_audit_logs_router_engine ON audit_logs(router_engine) WHERE router_engine IS NOT NULL;
CREATE INDEX idx_audit_logs_account_tier ON audit_logs(upstream_account_tier) WHERE upstream_account_tier IS NOT NULL;
CREATE INDEX idx_audit_logs_fallback ON audit_logs(fallback_triggered) WHERE fallback_triggered = true;
CREATE INDEX idx_audit_logs_savings ON audit_logs(estimated_router_savings_usd) WHERE estimated_router_savings_usd > 0;

-- ========================================
-- 4. ROUTER COMBOS / ROUTING RULES TABLE
-- ========================================
CREATE TYPE account_tier AS ENUM ('oauth-sub', 'browser-cookie', 'free', 'byok-api');

CREATE TABLE router_combos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    -- Routing strategy
    primary_provider VARCHAR(50) NOT NULL,
    primary_tier account_tier NOT NULL,
    fallback_provider VARCHAR(50),
    fallback_tier account_tier,
    -- Model mapping
    model_pattern VARCHAR(100) NOT NULL, -- e.g., 'claude-*', 'gpt-4o*'
    protocol VARCHAR(50) NOT NULL DEFAULT 'openai',
    -- Cost optimization
    cache_responses BOOLEAN NOT NULL DEFAULT true,
    compress_tokens BOOLEAN NOT NULL DEFAULT false,
    -- Priority (lower = higher priority)
    priority INTEGER NOT NULL DEFAULT 100,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_router_combos_model ON router_combos(model_pattern);
CREATE INDEX idx_router_combos_priority ON router_combos(priority) WHERE is_active = true;

-- ========================================
-- 5. SEED DEFAULT ROUTER BACKEND
-- ========================================
INSERT INTO router_backends (name, engine_type, internal_url, supported_providers, supported_protocols)
VALUES (
    'kRouter Primary',
    'krouter',
    'http://krouter-backend:20128',
    '["anthropic", "openai", "qwen", "gemini"]',
    '["openai", "anthropic"]'
);

-- ========================================
-- 6. SEED DEFAULT ROUTING COMBOS
-- ========================================
INSERT INTO router_combos (name, description, primary_provider, primary_tier, fallback_provider, fallback_tier, model_pattern, protocol, priority) VALUES
('sub-first-claude', 'Subscription OAuth first, BYOK fallback', 'anthropic', 'oauth-sub', 'anthropic', 'byok-api', 'claude-*', 'openai', 10),
('sub-first-gpt', 'Subscription OAuth first for GPT models', 'openai', 'oauth-sub', 'openai', 'byok-api', 'gpt-*', 'openai', 20),
('qwen-low-cost', 'Qwen DashScope API (cost-effective)', 'qwen', 'byok-api', NULL, NULL, 'qwen-*', 'openai', 30),
('anthropic-native', 'Native Anthropic protocol for Claude Code', 'anthropic', 'oauth-sub', 'anthropic', 'byok-api', 'claude-*', 'anthropic', 15),
('free-tier-fallback', 'Free tier accounts for low-priority tasks', 'openai', 'free', 'qwen', 'byok-api', 'gpt-4o-mini', 'openai', 90);

-- ========================================
-- 7. ROUTER SAVINGS AGGREGATION VIEW
-- ========================================
CREATE OR REPLACE VIEW router_savings_monthly AS
SELECT
    DATE_TRUNC('month', timestamp) AS month,
    router_engine,
    upstream_account_tier,
    COUNT(*) AS total_requests,
    COUNT(CASE WHEN fallback_triggered THEN 1 END) AS fallback_count,
    COUNT(CASE WHEN response_cache_hit THEN 1 END) AS cache_hit_count,
    SUM(cached_tokens) AS total_cached_tokens,
    SUM(estimated_router_savings_usd) AS total_savings_usd,
    SUM(estimated_router_savings_pkr) AS total_savings_pkr,
    AVG(estimated_router_savings_usd) FILTER (WHERE estimated_router_savings_usd > 0) AS avg_savings_per_request_usd
FROM audit_logs
WHERE router_engine IS NOT NULL
GROUP BY month, router_engine, upstream_account_tier
ORDER BY month DESC, total_savings_usd DESC;

-- ========================================
-- 8. ROUTER HEALTH DASHBOARD VIEW
-- ========================================
CREATE OR REPLACE VIEW router_health_dashboard AS
SELECT
    rb.id,
    rb.name,
    rb.engine_type,
    rb.internal_url,
    rb.is_active,
    rb.health_status,
    rb.last_heartbeat_at,
    rb.supported_providers,
    rb.supported_protocols,
    -- Request stats (last 24h)
    COALESCE(stats.request_count_24h, 0) AS requests_24h,
    COALESCE(stats.error_count_24h, 0) AS errors_24h,
    COALESCE(stats.avg_latency_ms, 0) AS avg_latency_ms,
    COALESCE(stats.savings_24h_usd, 0) AS savings_24h_usd
FROM router_backends rb
LEFT JOIN (
    SELECT
        router_engine,
        COUNT(*) AS request_count_24h,
        COUNT(CASE WHEN http_status >= 500 THEN 1 END) AS error_count_24h,
        AVG(latency_ms) AS avg_latency_ms,
        SUM(estimated_router_savings_usd) AS savings_24h_usd
    FROM audit_logs
    WHERE timestamp >= NOW() - INTERVAL '24 hours'
      AND router_engine IS NOT NULL
    GROUP BY router_engine
) stats ON LOWER(rb.engine_type::TEXT) = LOWER(stats.router_engine);
