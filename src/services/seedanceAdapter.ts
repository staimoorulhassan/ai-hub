// ============================================================
// Quantum AI Hub — Seedance 2.5 Async Adapter
// Implements: text-to-video, image-to-video, reference-to-video
// Supports: 9:16 vertical, native audio, 480p-4K, async polling
// ============================================================

import { estimateVideoCredits, preflightCheck } from './creditLedger';

// --- Seedance 2.5 Provider Adapter ---

export interface SeedanceVideoRequest {
  prompt: string;
  duration: number; // 5-60 seconds
  resolution: '480p' | '720p' | '1080p' | '4k';
  aspect_ratio: '9:16' | '16:9' | '1:1';
  mode: 'text-to-video' | 'image-to-video' | 'reference-to-video';
  reference_image_url?: string;
  reference_video_url?: string;
  generate_audio?: boolean;
  webhook_url?: string;
  idempotency_key: string;
}

export interface SeedanceVideoResponse {
  task_id: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  estimated_completion: string;
  credits_reserved: number;
}

export interface SeedanceTaskStatus {
  task_id: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  progress_percent?: number;
  output_url?: string;
  thumbnail_url?: string;
  duration: number;
  resolution: string;
  aspect_ratio: string;
  credits_spent: number;
  created_at: string;
  completed_at?: string;
  error?: string;
}

// Credit cost matrix for Seedance 2.5
const SEEDANCE_CREDIT_MATRIX: Record<string, Record<string, number>> = {
  '480p': { '5': 12, '10': 18, '15': 24, '30': 36, '60': 60 },
  '720p': { '5': 20, '10': 30, '15': 36, '30': 54, '60': 90 },
  '1080p': { '5': 32, '10': 40, '15': 48, '30': 80, '60': 130 },
  '4k': { '5': 80, '10': 100, '15': 120, '30': 200, '60': 320 },
};

export function calculateSeedanceCredits(
  resolution: string,
  duration: number
): number {
  const resMatrix = SEEDANCE_CREDIT_MATRIX[resolution];
  if (!resMatrix) return 48; // default to 1080p/15s
  
  const durationKey = String(duration);
  if (resMatrix[durationKey]) return resMatrix[durationKey];
  
  // Interpolate for non-standard durations
  const durations = Object.keys(resMatrix).map(Number).sort((a, b) => a - b);
  let lower = durations[0];
  let upper = durations[durations.length - 1];
  
  for (let i = 0; i < durations.length - 1; i++) {
    if (duration >= durations[i] && duration <= durations[i + 1]) {
      lower = durations[i];
      upper = durations[i + 1];
      break;
    }
  }
  
  const lowerCost = resMatrix[String(lower)];
  const upperCost = resMatrix[String(upper)];
  const ratio = (duration - lower) / (upper - lower);
  
  return Math.round(lowerCost + (upperCost - lowerCost) * ratio);
}

// Task Cap Enforcer
export interface TaskCapCheck {
  allowed: boolean;
  reason?: string;
  creditsRequired: number;
  remainingCredits: number;
  deliverablesRemaining: number;
}

export function enforceTaskCap(
  taskCredits: { total: number; used: number; reserved: number },
  taskDeliverables: { cap: number; used: number },
  creditsRequired: number,
  isVideoRequest: boolean
): TaskCapCheck {
  const availableCredits = taskCredits.total - taskCredits.used - taskCredits.reserved;
  const deliverablesRemaining = taskDeliverables.cap - taskDeliverables.used;
  
  // Check deliverable cap (for video tasks)
  if (isVideoRequest && deliverablesRemaining <= 0) {
    return {
      allowed: false,
      reason: `Deliverable cap reached (${taskDeliverables.used}/${taskDeliverables.cap}). No more videos can be generated for this task.`,
      creditsRequired,
      remainingCredits: availableCredits,
      deliverablesRemaining: 0,
    };
  }
  
  // Check credit budget
  if (availableCredits < creditsRequired) {
    return {
      allowed: false,
      reason: `Insufficient credits. Required: ${creditsRequired} QC, Available: ${availableCredits} QC.`,
      creditsRequired,
      remainingCredits: availableCredits,
      deliverablesRemaining,
    };
  }
  
  return {
    allowed: true,
    creditsRequired,
    remainingCredits: availableCredits - creditsRequired,
    deliverablesRemaining: isVideoRequest ? deliverablesRemaining - 1 : deliverablesRemaining,
  };
}

// Seedance API Client (simulated)
export class SeedanceAdapter {
  private baseUrl: string;
  private sessionToken: string | null = null;
  
  constructor(baseUrl: string = 'https://api.seedance.bytedance.com/v1') {
    this.baseUrl = baseUrl;
  }
  
  async authenticate(sessionCookie: string): Promise<void> {
    // In production: Use Playwright-captured session cookie
    this.sessionToken = sessionCookie;
  }
  
  async submitVideo(request: SeedanceVideoRequest): Promise<SeedanceVideoResponse> {
    const credits = calculateSeedanceCredits(request.resolution, request.duration);
    
    // Simulate API call to Seedance/Dreamina
    const taskId = `vid_task_${Math.random().toString(36).substring(2, 10)}`;
    const estimatedCompletion = new Date(Date.now() + (request.duration * 60000)).toISOString();
    
    return {
      task_id: taskId,
      status: 'queued',
      estimated_completion: estimatedCompletion,
      credits_reserved: credits,
    };
  }
  
  async pollStatus(taskId: string): Promise<SeedanceTaskStatus> {
    // Simulate polling the Seedance API
    // In production: GET ${this.baseUrl}/tasks/${taskId}
    return {
      task_id: taskId,
      status: 'processing',
      progress_percent: 45,
      duration: 15,
      resolution: '1080p',
      aspect_ratio: '9:16',
      credits_spent: 0,
      created_at: new Date().toISOString(),
    };
  }
  
  async getCompletedTask(taskId: string): Promise<SeedanceTaskStatus> {
    return {
      task_id: taskId,
      status: 'completed',
      output_url: `https://cdn.seedance.com/videos/${taskId}.mp4`,
      thumbnail_url: `https://cdn.seedance.com/videos/${taskId}_thumb.jpg`,
      duration: 15,
      resolution: '1080p',
      aspect_ratio: '9:16',
      credits_spent: 48,
      created_at: new Date(Date.now() - 900000).toISOString(),
      completed_at: new Date().toISOString(),
    };
  }
}

// Webhook handler for Seedance completion callbacks
export function handleSeedanceWebhook(payload: any): { action: string; taskId: string } {
  const { task_id, status, output_url } = payload;
  
  if (status === 'completed') {
    return { action: 'finalize_credits', taskId: task_id };
  } else if (status === 'failed') {
    return { action: 'refund_credits', taskId: task_id };
  }
  
  return { action: 'update_status', taskId: task_id };
}
