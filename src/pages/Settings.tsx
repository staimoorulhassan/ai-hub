import React, { useState } from 'react';
import { useHubStore } from '../store';
import { Card, Badge, Button, Input, Select, Tabs, Table, RoleBadge } from '../components/ui';

export function SettingsPage() {
  const { users, currentUser } = useHubStore();
  const [activeTab, setActiveTab] = useState('general');
  const [baseUrl, setBaseUrl] = useState('https://ai-hub.quantumhorizons.com/v1');
  const [creditRate, setCreditRate] = useState('0.50');
  const [pkrRate, setPkrRate] = useState('280');
  const [sessionTimeout, setSessionTimeout] = useState('12');
  const [healthInterval, setHealthInterval] = useState('30');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500 mt-1">System configuration, RBAC, and deployment settings</p>
      </div>

      <Tabs
        tabs={[
          { id: 'general', label: '⚙️ General' },
          { id: 'rbac', label: '👥 Users & RBAC' },
          { id: 'credits', label: '💎 Credit Config' },
          { id: 'security', label: '🔒 Security' },
          { id: 'deploy', label: '🚀 Deployment' },
        ]}
        active={activeTab}
        onChange={setActiveTab}
      />

      {activeTab === 'general' && (
        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Gateway Configuration</h3>
            <div className="space-y-4 max-w-lg">
              <Input label="Base URL" value={baseUrl} onChange={setBaseUrl} />
              <div className="bg-blue-50 border border-blue-100 rounded-lg p-3">
                <p className="text-xs text-blue-700">
                  This is the unified gateway URL exposed to internal apps. All requests through this URL are routed to the appropriate provider based on the model parameter and virtual key permissions.
                </p>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Organization</h3>
            <div className="space-y-4 max-w-lg">
              <Input label="Company Name" value="Quantum Horizons Pvt Ltd" onChange={() => {}} />
              <Input label="Admin Email" value="admin@quantumhorizons.com" onChange={() => {}} />
              <Select label="Default Currency" value="USD" onChange={() => {}} options={[
                { value: 'USD', label: 'USD ($)' },
                { value: 'PKR', label: 'PKR (₨)' },
              ]} />
            </div>
          </Card>
        </div>
      )}

      {activeTab === 'rbac' && (
        <div className="space-y-6">
          {/* Role Definitions */}
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Role-Based Access Control</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-red-50 border border-red-100 rounded-lg p-4">
                <h4 className="text-sm font-bold text-red-900 mb-2">Super Admin</h4>
                <ul className="text-xs text-red-700 space-y-1">
                  <li>• Full account vault access</li>
                  <li>• Credit minting & allocation</li>
                  <li>• Audit exports</li>
                  <li>• Provider management</li>
                  <li>• User management</li>
                </ul>
              </div>
              <div className="bg-violet-50 border border-violet-100 rounded-lg p-4">
                <h4 className="text-sm font-bold text-violet-900 mb-2">Team Manager</h4>
                <ul className="text-xs text-violet-700 space-y-1">
                  <li>• Create task keys (dept budget)</li>
                  <li>• Approve social posts</li>
                  <li>• View team analytics</li>
                  <li>• Manage team members</li>
                </ul>
              </div>
              <div className="bg-blue-50 border border-blue-100 rounded-lg p-4">
                <h4 className="text-sm font-bold text-blue-900 mb-2">Operator / Developer</h4>
                <ul className="text-xs text-blue-700 space-y-1">
                  <li>• Use assigned API key</li>
                  <li>• View own task logs</li>
                  <li>• Create social post drafts</li>
                  <li>• View gateway docs</li>
                </ul>
              </div>
              <div className="bg-amber-50 border border-amber-100 rounded-lg p-4">
                <h4 className="text-sm font-bold text-amber-900 mb-2">Auditor</h4>
                <ul className="text-xs text-amber-700 space-y-1">
                  <li>• Read-only audit access</li>
                  <li>• Export monthly reports</li>
                  <li>• View all logs</li>
                  <li>• No write operations</li>
                </ul>
              </div>
            </div>
          </Card>

          {/* Users Table */}
          <Card>
            <div className="p-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-900">Team Members</h3>
              <Button size="sm">+ Add User</Button>
            </div>
            <Table headers={['Name', 'Email', 'Department', 'Role', 'Joined', 'Actions']}>
              {users.map(user => (
                <tr key={user.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-violet-500 flex items-center justify-center text-white text-xs font-bold">
                        {user.name.split(' ').map(n => n[0]).join('')}
                      </div>
                      <span className="text-sm font-medium text-gray-900">{user.name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-600">{user.email}</td>
                  <td className="px-4 py-3 text-xs text-gray-600">{user.department}</td>
                  <td className="px-4 py-3"><RoleBadge role={user.role} /></td>
                  <td className="px-4 py-3 text-xs text-gray-500">{new Date(user.createdAt).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    {user.id !== currentUser.id && (
                      <Button size="sm" variant="ghost">Edit</Button>
                    )}
                    {user.id === currentUser.id && (
                      <Badge variant="info">You</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          </Card>
        </div>
      )}

      {activeTab === 'credits' && (
        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Credit-to-Currency Mapping</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl">
              <Input label="1 Quantum Credit = USD" value={creditRate} onChange={setCreditRate} />
              <Input label="USD to PKR Rate" value={pkrRate} onChange={setPkrRate} />
            </div>
            <div className="mt-4 bg-gray-50 rounded-lg p-4 max-w-2xl">
              <h4 className="text-xs font-semibold text-gray-700 mb-2">Conversion Examples</h4>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="text-center">
                  <p className="font-bold text-gray-900">1 QC</p>
                  <p className="text-gray-500">${parseFloat(creditRate).toFixed(2)}</p>
                  <p className="text-gray-400">₨{Math.round(parseFloat(creditRate) * parseFloat(pkrRate))}</p>
                </div>
                <div className="text-center">
                  <p className="font-bold text-gray-900">48 QC (1 Reel)</p>
                  <p className="text-gray-500">${(48 * parseFloat(creditRate)).toFixed(2)}</p>
                  <p className="text-gray-400">₨{Math.round(48 * parseFloat(creditRate) * parseFloat(pkrRate))}</p>
                </div>
                <div className="text-center">
                  <p className="font-bold text-gray-900">100 QC (Task)</p>
                  <p className="text-gray-500">${(100 * parseFloat(creditRate)).toFixed(2)}</p>
                  <p className="text-gray-400">₨{Math.round(100 * parseFloat(creditRate) * parseFloat(pkrRate))}</p>
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Credit Cost Table</h3>
            <Table headers={['Model', 'Unit', 'Credits per Unit']}>
              <tr className="hover:bg-gray-50"><td className="px-4 py-2 text-sm font-mono">seedance-2.5</td><td className="px-4 py-2 text-xs">480p / 5s</td><td className="px-4 py-2 text-sm">12 QC</td></tr>
              <tr className="hover:bg-gray-50"><td className="px-4 py-2 text-sm font-mono">seedance-2.5</td><td className="px-4 py-2 text-xs">1080p / 15s</td><td className="px-4 py-2 text-sm">48 QC</td></tr>
              <tr className="hover:bg-gray-50"><td className="px-4 py-2 text-sm font-mono">seedance-2.5</td><td className="px-4 py-2 text-xs">4K / 15s</td><td className="px-4 py-2 text-sm">120 QC</td></tr>
              <tr className="hover:bg-gray-50"><td className="px-4 py-2 text-sm font-mono">claude-sonnet-4</td><td className="px-4 py-2 text-xs">per 1K tokens</td><td className="px-4 py-2 text-sm">2 QC</td></tr>
              <tr className="hover:bg-gray-50"><td className="px-4 py-2 text-sm font-mono">claude-opus-4</td><td className="px-4 py-2 text-xs">per 1K tokens</td><td className="px-4 py-2 text-sm">5 QC</td></tr>
              <tr className="hover:bg-gray-50"><td className="px-4 py-2 text-sm font-mono">gpt-4o</td><td className="px-4 py-2 text-xs">per 1K tokens</td><td className="px-4 py-2 text-sm">2.5 QC</td></tr>
              <tr className="hover:bg-gray-50"><td className="px-4 py-2 text-sm font-mono">gpt-4o-mini</td><td className="px-4 py-2 text-xs">per 1K tokens</td><td className="px-4 py-2 text-sm">0.5 QC</td></tr>
              <tr className="hover:bg-gray-50"><td className="px-4 py-2 text-sm font-mono">qwen-max</td><td className="px-4 py-2 text-xs">per 1K tokens</td><td className="px-4 py-2 text-sm">1.5 QC</td></tr>
              <tr className="hover:bg-gray-50"><td className="px-4 py-2 text-sm font-mono">qwen-turbo</td><td className="px-4 py-2 text-xs">per 1K tokens</td><td className="px-4 py-2 text-sm">0.3 QC</td></tr>
            </Table>
          </Card>
        </div>
      )}

      {activeTab === 'security' && (
        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Credential Vault Settings</h3>
            <div className="space-y-4 max-w-lg">
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-gray-900">Encryption Standard</p>
                  <p className="text-xs text-gray-500">AES-256-GCM for all stored credentials</p>
                </div>
                <Badge variant="success">Active</Badge>
              </div>
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-gray-900">Session Health Check Interval</p>
                  <p className="text-xs text-gray-500">How often to ping browser sessions</p>
                </div>
                <span className="text-sm font-medium text-gray-700">{healthInterval}s</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-gray-900">Session Expiry Warning</p>
                  <p className="text-xs text-gray-500">Alert before session expires</p>
                </div>
                <span className="text-sm font-medium text-gray-700">{sessionTimeout}h before</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-gray-900">Auto-Revoke Expired Keys</p>
                  <p className="text-xs text-gray-500">Automatically disable keys past expiration</p>
                </div>
                <Badge variant="success">Enabled</Badge>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Audit Trail</h3>
            <div className="bg-emerald-50 border border-emerald-100 rounded-lg p-4">
              <p className="text-sm text-emerald-800 font-medium">✅ Immutable Audit Logging Enabled</p>
              <p className="text-xs text-emerald-600 mt-1">All API requests, credit transactions, key operations, and security events are logged with append-only guarantees. Logs cannot be modified or deleted.</p>
            </div>
          </Card>
        </div>
      )}

      {activeTab === 'deploy' && (
        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Deployment Configuration</h3>
            <div className="space-y-4">
              <div className="bg-gray-900 rounded-lg p-4">
                <p className="text-xs text-gray-400 mb-2">Docker Compose Stack</p>
                <pre className="text-xs text-emerald-400 font-mono overflow-x-auto">{`services:
  gateway:        # Fastify API Gateway
    image: quantum-ai-hub/gateway:latest
    ports: ["4000:4000"]
    depends_on: [postgres, redis]
    
  frontend:       # Next.js Dashboard
    image: quantum-ai-hub/frontend:latest
    ports: ["3000:3000"]
    
  postgres:       # PostgreSQL (Prisma)
    image: postgres:16
    volumes: [pgdata:/var/lib/postgresql/data]
    
  redis:          # Rate limiting + Job queues
    image: redis:7-alpine
    
  playwright:     # Browser session workers
    image: quantum-ai-hub/playwright:latest
    environment:
      - WORKER_COUNT=3`}</pre>
              </div>
              
              <div className="bg-gray-900 rounded-lg p-4">
                <p className="text-xs text-gray-400 mb-2">Environment Variables</p>
                <pre className="text-xs text-amber-400 font-mono overflow-x-auto">{`# Database
DATABASE_URL=postgresql://user:pass@postgres:5432/quantum_hub
REDIS_URL=redis://redis:6379

# Encryption
VAULT_MASTER_KEY=<generate-32-byte-key>

# Gateway
GATEWAY_BASE_URL=https://ai-hub.quantumhorizons.com/v1
CREDIT_TO_USD_RATE=0.50

# Playwright
PLAYWRIGHT_WORKER_COUNT=3
SESSION_HEALTH_INTERVAL=30`}</pre>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">System Architecture</h3>
            <div className="bg-gray-50 rounded-lg p-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
                <div className="space-y-3">
                  <div className="bg-blue-100 border border-blue-200 rounded-lg p-3">
                    <p className="text-xs font-bold text-blue-900">Frontend Layer</p>
                    <p className="text-xs text-blue-700 mt-1">Next.js + Tailwind + shadcn/ui</p>
                  </div>
                  <div className="bg-violet-100 border border-violet-200 rounded-lg p-3">
                    <p className="text-xs font-bold text-violet-900">API Gateway</p>
                    <p className="text-xs text-violet-700 mt-1">Fastify + Rate Limiter + Router</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="bg-emerald-100 border border-emerald-200 rounded-lg p-3">
                    <p className="text-xs font-bold text-emerald-900">Credit Ledger</p>
                    <p className="text-xs text-emerald-700 mt-1">PostgreSQL + ACID Transactions</p>
                  </div>
                  <div className="bg-amber-100 border border-amber-200 rounded-lg p-3">
                    <p className="text-xs font-bold text-amber-900">Job Queue</p>
                    <p className="text-xs text-amber-700 mt-1">Redis + BullMQ Workers</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="bg-orange-100 border border-orange-200 rounded-lg p-3">
                    <p className="text-xs font-bold text-orange-900">Auth Vault</p>
                    <p className="text-xs text-orange-700 mt-1">AES-256-GCM + Playwright</p>
                  </div>
                  <div className="bg-red-100 border border-red-200 rounded-lg p-3">
                    <p className="text-xs font-bold text-red-900">Audit Engine</p>
                    <p className="text-xs text-red-700 mt-1">Append-only Log + Reports</p>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
