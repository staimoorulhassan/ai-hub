// ============================================================
// Quantum AI Hub - Credit Ledger Service
// Implements double-entry bookkeeping with pre-flight reservation
// ============================================================

import type { Task, LedgerEntry, LedgerEntryType, LedgerStatus } from '../types';

// Credit cost estimation table
export const CREDIT_COSTS: Record<string, Record<string, number>> = {
  'seedance-2.5': {
    '480p_5s': 12, '480p_10s': 18, '480p_15s': 24, '480p_30s': 36, '480p_60s': 60,
    '720p_5s': 20, '720p_10s': 30, '720p_15s': 36, '720p_30s': 54, '720p_60s': 90,
    '1080p_5s': 32, '1080p_10s': 40, '1080p_15s': 48, '1080p_30s': 80, '1080p_60s': 130,
    '4k_5s': 80, '4k_10s': 100, '4k_15s': 120, '4k_30s': 200, '4k_60s': 320,
  },
  'seedance-2.5-pro': {
    '1080p_15s': 72,
    '1080p_30s': 120,
    '4k_15s': 180,
  },
  'claude-sonnet-4-20250514': { per_1k_tokens: 2 },
  'claude-opus-4-20250514': { per_1k_tokens: 5 },
  'claude-haiku-3.5': { per_1k_tokens: 0.5 },
  'gpt-4o': { per_1k_tokens: 2.5 },
  'gpt-4o-mini': { per_1k_tokens: 0.5 },
  'o1-pro': { per_1k_tokens: 10 },
  'o3-mini': { per_1k_tokens: 3 },
  'qwen-max': { per_1k_tokens: 1.5 },
  'qwen-plus': { per_1k_tokens: 0.8 },
  'qwen-turbo': { per_1k_tokens: 0.3 },
};

// USD conversion rate (1 Quantum Credit = $0.50 USD)
export const CREDIT_TO_USD = 0.50;
// PKR conversion (approximate)
export const USD_TO_PKR = 280;

export function estimateVideoCredits(model: string, duration: number, resolution: string): number {
  const key = `${resolution}_${duration}s`;
  const costs = CREDIT_COSTS[model];
  if (!costs) return 50; // default
  if (costs[key]) return costs[key];
  if (model === 'seedance-2.5') {
    const tiers = [5, 10, 15, 30, 60];
    if (costs[`${resolution}_5s`] === undefined) return 48;
    const upperIndex = tiers.findIndex(tier => duration < tier);
    if (upperIndex > 0) {
      const lower = tiers[upperIndex - 1];
      const upper = tiers[upperIndex];
      const lowerCost = costs[`${resolution}_${lower}s`];
      const upperCost = costs[`${resolution}_${upper}s`];
      return Math.round(lowerCost + (upperCost - lowerCost) * (duration - lower) / (upper - lower));
    }
  }
  // Scale from the 15-second price where no enclosing tiers are defined.
  const baseKey = `${resolution}_15s`;
  const baseCost = costs[baseKey] || 48;
  return Math.round(baseCost * (duration / 15));
}

export function estimateLLMCredits(model: string, inputTokens: number, outputTokens: number): number {
  const costs = CREDIT_COSTS[model];
  if (!costs || !costs.per_1k_tokens) return 2;
  const totalKTokens = (inputTokens + outputTokens) / 1000;
  return Math.ceil(totalKTokens * costs.per_1k_tokens);
}

export function creditsToUSD(credits: number): number {
  return credits * CREDIT_TO_USD;
}

export function creditsToPKR(credits: number): number {
  return Math.round(credits * CREDIT_TO_USD * USD_TO_PKR);
}

// Pre-flight check: Can this task afford the request?
export interface PreflightResult {
  allowed: boolean;
  estimatedCredits: number;
  reason?: string;
  remainingAfter?: number;
}

export function preflightCheck(
  task: Task,
  estimatedCredits: number,
  isVideoJob: boolean = false
): PreflightResult {
  // Check deliverable cap for video jobs
  if (isVideoJob && task.deliverablesUsed >= task.deliverableCap) {
    return {
      allowed: false,
      estimatedCredits,
      reason: `Deliverable cap reached (${task.deliverablesUsed}/${task.deliverableCap})`,
    };
  }

  const availableCredits = task.totalCredits - task.usedCredits - task.reservedCredits;
  
  if (availableCredits < estimatedCredits) {
    return {
      allowed: false,
      estimatedCredits,
      reason: `Insufficient credits. Available: ${availableCredits}, Required: ${estimatedCredits}`,
    };
  }

  return {
    allowed: true,
    estimatedCredits,
    remainingAfter: availableCredits - estimatedCredits,
  };
}

// Ledger transaction builder
export function buildLedgerEntry(params: {
  taskId: string;
  virtualKeyId: string;
  type: LedgerEntryType;
  amount: number;
  status: LedgerStatus;
  provider: string;
  model: string;
  authMethod: string;
  description: string;
  metadata?: Record<string, any>;
}): LedgerEntry {
  return {
    id: Math.random().toString(36).substring(2, 15),
    taskId: params.taskId,
    virtualKeyId: params.virtualKeyId,
    type: params.type,
    amount: params.amount,
    status: params.status,
    provider: params.provider as any,
    model: params.model,
    authMethod: params.authMethod as any,
    description: params.description,
    metadata: params.metadata || {},
    createdAt: new Date().toISOString(),
  };
}

// Format credit amount with currency
export function formatCredits(credits: number): string {
  return `${credits} QC`;
}

export function formatUSD(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function formatPKR(amount: number): string {
  return `₨${amount.toLocaleString()}`;
}
