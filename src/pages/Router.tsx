import React, { useState } from 'react';
import { useHubStore } from '../store';
import { Card, Badge, Button, Tabs, Table, ProgressBar } from '../components/ui';
import { formatUSD, formatPKR } from '../services/creditLedger';
import type { RouterEngineType } from '../types';

export function RouterPage() {
  const {
    routerEngine, routerBackends, routerCombos, routerTelemetry,
    accountHealth, providers, setRouterEngine, refreshRouterHealth
  } = useHubStore();
  const [activeTab, setActiveTab] = useState('overview');

  const tierColors: Record<string, string> = {
    'oauth-sub': 'success',
    'browser-cookie': 'info',
    'byok-api': 'warning',
    'free': 'default',
  };

  const statusColors: Record<string, string> = {
    'healthy': 'success',
    'degraded': 'warning',
    'down': 'danger',
    'cooldown': 'purple',
    'unknown': 'default',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Backend Router Plane</h1>
          <p className="text-sm text-gray-500 mt-1">kRouter / CC Switch — LLM traffic routing, account rotation & cost optimization</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={routerEngine === 'krouter' ? 'success' : 'info'}>
            Engine: {routerEngine === 'krouter' ? 'kRouter' : routerEngine === 'ccswitch' ? 'CC Switch' : 'Direct'}
          </Badge>
          <Button variant="secondary" size="sm" onClick={refreshRouterHealth}>🔄 Refresh</Button>
        </div>
      </div>

      {/* Router Engine Selector */}
      <Card className="p-5">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">Active Router Engine</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div
            onClick={() => setRouterEngine('krouter')}
            className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${routerEngine === 'krouter' ? 'border-emerald-500 bg-emerald-50' : 'border-gray-200 hover:border-gray-300'}`}
          >
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-semibold text-gray-900">kRouter</h4>
              {routerEngine === 'krouter' && <Badge variant="success">Active</Badge>}
            </div>
            <p className="text-xs text-gray-600">Primary LLM router with subscription-first routing, response caching, and multi-account rotation.</p>
            <p className="text-xs text-gray-400 mt-2 font-mono">http://krouter-backend:20128</p>
          </div>
          <div
            onClick={() => setRouterEngine('ccswitch')}
            className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${routerEngine === 'ccswitch' ? 'border-emerald-500 bg-emerald-50' : 'border-gray-200 hover:border-gray-300'}`}
          >
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-semibold text-gray-900">CC Switch</h4>
              {routerEngine === 'ccswitch' && <Badge variant="success">Active</Badge>}
            </div>
            <p className="text-xs text-gray-600">Alternative router optimized for Claude Code and Cursor integration with native Anthropic protocol.</p>
            <p className="text-xs text-gray-400 mt-2 font-mono">http://cc-switch:17666</p>
          </div>
          <div
            onClick={() => setRouterEngine('direct')}
            className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${routerEngine === 'direct' ? 'border-emerald-500 bg-emerald-50' : 'border-gray-200 hover:border-gray-300'}`}
          >
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-semibold text-gray-900">Direct (Fallback)</h4>
              {routerEngine === 'direct' && <Badge variant="success">Active</Badge>}
            </div>
            <p className="text-xs text-gray-600">No router — direct provider API calls. Used when both routers are down.</p>
            <p className="text-xs text-gray-400 mt-2 font-mono">No internal service</p>
          </div>
        </div>
      </Card>

      {/* Telemetry Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <p className="text-xs text-gray-500">Requests (24h)</p>
          <p className="text-xl font-bold text-gray-900">{routerTelemetry.totalRequests24h.toLocaleString()}</p>
          <p className="text-xs text-emerald-600 mt-1">↑ 12% vs yesterday</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-gray-500">Cache Hit Rate</p>
          <p className="text-xl font-bold text-blue-600">{((routerTelemetry.cacheHits24h / routerTelemetry.totalRequests24h) * 100).toFixed(1)}%</p>
          <p className="text-xs text-gray-400">{routerTelemetry.cacheHits24h} hits / {routerTelemetry.totalRequests24h} requests</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-gray-500">Router Savings (24h)</p>
          <p className="text-xl font-bold text-emerald-600">{formatUSD(routerTelemetry.totalSavingsUSD24h)}</p>
          <p className="text-xs text-gray-400">{formatPKR(routerTelemetry.totalSavingsPKR24h)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-gray-500">Fallback Events (24h)</p>
          <p className="text-xl font-bold text-amber-600">{routerTelemetry.fallbackCount24h}</p>
          <p className="text-xs text-gray-400">Avg latency: {routerTelemetry.avgLatencyMs}ms</p>
        </Card>
      </div>

      <Tabs
        tabs={[
          { id: 'overview', label: '🏥 Account Health' },
          { id: 'combos', label: '🔀 Routing Combos' },
          { id: 'backends', label: '⚙️ Backend Config' },
          { id: 'savings', label: '💰 Savings Analysis' },
        ]}
        active={activeTab}
        onChange={setActiveTab}
      />

      {/* Account Health */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <Card>
            <div className="p-4 border-b border-gray-100">
              <h3 className="text-sm font-semibold text-gray-900">Connected Account Tiers — Live Health</h3>
              <p className="text-xs text-gray-500 mt-1">Accounts managed by the router engine with real-time status</p>
            </div>
            <Table headers={['Provider', 'Account Tier', 'Status', 'Requests (1h)', 'Rate Limit Remaining', 'Notes']}>
              {accountHealth.map((acc, i) => (
                <tr key={i} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <span className="font-medium text-gray-900 capitalize">{acc.provider}</span>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={tierColors[acc.tier] as any}>{acc.tier}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className={`w-2 h-2 rounded-full ${acc.status === 'healthy' ? 'bg-emerald-500' : acc.status === 'degraded' ? 'bg-amber-500' : 'bg-red-500'}`} />
                      <Badge variant={statusColors[acc.status] as any}>{acc.status}</Badge>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-700">{acc.requestsLastHour}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <ProgressBar value={acc.rateLimitRemaining} max={1000} size="sm" showLabel={false} color={acc.rateLimitRemaining < 10 ? 'red' : 'green'} />
                      <span className="text-xs text-gray-600">{acc.rateLimitRemaining}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500">{acc.lastError || '—'}</td>
                </tr>
              ))}
            </Table>
          </Card>

          {/* Accounts by Tier */}
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Accounts by Tier</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {Object.entries(routerTelemetry.accountsByTier).map(([tier, count]) => (
                <div key={tier} className={`p-3 rounded-lg text-center ${
                  tier === 'oauth-sub' ? 'bg-emerald-50' :
                  tier === 'browser-cookie' ? 'bg-blue-50' :
                  tier === 'byok-api' ? 'bg-amber-50' : 'bg-gray-50'
                }`}>
                  <p className="text-2xl font-bold text-gray-900">{count}</p>
                  <p className="text-xs text-gray-600 mt-1">{tier}</p>
                </div>
              ))}
            </div>
          </Card>

          {/* Sign In Buttons */}
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">🔐 Sign In via Browser (OAuth/Session)</h3>
            <p className="text-xs text-gray-500 mb-4">Connect new accounts through the router's auth endpoints. Sessions are captured and encrypted automatically.</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <Button variant="secondary" onClick={() => alert('Opening OAuth flow for Anthropic via kRouter...')}>
                🟠 Sign in with Claude
              </Button>
              <Button variant="secondary" onClick={() => alert('Opening OAuth flow for OpenAI via kRouter...')}>
                🟢 Sign in with ChatGPT
              </Button>
              <Button variant="secondary" onClick={() => alert('Launching Playwright browser session for Seedance...')}>
                🟣 Seedance Browser Session
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Routing Combos */}
      {activeTab === 'combos' && (
        <Card>
          <div className="p-4 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-900">Routing Combos (Model → Account Tier Mapping)</h3>
            <p className="text-xs text-gray-500 mt-1">Defines which account tier handles each model pattern, with fallback chains</p>
          </div>
          <Table headers={['Combo Name', 'Model Pattern', 'Primary Tier', 'Fallback', 'Protocol', 'Priority', 'Status']}>
            {routerCombos.sort((a, b) => a.priority - b.priority).map(combo => (
              <tr key={combo.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <div>
                    <span className="font-medium text-gray-900 text-sm">{combo.name}</span>
                    <p className="text-xs text-gray-500">{combo.description}</p>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <code className="text-xs bg-gray-100 px-2 py-1 rounded font-mono">{combo.modelPattern}</code>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <span className="text-xs capitalize">{combo.primaryProvider}</span>
                    <Badge variant={tierColors[combo.primaryTier] as any}>{combo.primaryTier}</Badge>
                  </div>
                </td>
                <td className="px-4 py-3">
                  {combo.fallbackProvider ? (
                    <div className="flex items-center gap-1">
                      <span className="text-xs capitalize">{combo.fallbackProvider}</span>
                      <Badge variant={tierColors[combo.fallbackTier!] as any}>{combo.fallbackTier}</Badge>
                    </div>
                  ) : <span className="text-xs text-gray-400">None</span>}
                </td>
                <td className="px-4 py-3">
                  <Badge variant={combo.protocol === 'anthropic' ? 'purple' : 'default'}>{combo.protocol}</Badge>
                </td>
                <td className="px-4 py-3 text-sm text-gray-700">{combo.priority}</td>
                <td className="px-4 py-3">
                  <Badge variant={combo.isActive ? 'success' : 'danger'}>{combo.isActive ? 'Active' : 'Disabled'}</Badge>
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      )}

      {/* Backend Config */}
      {activeTab === 'backends' && (
        <div className="space-y-4">
          {routerBackends.map(rb => (
            <Card key={rb.id} className="p-5">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-gray-900">{rb.name}</h3>
                  <p className="text-xs text-gray-500 font-mono">{rb.internalUrl}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={rb.healthStatus === 'healthy' ? 'success' : 'default'}>{rb.healthStatus}</Badge>
                  <Badge variant={rb.isActive ? 'info' : 'danger'}>{rb.isActive ? 'Active' : 'Standby'}</Badge>
                </div>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="bg-gray-50 rounded-lg p-2.5">
                  <p className="text-xs text-gray-500">Engine Type</p>
                  <p className="text-sm font-medium">{rb.engineType}</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-2.5">
                  <p className="text-xs text-gray-500">Providers</p>
                  <p className="text-sm font-medium">{rb.supportedProviders.join(', ')}</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-2.5">
                  <p className="text-xs text-gray-500">Protocols</p>
                  <p className="text-sm font-medium">{rb.supportedProtocols.join(', ')}</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-2.5">
                  <p className="text-xs text-gray-500">Last Heartbeat</p>
                  <p className="text-sm font-medium">{rb.lastHeartbeat ? new Date(rb.lastHeartbeat).toLocaleTimeString() : 'N/A'}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Savings Analysis */}
      {activeTab === 'savings' && (
        <div className="space-y-4">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Router Savings Breakdown (Last 24h)</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-4 text-center">
                <p className="text-3xl font-bold text-emerald-700">{formatUSD(routerTelemetry.totalSavingsUSD24h)}</p>
                <p className="text-xs text-emerald-600 mt-1">Subscription-First Routing</p>
                <p className="text-xs text-emerald-500">Using OAuth subs instead of API credits</p>
              </div>
              <div className="bg-blue-50 border border-blue-100 rounded-lg p-4 text-center">
                <p className="text-3xl font-bold text-blue-700">{formatUSD(routerTelemetry.cacheHits24h * 0.02)}</p>
                <p className="text-xs text-blue-600 mt-1">Response Caching</p>
                <p className="text-xs text-blue-500">{routerTelemetry.cacheHits24h} cache hits saved tokens</p>
              </div>
              <div className="bg-violet-50 border border-violet-100 rounded-lg p-4 text-center">
                <p className="text-3xl font-bold text-violet-700">{formatPKR(routerTelemetry.totalSavingsPKR24h)}</p>
                <p className="text-xs text-violet-600 mt-1">Total Savings (PKR)</p>
                <p className="text-xs text-violet-500">Combined router optimizations</p>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Monthly Projection</h3>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="grid grid-cols-2 gap-4 text-center">
                <div>
                  <p className="text-xs text-gray-500">Projected Monthly Savings (USD)</p>
                  <p className="text-2xl font-bold text-gray-900">{formatUSD(routerTelemetry.totalSavingsUSD24h * 30)}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Projected Monthly Savings (PKR)</p>
                  <p className="text-2xl font-bold text-gray-900">{formatPKR(routerTelemetry.totalSavingsPKR24h * 30)}</p>
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Subscription Utilization Flags</h3>
            <div className="space-y-2">
              <div className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                <div className="flex items-center gap-2">
                  <span className="text-lg">⚠️</span>
                  <div>
                    <p className="text-sm font-medium text-red-900">OpenAI Free Tier — 99.7% utilized</p>
                    <p className="text-xs text-red-600">Only 3 requests remaining. Cooldown triggered.</p>
                  </div>
                </div>
                <Badge variant="danger">DOWNGRADE</Badge>
              </div>
              <div className="flex items-center justify-between p-3 bg-emerald-50 rounded-lg">
                <div className="flex items-center gap-2">
                  <span className="text-lg">✅</span>
                  <div>
                    <p className="text-sm font-medium text-emerald-900">Anthropic OAuth Subscription — 4.5% utilized</p>
                    <p className="text-xs text-emerald-600">Excellent value. 955 requests remaining this hour.</p>
                  </div>
                </div>
                <Badge variant="success">KEEP</Badge>
              </div>
              <div className="flex items-center justify-between p-3 bg-emerald-50 rounded-lg">
                <div className="flex items-center gap-2">
                  <span className="text-lg">✅</span>
                  <div>
                    <p className="text-sm font-medium text-emerald-900">ChatGPT Team Subscription — 6.7% utilized</p>
                    <p className="text-xs text-emerald-600">Good utilization pattern. 933 requests remaining.</p>
                  </div>
                </div>
                <Badge variant="success">KEEP</Badge>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
