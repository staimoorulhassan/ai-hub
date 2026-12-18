// Quantum AI Hub — live Admin API client
const TOKEN_KEY = 'qh_admin_token';

export function getToken(): string {
  return localStorage.getItem(TOKEN_KEY) || '';
}
export function setToken(token: string) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export async function api<T = any>(path: string, options: { method?: string; body?: any } = {}): Promise<T> {
  const res = await fetch(`/api/admin${path}`, {
    method: options.method || 'GET',
    headers: {
      'content-type': 'application/json',
      ...(getToken() ? { authorization: `Bearer ${getToken()}` } : {}),
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const text = await res.text();
  let data: any = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { error: text }; }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export function mapUser(u: any) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, department: u.department, createdAt: u.created_at || u.createdAt || new Date().toISOString() };
}
export function mapTask(t: any) {
  return {
    id: t.id, name: t.name, description: t.description || '', provider: t.provider, model: t.model,
    totalCredits: t.total_credits, usedCredits: t.used_credits, reservedCredits: t.reserved_credits,
    deliverableCap: t.deliverable_cap, deliverablesUsed: t.deliverables_used,
    aspectRatio: t.aspect_ratio || undefined, resolution: t.resolution || undefined,
    status: t.status, department: t.department, createdBy: t.created_by,
    createdAt: t.created_at, updatedAt: t.updated_at || t.created_at,
  };
}
export function mapKey(k: any) {
  return {
    id: k.id, key: `${k.key_prefix}...`, label: k.label, taskId: k.task_id, userId: k.user_id,
    allowedModels: Array.isArray(k.allowed_models) ? k.allowed_models : [],
    allowedProtocols: ['openai', 'anthropic'], preferredRouterCombo: 'auto-failover',
    rateLimitPerMin: k.rate_limit_per_min, creditCap: k.credit_cap, creditUsed: k.credit_used,
    deliverableCap: k.deliverable_cap, deliverablesUsed: k.deliverables_used,
    expiresAt: k.expires_at, isActive: k.is_active, createdAt: k.created_at,
  };
}
export function mapProvider(p: any) {
  return {
    id: p.id, provider: p.provider, label: p.label, authMethod: p.auth_method, status: p.status,
    models: Array.isArray(p.models) ? p.models : [], lastHealthCheck: p.last_health_check || undefined,
    createdAt: p.created_at,
  };
}
export function mapAudit(l: any) {
  return {
    id: l.id, timestamp: l.timestamp, userId: '', userName: l.user_name || 'System',
    action: l.action, provider: l.provider || undefined, model: l.model || undefined,
    authMethod: 'api_key', inputTokens: l.input_tokens || undefined, outputTokens: l.output_tokens || undefined,
    creditsReserved: l.credits_reserved || undefined, creditsSpent: l.credits_spent || undefined,
    creditsRefunded: l.credits_refunded || undefined, latencyMs: l.latency_ms || undefined,
    httpStatus: l.http_status || undefined, ipAddress: l.ip_address || undefined,
    errorMessage: l.error_message || undefined, details: l.action,
  };
}
export function mapLedger(l: any) {
  return {
    id: l.id, taskId: l.task_id || '', virtualKeyId: '', type: l.entry_type, amount: l.amount, status: l.status,
    provider: l.provider || 'openai', model: l.model || '', authMethod: 'api_key',
    description: l.description, metadata: {}, createdAt: l.created_at,
  };
}
