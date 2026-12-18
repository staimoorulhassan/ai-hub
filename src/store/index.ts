import { create } from 'zustand';
import { api, getToken, setToken, mapUser, mapTask, mapKey, mapProvider, mapAudit, mapLedger } from '../services/api';
import type {
  User, ProviderAccount, VirtualApiKey, Task, LedgerEntry,
  MediaJob, SocialPost, AuditLogEntry, DashboardMetrics,
  MonthlyAuditReport, Role, RouterBackend, RouterCombo,
  RouterTelemetry, AccountHealthInfo, RouterEngineType, AuthMethod
} from '../types';

// ============================================================
// Quantum AI Hub - Global State Store (Zustand)
// ============================================================

interface HubState {
  // Current user
  currentUser: User;
  
  // Data
  users: User[];
  providers: ProviderAccount[];
  virtualKeys: VirtualApiKey[];
  tasks: Task[];
  ledger: LedgerEntry[];
  mediaJobs: MediaJob[];
  socialPosts: SocialPost[];
  auditLogs: AuditLogEntry[];
  metrics: DashboardMetrics;
  monthlyReport: MonthlyAuditReport;
  
  // Router state
  routerEngine: RouterEngineType;
  routerBackends: RouterBackend[];
  routerCombos: RouterCombo[];
  routerTelemetry: RouterTelemetry;
  accountHealth: AccountHealthInfo[];
  
  // Auth & live sync
  token: string;
  authLoading: boolean;
  authError: string | null;
  mintedSecret: string | null;
  dataError: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshAll: () => Promise<void>;
  clearMintedSecret: () => void;

  // Navigation
  currentPage: string;
  setCurrentPage: (page: string) => void;
  
  // Router actions
  setRouterEngine: (engine: RouterEngineType) => void;
  refreshRouterHealth: () => void;
  
  // Actions
  createTask: (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'usedCredits' | 'reservedCredits' | 'deliverablesUsed' | 'status'>) => Promise<void>;
  createVirtualKey: (key: Omit<VirtualApiKey, 'id' | 'key' | 'creditUsed' | 'deliverablesUsed' | 'createdAt'> & { allowedModels?: string[] }) => Promise<void>;
  revokeKey: (keyId: string) => Promise<void>;
  addProvider: (provider: Omit<ProviderAccount, 'id' | 'createdAt'> & { apiKey?: string; baseUrl?: string; authMethod?: AuthMethod; credential?: string; mcpUrl?: string }) => Promise<void>;
  updateProviderStatus: (id: string, status: ProviderAccount['status']) => void;
  createMediaJob: (job: Omit<MediaJob, 'id' | 'status' | 'creditsSpent' | 'createdAt'>) => void;
  completeMediaJob: (jobId: string, outputUrl: string) => void;
  failMediaJob: (jobId: string, reason: string) => void;
  createSocialPost: (post: Omit<SocialPost, 'id' | 'createdAt'>) => void;
  approvePost: (postId: string) => void;
  publishPost: (postId: string) => void;
  addAuditLog: (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => void;
}

const generateId = () => Math.random().toString(36).substring(2, 15);
const generateKey = () => `qh_live_${Math.random().toString(36).substring(2, 18)}${Math.random().toString(36).substring(2, 18)}`;
const now = () => new Date().toISOString();

// Seed data
const seedUsers: User[] = [
  { id: 'u1', name: 'Ahmed Raza', email: 'ahmed@quantumhorizons.com', role: 'super_admin', department: 'Engineering', createdAt: '2025-01-15T00:00:00Z' },
  { id: 'u2', name: 'Fatima Khan', email: 'fatima@quantumhorizons.com', role: 'team_manager', department: 'Marketing', createdAt: '2025-02-01T00:00:00Z' },
  { id: 'u3', name: 'Hassan Ali', email: 'hassan@quantumhorizons.com', role: 'operator', department: 'Marketing', createdAt: '2025-02-15T00:00:00Z' },
  { id: 'u4', name: 'Ayesha Siddiqui', email: 'ayesha@quantumhorizons.com', role: 'auditor', department: 'Finance', createdAt: '2025-03-01T00:00:00Z' },
  { id: 'u5', name: 'Omar Sheikh', email: 'omar@quantumhorizons.com', role: 'operator', department: 'Engineering', createdAt: '2025-03-10T00:00:00Z' },
];

const seedProviders: ProviderAccount[] = [
  { id: 'p1', provider: 'anthropic', label: 'Claude Enterprise', authMethod: 'oauth', status: 'active', lastHealthCheck: '2026-01-14T10:00:00Z', nextRefreshDue: '2026-01-15T10:00:00Z', models: ['claude-sonnet-4-20250514', 'claude-opus-4-20250514', 'claude-haiku-3.5'], createdAt: '2025-06-01T00:00:00Z' },
  { id: 'p2', provider: 'openai', label: 'ChatGPT Team', authMethod: 'oauth', status: 'active', lastHealthCheck: '2026-01-14T09:30:00Z', nextRefreshDue: '2026-01-15T09:30:00Z', models: ['gpt-4o', 'gpt-4o-mini', 'o1-pro', 'o3-mini'], createdAt: '2025-05-15T00:00:00Z' },
  { id: 'p3', provider: 'qwen', label: 'Qwen DashScope', authMethod: 'api_key', status: 'active', lastHealthCheck: '2026-01-14T11:00:00Z', models: ['qwen-max', 'qwen-plus', 'qwen-turbo', 'qwen-vl-max'], createdAt: '2025-07-01T00:00:00Z' },
  { id: 'p4', provider: 'seedance', label: 'Seedance 2.5 (BytePlus)', authMethod: 'browser_session', status: 'active', lastHealthCheck: '2026-01-14T08:00:00Z', nextRefreshDue: '2026-01-14T20:00:00Z', models: ['seedance-2.5', 'seedance-2.5-pro'], createdAt: '2025-09-01T00:00:00Z' },
  { id: 'p5', provider: 'meta', label: 'Meta Business Suite', authMethod: 'oauth', status: 'active', lastHealthCheck: '2026-01-14T12:00:00Z', models: ['graph-api-v21'], createdAt: '2025-08-01T00:00:00Z' },
];

const seedTasks: Task[] = [
  { id: 't1', name: 'FB & IG Reels Campaign - Batch 1', description: 'Generate 2 product showcase reels for Q1 campaign', provider: 'seedance', model: 'seedance-2.5', totalCredits: 100, usedCredits: 48, reservedCredits: 0, deliverableCap: 2, deliverablesUsed: 1, aspectRatio: '9:16', resolution: '1080p', status: 'active', department: 'Marketing', createdBy: 'u2', createdAt: '2026-01-10T00:00:00Z', updatedAt: '2026-01-14T00:00:00Z' },
  { id: 't2', name: 'Customer Support Bot Training', description: 'Generate training data and test conversations', provider: 'anthropic', model: 'claude-sonnet-4-20250514', totalCredits: 200, usedCredits: 134, reservedCredits: 5, deliverableCap: 500, deliverablesUsed: 312, status: 'active', department: 'Engineering', createdBy: 'u1', createdAt: '2026-01-05T00:00:00Z', updatedAt: '2026-01-14T00:00:00Z' },
  { id: 't3', name: 'Content Generation Pipeline', description: 'Blog posts and social media content generation', provider: 'openai', model: 'gpt-4o', totalCredits: 150, usedCredits: 89, reservedCredits: 0, deliverableCap: 100, deliverablesUsed: 67, status: 'active', department: 'Marketing', createdBy: 'u2', createdAt: '2026-01-08T00:00:00Z', updatedAt: '2026-01-13T00:00:00Z' },
  { id: 't4', name: 'Code Review Assistant', description: 'Automated code review and suggestions', provider: 'qwen', model: 'qwen-max', totalCredits: 100, usedCredits: 100, reservedCredits: 0, deliverableCap: 200, deliverablesUsed: 187, status: 'exhausted', department: 'Engineering', createdBy: 'u1', createdAt: '2025-12-01T00:00:00Z', updatedAt: '2026-01-12T00:00:00Z' },
  { id: 't5', name: 'Product Demo Videos', description: 'Generate demo videos for new feature launch', provider: 'seedance', model: 'seedance-2.5', totalCredits: 200, usedCredits: 0, reservedCredits: 0, deliverableCap: 4, deliverablesUsed: 0, aspectRatio: '9:16', resolution: '1080p', status: 'active', department: 'Marketing', createdBy: 'u2', createdAt: '2026-01-14T00:00:00Z', updatedAt: '2026-01-14T00:00:00Z' },
];

const seedKeys: VirtualApiKey[] = [
  { id: 'k1', key: 'qh_live_mkt_reels_b1_a8f3k2', label: 'Marketing Reels Batch 1', taskId: 't1', userId: 'u3', allowedModels: ['seedance-2.5'], allowedProtocols: ['openai'], preferredRouterCombo: 'auto-failover', rateLimitPerMin: 2, creditCap: 100, creditUsed: 48, deliverableCap: 2, deliverablesUsed: 1, expiresAt: '2026-02-10T00:00:00Z', isActive: true, createdAt: '2026-01-10T00:00:00Z' },
  { id: 'k2', key: 'qh_live_eng_support_x9d2m1', label: 'Support Bot Pipeline', taskId: 't2', userId: 'u5', allowedModels: ['claude-sonnet-4-20250514', 'claude-haiku-3.5'], allowedProtocols: ['openai', 'anthropic'], preferredRouterCombo: 'sub-first-claude', rateLimitPerMin: 30, creditCap: 200, creditUsed: 134, deliverableCap: 500, deliverablesUsed: 312, expiresAt: '2026-02-05T00:00:00Z', isActive: true, createdAt: '2026-01-05T00:00:00Z' },
  { id: 'k3', key: 'qh_live_mkt_content_p4w7n3', label: 'Content Pipeline', taskId: 't3', userId: 'u3', allowedModels: ['gpt-4o', 'gpt-4o-mini'], allowedProtocols: ['openai'], preferredRouterCombo: 'sub-first-gpt', rateLimitPerMin: 10, creditCap: 150, creditUsed: 89, deliverableCap: 100, deliverablesUsed: 67, expiresAt: '2026-02-08T00:00:00Z', isActive: true, createdAt: '2026-01-08T00:00:00Z' },
  { id: 'k4', key: 'qh_live_eng_coderev_z1b5c8', label: 'Code Review (Exhausted)', taskId: 't4', userId: 'u5', allowedModels: ['qwen-max', 'qwen-plus'], allowedProtocols: ['openai'], preferredRouterCombo: 'qwen-low-cost', rateLimitPerMin: 20, creditCap: 100, creditUsed: 100, deliverableCap: 200, deliverablesUsed: 187, expiresAt: '2026-01-31T00:00:00Z', isActive: false, createdAt: '2025-12-01T00:00:00Z' },
  { id: 'k5', key: 'qh_live_mkt_demo_q6r9t2', label: 'Product Demo Videos', taskId: 't5', userId: 'u3', allowedModels: ['seedance-2.5', 'seedance-2.5-pro'], allowedProtocols: ['openai'], preferredRouterCombo: 'auto-failover', rateLimitPerMin: 1, creditCap: 200, creditUsed: 0, deliverableCap: 4, deliverablesUsed: 0, expiresAt: '2026-02-14T00:00:00Z', isActive: true, createdAt: '2026-01-14T00:00:00Z' },
];

const seedLedger: LedgerEntry[] = [
  { id: 'l1', taskId: 't1', virtualKeyId: 'k1', type: 'debit', amount: 48, status: 'completed', provider: 'seedance', model: 'seedance-2.5', authMethod: 'browser_session', description: 'Video generation: Product showcase reel #1', metadata: { jobId: 'j1', duration: 15, resolution: '1080p' }, createdAt: '2026-01-12T14:30:00Z' },
  { id: 'l2', taskId: 't2', virtualKeyId: 'k2', type: 'debit', amount: 134, status: 'completed', provider: 'anthropic', model: 'claude-sonnet-4-20250514', authMethod: 'oauth', description: 'Chat completions for support bot training', metadata: { totalTokens: 245000, requests: 312 }, createdAt: '2026-01-05T00:00:00Z' },
  { id: 'l3', taskId: 't2', virtualKeyId: 'k2', type: 'reservation', amount: 5, status: 'pending', provider: 'anthropic', model: 'claude-sonnet-4-20250514', authMethod: 'oauth', description: 'Reserved for batch processing', metadata: {}, createdAt: '2026-01-14T10:00:00Z' },
  { id: 'l4', taskId: 't3', virtualKeyId: 'k3', type: 'debit', amount: 89, status: 'completed', provider: 'openai', model: 'gpt-4o', authMethod: 'oauth', description: 'Content generation pipeline', metadata: { totalTokens: 180000, requests: 67 }, createdAt: '2026-01-08T00:00:00Z' },
  { id: 'l5', taskId: 't4', virtualKeyId: 'k4', type: 'refund', amount: 12, status: 'refunded', provider: 'qwen', model: 'qwen-max', authMethod: 'api_key', description: 'Refund for failed code review batch', metadata: { jobId: 'j0', reason: 'upstream_timeout' }, createdAt: '2026-01-11T16:00:00Z' },
];

const seedJobs: MediaJob[] = [
  { id: 'j1', taskId: 't1', virtualKeyId: 'k1', provider: 'seedance', model: 'seedance-2.5', prompt: 'Elegant product showcase of quantum computing device with holographic UI, smooth camera orbit, dark background with blue accent lighting', duration: 15, resolution: '1080p', aspectRatio: '9:16', status: 'completed', creditsReserved: 48, creditsSpent: 48, outputUrl: '/videos/reel_1.mp4', thumbnailUrl: '', idempotencyKey: 'idem_reel_1_2026q1', createdAt: '2026-01-12T14:00:00Z', completedAt: '2026-01-12T14:30:00Z' },
  { id: 'j2', taskId: 't5', virtualKeyId: 'k5', provider: 'seedance', model: 'seedance-2.5', prompt: 'AI assistant explaining new feature with animated text overlays, professional studio lighting', duration: 20, resolution: '1080p', aspectRatio: '9:16', status: 'processing', creditsReserved: 52, creditsSpent: 0, idempotencyKey: 'idem_demo_1_2026q1', createdAt: '2026-01-14T15:00:00Z' },
];

const seedPosts: SocialPost[] = [
  { id: 'sp1', mediaJobId: 'j1', taskId: 't1', platform: 'instagram', caption: '🚀 The future is quantum. Watch how our latest device redefines computing. #QuantumComputing #Innovation #Tech', hashtags: ['QuantumComputing', 'Innovation', 'Tech', 'FutureTech'], status: 'published', publishedUrl: 'https://instagram.com/reel/Cxyz123', platformPostId: '1789234567', publishedAt: '2026-01-13T10:00:00Z', approvedBy: 'u2', createdAt: '2026-01-12T15:00:00Z' },
  { id: 'sp2', mediaJobId: 'j1', taskId: 't1', platform: 'facebook', caption: 'Quantum Horizons presents: The next generation of computing. See it in action. #QuantumHorizons #Technology', hashtags: ['QuantumHorizons', 'Technology', 'Innovation'], status: 'approved', scheduledAt: '2026-01-15T09:00:00Z', approvedBy: 'u2', createdAt: '2026-01-12T15:30:00Z' },
];

const seedAuditLogs: AuditLogEntry[] = [
  { id: 'a1', timestamp: '2026-01-14T15:30:00Z', userId: 'u3', userName: 'Hassan Ali', virtualKeyId: 'k5', taskId: 't5', action: 'video.create', provider: 'seedance', model: 'seedance-2.5', authMethod: 'browser_session', videoDuration: 20, creditsReserved: 52, latencyMs: 1200, httpStatus: 202, ipAddress: '192.168.1.45' },
  { id: 'a2', timestamp: '2026-01-14T14:22:00Z', userId: 'u5', userName: 'Omar Sheikh', virtualKeyId: 'k2', taskId: 't2', action: 'chat.completion', provider: 'anthropic', model: 'claude-sonnet-4-20250514', authMethod: 'oauth', inputTokens: 1200, outputTokens: 450, creditsSpent: 2, latencyMs: 3400, httpStatus: 200, ipAddress: '192.168.1.52' },
  { id: 'a3', timestamp: '2026-01-14T13:15:00Z', userId: 'u3', userName: 'Hassan Ali', virtualKeyId: 'k3', taskId: 't3', action: 'chat.completion', provider: 'openai', model: 'gpt-4o', authMethod: 'oauth', inputTokens: 800, outputTokens: 1500, creditsSpent: 3, latencyMs: 2100, httpStatus: 200, ipAddress: '192.168.1.45' },
  { id: 'a4', timestamp: '2026-01-14T12:00:00Z', userId: 'u3', userName: 'Hassan Ali', virtualKeyId: 'k1', taskId: 't1', action: 'video.create', provider: 'seedance', model: 'seedance-2.5', authMethod: 'browser_session', videoDuration: 15, creditsReserved: 48, creditsSpent: 48, latencyMs: 1800000, httpStatus: 200, artifactRef: 'j1', ipAddress: '192.168.1.45' },
  { id: 'a5', timestamp: '2026-01-14T11:45:00Z', userId: 'u3', userName: 'Hassan Ali', virtualKeyId: 'k1', taskId: 't1', action: 'video.create', provider: 'seedance', model: 'seedance-2.5', authMethod: 'browser_session', creditsReserved: 48, httpStatus: 402, errorMessage: 'Deliverable cap reached (2/2)', ipAddress: '192.168.1.45' },
  { id: 'a6', timestamp: '2026-01-14T10:30:00Z', userId: 'u5', userName: 'Omar Sheikh', virtualKeyId: 'k2', taskId: 't2', action: 'chat.completion', provider: 'anthropic', model: 'claude-sonnet-4-20250514', authMethod: 'oauth', inputTokens: 3500, outputTokens: 2100, creditsSpent: 5, latencyMs: 5200, httpStatus: 200, ipAddress: '192.168.1.52' },
  { id: 'a7', timestamp: '2026-01-14T09:00:00Z', userId: 'u1', userName: 'Ahmed Raza', action: 'key.create', details: 'Created virtual key for Product Demo Videos task' } as any,
  { id: 'a8', timestamp: '2026-01-13T16:00:00Z', userId: 'u2', userName: 'Fatima Khan', action: 'post.approve', details: 'Approved Instagram reel for publishing' } as any,
];

const seedMetrics: DashboardMetrics = {
  totalCreditsMinted: 750,
  totalCreditsUsed: 371,
  totalCreditsReserved: 57,
  activeTasks: 4,
  activeKeys: 4,
  activeProviders: 5,
  jobsCompleted: 1,
  jobsFailed: 0,
  postsPublished: 1,
  monthlySpendUSD: 187.50,
  monthlySpendPKR: 52500,
};

const seedRouterBackends: RouterBackend[] = [
  { id: 'rb1', name: 'kRouter Primary', engineType: 'krouter', internalUrl: 'http://krouter-backend:20128', isActive: true, healthStatus: 'healthy', lastHeartbeat: '2026-01-14T15:58:00Z', supportedProviders: ['anthropic', 'openai', 'qwen', 'gemini'], supportedProtocols: ['openai', 'anthropic'] },
  { id: 'rb2', name: 'CC Switch (Standby)', engineType: 'ccswitch', internalUrl: 'http://cc-switch:17666', isActive: false, healthStatus: 'unknown', supportedProviders: ['anthropic', 'openai'], supportedProtocols: ['openai', 'anthropic'] },
];

const seedRouterCombos: RouterCombo[] = [
  { id: 'rc1', name: 'sub-first-claude', description: 'Subscription OAuth first, BYOK fallback', primaryProvider: 'anthropic', primaryTier: 'oauth-sub', fallbackProvider: 'anthropic', fallbackTier: 'byok-api', modelPattern: 'claude-*', protocol: 'openai', priority: 10, isActive: true },
  { id: 'rc2', name: 'sub-first-gpt', description: 'Subscription OAuth first for GPT models', primaryProvider: 'openai', primaryTier: 'oauth-sub', fallbackProvider: 'openai', fallbackTier: 'byok-api', modelPattern: 'gpt-*', protocol: 'openai', priority: 20, isActive: true },
  { id: 'rc3', name: 'qwen-low-cost', description: 'Qwen DashScope API (cost-effective)', primaryProvider: 'qwen', primaryTier: 'byok-api', modelPattern: 'qwen-*', protocol: 'openai', priority: 30, isActive: true },
  { id: 'rc4', name: 'anthropic-native', description: 'Native Anthropic protocol for Claude Code/Cursor', primaryProvider: 'anthropic', primaryTier: 'oauth-sub', fallbackProvider: 'anthropic', fallbackTier: 'byok-api', modelPattern: 'claude-*', protocol: 'anthropic', priority: 15, isActive: true },
  { id: 'rc5', name: 'free-tier-fallback', description: 'Free tier accounts for low-priority tasks', primaryProvider: 'openai', primaryTier: 'free', fallbackProvider: 'qwen', fallbackTier: 'byok-api', modelPattern: 'gpt-4o-mini', protocol: 'openai', priority: 90, isActive: true },
];

const seedRouterTelemetry: RouterTelemetry = {
  totalRequests24h: 1247,
  cacheHits24h: 312,
  fallbackCount24h: 8,
  totalSavingsUSD24h: 23.45,
  totalSavingsPKR24h: 6566,
  avgLatencyMs: 1450,
  accountsByTier: { 'oauth-sub': 3, 'browser-cookie': 2, 'byok-api': 2, 'free': 1 },
};

const seedAccountHealth: AccountHealthInfo[] = [
  { provider: 'anthropic', tier: 'oauth-sub', status: 'healthy', requestsLastHour: 45, rateLimitRemaining: 955 },
  { provider: 'anthropic', tier: 'browser-cookie', status: 'healthy', requestsLastHour: 12, rateLimitRemaining: 88 },
  { provider: 'openai', tier: 'oauth-sub', status: 'healthy', requestsLastHour: 67, rateLimitRemaining: 933 },
  { provider: 'openai', tier: 'free', status: 'degraded', requestsLastHour: 5, rateLimitRemaining: 3, lastError: 'Rate limit approaching' },
  { provider: 'qwen', tier: 'byok-api', status: 'healthy', requestsLastHour: 23, rateLimitRemaining: 977 },
];

const seedReport: MonthlyAuditReport = {
  month: 'January 2026',
  periodStart: '2026-01-01',
  periodEnd: '2026-01-31',
  spendByProvider: { anthropic: 139, openai: 89, qwen: 100, seedance: 48 },
  spendByModel: { 'claude-sonnet-4-20250514': 134, 'gpt-4o': 89, 'qwen-max': 100, 'seedance-2.5': 48 },
  spendByDepartment: { Marketing: 137, Engineering: 338 },
  spendByTask: { 'FB & IG Reels Campaign': 48, 'Customer Support Bot': 134, 'Content Generation': 89, 'Code Review': 100 },
  subscriptionUtilization: [
    { provider: 'anthropic', accountLabel: 'Claude Enterprise', monthlyCost: 120, usagePercent: 72, recommendation: 'keep' },
    { provider: 'openai', accountLabel: 'ChatGPT Team', monthlyCost: 200, usagePercent: 45, recommendation: 'keep' },
    { provider: 'qwen', accountLabel: 'Qwen DashScope', monthlyCost: 50, usagePercent: 95, recommendation: 'keep' },
    { provider: 'seedance', accountLabel: 'Seedance 2.5', monthlyCost: 80, usagePercent: 12, recommendation: 'downgrade' },
  ],
  costPerDeliverable: [
    { deliverableType: 'Video Reel (15s)', count: 1, totalCredits: 48, avgCreditsPerUnit: 48, totalCostUSD: 24.00, avgCostPerUnitUSD: 24.00 },
    { deliverableType: 'Chat Completion (avg)', count: 379, totalCredits: 323, avgCreditsPerUnit: 0.85, totalCostUSD: 163.50, avgCostPerUnitUSD: 0.43 },
  ],
  errorAnalysis: { totalFailed: 3, totalRetried: 2, totalQuotaBreaches: 1, totalRefunded: 12, failureRate: 0.8 },
  securityLog: [
    { id: 'se1', timestamp: '2026-01-14T08:00:00Z', type: 'login', userId: 'u1', userName: 'Ahmed Raza', details: 'OAuth sign-in via Claude', severity: 'info' },
    { id: 'se2', timestamp: '2026-01-14T08:05:00Z', type: 'token_refresh', userId: 'u1', userName: 'Ahmed Raza', details: 'Session token refreshed for OpenAI', severity: 'info' },
    { id: 'se3', timestamp: '2026-01-13T22:00:00Z', type: 'anomaly', userId: 'u5', userName: 'Omar Sheikh', details: 'Unusual spike: 45 requests in 2 minutes', severity: 'warning' },
    { id: 'se4', timestamp: '2026-01-12T10:00:00Z', type: 'key_revoked', userId: 'u1', userName: 'Ahmed Raza', details: 'Revoked key qh_live_old_test_key', severity: 'info' },
    { id: 'se5', timestamp: '2026-01-14T12:00:00Z', type: 'session_expired', userId: 'u1', userName: 'Ahmed Raza', details: 'Seedance browser session expiring in 8 hours', severity: 'warning' },
  ],
  routerSavings: {
    totalSavingsUSD: 156.80,
    totalSavingsPKR: 43904,
    subscriptionFirstHits: 892,
    freeTierFallbacks: 45,
    cacheHits: 312,
    cachedTokensSaved: 245000,
    tokenCompressionSaved: 18000,
    failoverCount: 8,
    cooldownEvents: 3,
    avgLatencyReduction: 22,
    savingsByCategory: {
      'subscription-first': 89.50,
      'response-caching': 34.20,
      'free-tier-fallback': 18.10,
      'token-compression': 15.00,
    },
  },
};

const initialUser: User = { id: '', name: 'Admin', email: '', role: 'super_admin', department: 'Executive', createdAt: '' };

export const useHubStore = create<HubState>((set, get) => ({
  currentUser: initialUser,
  users: [],
  providers: [],
  virtualKeys: [],
  tasks: [],
  ledger: [],
  mediaJobs: [],
  socialPosts: [],
  auditLogs: [],
  metrics: { ...seedMetrics, totalCreditsMinted: 0, totalCreditsUsed: 0, totalCreditsReserved: 0, activeTasks: 0, activeKeys: 0, activeProviders: 0, jobsCompleted: 0, jobsFailed: 0, postsPublished: 0, monthlySpendUSD: 0, monthlySpendPKR: 0 },
  monthlyReport: seedReport,
  routerEngine: 'krouter',
  routerBackends: seedRouterBackends,
  routerCombos: seedRouterCombos,
  routerTelemetry: seedRouterTelemetry,
  accountHealth: seedAccountHealth,
  token: getToken(),
  authLoading: false,
  authError: null,
  mintedSecret: null,
  dataError: null,
  currentPage: 'dashboard',

  login: async (email, password) => {
    set({ authLoading: true, authError: null });
    try {
      const data = await api('/login', { method: 'POST', body: { email, password } });
      setToken(data.token);
      set({ token: data.token, currentUser: mapUser({ ...data.user, created_at: new Date().toISOString() }), authLoading: false, authError: null });
      await get().refreshAll();
    } catch (e: any) {
      set({ authLoading: false, authError: e.message || 'Login failed' });
    }
  },

  logout: () => {
    setToken('');
    set({ token: '', currentUser: initialUser, users: [], providers: [], virtualKeys: [], tasks: [], ledger: [], auditLogs: [], mintedSecret: null, dataError: null });
  },

  refreshAll: async () => {
    if (!get().token) return;
    try {
      const [overview, users, tasks, keys, providers, logs, ledger] = await Promise.all([
        api('/overview'), api('/users'), api('/tasks'), api('/keys'), api('/providers'), api('/audit?limit=200'), api('/ledger'),
      ]);
      const mappedTasks = tasks.tasks.map(mapTask);
      const mappedKeys = keys.keys.map(mapKey);
      const mappedProviders = providers.providers.map(mapProvider);
      const report: MonthlyAuditReport = {
        ...seedReport,
        month: overview.monthlyReport?.month || seedReport.month,
        spendByProvider: overview.monthlyReport?.spendByProvider || {},
        spendByModel: overview.monthlyReport?.spendByModel || {},
        spendByDepartment: {}, spendByTask: {},
      };
      set({
        users: users.users.map(mapUser),
        tasks: mappedTasks,
        virtualKeys: mappedKeys,
        providers: mappedProviders,
        auditLogs: logs.logs.map(mapAudit),
        ledger: ledger.ledger.map(mapLedger),
        monthlyReport: report,
        metrics: {
          ...seedMetrics,
          totalCreditsMinted: overview.tasks.budget,
          totalCreditsUsed: overview.tasks.used,
          totalCreditsReserved: overview.tasks.reserved,
          activeTasks: mappedTasks.filter((t: Task) => t.status === 'active').length,
          activeKeys: mappedKeys.filter((k: VirtualApiKey) => k.isActive).length,
          activeProviders: mappedProviders.length,
          jobsCompleted: 0, jobsFailed: 0, postsPublished: 0,
          monthlySpendUSD: overview.creditsUsedUSD,
          monthlySpendPKR: Math.round(overview.creditsUsedUSD * overview.USD_TO_PKR_RATE),
        },
        dataError: null,
      });
    } catch (e: any) {
      if (String(e.message).toLowerCase().includes('unauthorized')) get().logout();
      else set({ dataError: e.message || 'Failed to load data' });
    }
  },

  clearMintedSecret: () => set({ mintedSecret: null }),

  setCurrentPage: (page) => set({ currentPage: page }),
  setRouterEngine: (engine) => set({ routerEngine: engine }),
  refreshRouterHealth: () => set((state) => ({
    routerBackends: state.routerBackends.map(rb => ({
      ...rb,
      lastHeartbeat: new Date().toISOString(),
      healthStatus: rb.isActive ? 'healthy' as const : 'unknown' as const,
    })),
  })),

  createTask: async (task) => {
    try {
      await api('/tasks', { method: 'POST', body: {
        name: task.name, description: task.description, provider: task.provider, model: task.model,
        totalCredits: task.totalCredits, deliverableCap: task.deliverableCap, department: task.department,
        aspectRatio: task.aspectRatio, resolution: task.resolution,
      } });
      await get().refreshAll();
    } catch (e: any) { set({ dataError: e.message }); }
  },

  createVirtualKey: async (key) => {
    const task = get().tasks.find(t => t.id === key.taskId);
    try {
      const data = await api('/keys', { method: 'POST', body: {
        label: key.label, taskId: key.taskId, userId: key.userId,
        allowedModels: key.allowedModels?.length ? key.allowedModels : (task ? [task.model] : []),
        rateLimitPerMin: key.rateLimitPerMin, creditCap: key.creditCap, deliverableCap: key.deliverableCap,
        expiresInDays: Math.max(1, Math.ceil((new Date(key.expiresAt).getTime() - Date.now()) / 86400000)),
      } });
      set({ mintedSecret: data.secret });
      await get().refreshAll();
    } catch (e: any) { set({ dataError: e.message }); }
  },

  revokeKey: async (keyId) => {
    try { await api(`/keys/${keyId}/revoke`, { method: 'POST' }); await get().refreshAll(); }
    catch (e: any) { set({ dataError: e.message }); }
  },

  addProvider: async (provider) => {
    try {
      await api('/providers', { method: 'POST', body: {
        provider: provider.provider, label: provider.label, apiKey: provider.apiKey,
        authMethod: provider.authMethod, credential: provider.credential, mcpUrl: provider.mcpUrl,
        baseUrl: provider.baseUrl, models: provider.models,
      } });
      await get().refreshAll();
    } catch (e: any) { set({ dataError: e.message }); }
  },

  updateProviderStatus: (id, status) => set((state) => ({
    providers: state.providers.map(p => p.id === id ? { ...p, status } : p)
  })),

  createMediaJob: (job) => set((state) => ({
    mediaJobs: [...state.mediaJobs, { ...job, id: generateId(), status: 'queued', creditsSpent: 0, createdAt: now() } as MediaJob]
  })),
  completeMediaJob: (jobId, outputUrl) => set((state) => ({
    mediaJobs: state.mediaJobs.map(j => j.id === jobId ? { ...j, status: 'completed', outputUrl, creditsSpent: j.creditsReserved, completedAt: now() } : j)
  })),
  failMediaJob: (jobId) => set((state) => ({
    mediaJobs: state.mediaJobs.map(j => j.id === jobId ? { ...j, status: 'failed' } : j)
  })),
  createSocialPost: (post) => set((state) => ({
    socialPosts: [...state.socialPosts, { ...post, id: generateId(), createdAt: now() } as SocialPost]
  })),
  approvePost: (postId) => set((state) => ({
    socialPosts: state.socialPosts.map(p => p.id === postId ? { ...p, status: 'approved', approvedBy: get().currentUser.id } : p)
  })),
  publishPost: (postId) => set((state) => ({
    socialPosts: state.socialPosts.map(p => p.id === postId ? { ...p, status: 'published', publishedAt: now(), publishedUrl: `https://${p.platform}.com/reel/${generateId()}` } : p)
  })),
  addAuditLog: (entry) => set((state) => ({
    auditLogs: [{ ...entry, id: generateId(), timestamp: now() } as AuditLogEntry, ...state.auditLogs]
  })),
}));

