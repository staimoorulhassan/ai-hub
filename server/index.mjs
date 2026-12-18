// Quantum AI Hub — production API Gateway + Admin API
// Real Postgres-backed virtual keys, credit ledger, scoped budgets, audit log,
// provider vault (AES-256-GCM), and LLM forwarding (OpenAI-compatible + Anthropic).
import http from 'node:http';
import crypto from 'node:crypto';
import pg from 'pg';

const { Pool } = pg;
const PORT = Number(process.env.PORT || 4000);
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
const VAULT_KEY = process.env.VAULT_ENCRYPTION_KEY || process.env.VAULT_MASTER_KEY || '';
const JWT_SECRET = process.env.JWT_SECRET || '';
const USD_TO_PKR = Number(process.env.USD_TO_PKR_RATE || 278.5);
const CREDIT_USD = Number(process.env.CREDIT_TO_USD_RATE || 0.5);

// ---------------- utilities ----------------
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
function json(res, status, body, headers = {}) {
  const data = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(data), 'x-content-type-options': 'nosniff', ...headers });
  res.end(data);
}
function readBody(req, limit = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(Object.assign(new Error('Body too large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { const raw = Buffer.concat(chunks).toString('utf8'); if (!raw) return resolve({}); try { resolve(JSON.parse(raw)); } catch { reject(Object.assign(new Error('Invalid JSON body'), { status: 400 })); } });
    req.on('error', reject);
  });
}
function encryptSecret(plain) {
  const key = Buffer.from(VAULT_KEY, 'hex');
  if (key.length !== 32) throw new Error('VAULT_ENCRYPTION_KEY must be 64 hex chars');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final(), cipher.getAuthTag()]);
  return { data: enc, iv };
}
function decryptSecret(data, iv) {
  const key = Buffer.from(VAULT_KEY, 'hex');
  const buf = Buffer.from(data);
  const tag = buf.subarray(buf.length - 16);
  const body = buf.subarray(0, buf.length - 16);
  const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv));
  d.setAuthTag(tag);
  return Buffer.concat([d.update(body), d.final()]).toString('utf8');
}
function signToken(payload, ttlSec = 43200) {
  const body = Buffer.from(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec })).toString('base64url');
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}
function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expect = crypto.createHmac('sha256', JWT_SECRET).update(body).digest('base64url');
  if (sig.length !== expect.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); if (p.exp < Math.floor(Date.now() / 1000)) return null; return p; } catch { return null; }
}
function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}
function verifyPassword(password, stored) {
  if (!stored || !stored.startsWith('scrypt$')) return false;
  const [, saltHex, hashHex] = stored.split('$');
  const calc = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64);
  const expected = Buffer.from(hashHex, 'hex');
  return calc.length === expected.length && crypto.timingSafeEqual(calc, expected);
}
function safeEqual(a, b) {
  const x = Buffer.from(String(a)); const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}
function modelMatches(patterns, model) {
  if (!Array.isArray(patterns) || patterns.length === 0) return true;
  return patterns.some((p) => p === '*' || p === model || (p.endsWith('*') && model.startsWith(p.slice(0, -1))));
}
function providerForModel(model) {
  const m = String(model || '').toLowerCase();
  if (m.startsWith('claude')) return 'anthropic';
  if (m.startsWith('gpt') || m.startsWith('o1') || m.startsWith('o3') || m.startsWith('o4') || m.startsWith('chatgpt')) return 'openai';
  if (m.startsWith('qwen')) return 'qwen';
  return 'openai';
}
function creditsForUsage(model, usage) {
  const m = String(model || '').toLowerCase();
  let rate = 2; // credits per 1K tokens
  if (m.includes('opus')) rate = 5;
  else if (m.includes('sonnet')) rate = 2;
  else if (m.includes('haiku')) rate = 0.5;
  else if (m.includes('gpt-4o-mini') || m.includes('mini')) rate = 0.5;
  else if (m.includes('gpt-4o') || m.includes('gpt-4')) rate = 2.5;
  else if (m.includes('qwen')) rate = 1.5;
  const tokens = Number(usage?.prompt_tokens || usage?.input_tokens || 0) + Number(usage?.completion_tokens || usage?.output_tokens || 0);
  return Math.max(1, Math.ceil((tokens / 1000) * rate));
}
function estimatePromptCredits(model, body) {
  const text = JSON.stringify(body?.messages || body?.prompt || '');
  const inTok = Math.ceil(text.length / 4);
  const outTok = Number(body?.max_tokens || 1024);
  return creditsForUsage(model, { prompt_tokens: inTok, completion_tokens: outTok });
}
const rateBuckets = new Map();
function checkRateLimit(keyId, limit) {
  const bucket = Math.floor(Date.now() / 60000);
  const k = `${keyId}:${bucket}`;
  const n = (rateBuckets.get(k) || 0) + 1;
  rateBuckets.set(k, n);
  if (rateBuckets.size > 5000) for (const kk of rateBuckets.keys()) if (!kk.startsWith(`${keyId}:${bucket}`)) rateBuckets.delete(kk);
  return n <= limit;
}
async function audit(entry) {
  try {
    await pool.query(
      `INSERT INTO audit_logs (user_id, user_name, ip_address, virtual_key_id, task_id, action, provider, model, auth_method, input_tokens, output_tokens, credits_reserved, credits_spent, credits_refunded, latency_ms, http_status, error_message, metadata)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)`,
      [entry.userId || null, entry.userName || null, entry.ip || null, entry.keyId || null, entry.taskId || null, entry.action, entry.provider || null, entry.model || null, entry.authMethod || null,
       entry.inputTokens ?? null, entry.outputTokens ?? null, entry.creditsReserved ?? null, entry.creditsSpent ?? null, entry.creditsRefunded ?? null, entry.latencyMs ?? null, entry.httpStatus ?? null, entry.error || null, JSON.stringify(entry.metadata || {})]
    );
  } catch (e) { console.error('audit insert failed', e.message); }
}

// ---------------- admin auth ----------------
async function requireAdmin(req, roles = null) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const payload = verifyToken(token);
  if (!payload) return null;
  if (roles && !roles.includes(payload.role)) return null;
  return payload;
}

async function handleAdmin(req, res, url) {
  const path = url.pathname.replace(/^\/api\/admin/, '') || '/';
  const method = req.method;

  if (method === 'POST' && path === '/login') {
    const body = await readBody(req);
    const email = String(body.email || '').trim().toLowerCase();
    const { rows } = await pool.query('SELECT * FROM users WHERE lower(email)=$1 AND is_active=true LIMIT 1', [email]);
    const user = rows[0];
    if (!user || !verifyPassword(String(body.password || ''), user.password_hash)) return json(res, 401, { error: 'Invalid email or password' });
    await pool.query('UPDATE users SET last_login_at=NOW() WHERE id=$1', [user.id]);
    await audit({ userId: user.id, userName: user.name, action: 'admin.login', ip: req.socket.remoteAddress, httpStatus: 200 });
    const token = signToken({ sub: user.id, email: user.email, role: user.role, name: user.name });
    return json(res, 200, { token, user: { id: user.id, name: user.name, email: user.email, role: user.role, department: user.department } });
  }

  const admin = await requireAdmin(req);
  if (!admin) return json(res, 401, { error: 'Unauthorized' });

  if (method === 'GET' && path === '/me') return json(res, 200, { user: { id: admin.sub, name: admin.name, email: admin.email, role: admin.role } });

  if (method === 'GET' && path === '/overview') {
    const [keys, tasks, logs, spend, users] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE is_active AND expires_at > NOW())::int AS active FROM virtual_api_keys'),
      pool.query(`SELECT COUNT(*)::int AS total, COALESCE(SUM(total_credits),0)::int AS budget, COALESCE(SUM(used_credits),0)::int AS used, COALESCE(SUM(reserved_credits),0)::int AS reserved FROM tasks`),
      pool.query(`SELECT COUNT(*)::int AS requests_24h, COUNT(*) FILTER (WHERE http_status >= 400)::int AS errors_24h, COALESCE(AVG(latency_ms),0)::int AS avg_latency_ms FROM audit_logs WHERE timestamp >= NOW() - INTERVAL '24 hours' AND action LIKE 'api.%'`),
      pool.query(`SELECT provider::text AS provider, COALESCE(SUM(amount),0)::int AS credits, COUNT(*)::int AS entries FROM credit_ledger WHERE entry_type='debit' AND status='completed' GROUP BY provider`),
      pool.query(`SELECT COUNT(*)::int AS total FROM users WHERE is_active=true`),
    ]);
    return json(res, 200, {
      users: users.rows[0].total, keys: keys.rows[0], tasks: tasks.rows[0], requests24h: logs.rows[0],
      spendByProvider: Object.fromEntries(spend.rows.map((r) => [r.provider, r.credits])),
      creditsUsed: tasks.rows[0].used, creditsBudget: tasks.rows[0].budget,
      creditsUsedUSD: +(tasks.rows[0].used * CREDIT_USD).toFixed(2), USD_TO_PKR_RATE: USD_TO_PKR,
      monthlyReport: await monthlyReport(),
    });
  }

  if (method === 'GET' && path === '/users') {
    const { rows } = await pool.query(`SELECT id, name, email, role::text AS role, department, is_active, last_login_at, created_at FROM users ORDER BY created_at`);
    return json(res, 200, { users: rows });
  }

  if (method === 'POST' && path === '/users') {
    if (admin.role !== 'super_admin') return json(res, 403, { error: 'Forbidden' });
    const b = await readBody(req);
    if (!b.name || !b.email || !b.password || !b.department) return json(res, 400, { error: 'name, email, password, department required' });
    const role = ['super_admin', 'team_manager', 'operator', 'auditor'].includes(b.role) ? b.role : 'operator';
    try {
      const { rows } = await pool.query(`INSERT INTO users (name, email, password_hash, role, department) VALUES ($1,$2,$3,$4::user_role,$5) RETURNING id, name, email, role::text AS role, department, is_active, created_at`,
        [b.name, String(b.email).toLowerCase(), hashPassword(b.password), role, b.department]);
      await audit({ userId: admin.sub, userName: admin.name, action: 'user.create', httpStatus: 201, metadata: { created: rows[0].email, role } });
      return json(res, 201, { user: rows[0] });
    } catch (e) { return json(res, 409, { error: e.code === '23505' ? 'Email already exists' : e.message }); }
  }

  if (method === 'GET' && path === '/tasks') {
    const { rows } = await pool.query(`SELECT t.*, t.provider::text AS provider, t.status::text AS status, u.name AS created_by_name FROM tasks t LEFT JOIN users u ON u.id=t.created_by ORDER BY t.created_at DESC`);
    return json(res, 200, { tasks: rows });
  }

  if (method === 'POST' && path === '/tasks') {
    const b = await readBody(req);
    const provider = ['anthropic', 'openai', 'qwen', 'seedance', 'meta'].includes(b.provider) ? b.provider : 'openai';
    if (!b.name || !b.model || !(Number(b.totalCredits) > 0)) return json(res, 400, { error: 'name, model, totalCredits required' });
    const { rows } = await pool.query(
      `INSERT INTO tasks (name, description, provider, model, total_credits, deliverable_cap, aspect_ratio, resolution, duration_seconds, department, created_by)
       VALUES ($1,$2,$3::provider_type,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *, provider::text AS provider, status::text AS status`,
      [b.name, b.description || '', provider, b.model, Number(b.totalCredits), Math.max(1, Number(b.deliverableCap || 1)), b.aspectRatio || null, b.resolution || null, b.durationSeconds || null, b.department || 'General', admin.sub]
    );
    await audit({ userId: admin.sub, userName: admin.name, action: 'task.create', httpStatus: 201, metadata: { taskId: rows[0].id, budget: rows[0].total_credits } });
    return json(res, 201, { task: rows[0] });
  }

  if (method === 'GET' && path === '/keys') {
    const { rows } = await pool.query(`SELECT k.id, k.key_prefix, k.label, k.task_id, k.user_id, k.allowed_models, k.rate_limit_per_min, k.credit_cap, k.credit_used, k.deliverable_cap, k.deliverables_used, k.expires_at, k.is_active, k.revoked_at, k.created_at, k.last_used_at, t.name AS task_name, u.name AS user_name, u.email AS user_email
      FROM virtual_api_keys k LEFT JOIN tasks t ON t.id=k.task_id LEFT JOIN users u ON u.id=k.user_id ORDER BY k.created_at DESC`);
    return json(res, 200, { keys: rows });
  }

  if (method === 'POST' && path === '/keys') {
    const b = await readBody(req);
    const label = String(b.label || '').trim();
    if (!label || !b.taskId || !b.userId) return json(res, 400, { error: 'label, taskId, userId required' });
    const { rows: trows } = await pool.query('SELECT * FROM tasks WHERE id=$1', [b.taskId]);
    if (!trows[0]) return json(res, 404, { error: 'Task not found' });
    const { rows: urows } = await pool.query('SELECT * FROM users WHERE id=$1', [b.userId]);
    if (!urows[0]) return json(res, 404, { error: 'User not found' });
    const task = trows[0];
    const raw = `qh_live_${crypto.randomBytes(24).toString('hex')}`;
    const prefix = raw.slice(0, 16);
    const days = Math.max(1, Math.min(365, Number(b.expiresInDays || 90)));
    const expiresAt = new Date(Date.now() + days * 86400000).toISOString();
    const allowedModels = Array.isArray(b.allowedModels) && b.allowedModels.length ? b.allowedModels.map(String) : [task.model];
    const creditCap = Math.max(1, Math.min(Number(b.creditCap || task.total_credits), task.total_credits));
    const deliverableCap = Math.max(1, Math.min(Number(b.deliverableCap || task.deliverable_cap), task.deliverable_cap));
    const rateLimit = Math.max(1, Math.min(1000, Number(b.rateLimitPerMin || 30)));
    const { rows } = await pool.query(
      `INSERT INTO virtual_api_keys (key_hash, key_prefix, label, task_id, user_id, allowed_models, rate_limit_per_min, credit_cap, deliverable_cap, expires_at)
       VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10) RETURNING id, key_prefix, label, task_id, user_id, allowed_models, rate_limit_per_min, credit_cap, deliverable_cap, expires_at, is_active, created_at`,
      [sha256(raw), prefix, label, task.id, urows[0].id, JSON.stringify(allowedModels), rateLimit, creditCap, deliverableCap, expiresAt]
    );
    await audit({ userId: admin.sub, userName: admin.name, action: 'key.create', httpStatus: 201, metadata: { keyId: rows[0].id, label, prefix } });
    return json(res, 201, { key: rows[0], secret: raw, warning: 'Store this key now; it is never shown again.' });
  }

  const revokeMatch = path.match(/^\/keys\/([0-9a-f-]{36})\/(revoke|delete)$/i);
  if (method === 'POST' && revokeMatch) {
    const { rows } = await pool.query(`UPDATE virtual_api_keys SET is_active=false, revoked_at=NOW(), revoked_by=$1 WHERE id=$2 RETURNING id, key_prefix, label, is_active, revoked_at`, [admin.sub, revokeMatch[1]]);
    if (!rows[0]) return json(res, 404, { error: 'Key not found' });
    await audit({ userId: admin.sub, userName: admin.name, action: 'key.revoke', httpStatus: 200, metadata: { keyId: rows[0].id } });
    return json(res, 200, { key: rows[0] });
  }

  if (method === 'GET' && path === '/providers') {
    const { rows } = await pool.query(`SELECT id, provider::text AS provider, label, auth_method::text AS auth_method, status::text AS status, models, config, last_health_check, created_at FROM provider_accounts ORDER BY created_at`);
    return json(res, 200, { providers: rows });
  }

  if (method === 'GET' && path === '/providers/oauth/url') {
    const provider = String(url.searchParams.get('provider') || 'openai').toLowerCase();
    const prefix = `OAUTH_${provider.toUpperCase()}_`;
    const authUrl = process.env[`${prefix}AUTH_URL`];
    const clientId = process.env[`${prefix}CLIENT_ID`];
    const redirectUri = process.env[`${prefix}REDIRECT_URI`];
    const scopes = process.env[`${prefix}SCOPES`] || '';
    if (authUrl && clientId && redirectUri) {
      const state = signToken({ provider, sub: admin.sub, kind: 'oauth_state' }, 600);
      const u = new URL(authUrl);
      u.searchParams.set('response_type', 'code');
      u.searchParams.set('client_id', clientId);
      u.searchParams.set('redirect_uri', redirectUri);
      u.searchParams.set('state', state);
      if (scopes) u.searchParams.set('scope', scopes);
      return json(res, 200, { mode: 'oauth', url: u.toString() });
    }
    const loginUrls = {
      anthropic: 'https://claude.ai/login', openai: 'https://chatgpt.com/auth/login', qwen: 'https://chat.qwen.ai/',
      seedance: 'https://dreamina.capcut.com/', dreamina: 'https://dreamina.capcut.com/', meta: 'https://business.facebook.com/',
    };
    return json(res, 200, { mode: 'manual_token', url: loginUrls[provider] || '', message: 'OAuth app credentials are not configured for this provider. Sign in in the popup and paste the access token or authorization code.' });
  }

  if (method === 'POST' && path === '/providers') {
    if (admin.role !== 'super_admin') return json(res, 403, { error: 'Forbidden' });
    const b = await readBody(req);
    const providers = ['anthropic', 'openai', 'qwen', 'seedance', 'dreamina', 'meta'];
    if (!b.label || !providers.includes(b.provider)) return json(res, 400, { error: 'label and valid provider required' });
    const provider = b.provider;
    const authMethod = ['oauth', 'browser_session', 'api_key', 'mcp'].includes(b.authMethod) ? b.authMethod : 'api_key';
    const credential = String(b.credential || b.apiKey || '').trim();
    if (!credential) return json(res, 400, { error: authMethod === 'api_key' ? 'apiKey required' : 'credential (token/session/MCP token) required' });
    if (authMethod === 'mcp' && !b.mcpUrl && !b.baseUrl) return json(res, 400, { error: 'mcpUrl required for MCP login' });
    const defaults = { openai: 'https://api.openai.com/v1', anthropic: 'https://api.anthropic.com', qwen: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1' };
    let enc;
    try { enc = encryptSecret(credential); } catch (e) { return json(res, 500, { error: e.message }); }
    const config = { baseUrl: b.baseUrl || defaults[provider] || '', ...(b.mcpUrl ? { mcpUrl: b.mcpUrl } : {}), ...(b.tokenType ? { tokenType: b.tokenType } : {}) };
    const models = Array.isArray(b.models) ? b.models : [];
    const { rows } = await pool.query(
      `INSERT INTO provider_accounts (provider, label, auth_method, status, encrypted_credentials, encryption_nonce, models, config, created_by)
       VALUES ($1::provider_type,$2,$3::auth_method,'active'::session_status,$4,$5,$6::jsonb,$7::jsonb,$8)
       RETURNING id, provider::text AS provider, label, auth_method::text AS auth_method, status::text AS status, models, config, created_at`,
      [provider, b.label, authMethod, enc.data, enc.iv, JSON.stringify(models), JSON.stringify(config), admin.sub]
    );
    await audit({ userId: admin.sub, userName: admin.name, action: 'provider.connect', provider: ['dreamina','seedance','meta'].includes(provider) ? 'seedance' : provider, httpStatus: 201, metadata: { providerId: rows[0].id, label: b.label, authMethod } });
    return json(res, 201, { provider: rows[0] });
  }

  if (method === 'GET' && path === '/audit') {
    const limit = Math.min(500, Math.max(1, Number(url.searchParams.get('limit') || 100)));
    const { rows } = await pool.query(`SELECT id, timestamp, user_name, ip_address::text AS ip_address, action, provider::text AS provider, model, input_tokens, output_tokens, credits_reserved, credits_spent, credits_refunded, latency_ms, http_status, error_message, metadata
      FROM audit_logs ORDER BY timestamp DESC LIMIT $1`, [limit]);
    return json(res, 200, { logs: rows });
  }

  if (method === 'GET' && path === '/ledger') {
    const { rows } = await pool.query(`SELECT l.id, l.entry_type::text AS entry_type, l.status::text AS status, l.amount, l.provider::text AS provider, l.model, l.description, l.created_at, l.completed_at, t.name AS task_name, k.label AS key_label
      FROM credit_ledger l LEFT JOIN tasks t ON t.id=l.task_id LEFT JOIN virtual_api_keys k ON k.id=l.virtual_key_id ORDER BY l.created_at DESC LIMIT 200`);
    return json(res, 200, { ledger: rows });
  }

  return json(res, 404, { error: 'Admin endpoint not found' });
}

async function monthlyReport() {
  const { rows } = await pool.query(`SELECT provider::text AS provider, model, COALESCE(SUM(amount),0)::int AS credits, COUNT(*)::int AS entries
    FROM credit_ledger WHERE entry_type='debit' AND status='completed' AND created_at >= DATE_TRUNC('month', NOW()) GROUP BY provider, model ORDER BY credits DESC`);
  const byProvider = {}; const byModel = {};
  for (const r of rows) { byProvider[r.provider] = (byProvider[r.provider] || 0) + r.credits; byModel[r.model] = (byModel[r.model] || 0) + r.credits; }
  return { month: new Date().toISOString().slice(0, 7), spendByProvider: byProvider, spendByModel: byModel };
}

// ---------------- upstream dispatch ----------------
async function getProviderCredentials(provider) {
  const { rows } = await pool.query(`SELECT * FROM provider_accounts WHERE provider=$1::provider_type AND status='active'::session_status AND encrypted_credentials IS NOT NULL ORDER BY created_at DESC LIMIT 1`, [provider]);
  const p = rows[0];
  if (!p) return null;
  try { return { apiKey: decryptSecret(p.encrypted_credentials, p.encryption_nonce), baseUrl: p.config?.baseUrl || '' }; }
  catch (e) { console.error('vault decrypt failed', e.message); return null; }
}

async function dispatch(model, body, signal) {
  const provider = providerForModel(model);
  let creds = await getProviderCredentials(provider);
  if (!creds && provider === 'openai' && process.env.OPENAI_API_KEY) creds = { apiKey: process.env.OPENAI_API_KEY, baseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1' };
  if (!creds && provider === 'anthropic' && process.env.ANTHROPIC_API_KEY) creds = { apiKey: process.env.ANTHROPIC_API_KEY, baseUrl: process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com' };
  if (!creds && provider === 'qwen' && process.env.DASHSCOPE_API_KEY) creds = { apiKey: process.env.DASHSCOPE_API_KEY, baseUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1' };
  if (!creds) throw Object.assign(new Error(`No connected provider account for ${provider}. Connect one in Admin Hub → Providers.`), { status: 503, provider });

  if (provider === 'anthropic') {
    const base = (creds.baseUrl || 'https://api.anthropic.com').replace(/\/+$/, '');
    const isOpenAiInbound = Array.isArray(body.messages) && body.messages.some((m) => m.role === 'system');
    const system = (body.messages || []).filter((m) => m.role === 'system').map((m) => typeof m.content === 'string' ? m.content : JSON.stringify(m.content)).join('\n') || undefined;
    const messages = (body.messages || []).filter((m) => m.role !== 'system').map((m) => ({ role: m.role, content: m.content }));
    const upstream = await fetch(`${base}/v1/messages`, {
      method: 'POST', signal,
      headers: { 'content-type': 'application/json', 'x-api-key': creds.apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model, max_tokens: Number(body.max_tokens || 1024), messages, ...(system ? { system } : {}), ...(body.temperature != null ? { temperature: body.temperature } : {}) }),
    });
    const text = await upstream.text();
    if (!upstream.ok) throw Object.assign(new Error(`Upstream ${provider} ${upstream.status}: ${text.slice(0, 500)}`), { status: 502, provider, upstreamStatus: upstream.status });
    const data = JSON.parse(text);
    const content = (data.content || []).map((c) => c.text || '').join('');
    return { provider, openai: { id: data.id || `msg_${Date.now()}`, object: 'chat.completion', created: Math.floor(Date.now() / 1000), model, choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: data.stop_reason || 'stop' }], usage: { prompt_tokens: data.usage?.input_tokens || 0, completion_tokens: data.usage?.output_tokens || 0, total_tokens: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0) } }, anthropic: data, isOpenAiInbound };
  }

  const base = (creds.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const upstream = await fetch(`${base}/chat/completions`, {
    method: 'POST', signal,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${creds.apiKey}` },
    body: JSON.stringify({ ...body, model, stream: false }),
  });
  const text = await upstream.text();
  if (!upstream.ok) throw Object.assign(new Error(`Upstream ${provider} ${upstream.status}: ${text.slice(0, 500)}`), { status: 502, provider, upstreamStatus: upstream.status });
  const data = JSON.parse(text);
  return { provider, openai: data };
}

// ---------------- video helpers (Dreamina / Seedance via MCP) ----------------
function videoCredits(duration, resolution) {
  const res = String(resolution).toLowerCase();
  const perSec = res.includes('4k') ? 8 : res.includes('720') ? 2 : 3;
  return Math.max(8, Math.round(duration * perSec));
}
function videoResponse(j) {
  return { id: j.id, task_id: j.id, object: 'video', status: j.status, model: j.model, credits_reserved: j.credits_reserved, credits_spent: j.credits_spent, created_at: j.created_at };
}
async function getVideoProviderCreds(provider) {
  const order = provider === 'dreamina' ? ['dreamina', 'seedance'] : ['seedance', 'dreamina'];
  for (const p of order) {
    const { rows } = await pool.query(`SELECT * FROM provider_accounts WHERE provider=$1::provider_type AND status='active'::session_status AND encrypted_credentials IS NOT NULL ORDER BY created_at DESC LIMIT 1`, [p]);
    const row = rows[0];
    if (!row) continue;
    const mcpUrl = row.config?.mcpUrl;
    if (!mcpUrl) continue;
    let token = '';
    try { token = decryptSecret(row.encrypted_credentials, row.encryption_nonce); } catch { continue; }
    return { provider: p, mcpUrl, token, config: row.config || {} };
  }
  throw Object.assign(new Error(`No ${provider} MCP provider connected. Connect Dreamina/Seedance in Admin Hub → Providers using MCP Login with an MCP server URL + token.`), { status: 503 });
}
async function mcpRpc(mcpUrl, token, method, params, sessionId, id = 1) {
  const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...(token ? { authorization: `Bearer ${token}` } : {}), ...(sessionId ? { 'mcp-session-id': sessionId } : {}) };
  const resp = await fetch(mcpUrl, { method: 'POST', headers, body: JSON.stringify({ jsonrpc: '2.0', id, method, ...(params !== undefined ? { params } : {}) }), signal: AbortSignal.timeout(60000) });
  const sid = resp.headers.get('mcp-session-id') || sessionId || '';
  const text = await resp.text();
  if (!resp.ok) throw new Error(`MCP ${method} failed (${resp.status}): ${text.slice(0, 300)}`);
  let parsed = null;
  if (text.trim().startsWith('{')) { try { parsed = JSON.parse(text); } catch {} }
  if (!parsed) {
    for (const line of text.split(/\r?\n/)) { if (line.startsWith('data:')) { try { const obj = JSON.parse(line.slice(5).trim()); if (obj && (obj.result !== undefined || obj.error !== undefined)) parsed = obj; } catch {} } }
  }
  if (!parsed) throw new Error(`MCP ${method} returned unparseable response`);
  if (parsed.error) throw new Error(`MCP ${method} error: ${parsed.error.message || JSON.stringify(parsed.error).slice(0, 300)}`);
  return { result: parsed.result, sessionId: sid };
}
async function submitVideoToMcp(creds, args) {
  const init = await mcpRpc(creds.mcpUrl, creds.token, 'initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'quantum-ai-hub', version: '1.0.0' } });
  const sid = init.sessionId;
  try { await mcpRpc(creds.mcpUrl, creds.token, 'notifications/initialized', undefined, sid); } catch {}
  const tools = await mcpRpc(creds.mcpUrl, creds.token, 'tools/list', {}, sid, 2);
  const list = Array.isArray(tools.result?.tools) ? tools.result.tools : [];
  const tool = list.find((t) => /(create|generate|submit|make).*video/i.test(t.name)) || list.find((t) => /video|dreamina|seedance|generate|create/i.test(t.name)) || list[0];
  if (!tool) throw Object.assign(new Error('MCP server exposes no tools to generate video'), { status: 502 });
  const schemaProps = tool.inputSchema?.properties || {};
  const toolArgs = {};
  const pick = (names, value) => { const k = names.find((n) => schemaProps[n]); if (k) toolArgs[k] = value; };
  if (Object.keys(schemaProps).length === 0) { Object.assign(toolArgs, args); }
  else { pick(['prompt', 'text', 'description'], args.prompt); pick(['duration', 'duration_seconds', 'seconds'], args.duration); pick(['resolution', 'quality'], args.resolution); pick(['aspect_ratio', 'aspectRatio', 'ratio'], args.aspect_ratio); pick(['model', 'model_id'], args.model); pick(['job_id', 'idempotency_key'], args.job_id); }
  const call = await mcpRpc(creds.mcpUrl, creds.token, 'tools/call', { name: tool.name, arguments: toolArgs }, sid, 3);
  const r = call.result || {};
  let data = r.structuredContent || null;
  if (!data && Array.isArray(r.content)) {
    for (const c of r.content) { if (c.type === 'text') { try { const parsed = JSON.parse(c.text); if (parsed && typeof parsed === 'object') { data = parsed; break; } } catch {} } }
  }
  if (r.isError) throw Object.assign(new Error(`MCP tool ${tool.name} failed: ${JSON.stringify(r.content || r).slice(0, 300)}`), { status: 502 });
  const taskId = data?.task_id || data?.taskId || data?.id || data?.job_id || (typeof data?.data === 'string' ? data.data : undefined) || null;
  return { taskId: taskId ? String(taskId) : `${creds.provider}-${args.job_id}`, meta: { tool: tool.name, result: data || r } };
}

// ---------------- /v1 gateway ----------------
async function handleGateway(req, res, url) {
  if (req.method === 'GET' && url.pathname === '/health') return json(res, 200, { status: 'ok', service: 'quantum-gateway', time: new Date().toISOString() });

  if (!url.pathname.startsWith('/v1/')) return json(res, 404, { error: { message: 'Not Found', type: 'not_found_error' } });

  const auth = req.headers.authorization || '';
  const rawKey = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!rawKey.startsWith('qh_live_')) return json(res, 401, { error: { message: 'Missing or invalid qh_live_ API key', type: 'authentication_error' } });
  const { rows } = await pool.query(
    `SELECT k.*, t.name AS task_name, t.model AS task_model, t.total_credits, t.used_credits, t.reserved_credits, t.deliverable_cap AS task_deliverable_cap, t.deliverables_used AS task_deliverables_used, t.status::text AS task_status, u.name AS user_name
     FROM virtual_api_keys k JOIN tasks t ON t.id=k.task_id JOIN users u ON u.id=k.user_id WHERE k.key_hash=$1 LIMIT 1`, [sha256(rawKey)]);
  const key = rows[0];
  if (!key) return json(res, 401, { error: { message: 'Invalid API key', type: 'authentication_error' } });
  if (!key.is_active) return json(res, 403, { error: { message: 'API key revoked', type: 'permission_error' } });
  if (new Date(key.expires_at).getTime() < Date.now()) return json(res, 403, { error: { message: 'API key expired', type: 'permission_error' } });
  const ip = req.headers['x-forwarded-for']?.toString().split(',')[0]?.trim() || req.socket.remoteAddress;
  if (!checkRateLimit(key.id, key.rate_limit_per_min)) return json(res, 429, { error: { message: `Rate limit exceeded (${key.rate_limit_per_min}/min)`, type: 'rate_limit_error' } });

  if (req.method === 'GET' && url.pathname === '/v1/models') {
    const allowed = Array.isArray(key.allowed_models) ? key.allowed_models : [];
    return json(res, 200, { object: 'list', data: allowed.map((id) => ({ id, object: 'model', owned_by: 'quantum-horizons' })) });
  }

  const endpoint = url.pathname;

  // ---------------- video generation (/v1/videos) ----------------
  if (endpoint === '/v1/videos' && req.method === 'POST') {
    const body = await readBody(req);
    const model = String(body.model || 'seedance-2.5');
    if (!modelMatches(key.allowed_models, model)) return json(res, 403, { error: { message: `Model ${model} is not allowed for this key`, type: 'permission_error' } });
    if (key.task_status !== 'active') return json(res, 402, { error: { message: `Task is ${key.task_status}`, type: 'insufficient_quota' } });
    const prompt = String(body.prompt || '').trim();
    if (!prompt) return json(res, 400, { error: { message: 'prompt is required', type: 'invalid_request_error' } });
    const duration = Math.max(1, Number(body.duration || body.duration_seconds || 5));
    const resolution = String(body.resolution || '1080p');
    const aspectRatio = String(body.aspect_ratio || '9:16');
    const idem = String(req.headers['idempotency-key'] || body.idempotency_key || crypto.randomUUID());
    const existing = await pool.query('SELECT * FROM media_jobs WHERE idempotency_key=$1 AND virtual_key_id=$2 LIMIT 1', [idem, key.id]);
    if (existing.rows[0]) return json(res, 202, videoResponse(existing.rows[0]));
    if (key.task_deliverables_used >= key.task_deliverable_cap) return json(res, 402, { error: { message: `Deliverable cap reached (${key.task_deliverables_used}/${key.task_deliverable_cap})`, type: 'insufficient_quota' } });
    if (key.deliverables_used >= key.deliverable_cap) return json(res, 402, { error: { message: `Key deliverable cap reached (${key.deliverables_used}/${key.deliverable_cap})`, type: 'insufficient_quota' } });
    const estimate = videoCredits(duration, resolution);
    const availableTask = key.total_credits - key.used_credits - key.reserved_credits;
    const availableKey = key.credit_cap - key.credit_used;
    if (availableTask < estimate) return json(res, 402, { error: { message: `Task budget exhausted (need ${estimate} credits)`, type: 'insufficient_quota' } });
    if (availableKey < estimate) return json(res, 402, { error: { message: `Key credit cap reached (need ${estimate} credits)`, type: 'insufficient_quota' } });
    const provider = model.toLowerCase().startsWith('dreamina') ? 'dreamina' : 'seedance';
    let creds;
    try { creds = await getVideoProviderCreds(provider); } catch (e) { return json(res, e.status || 503, { error: { message: e.message, type: 'api_error' } }); }
    const started = Date.now();
    let job;
    const c = await pool.connect();
    try {
      await c.query('BEGIN');
      const ins = await c.query(`INSERT INTO media_jobs (task_id, virtual_key_id, provider, model, prompt, duration_seconds, resolution, aspect_ratio, status, credits_reserved, idempotency_key)
        VALUES ($1,$2,$3::provider_type,$4,$5,$6,$7,$8,'queued',$9,$10) RETURNING *`, [key.task_id, key.id, provider, model, prompt, duration, resolution, aspectRatio, estimate, idem]);
      job = ins.rows[0];
      await c.query(`INSERT INTO credit_ledger (task_id, virtual_key_id, entry_type, amount, status, provider, model, auth_method, description, idempotency_key) VALUES ($1,$2,'reservation',$3,'pending',$4::provider_type,$5,'api_key',$6,$7)`,
        [key.task_id, key.id, estimate, provider, model, `Reserved for video job ${job.id}`, idem]);
      await c.query('UPDATE tasks SET reserved_credits = reserved_credits + $1 WHERE id=$2', [estimate, key.task_id]);
      await c.query('UPDATE virtual_api_keys SET credit_used = credit_used + $1, last_used_at = NOW() WHERE id=$2', [estimate, key.id]);
      await c.query('COMMIT');
    } catch (e) {
      await c.query('ROLLBACK');
      if (e.code === '23514') return json(res, 402, { error: { message: 'Insufficient task credits for reservation', type: 'insufficient_quota' } });
      throw e;
    } finally { c.release(); }

    let result;
    try {
      result = await submitVideoToMcp(creds, { prompt, duration, resolution, aspect_ratio: aspectRatio, model, job_id: job.id });
    } catch (error) {
      const c2 = await pool.connect();
      try {
        await c2.query('BEGIN');
        await c2.query(`UPDATE media_jobs SET status='failed', error_message=$1 WHERE id=$2`, [String(error.message).slice(0, 1000), job.id]);
        await c2.query(`UPDATE credit_ledger SET status='refunded', completed_at=NOW() WHERE idempotency_key=$1 AND task_id=$2 AND entry_type='reservation' AND status='pending'`, [idem, key.task_id]);
        await c2.query(`INSERT INTO credit_ledger (task_id, virtual_key_id, entry_type, amount, status, provider, model, description, completed_at) VALUES ($1,$2,'refund',$3,'refunded',$4::provider_type,$5,$6,NOW())`, [key.task_id, key.id, estimate, provider, model, `Auto-refund: ${String(error.message).slice(0, 200)}`]);
        await c2.query('UPDATE tasks SET reserved_credits = reserved_credits - $1 WHERE id=$2', [estimate, key.task_id]);
        await c2.query('UPDATE virtual_api_keys SET credit_used = credit_used - $1 WHERE id=$2', [estimate, key.id]);
        await c2.query('COMMIT');
      } catch (e) { await c2.query('ROLLBACK'); console.error('video refund failed', e.message); } finally { c2.release(); }
      await audit({ userId: key.user_id, userName: key.user_name, keyId: key.id, taskId: key.task_id, action: 'video.error', provider, model, authMethod: 'api_key', creditsReserved: estimate, creditsRefunded: estimate, latencyMs: Date.now() - started, httpStatus: error.status || 502, error: String(error.message).slice(0, 1000), ip, metadata: { jobId: job.id } });
      return json(res, error.status || 502, { error: { message: error.message, type: 'api_error', job_id: job.id } });
    }
    const c3 = await pool.connect();
    try {
      await c3.query('BEGIN');
      const updated = await c3.query(`UPDATE media_jobs SET status='processing', upstream_task_id=$1, started_at=NOW(), output_metadata=$2::jsonb WHERE id=$3 RETURNING *`, [result.taskId || null, JSON.stringify(result.meta || {}), job.id]);
      job = updated.rows[0];
      await c3.query(`UPDATE credit_ledger SET entry_type='debit', status='completed', completed_at=NOW() WHERE idempotency_key=$1 AND task_id=$2 AND entry_type='reservation' AND status='pending'`, [idem, key.task_id]);
      await c3.query('UPDATE tasks SET reserved_credits = reserved_credits - $1, used_credits = used_credits + $1, deliverables_used = deliverables_used + 1 WHERE id=$2', [estimate, key.task_id]);
      await c3.query('UPDATE virtual_api_keys SET deliverables_used = deliverables_used + 1 WHERE id=$1', [key.id]);
      await c3.query('COMMIT');
    } catch (e) { await c3.query('ROLLBACK'); throw e; } finally { c3.release(); }
    await audit({ userId: key.user_id, userName: key.user_name, keyId: key.id, taskId: key.task_id, action: 'video.create', provider, model, authMethod: 'api_key', videoDuration: duration, creditsReserved: estimate, creditsSpent: estimate, latencyMs: Date.now() - started, httpStatus: 202, ip, metadata: { jobId: job.id, upstreamTaskId: result.taskId, resolution, aspectRatio } });
    return json(res, 202, videoResponse(job));
  }

  const videoMatch = endpoint.match(/^\/v1\/videos\/([0-9a-f-]{36})$/i);
  if (videoMatch && req.method === 'GET') {
    const { rows: vrows } = await pool.query('SELECT * FROM media_jobs WHERE id=$1 AND virtual_key_id=$2 LIMIT 1', [videoMatch[1], key.id]);
    if (!vrows[0]) return json(res, 404, { error: { message: 'Video job not found', type: 'not_found_error' } });
    const j = vrows[0];
    return json(res, 200, { id: j.id, object: 'video', status: j.status, model: j.model, prompt: j.prompt, duration: j.duration_seconds, resolution: j.resolution, aspect_ratio: j.aspect_ratio, upstream_task_id: j.upstream_task_id, video_url: j.output_url, thumbnail_url: j.thumbnail_url, error: j.error_message, created_at: j.created_at, completed_at: j.completed_at });
  }

  if (!['/v1/chat/completions', '/v1/messages'].includes(endpoint)) return json(res, 404, { error: { message: `Endpoint ${endpoint} not available in this build`, type: 'not_found_error' } });
  if (req.method !== 'POST') return json(res, 405, { error: { message: 'Method not allowed', type: 'invalid_request_error' } });

  const body = await readBody(req);
  const model = String(body.model || '');
  if (!model) return json(res, 400, { error: { message: 'model is required', type: 'invalid_request_error' } });
  if (!modelMatches(key.allowed_models, model)) return json(res, 403, { error: { message: `Model ${model} is not allowed for this key`, type: 'permission_error' } });
  if (key.task_status !== 'active') return json(res, 402, { error: { message: `Task is ${key.task_status}`, type: 'insufficient_quota' } });
  const availableKey = key.credit_cap - key.credit_used;
  const availableTask = key.total_credits - key.used_credits - key.reserved_credits;
  const estimate = estimatePromptCredits(model, body);
  if (availableKey < estimate) return json(res, 402, { error: { message: `Key credit cap reached (${key.credit_used}/${key.credit_cap}, need ${estimate})`, type: 'insufficient_quota' } });
  if (availableTask < estimate) return json(res, 402, { error: { message: `Task budget exhausted (${key.used_credits}/${key.total_credits}, need ${estimate})`, type: 'insufficient_quota' } });

  const started = Date.now();
  const isVideo = false;
  let ledgerId;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ins = await client.query(
      `INSERT INTO credit_ledger (task_id, virtual_key_id, entry_type, amount, status, provider, model, auth_method, description, idempotency_key)
       VALUES ($1,$2,'reservation',$3,'pending',$4::provider_type,$5,'api_key',$6,$7) RETURNING id`,
      [key.task_id, key.id, estimate, providerForModel(model), model, `Reserved for ${endpoint} (${model})`, req.headers['idempotency-key'] || null]);
    ledgerId = ins.rows[0].id;
    await client.query('UPDATE tasks SET reserved_credits = reserved_credits + $1 WHERE id=$2', [estimate, key.task_id]);
    await client.query('UPDATE virtual_api_keys SET credit_used = credit_used + $1, last_used_at = NOW() WHERE id=$2', [estimate, key.id]);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    if (e.code === '23514') return json(res, 402, { error: { message: 'Insufficient task credits for reservation', type: 'insufficient_quota' } });
    throw e;
  } finally { client.release(); }

  try {
    const result = await dispatch(model, body);
    const isAnthropicInbound = endpoint === '/v1/messages';
    const out = result.anthropic && (isAnthropicInbound || !body.messages?.some((m) => m.role !== 'system' && Array.isArray(m.content) === false) === false) ? result.anthropic : null;
    const usage = result.openai?.usage || {};
    const actual = creditsForUsage(model, usage);
    const delta = actual - estimate;
    const c2 = await pool.connect();
    try {
      await c2.query('BEGIN');
      await c2.query(`UPDATE credit_ledger SET entry_type='debit', status='completed', amount=$1, description=$2, completed_at=NOW() WHERE id=$3`, [actual, `Debit ${endpoint} (${model})`, ledgerId]);
      await c2.query('UPDATE tasks SET reserved_credits = reserved_credits - $1, used_credits = used_credits + $2 WHERE id=$3', [estimate, actual, key.task_id]);
      await c2.query('UPDATE virtual_api_keys SET credit_used = credit_used + $1 WHERE id=$2', [delta, key.id]);
      await c2.query('COMMIT');
    } catch (e) { await c2.query('ROLLBACK'); throw e; } finally { c2.release(); }
    await audit({ userId: key.user_id, userName: key.user_name, keyId: key.id, taskId: key.task_id, action: 'api.request', provider: result.provider, model, authMethod: 'api_key', inputTokens: usage.prompt_tokens, outputTokens: usage.completion_tokens, creditsReserved: estimate, creditsSpent: actual, latencyMs: Date.now() - started, httpStatus: 200, ip, metadata: { endpoint, task: key.task_name } });
    const finalBody = isAnthropicInbound && result.anthropic ? result.anthropic : (result.openai ? { ...result.openai, model } : result.anthropic || result.openai);
    return json(res, 200, finalBody, { 'x-quantum-credits-reserved': String(estimate), 'x-quantum-credits-spent': String(actual) });
  } catch (error) {
    const c3 = await pool.connect();
    try {
      await c3.query('BEGIN');
      await c3.query(`UPDATE credit_ledger SET status='refunded', completed_at=NOW() WHERE id=$1`, [ledgerId]);
      await c3.query(`INSERT INTO credit_ledger (task_id, virtual_key_id, entry_type, amount, status, provider, model, description, completed_at) VALUES ($1,$2,'refund',$3,'refunded',$4::provider_type,$5,$6,NOW())`, [key.task_id, key.id, estimate, providerForModel(model), model, `Auto-refund: ${String(error.message).slice(0, 200)}`]);
      await c3.query('UPDATE tasks SET reserved_credits = reserved_credits - $1 WHERE id=$2', [estimate, key.task_id]);
      await c3.query('UPDATE virtual_api_keys SET credit_used = credit_used - $1 WHERE id=$2', [estimate, key.id]);
      await c3.query('COMMIT');
    } catch (e) { await c3.query('ROLLBACK'); console.error('refund failed', e.message); } finally { c3.release(); }
    await audit({ userId: key.user_id, userName: key.user_name, keyId: key.id, taskId: key.task_id, action: 'api.error', provider: error.provider || providerForModel(model), model, authMethod: 'api_key', creditsReserved: estimate, creditsRefunded: estimate, latencyMs: Date.now() - started, httpStatus: error.status || 500, error: String(error.message).slice(0, 1000), ip, metadata: { endpoint } });
    return json(res, error.status || 500, { error: { message: error.message || 'Gateway error', type: 'api_error' } });
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/admin' || url.pathname.startsWith('/api/admin/')) return await handleAdmin(req, res, url);
    return await handleGateway(req, res, url);
  } catch (e) {
    console.error('request error', e);
    if (!res.headersSent) json(res, e.status || 500, { error: { message: e.message || 'Internal error', type: 'api_error' } });
    else res.end();
  }
});

async function start() {
  // Wait for DB then verify connectivity
  for (let i = 0; i < 30; i++) {
    try { await pool.query('SELECT 1'); break; } catch { await new Promise((r) => setTimeout(r, 2000)); }
  }
  const { rows } = await pool.query(`SELECT to_regclass('public.virtual_api_keys') AS t`);
  if (!rows[0].t) console.warn('WARNING: schema not initialized yet');
  server.listen(PORT, '0.0.0.0', () => console.log(`quantum-gateway listening on :${PORT}`));
}
start().catch((e) => { console.error(e); process.exit(1); });
