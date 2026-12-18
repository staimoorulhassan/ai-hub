// ============================================================
// Quantum AI Hub — Seedance 2.5 Async Adapter
// Implements: text-to-video, image-to-video, reference-to-video
// Supports: 9:16 vertical, native audio, 480p-4K, async polling
// ============================================================

import { v4 as uuid } from 'uuid';
import { estimateVideoCredits } from './creditLedger';

// --- Seedance 2.5 Provider Adapter ---

export interface SeedanceVideoRequest {
  model?: 'seedance-2.5' | 'seedance-2.5-pro';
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

export function calculateSeedanceCredits(resolution: string, duration: number): number {
  return estimateVideoCredits('seedance-2.5', duration, resolution);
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

interface SimulatedJob {
  input: string;
  accepted: SeedanceVideoResponse;
  createdAt: number;
  completesAt: number;
  duration: number;
  resolution: SeedanceVideoRequest['resolution'];
  aspectRatio: SeedanceVideoRequest['aspect_ratio'];
}

type SeedanceStatusResult = SeedanceTaskStatus | {
  task_id: string;
  status: 'not_found';
  error: string;
};

// Seedance API Client (simulated)
export class SeedanceAdapter {
  private baseUrl: string;
  private sessionToken: string | null = null;
  private jobs = new Map<string, SimulatedJob>();
  private acceptedByKey = new Map<string, SimulatedJob>();
  
  constructor(baseUrl: string = 'https://api.seedance.bytedance.com/v1') {
    this.baseUrl = baseUrl;
  }
  
  async authenticate(sessionCookie: string): Promise<void> {
    // In production: Use Playwright-captured session cookie
    this.sessionToken = sessionCookie;
  }
  
  async submitVideo(request: SeedanceVideoRequest): Promise<SeedanceVideoResponse> {
    const { duration, resolution, aspect_ratio, idempotency_key, model = 'seedance-2.5' } = request;
    if (!Number.isFinite(duration) || duration < 5 || duration > 60) {
      throw new RangeError('Seedance duration must be between 5 and 60 seconds.');
    }

    const input = JSON.stringify({
      model, duration, resolution, aspect_ratio,
      prompt: request.prompt, mode: request.mode,
      reference_image_url: request.reference_image_url, reference_video_url: request.reference_video_url,
      generate_audio: request.generate_audio, webhook_url: request.webhook_url,
    });
    const existing = this.acceptedByKey.get(idempotency_key);
    if (existing) {
      if (existing.input !== input) throw new Error('Seedance idempotency key was already used with different input.');
      return { ...existing.accepted };
    }

    const createdAt = Date.now();
    const completesAt = createdAt + duration * 60000;
    const accepted: SeedanceVideoResponse = {
      task_id: `vid_task_${uuid()}`,
      status: 'queued',
      estimated_completion: new Date(completesAt).toISOString(),
      credits_reserved: estimateVideoCredits(model, duration, resolution),
    };
    const job = { input, accepted, createdAt, completesAt, duration, resolution, aspectRatio: aspect_ratio };
    this.jobs.set(accepted.task_id, job);
    this.acceptedByKey.set(idempotency_key, job);
    return { ...accepted };
  }

  async pollStatus(taskId: string): Promise<SeedanceStatusResult> {
    const job = this.jobs.get(taskId);
    if (!job) return { task_id: taskId, status: 'not_found', error: 'Seedance task not found.' };

    const now = Date.now();
    const completed = now >= job.completesAt;
    return {
      task_id: taskId,
      status: completed ? 'completed' : 'processing',
      progress_percent: completed ? 100 : Math.max(0, Math.floor((now - job.createdAt) * 100 / (job.completesAt - job.createdAt))),
      duration: job.duration,
      resolution: job.resolution,
      aspect_ratio: job.aspectRatio,
      credits_spent: completed ? job.accepted.credits_reserved : 0,
      created_at: new Date(job.createdAt).toISOString(),
      ...(completed ? {
        output_url: `https://cdn.seedance.com/videos/${taskId}.mp4`,
        thumbnail_url: `https://cdn.seedance.com/videos/${taskId}_thumb.jpg`,
        completed_at: job.accepted.estimated_completion,
      } : {}),
    };
  }

  async getCompletedTask(taskId: string): Promise<SeedanceStatusResult> {
    return this.pollStatus(taskId);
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
