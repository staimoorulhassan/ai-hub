import React, { useState } from 'react';
import { useHubStore } from '../store';
import { Card, Badge, Button, Modal, Input, Select, Table } from '../components/ui';
import type { ProviderType, AuthMethod } from '../types';
import { api } from '../services/api';

const providerLoginUrls: Record<string, string> = {
  anthropic: 'https://claude.ai/login',
  openai: 'https://chatgpt.com/auth/login',
  qwen: 'https://chat.qwen.ai/',
  seedance: 'https://dreamina.capcut.com/',
  dreamina: 'https://dreamina.capcut.com/',
  meta: 'https://business.facebook.com/',
};

const providerDefaultModels: Record<string, string[]> = {
  anthropic: ['claude-sonnet-4-20250514', 'claude-opus-4-20250514', 'claude-haiku-3.5'],
  openai: ['gpt-4o', 'gpt-4o-mini', 'o3-mini'],
  qwen: ['qwen-max', 'qwen-plus', 'qwen-turbo'],
  seedance: ['seedance-2.5', 'seedance-2.5-pro'],
  dreamina: ['dreamina-3.0', 'seedance-2.5'],
  meta: ['graph-api-v21'],
};

export function ProvidersPage() {
  const { providers, addProvider, updateProviderStatus, dataError } = useHubStore();
  const [showConnect, setShowConnect] = useState(false);
  const [showSessionDetail, setShowSessionDetail] = useState<string | null>(null);
  const [newProvider, setNewProvider] = useState<ProviderType>('anthropic');
  const [newLabel, setNewLabel] = useState('');
  const [newAuth, setNewAuth] = useState<AuthMethod>('api_key');
  const [newApiKey, setNewApiKey] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [mcpUrl, setMcpUrl] = useState('');
  const [flowError, setFlowError] = useState<string | null>(null);
  const [flowInfo, setFlowInfo] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const providerIcons: Record<ProviderType, string> = {
    anthropic: '🟠',
    openai: '🟢',
    qwen: '🔵',
    seedance: '🟣',
    dreamina: '🎬',
    meta: '🔷',
  };

  const providerNames: Record<ProviderType, string> = {
    anthropic: 'Anthropic (Claude)',
    openai: 'OpenAI (ChatGPT)',
    qwen: 'Alibaba (Qwen / DashScope)',
    seedance: 'ByteDance (Seedance 2.5)',
    dreamina: 'Dreamina (ByteDance / CapCut)',
    meta: 'Meta (Facebook/Instagram)',
  };

  const openLoginPopup = (url: string) => {
    if (!url) return;
    const w = window.open(url, 'qh-provider-login', 'width=520,height=720,noopener=no');
    if (!w) setFlowError(`Popup blocked. Open manually: ${url}`);
  };

  const startOAuth = async () => {
    setFlowError(null); setFlowInfo(null); setStarting(true);
    try {
      const data = await api(`/providers/oauth/url?provider=${encodeURIComponent(newProvider)}`);
      if (data.mode === 'oauth' && data.url) {
        openLoginPopup(data.url);
        setFlowInfo('Complete sign-in in the popup, then paste the authorization code or access token below.');
      } else {
        openLoginPopup(data.url || providerLoginUrls[newProvider]);
        setFlowInfo(data.message || 'Sign in in the popup, then paste the access token or authorization code below.');
      }
    } catch (e: any) { setFlowError(e.message || 'Could not start OAuth'); }
    finally { setStarting(false); }
  };

  const startBrowserSession = () => {
    setFlowError(null);
    openLoginPopup(providerLoginUrls[newProvider]);
    setFlowInfo(`Popup opened at ${providerLoginUrls[newProvider]}. Sign in, then copy the session cookie / access token and paste it below.`);
  };

  const handleConnect = async () => {
    const credential = newAuth === 'api_key' ? newApiKey : manualToken;
    if (!credential.trim()) { setFlowError(newAuth === 'api_key' ? 'Enter an API key.' : 'Paste a token/session credential first.'); return; }
    if (newAuth === 'mcp' && !mcpUrl.trim()) { setFlowError('Enter the MCP server URL.'); return; }
    setFlowError(null);
    await addProvider({
      provider: newProvider,
      label: newLabel,
      authMethod: newAuth,
      status: 'active',
      models: providerDefaultModels[newProvider] || [],
      credential,
      apiKey: credential,
      mcpUrl: newAuth === 'mcp' ? mcpUrl.trim() : undefined,
    } as any);
    setShowConnect(false);
    setNewLabel(''); setNewApiKey(''); setManualToken(''); setMcpUrl(''); setFlowInfo(null); setFlowError(null);
  };

  const simulateRefresh = (id: string) => {
    updateProviderStatus(id, 'refreshing');
    setTimeout(() => updateProviderStatus(id, 'active'), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Provider Connections</h1>
          <p className="text-sm text-gray-500 mt-1">Manage AI provider accounts with OAuth, browser sessions, and API key fallback</p>
        </div>
        <Button onClick={() => setShowConnect(true)}>+ Connect Provider</Button>
      </div>

      {/* Auth Architecture Diagram */}
      <Card className="p-5 bg-gradient-to-br from-gray-50 to-blue-50">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">🔐 Dual-Layer Authentication Architecture</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-lg p-4 border border-blue-100">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-lg">🌐</span>
              <h4 className="text-sm font-semibold text-blue-900">Browser-Based Sign-In (Primary)</h4>
            </div>
            <ul className="text-xs text-blue-700 space-y-1">
              <li>• OAuth 2.0 / PKCE flows where supported</li>
              <li>• Isolated Chromium session bridge (Playwright)</li>
              <li>• AES-256-GCM encrypted credential vault</li>
              <li>• Periodic health pings + auto-refresh alerts</li>
              <li>• One-click re-authentication before expiry</li>
            </ul>
          </div>
          <div className="bg-white rounded-lg p-4 border border-violet-100">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-lg">🔑</span>
              <h4 className="text-sm font-semibold text-violet-900">API Key / BYOK Fallback</h4>
            </div>
            <ul className="text-xs text-violet-700 space-y-1">
              <li>• Official API keys per provider</li>
              <li>• High-throughput production workloads</li>
              <li>• Clean failover without rate limit issues</li>
              <li>• ToS-compliant for enterprise usage</li>
              <li>• Encrypted at rest in credential vault</li>
            </ul>
          </div>
        </div>
      </Card>

      {/* Provider Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {providers.map(p => (
          <Card key={p.id} className="p-5">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{providerIcons[p.provider]}</span>
                <div>
                  <h3 className="font-semibold text-gray-900 text-sm">{p.label}</h3>
                  <p className="text-xs text-gray-500">{providerNames[p.provider]}</p>
                </div>
              </div>
              <div className={`w-3 h-3 rounded-full ${p.status === 'active' ? 'bg-emerald-500 animate-pulse' : p.status === 'refreshing' ? 'bg-amber-500 animate-pulse' : 'bg-red-500'}`} />
            </div>

            {/* Auth Method */}
            <div className="mb-3">
              <Badge variant={p.authMethod === 'oauth' ? 'success' : p.authMethod === 'browser_session' ? 'info' : 'warning'}>
                {p.authMethod === 'oauth' ? '🔐 OAuth 2.0' : p.authMethod === 'browser_session' ? '🌐 Browser Session' : p.authMethod === 'mcp' ? '🧩 MCP Login' : '🔑 API Key'}
              </Badge>
            </div>

            {/* Session Health */}
            {p.authMethod === 'browser_session' && (
              <div className="bg-amber-50 border border-amber-100 rounded-lg p-2.5 mb-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-amber-700">Session Health</span>
                  <span className="text-xs font-medium text-amber-800">
                    {p.status === 'active' ? '✅ Healthy' : p.status === 'refreshing' ? '🔄 Refreshing...' : '⚠️ Expiring'}
                  </span>
                </div>
                {p.lastHealthCheck && (
                  <p className="text-xs text-amber-600 mt-1">Last ping: {new Date(p.lastHealthCheck).toLocaleTimeString()}</p>
                )}
                {p.nextRefreshDue && (
                  <p className="text-xs text-amber-600">Next refresh: {new Date(p.nextRefreshDue).toLocaleTimeString()}</p>
                )}
              </div>
            )}

            {/* Models */}
            <div className="mb-3">
              <p className="text-xs font-medium text-gray-600 mb-1.5">Available Models</p>
              <div className="flex flex-wrap gap-1">
                {p.models.map(m => (
                  <span key={m} className="text-xs bg-gray-100 text-gray-600 px-1.5 py-0.5 rounded font-mono">{m}</span>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-2 pt-3 border-t border-gray-100">
              {p.authMethod === 'browser_session' && (
                <Button size="sm" variant="secondary" onClick={() => simulateRefresh(p.id)}>
                  🔄 Refresh Session
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => setShowSessionDetail(p.id)}>
                Details
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {/* Credential Vault Status */}
      <Card className="p-5">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">🔒 Encrypted Credential Vault</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center p-3 bg-emerald-50 rounded-lg">
            <p className="text-2xl font-bold text-emerald-700">AES-256-GCM</p>
            <p className="text-xs text-emerald-600">Encryption Standard</p>
          </div>
          <div className="text-center p-3 bg-blue-50 rounded-lg">
            <p className="text-2xl font-bold text-blue-700">{providers.filter(p => p.authMethod === 'browser_session').length}</p>
            <p className="text-xs text-blue-600">Browser Sessions Stored</p>
          </div>
          <div className="text-center p-3 bg-violet-50 rounded-lg">
            <p className="text-2xl font-bold text-violet-700">{providers.filter(p => p.authMethod === 'api_key').length}</p>
            <p className="text-xs text-violet-600">API Keys Vaulted</p>
          </div>
          <div className="text-center p-3 bg-amber-50 rounded-lg">
            <p className="text-2xl font-bold text-amber-700">30s</p>
            <p className="text-xs text-amber-600">Health Check Interval</p>
          </div>
        </div>
      </Card>

      {/* Connect Provider Modal */}
      <Modal isOpen={showConnect} onClose={() => setShowConnect(false)} title="Connect AI Provider" size="lg">
        <div className="space-y-4">
          <Select label="Provider" value={newProvider} onChange={(v) => { setNewProvider(v as ProviderType); setFlowInfo(null); setFlowError(null); }} options={[
            { value: 'anthropic', label: '🟠 Anthropic (Claude)' },
            { value: 'openai', label: '🟢 OpenAI (ChatGPT)' },
            { value: 'qwen', label: '🔵 Alibaba (Qwen / DashScope)' },
            { value: 'seedance', label: '🟣 ByteDance (Seedance 2.5)' },
            { value: 'dreamina', label: '🎬 Dreamina (ByteDance / CapCut)' },
            { value: 'meta', label: '🔷 Meta (Facebook/Instagram)' },
          ]} />
          <Input label="Account Label" value={newLabel} onChange={setNewLabel} placeholder="e.g., Claude Enterprise - Marketing" />
          <Select label="Authentication Method" value={newAuth} onChange={(v) => { setNewAuth(v as AuthMethod); setFlowInfo(null); setFlowError(null); }} options={[
            { value: 'api_key', label: '🔑 API Key / BYOK' },
            { value: 'oauth', label: '🔐 OAuth 2.0 / PKCE (Sign in with Provider)' },
            { value: 'browser_session', label: '🌐 Browser Session Bridge (Sign in & capture session)' },
            { value: 'mcp', label: '🧩 MCP Login (Server URL + Access Token)' },
          ]} />

          {flowError && <div className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{flowError}</div>}
          {dataError && <div className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{dataError}</div>}

          {newAuth === 'oauth' && (
            <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 space-y-3">
              <p className="text-sm text-blue-800 font-medium">OAuth Sign-In Flow</p>
              <p className="text-xs text-blue-600">Opens {providerNames[newProvider]} sign-in in a popup. If OAuth app credentials are configured, it uses the full OAuth 2.0 redirect; otherwise sign in and paste the token or authorization code.</p>
              <Button size="sm" onClick={startOAuth} disabled={starting}>{starting ? 'Opening...' : `🔐 Sign in with ${providerNames[newProvider]}`}</Button>
              {flowInfo && <p className="text-xs text-blue-700">{flowInfo}</p>}
              {flowInfo && <Input label="Access Token / Authorization Code" value={manualToken} onChange={setManualToken} placeholder="Paste token or code..." type="password" />}
            </div>
          )}

          {newAuth === 'browser_session' && (
            <div className="bg-violet-50 border border-violet-100 rounded-lg p-4 space-y-3">
              <p className="text-sm text-violet-800 font-medium">Browser Session Bridge</p>
              <p className="text-xs text-violet-600">Opens the provider login page in a popup. Sign in there, then paste the session cookie or access token below. It is stored encrypted (AES-256-GCM) in the vault.</p>
              <Button size="sm" variant="secondary" onClick={startBrowserSession}>🌐 Launch {providerNames[newProvider]} Login</Button>
              {flowInfo && <p className="text-xs text-violet-700">{flowInfo}</p>}
              {flowInfo && <Input label="Session Cookie / Access Token" value={manualToken} onChange={setManualToken} placeholder="Paste session cookie or token..." type="password" />}
              <div className="text-xs text-violet-500">
                <p>• Session stored with AES-256-GCM encryption</p>
                <p>• Health pings every 30 seconds</p>
                <p>• Auto-alert 2 hours before expiry</p>
              </div>
            </div>
          )}

          {newAuth === 'mcp' && (
            <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-4 space-y-3">
              <p className="text-sm text-emerald-800 font-medium">MCP Login</p>
              <p className="text-xs text-emerald-600">Connect via an MCP server (for example Dreamina MCP). Enter the MCP server endpoint and its access token.</p>
              <Input label="MCP Server URL" value={mcpUrl} onChange={setMcpUrl} placeholder="https://mcp.example.com/..." />
              <Input label="MCP Access Token" value={manualToken} onChange={setManualToken} placeholder="mcp_..." type="password" />
            </div>
          )}

          {newAuth === 'api_key' && (
            <div className="space-y-3">
              <Input label="API Key" value={newApiKey} onChange={setNewApiKey} placeholder="sk-..." type="password" />
              <p className="text-xs text-gray-500">Key will be encrypted at rest and never exposed to end users.</p>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setShowConnect(false)}>Cancel</Button>
            <Button onClick={handleConnect} disabled={!newLabel || !(newAuth === 'api_key' ? newApiKey : manualToken).trim()}>Connect Provider</Button>
          </div>
        </div>
      </Modal>

      {/* Session Detail Modal */}
      <Modal isOpen={!!showSessionDetail} onClose={() => setShowSessionDetail(null)} title="Provider Session Details" size="md">
        {showSessionDetail && (() => {
          const p = providers.find(pr => pr.id === showSessionDetail);
          if (!p) return null;
          return (
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div><span className="text-gray-500">Provider:</span> <span className="font-medium">{p.label}</span></div>
                  <div><span className="text-gray-500">Auth Method:</span> <span className="font-medium">{p.authMethod}</span></div>
                  <div><span className="text-gray-500">Status:</span> <Badge variant={p.status === 'active' ? 'success' : 'danger'}>{p.status}</Badge></div>
                  <div><span className="text-gray-500">Connected:</span> <span className="font-medium">{new Date(p.createdAt).toLocaleDateString()}</span></div>
                  {p.lastHealthCheck && <div><span className="text-gray-500">Last Health Check:</span> <span className="font-medium">{new Date(p.lastHealthCheck).toLocaleString()}</span></div>}
                  {p.nextRefreshDue && <div><span className="text-gray-500">Next Refresh:</span> <span className="font-medium">{new Date(p.nextRefreshDue).toLocaleString()}</span></div>}
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-600 mb-2">Available Models</p>
                <div className="flex flex-wrap gap-1">
                  {p.models.map(m => <Badge key={m} variant="default">{m}</Badge>)}
                </div>
              </div>
              {p.authMethod === 'browser_session' && (
                <div className="bg-amber-50 border border-amber-100 rounded-lg p-3">
                  <p className="text-xs text-amber-700">
                    🛡️ Session tokens encrypted with AES-256-GCM. Stored in isolated credential vault. Playwright worker manages session lifecycle.
                  </p>
                </div>
              )}
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}

