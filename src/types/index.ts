// ============================================================
// Quantum AI Hub - Core Type Definitions
// ============================================================

// --- RBAC Roles ---
export type Role = 'super_admin' | 'team_manager' | 'operator' | 'auditor';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  department: string;
  avatar?: string;
  createdAt: string;
}

// --- Provider Types ---
export type ProviderType = 'anthropic' | 'openai' | 'qwen' | 'seedance' | 'dreamina' | 'meta';
export type AuthMethod = 'oauth' | 'browser_session' | 'api_key' | 'mcp';
export type SessionStatus = 'active' | 'expired' | 'refreshing' | 'disconnected';

export interface ProviderAccount {
  id: string;
  provider: ProviderType;
  label: string;
  authMethod: AuthMethod;
  status: SessionStatus;
  lastHealthCheck?: string;
  nextRefreshDue?: string;
  creditBalance?: number;
  models: string[];
  createdAt: string;
}

// --- Virtual API Keys ---
export interface VirtualApiKey {
  id: string;
  key: string; // qh_live_...
  label: string;
  taskId: string;
  userId: string;
  allowedModels: string[];
  allowedProtocols: string[]; // ['openai', 'anthropic']
  preferredRouterCombo: string; // e.g., 'sub-first-claude', 'qwen-low-cost', 'auto-failover'
  rateLimitPerMin: number;
  creditCap: number;
  creditUsed: number;
  deliverableCap: number;
  deliverablesUsed: number;
  expiresAt: string;
  isActive: boolean;
  createdAt: string;
}

// --- Tasks ---
export type TaskStatus = 'active' | 'completed' | 'paused' | 'exhausted';

export interface Task {
  id: string;
  name: string;
  description: string;
  provider: ProviderType;
  model: string;
  totalCredits: number;
  usedCredits: number;
  reservedCredits: number;
  deliverableCap: number;
  deliverablesUsed: number;
  aspectRatio?: string;
  resolution?: string;
  status: TaskStatus;
  department: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

// --- Credit Ledger ---
export type LedgerEntryType = 'reservation' | 'debit' | 'refund' | 'credit_mint' | 'transfer';
export type LedgerStatus = 'pending' | 'completed' | 'refunded' | 'failed';

export interface LedgerEntry {
  id: string;
  taskId: string;
  virtualKeyId: string;
  type: LedgerEntryType;
  amount: number;
  status: LedgerStatus;
  provider: ProviderType;
  model: string;
  authMethod: AuthMethod;
  description: string;
  metadata: Record<string, any>;
  createdAt: string;
}

// --- Media Jobs (Video Generation) ---
export type JobStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'cancelled';

export interface MediaJob {
  id: string;
  taskId: string;
  virtualKeyId: string;
  provider: ProviderType;
  model: string;
  prompt: string;
  duration: number; // seconds
  resolution: string;
  aspectRatio: string;
  status: JobStatus;
  creditsReserved: number;
  creditsSpent: number;
  outputUrl?: string;
  thumbnailUrl?: string;
  idempotencyKey: string;
  webhookUrl?: string;
  createdAt: string;
  completedAt?: string;
}

// --- Social Posts ---
export type SocialPlatform = 'facebook' | 'instagram';
export type PostStatus = 'draft' | 'pending_approval' | 'approved' | 'scheduled' | 'published' | 'failed';

export interface SocialPost {
  id: string;
  mediaJobId: string;
  taskId: string;
  platform: SocialPlatform;
  caption: string;
  hashtags: string[];
  status: PostStatus;
  publishedUrl?: string;
  platformPostId?: string;
  scheduledAt?: string;
  publishedAt?: string;
  approvedBy?: string;
  createdAt: string;
}

// --- Audit Log ---
export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  virtualKeyId?: string;
  taskId?: string;
  action: string;
  provider?: ProviderType;
  model?: string;
  authMethod?: AuthMethod;
  inputTokens?: number;
  outputTokens?: number;
  videoDuration?: number;
  creditsReserved?: number;
  creditsSpent?: number;
  creditsRefunded?: number;
  latencyMs?: number;
  httpStatus?: number;
  errorMessage?: string;
  artifactRef?: string;
  ipAddress?: string;
}

// --- Dashboard Metrics ---
export interface DashboardMetrics {
  totalCreditsMinted: number;
  totalCreditsUsed: number;
  totalCreditsReserved: number;
  activeTasks: number;
  activeKeys: number;
  activeProviders: number;
  jobsCompleted: number;
  jobsFailed: number;
  postsPublished: number;
  monthlySpendUSD: number;
  monthlySpendPKR: number;
}

// --- Monthly Audit Report ---
export interface MonthlyAuditReport {
  month: string;
  periodStart: string;
  periodEnd: string;
  spendByProvider: Record<string, number>;
  spendByModel: Record<string, number>;
  spendByDepartment: Record<string, number>;
  spendByTask: Record<string, number>;
  subscriptionUtilization: SubscriptionUtilization[];
  costPerDeliverable: CostPerDeliverable[];
  errorAnalysis: ErrorAnalysis;
  securityLog: SecurityEvent[];
  // Router telemetry
  routerSavings: RouterSavingsReport;
}

export interface RouterSavingsReport {
  totalSavingsUSD: number;
  totalSavingsPKR: number;
  subscriptionFirstHits: number;
  freeTierFallbacks: number;
  cacheHits: number;
  cachedTokensSaved: number;
  tokenCompressionSaved: number;
  failoverCount: number;
  cooldownEvents: number;
  avgLatencyReduction: number; // percentage
  savingsByCategory: Record<string, number>;
}

export interface SubscriptionUtilization {
  provider: ProviderType;
  accountLabel: string;
  monthlyCost: number;
  usagePercent: number;
  recommendation: 'keep' | 'downgrade' | 'cancel';
}

export interface CostPerDeliverable {
  deliverableType: string;
  count: number;
  totalCredits: number;
  avgCreditsPerUnit: number;
  totalCostUSD: number;
  avgCostPerUnitUSD: number;
}

export interface ErrorAnalysis {
  totalFailed: number;
  totalRetried: number;
  totalQuotaBreaches: number;
  totalRefunded: number;
  failureRate: number;
}

export interface SecurityEvent {
  id: string;
  timestamp: string;
  type: 'login' | 'token_refresh' | 'key_revoked' | 'key_created' | 'anomaly' | 'session_expired';
  userId: string;
  userName: string;
  details: string;
  severity: 'info' | 'warning' | 'critical';
}

// --- Router Backend ---
export type RouterEngineType = 'krouter' | 'ccswitch' | 'litellm' | 'direct';
export type AccountTier = 'oauth-sub' | 'browser-cookie' | 'free' | 'byok-api';

export interface RouterBackend {
  id: string;
  name: string;
  engineType: RouterEngineType;
  internalUrl: string;
  isActive: boolean;
  healthStatus: 'healthy' | 'degraded' | 'down' | 'unknown';
  lastHeartbeat?: string;
  supportedProviders: string[];
  supportedProtocols: string[];
}

export interface RouterCombo {
  id: string;
  name: string;
  description: string;
  primaryProvider: string;
  primaryTier: AccountTier;
  fallbackProvider?: string;
  fallbackTier?: AccountTier;
  modelPattern: string;
  protocol: string;
  priority: number;
  isActive: boolean;
}

export interface RouterTelemetry {
  totalRequests24h: number;
  cacheHits24h: number;
  fallbackCount24h: number;
  totalSavingsUSD24h: number;
  totalSavingsPKR24h: number;
  avgLatencyMs: number;
  accountsByTier: Record<string, number>;
}

export interface AccountHealthInfo {
  provider: ProviderType;
  tier: string;
  status: 'healthy' | 'degraded' | 'down' | 'cooldown';
  requestsLastHour: number;
  rateLimitRemaining: number;
  cooldownUntil?: string;
  lastError?: string;
}

// --- API Gateway Request/Response ---
export interface ChatCompletionRequest {
  model: string;
  messages: Array<{ role: string; content: string }>;
  max_tokens?: number;
  temperature?: number;
}

export interface ChatCompletionResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    message: { role: string; content: string };
    finish_reason: string;
  }>;
  usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
}

export interface VideoGenerationRequest {
  prompt: string;
  duration?: number;
  resolution?: string;
  aspect_ratio?: string;
  reference_image_url?: string;
  reference_video_url?: string;
  webhook_url?: string;
}

export interface VideoGenerationResponse {
  task_id: string;
  status: string;
  estimated_completion: string;
  credits_reserved: number;
}
