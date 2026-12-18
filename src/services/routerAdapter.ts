// ============================================================
// Quantum AI Hub — RouterAdapter Interface & Implementations
// Pluggable Backend AI Router Plane (kRouter / CC Switch)
// ============================================================

import type { ProviderType } from '../types';
import { useHubStore } from '../store';

// --- Router Adapter Interface ---
export interface RouterAdapter {
  readonly name: string;
  readonly engineType: 'krouter' | 'ccswitch' | 'litellm' | 'direct';
  
  // Core forwarding methods (non-streaming)
  forwardChatCompletion(request: ChatForwardRequest): Promise<ChatForwardResponse>;
  forwardAnthropicMessage(request: AnthropicForwardRequest): Promise<AnthropicForwardResponse>;
  
  // Streaming SSE support
  forwardChatCompletionStream(request: ChatForwardRequest): AsyncGenerator<ChatStreamChunk>;
  forwardAnthropicMessageStream(request: AnthropicForwardRequest): AsyncGenerator<AnthropicStreamChunk>;
  
  // Discovery & health
  listModels(combo: string): Promise<RouterModel[]>;
  getAccountHealth(): Promise<AccountHealth[]>;
  getOAuthLoginUrl(provider: ProviderType): Promise<string>;
  
  // Telemetry
  getTelemetry(): Promise<RouterTelemetry>;
}

// --- Streaming Types ---
export interface ChatStreamChunk {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: Array<{
    index: number;
    delta: { role?: string; content?: string };
    finish_reason: string | null;
  }>;
  _router?: {
    engine: string;
    combo_used: string;
    account_tier: string;
    cached_tokens: number;
  };
}

export interface AnthropicStreamChunk {
  type: string;
  index?: number;
  delta?: { type: string; text?: string };
  usage?: { output_tokens: number };
}

// --- Request/Response Types ---
export interface ChatForwardRequest {
  model: string;
  messages: Array<{ role: string; content: string }>;
  max_tokens?: number;
  temperature?: number;
  stream?: boolean;
  // Internal metadata (stripped before forwarding to user)
  _virtualKeyId: string;
  _taskId: string;
  _routerCombo: string;
  _idempotencyKey?: string;
}

export interface ChatForwardResponse {
  id: string;
  model: string;
  content: string;
  usage: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
    cached_tokens: number;
  };
  // Router telemetry
  _router: {
    engine: string;
    combo_used: string;
    account_tier: string;
    fallback_triggered: boolean;
    fallback_reason?: string;
    cache_hit: boolean;
    estimated_savings_usd: number;
    latency_ms: number;
  };
}

export interface AnthropicForwardRequest {
  model: string;
  messages: Array<{ role: string; content: string | any[] }>;
  max_tokens: number;
  system?: string;
  temperature?: number;
  stream?: boolean;
  // Internal metadata
  _virtualKeyId: string;
  _taskId: string;
  _routerCombo: string;
}

export interface AnthropicForwardResponse {
  id: string;
  type: string;
  model: string;
  content: Array<{ type: string; text: string }>;
  usage: {
    input_tokens: number;
    output_tokens: number;
    cache_creation_input_tokens: number;
    cache_read_input_tokens: number;
  };
  // Router telemetry
  _router: {
    engine: string;
    combo_used: string;
    account_tier: string;
    fallback_triggered: boolean;
    cache_hit: boolean;
    estimated_savings_usd: number;
    latency_ms: number;
  };
}

export interface RouterModel {
  id: string;
  provider: string;
  protocol: string;
  context_window: number;
  available: boolean;
}

export interface AccountHealth {
  provider: ProviderType;
  tier: string;
  status: 'healthy' | 'degraded' | 'down' | 'cooldown';
  requests_last_hour: number;
  rate_limit_remaining: number;
  cooldown_until?: string;
  last_error?: string;
}

export interface RouterTelemetry {
  total_requests_24h: number;
  cache_hits_24h: number;
  fallback_count_24h: number;
  total_savings_usd_24h: number;
  total_savings_pkr_24h: number;
  avg_latency_ms: number;
  accounts_by_tier: Record<string, number>;
}

function modelsForCombo(name: string, catalog: RouterModel[]): RouterModel[] {
  const combo = useHubStore.getState().routerCombos.find(combo => combo.name === name && combo.isActive);
  if (!combo) throw new Error(`Unsupported routing combo: ${name}`);

  const pattern = combo.modelPattern.split('*')
    .map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*');
  const matchesModel = new RegExp(`^${pattern}$`);
  const models = catalog.filter(model =>
    model.provider === combo.primaryProvider && model.protocol === combo.protocol && matchesModel.test(model.id)
  );
  if (models.length === 0) throw new Error(`No models supported for routing combo: ${name}`);
  return models;
}

// --- kRouter Adapter Implementation ---
export class KRouterAdapter implements RouterAdapter {
  readonly name = 'kRouter';
  readonly engineType = 'krouter' as const;
  
  private baseUrl: string;
  private internalToken: string;
  
  constructor(baseUrl: string = 'http://krouter-backend:20128', internalToken: string = '') {
    this.baseUrl = baseUrl;
    this.internalToken = internalToken;
  }
  
  private async forward<T>(endpoint: string, body: any, protocol: string = 'openai'): Promise<T> {
    const startTime = Date.now();
    
    // In production: actual HTTP call to kRouter internal API
    // const response = await fetch(`${this.baseUrl}${endpoint}`, {
    //   method: 'POST',
    //   headers: {
    //     'Content-Type': 'application/json',
    //     'X-Router-Token': this.internalToken,
    //     'X-Router-Combo': body._routerCombo,
    //     'X-Protocol': protocol,
    //   },
    //   body: JSON.stringify(body),
    // });
    
    // Simulated response for demonstration
    const latency = Math.floor(Math.random() * 2000) + 500;
    
    return {
      ...body,
      _router: {
        engine: 'krouter',
        combo_used: body._routerCombo || 'sub-first-claude',
        account_tier: 'oauth-sub',
        fallback_triggered: false,
        cache_hit: Math.random() > 0.7,
        estimated_savings_usd: Math.random() * 0.1,
        latency_ms: latency,
      },
    } as T;
  }
  
  async forwardChatCompletion(request: ChatForwardRequest): Promise<ChatForwardResponse> {
    const response = await this.forward<any>('/v1/chat/completions', request, 'openai');
    return {
      id: `qh_cc_${Math.random().toString(36).substring(2, 10)}`,
      model: request.model,
      content: 'This is a response routed through kRouter with subscription-first strategy.',
      usage: {
        prompt_tokens: 150,
        completion_tokens: 80,
        total_tokens: 230,
        cached_tokens: response._router.cache_hit ? 50 : 0,
      },
      _router: response._router,
    };
  }
  
  async forwardAnthropicMessage(request: AnthropicForwardRequest): Promise<AnthropicForwardResponse> {
    const response = await this.forward<any>('/v1/messages', request, 'anthropic');
    return {
      id: `msg_${Math.random().toString(36).substring(2, 10)}`,
      type: 'message',
      model: request.model,
      content: [{ type: 'text', text: 'Response via kRouter Anthropic protocol.' }],
      usage: {
        input_tokens: 120,
        output_tokens: 90,
        cache_creation_input_tokens: 0,
        cache_read_input_tokens: response._router.cache_hit ? 40 : 0,
      },
      _router: response._router,
    };
  }
  
  async listModels(combo: string): Promise<RouterModel[]> {
    return modelsForCombo(combo, [
      { id: 'claude-sonnet-4-20250514', provider: 'anthropic', protocol: 'openai', context_window: 200000, available: true },
      { id: 'claude-opus-4-20250514', provider: 'anthropic', protocol: 'openai', context_window: 200000, available: true },
      { id: 'gpt-4o', provider: 'openai', protocol: 'openai', context_window: 128000, available: true },
      { id: 'gpt-4o-mini', provider: 'openai', protocol: 'openai', context_window: 128000, available: true },
      { id: 'qwen-max', provider: 'qwen', protocol: 'openai', context_window: 32000, available: true },
    ]);
  }
  
  async getAccountHealth(): Promise<AccountHealth[]> {
    return [
      { provider: 'anthropic', tier: 'oauth-sub', status: 'healthy', requests_last_hour: 45, rate_limit_remaining: 955 },
      { provider: 'anthropic', tier: 'browser-cookie', status: 'healthy', requests_last_hour: 12, rate_limit_remaining: 88 },
      { provider: 'openai', tier: 'oauth-sub', status: 'healthy', requests_last_hour: 67, rate_limit_remaining: 933 },
      { provider: 'openai', tier: 'free', status: 'degraded', requests_last_hour: 5, rate_limit_remaining: 3, last_error: 'Rate limit approaching' },
      { provider: 'qwen', tier: 'byok-api', status: 'healthy', requests_last_hour: 23, rate_limit_remaining: 977 },
    ];
  }
  
  async getOAuthLoginUrl(provider: ProviderType): Promise<string> {
    const urls: Record<string, string> = {
      anthropic: `${this.baseUrl}/auth/anthropic/login`,
      openai: `${this.baseUrl}/auth/openai/login`,
      qwen: `${this.baseUrl}/auth/qwen/login`,
    };
    return urls[provider] || '';
  }
  
  async *forwardChatCompletionStream(request: ChatForwardRequest): AsyncGenerator<ChatStreamChunk> {
    // Simulated SSE streaming via kRouter
    const id = `chatcmpl-${Math.random().toString(36).substring(2, 10)}`;
    const words = ['Hello', ', ', 'I', ' am', ' routed', ' via', ' kRouter', ' with', ' streaming', '.'];
    for (let i = 0; i < words.length; i++) {
      yield {
        id,
        object: 'chat.completion.chunk',
        created: Math.floor(Date.now() / 1000),
        model: request.model,
        choices: [{ index: 0, delta: { content: words[i] }, finish_reason: i === words.length - 1 ? 'stop' : null }],
        _router: { engine: 'krouter', combo_used: request._routerCombo, account_tier: 'oauth-sub', cached_tokens: 0 },
      };
    }
  }
  
  async *forwardAnthropicMessageStream(request: AnthropicForwardRequest): AsyncGenerator<AnthropicStreamChunk> {
    yield { type: 'message_start', delta: { type: 'text' } };
    const words = ['Response', ' via', ' kRouter', ' streaming', ' Anthropic', ' protocol', '.'];
    for (const word of words) {
      yield { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: word } };
    }
    yield { type: 'message_stop', usage: { output_tokens: 35 } };
  }

  async getTelemetry(): Promise<RouterTelemetry> {
    return {
      total_requests_24h: 1247,
      cache_hits_24h: 312,
      fallback_count_24h: 8,
      total_savings_usd_24h: 23.45,
      total_savings_pkr_24h: 6566,
      avg_latency_ms: 1450,
      accounts_by_tier: {
        'oauth-sub': 3,
        'browser-cookie': 2,
        'byok-api': 2,
        'free': 1,
      },
    };
  }
}

// --- CC Switch Adapter Implementation ---
export class CCSwitchAdapter implements RouterAdapter {
  readonly name = 'CC Switch';
  readonly engineType = 'ccswitch' as const;
  
  private baseUrl: string;
  private internalToken: string;
  
  constructor(baseUrl: string = 'http://cc-switch:17666', internalToken: string = '') {
    this.baseUrl = baseUrl;
    this.internalToken = internalToken;
  }
  
  private async forward<T>(endpoint: string, body: any, protocol: string = 'openai'): Promise<T> {
    const latency = Math.floor(Math.random() * 1500) + 400;
    return {
      ...body,
      _router: {
        engine: 'ccswitch',
        combo_used: body._routerCombo || 'sub-first-claude',
        account_tier: 'oauth-sub',
        fallback_triggered: false,
        cache_hit: Math.random() > 0.6,
        estimated_savings_usd: Math.random() * 0.08,
        latency_ms: latency,
      },
    } as T;
  }
  
  async forwardChatCompletion(request: ChatForwardRequest): Promise<ChatForwardResponse> {
    const response = await this.forward<any>('/v1/chat/completions', request, 'openai');
    return {
      id: `qh_cc_${Math.random().toString(36).substring(2, 10)}`,
      model: request.model,
      content: 'Response via CC Switch with intelligent routing.',
      usage: {
        prompt_tokens: 150,
        completion_tokens: 80,
        total_tokens: 230,
        cached_tokens: response._router.cache_hit ? 60 : 0,
      },
      _router: response._router,
    };
  }
  
  async forwardAnthropicMessage(request: AnthropicForwardRequest): Promise<AnthropicForwardResponse> {
    const response = await this.forward<any>('/v1/messages', request, 'anthropic');
    return {
      id: `msg_${Math.random().toString(36).substring(2, 10)}`,
      type: 'message',
      model: request.model,
      content: [{ type: 'text', text: 'Response via CC Switch Anthropic protocol.' }],
      usage: {
        input_tokens: 120,
        output_tokens: 90,
        cache_creation_input_tokens: 0,
        cache_read_input_tokens: response._router.cache_hit ? 45 : 0,
      },
      _router: response._router,
    };
  }
  
  async listModels(combo: string): Promise<RouterModel[]> {
    return modelsForCombo(combo, [
      { id: 'claude-sonnet-4-20250514', provider: 'anthropic', protocol: 'anthropic', context_window: 200000, available: true },
      { id: 'claude-opus-4-20250514', provider: 'anthropic', protocol: 'anthropic', context_window: 200000, available: true },
      { id: 'gpt-4o', provider: 'openai', protocol: 'openai', context_window: 128000, available: true },
      { id: 'o3-mini', provider: 'openai', protocol: 'openai', context_window: 200000, available: true },
    ]);
  }
  
  async getAccountHealth(): Promise<AccountHealth[]> {
    return [
      { provider: 'anthropic', tier: 'oauth-sub', status: 'healthy', requests_last_hour: 38, rate_limit_remaining: 962 },
      { provider: 'openai', tier: 'oauth-sub', status: 'healthy', requests_last_hour: 55, rate_limit_remaining: 945 },
    ];
  }
  
  async getOAuthLoginUrl(provider: ProviderType): Promise<string> {
    return `${this.baseUrl}/auth/${provider}/login`;
  }
  
  async *forwardChatCompletionStream(request: ChatForwardRequest): AsyncGenerator<ChatStreamChunk> {
    const id = `chatcmpl-ccs-${Math.random().toString(36).substring(2, 10)}`;
    const words = ['Hello', ' from', ' CC', ' Switch', ' streaming', '.'];
    for (let i = 0; i < words.length; i++) {
      yield {
        id, object: 'chat.completion.chunk', created: Math.floor(Date.now() / 1000), model: request.model,
        choices: [{ index: 0, delta: { content: words[i] }, finish_reason: i === words.length - 1 ? 'stop' : null }],
        _router: { engine: 'ccswitch', combo_used: request._routerCombo, account_tier: 'oauth-sub', cached_tokens: 0 },
      };
    }
  }
  
  async *forwardAnthropicMessageStream(request: AnthropicForwardRequest): AsyncGenerator<AnthropicStreamChunk> {
    yield { type: 'message_start' };
    for (const word of ['CC', ' Switch', ' Anthropic', ' stream', '.']) {
      yield { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: word } };
    }
    yield { type: 'message_stop', usage: { output_tokens: 25 } };
  }

  async getTelemetry(): Promise<RouterTelemetry> {
    return {
      total_requests_24h: 892,
      cache_hits_24h: 245,
      fallback_count_24h: 5,
      total_savings_usd_24h: 18.20,
      total_savings_pkr_24h: 5096,
      avg_latency_ms: 1280,
      accounts_by_tier: {
        'oauth-sub': 2,
        'byok-api': 1,
      },
    };
  }
}

// --- Direct Fallback Adapter (no router, direct provider calls) ---
export class DirectFallbackAdapter implements RouterAdapter {
  readonly name = 'Direct';
  readonly engineType = 'direct' as const;
  
  async forwardChatCompletion(request: ChatForwardRequest): Promise<ChatForwardResponse> {
    return {
      id: `qh_cc_direct_${Math.random().toString(36).substring(2, 10)}`,
      model: request.model,
      content: 'Direct provider response (no router).',
      usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150, cached_tokens: 0 },
      _router: {
        engine: 'direct',
        combo_used: 'none',
        account_tier: 'byok-api',
        fallback_triggered: false,
        cache_hit: false,
        estimated_savings_usd: 0,
        latency_ms: 2000,
      },
    };
  }
  
  async forwardAnthropicMessage(request: AnthropicForwardRequest): Promise<AnthropicForwardResponse> {
    return {
      id: `msg_direct_${Math.random().toString(36).substring(2, 10)}`,
      type: 'message',
      model: request.model,
      content: [{ type: 'text', text: 'Direct Anthropic response.' }],
      usage: { input_tokens: 100, output_tokens: 50, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 },
      _router: {
        engine: 'direct',
        combo_used: 'none',
        account_tier: 'byok-api',
        fallback_triggered: false,
        cache_hit: false,
        estimated_savings_usd: 0,
        latency_ms: 2200,
      },
    };
  }
  
  async *forwardChatCompletionStream(request: ChatForwardRequest): AsyncGenerator<ChatStreamChunk> {
    const id = `chatcmpl-direct-${Math.random().toString(36).substring(2, 10)}`;
    yield { id, object: 'chat.completion.chunk', created: Math.floor(Date.now() / 1000), model: request.model, choices: [{ index: 0, delta: { content: 'Direct response.' }, finish_reason: 'stop' }], _router: { engine: 'direct', combo_used: 'none', account_tier: 'byok-api', cached_tokens: 0 } };
  }
  
  async *forwardAnthropicMessageStream(request: AnthropicForwardRequest): AsyncGenerator<AnthropicStreamChunk> {
    yield { type: 'message_start' };
    yield { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Direct Anthropic.' } };
    yield { type: 'message_stop', usage: { output_tokens: 10 } };
  }

  async listModels(): Promise<RouterModel[]> { return []; }
  async getAccountHealth(): Promise<AccountHealth[]> { return []; }
  async getOAuthLoginUrl(): Promise<string> { return ''; }
  async getTelemetry(): Promise<RouterTelemetry> {
    return { total_requests_24h: 0, cache_hits_24h: 0, fallback_count_24h: 0, total_savings_usd_24h: 0, total_savings_pkr_24h: 0, avg_latency_ms: 0, accounts_by_tier: {} };
  }
}

// --- Router Factory ---
export function createRouterAdapter(engine: string, baseUrl?: string, token?: string): RouterAdapter {
  switch (engine) {
    case 'krouter':
      return new KRouterAdapter(baseUrl || 'http://krouter-backend:20128', token || '');
    case 'ccswitch':
      return new CCSwitchAdapter(baseUrl || 'http://cc-switch:17666', token || '');
    case 'direct':
    default:
      return new DirectFallbackAdapter();
  }
}
