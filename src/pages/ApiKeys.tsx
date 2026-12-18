import React, { useState } from 'react';
import { useHubStore } from '../store';
import { Card, Badge, Button, Modal, Input, Select, Table, ProgressBar } from '../components/ui';

export function ApiKeysPage() {
  const { virtualKeys, tasks, users, revokeKey, createVirtualKey, mintedSecret, clearMintedSecret } = useHubStore();
  const [showCreate, setShowCreate] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [filter, setFilter] = useState('all');

  const [newLabel, setNewLabel] = useState('');
  const [newTask, setNewTask] = useState('');
  const [newUser, setNewUser] = useState('');
  const [newRate, setNewRate] = useState('10');
  const [newCap, setNewCap] = useState('50');
  const [newDelivCap, setNewDelivCap] = useState('5');
  const [newExpiry, setNewExpiry] = useState('');
  const [newRouterCombo, setNewRouterCombo] = useState('auto-failover');

  const filteredKeys = filter === 'all' ? virtualKeys : filter === 'active' ? virtualKeys.filter(k => k.isActive) : virtualKeys.filter(k => !k.isActive);

  const copyKey = (key: string) => {
    navigator.clipboard.writeText(key);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleCreate = () => {
    const task = tasks.find(t => t.id === newTask);
    if (!task) return;
    createVirtualKey({
      label: newLabel,
      taskId: newTask,
      userId: newUser,
      allowedModels: [task.model],
      allowedProtocols: ['openai', 'anthropic'],
      preferredRouterCombo: newRouterCombo,
      rateLimitPerMin: parseInt(newRate),
      creditCap: parseInt(newCap),
      deliverableCap: parseInt(newDelivCap),
      expiresAt: newExpiry || new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      isActive: true,
    });
    setShowCreate(false);
    setNewLabel(''); setNewTask(''); setNewUser('');
  };

  return (
    <div className="space-y-6">
      {mintedSecret && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-emerald-800">New virtual key (shown once — copy it now)</p>
              <code className="block mt-1 text-xs font-mono text-emerald-900 break-all">{mintedSecret}</code>
            </div>
            <div className="flex gap-2 shrink-0">
              <Button size="sm" onClick={() => { navigator.clipboard.writeText(mintedSecret); }}>Copy</Button>
              <Button size="sm" variant="secondary" onClick={clearMintedSecret}>Dismiss</Button>
            </div>
          </div>
        </div>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Virtual API Keys</h1>
          <p className="text-sm text-gray-500 mt-1">Scoped keys locked to tasks, models, and credit caps — never expose upstream credentials</p>
        </div>
        <Button onClick={() => setShowCreate(true)}>+ Issue New Key</Button>
      </div>

      {/* Base URL Display */}
      <Card className="p-4 bg-gradient-to-r from-gray-900 to-gray-800 border-0">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400 font-medium">Unified Gateway Base URL</p>
            <p className="text-lg font-mono text-emerald-400 mt-1">https://ai-api.quantum-horizons.com/v1</p>
          </div>
          <div className="flex gap-2">
            <Badge variant="success">OpenAI Compatible</Badge>
            <Badge variant="info">Video API</Badge>
          </div>
        </div>
      </Card>

      {/* Filter */}
      <div className="flex gap-2">
        {['all', 'active', 'revoked'].map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${filter === f ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)} ({f === 'all' ? virtualKeys.length : f === 'active' ? virtualKeys.filter(k => k.isActive).length : virtualKeys.filter(k => !k.isActive).length})
          </button>
        ))}
      </div>

      {/* Keys Table */}
      <Card>
        <Table headers={['Key', 'Label', 'Task', 'Assigned To', 'Credits', 'Deliverables', 'Rate Limit', 'Expires', 'Status', 'Actions']}>
          {filteredKeys.map(key => {
            const task = tasks.find(t => t.id === key.taskId);
            const user = users.find(u => u.id === key.userId);
            const creditPct = (key.creditUsed / key.creditCap) * 100;
            
            return (
              <tr key={key.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <code className="text-xs font-mono bg-gray-100 px-2 py-1 rounded text-gray-700">
                      {key.key.substring(0, 20)}...
                    </code>
                    <button
                      onClick={() => copyKey(key.key)}
                      className="text-xs text-blue-600 hover:text-blue-800"
                    >
                      {copiedKey === key.key ? '✓' : '📋'}
                    </button>
                  </div>
                </td>
                <td className="px-4 py-3 text-sm font-medium text-gray-900">{key.label}</td>
                <td className="px-4 py-3 text-xs text-gray-600">{task?.name?.substring(0, 25)}...</td>
                <td className="px-4 py-3 text-xs text-gray-600">{user?.name}</td>
                <td className="px-4 py-3 w-28">
                  <div className="text-xs text-gray-600 mb-0.5">{key.creditUsed}/{key.creditCap} QC</div>
                  <ProgressBar value={key.creditUsed} max={key.creditCap} color={creditPct > 80 ? 'red' : 'blue'} size="sm" showLabel={false} />
                </td>
                <td className="px-4 py-3 text-xs text-gray-600">{key.deliverablesUsed}/{key.deliverableCap}</td>
                <td className="px-4 py-3 text-xs text-gray-600">{key.rateLimitPerMin}/min</td>
                <td className="px-4 py-3 text-xs text-gray-500">{new Date(key.expiresAt).toLocaleDateString()}</td>
                <td className="px-4 py-3">
                  <Badge variant={key.isActive ? 'success' : 'danger'}>{key.isActive ? 'Active' : 'Revoked'}</Badge>
                </td>
                <td className="px-4 py-3">
                  {key.isActive && (
                    <Button variant="danger" size="sm" onClick={() => revokeKey(key.id)}>Revoke</Button>
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      </Card>

      {/* Key Format Explanation + CC Switch Export */}
      <Card className="p-5">
        <h3 className="text-sm font-semibold text-gray-900 mb-3">🔐 Key Security & Client Export</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <div className="bg-blue-50 rounded-lg p-3">
            <p className="text-xs font-semibold text-blue-800 mb-1">Prefix: qh_live_</p>
            <p className="text-xs text-blue-600">Identifies as Quantum Hub key. Never reveals upstream provider.</p>
          </div>
          <div className="bg-violet-50 rounded-lg p-3">
            <p className="text-xs font-semibold text-violet-800 mb-1">Scoped Permissions</p>
            <p className="text-xs text-violet-600">Locked to specific models, task budget, and rate limits.</p>
          </div>
          <div className="bg-emerald-50 rounded-lg p-3">
            <p className="text-xs font-semibold text-emerald-800 mb-1">Credential Isolation</p>
            <p className="text-xs text-emerald-600">Upstream OAuth tokens & API keys never exposed to end users.</p>
          </div>
        </div>
        
        {/* CC Switch / Client Export Section */}
        <div className="border-t border-gray-100 pt-4">
          <h4 className="text-sm font-semibold text-gray-900 mb-3">🚀 Quick Client Configuration</h4>
          <p className="text-xs text-gray-500 mb-3">Export your Base URL + Virtual Key for instant setup in Claude Code, Cursor, or any OpenAI-compatible client.</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Button variant="secondary" size="sm" onClick={() => {
              const text = `Base URL: https://ai-api.quantum-horizons.com/v1\nAPI Key: ${virtualKeys.find(k => k.isActive)?.key || 'qh_live_...'}\n\n# OpenAI-compatible endpoint\ncurl https://ai-api.quantum-horizons.com/v1/chat/completions \\\n  -H "Authorization: Bearer ${virtualKeys.find(k => k.isActive)?.key || 'qh_live_...'}" \\\n  -d '{"model":"claude-sonnet-4-20250514","messages":[{"role":"user","content":"Hello"}]}'`;
              navigator.clipboard.writeText(text);
              alert('✅ Base URL + Key copied to clipboard!');
            }}>
              📋 Copy Base URL + Key
            </Button>
            <Button variant="secondary" size="sm" onClick={() => {
              const activeKey = virtualKeys.find(k => k.isActive);
              const config = {
                base_url: "https://ai-api.quantum-horizons.com/v1",
                api_key: activeKey?.key || "qh_live_...",
                models: activeKey?.allowedModels || ["claude-sonnet-4-20250514"],
                protocol: "openai",
                router_combo: "sub-first-claude",
                organization: "Quantum Horizons Pvt Ltd",
              };
              const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'quantum-ai-hub-config.json';
              a.click();
              URL.revokeObjectURL(url);
            }}>
              📄 Export JSON Config
            </Button>
            <Button variant="secondary" size="sm" onClick={() => {
              const activeKey = virtualKeys.find(k => k.isActive);
              const deepLink = `ccswitch://configure?base_url=${encodeURIComponent('https://ai-api.quantum-horizons.com/v1')}&api_key=${encodeURIComponent(activeKey?.key || 'qh_live_...')}&models=${encodeURIComponent((activeKey?.allowedModels || ['claude-sonnet-4-20250514']).join(','))}&name=Quantum%20AI%20Hub`;
              navigator.clipboard.writeText(deepLink);
              alert(`✅ CC Switch deep-link copied!\n\n${deepLink.substring(0, 80)}...\n\nPaste this in CC Switch to auto-configure.`);
            }}>
              🔗 Open in CC Switch
            </Button>
          </div>
          <div className="mt-3 bg-gray-50 rounded-lg p-3">
            <p className="text-xs text-gray-600 font-mono">
              ccswitch://configure?base_url=https://ai-api.quantum-horizons.com/v1&api_key=qh_live_...&models=claude-sonnet-4-20250514,gpt-4o
            </p>
          </div>
        </div>
      </Card>

      {/* Create Key Modal */}
      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="Issue New Virtual API Key" size="lg">
        <div className="space-y-4">
          <Input label="Key Label" value={newLabel} onChange={setNewLabel} placeholder="e.g., Marketing Reels Batch 2" />
          <Select label="Task" value={newTask} onChange={setNewTask} options={[
            { value: '', label: 'Select a task...' },
            ...tasks.filter(t => t.status === 'active').map(t => ({ value: t.id, label: `${t.name} (${t.model})` }))
          ]} />
          <Select label="Assign To" value={newUser} onChange={setNewUser} options={[
            { value: '', label: 'Select user...' },
            ...users.map(u => ({ value: u.id, label: `${u.name} (${u.department})` }))
          ]} />
          <div className="grid grid-cols-3 gap-4">
            <Input label="Rate Limit (/min)" value={newRate} onChange={setNewRate} type="number" />
            <Input label="Credit Cap" value={newCap} onChange={setNewCap} type="number" />
            <Input label="Deliverable Cap" value={newDelivCap} onChange={setNewDelivCap} type="number" />
          </div>
          <Select
            label="Router Combo (Routing Strategy)"
            value={newRouterCombo}
            onChange={setNewRouterCombo}
            options={[
              { value: 'auto-failover', label: '🔄 Auto-Failover (recommended)' },
              { value: 'sub-first-claude', label: '🟠 Subscription-First Claude' },
              { value: 'sub-first-gpt', label: '🟢 Subscription-First GPT' },
              { value: 'qwen-low-cost', label: '🔵 Qwen Low-Cost' },
              { value: 'cost-optimized', label: '💰 Cost-Optimized' },
              { value: 'strict-byok', label: '🔑 Strict BYOK (API Key Only)' },
            ]}
          />
          <Input label="Expiration Date" value={newExpiry} onChange={setNewExpiry} type="date" />
          
          <div className="bg-amber-50 border border-amber-100 rounded-lg p-3">
            <p className="text-xs text-amber-700">
              ⚠️ The key will inherit the task's model restrictions and aspect ratio constraints. Credits are deducted from the task's total budget.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!newLabel || !newTask || !newUser}>Generate Key</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

