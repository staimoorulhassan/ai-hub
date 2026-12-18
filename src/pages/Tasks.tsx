import React, { useState } from 'react';
import { useHubStore } from '../store';
import { Card, Badge, Button, ProgressBar, Modal, Input, Select, Table } from '../components/ui';
import { formatCredits, formatUSD, estimateVideoCredits, estimateLLMCredits } from '../services/creditLedger';

export function TasksPage() {
  const { tasks, virtualKeys, users, createTask } = useHubStore();
  const [showCreate, setShowCreate] = useState(false);
  const [filter, setFilter] = useState('all');
  
  // Create form state
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newProvider, setNewProvider] = useState('seedance');
  const [newModel, setNewModel] = useState('seedance-2.5');
  const [newCredits, setNewCredits] = useState('100');
  const [newCap, setNewCap] = useState('2');
  const [newDept, setNewDept] = useState('Marketing');
  const [newRatio, setNewRatio] = useState('9:16');
  const [newRes, setNewRes] = useState('1080p');

  const filteredTasks = filter === 'all' ? tasks : tasks.filter(t => t.status === filter);

  const handleCreate = () => {
    createTask({
      name: newName,
      description: newDesc,
      provider: newProvider as any,
      model: newModel,
      totalCredits: parseInt(newCredits),
      deliverableCap: parseInt(newCap),
      department: newDept,
      aspectRatio: newRatio,
      resolution: newRes,
      createdBy: 'u1',
    });
    setShowCreate(false);
    setNewName(''); setNewDesc('');
  };

  const getTaskKey = (taskId: string) => virtualKeys.find(k => k.taskId === taskId);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Tasks & Budgets</h1>
          <p className="text-sm text-gray-500 mt-1">Manage credit-governed tasks with strict deliverable limits</p>
        </div>
        <Button onClick={() => setShowCreate(true)}>+ New Task</Button>
      </div>

      {/* Filters */}
      <div className="flex gap-2">
        {['all', 'active', 'completed', 'exhausted', 'paused'].map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${filter === f ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)} {f === 'all' ? `(${tasks.length})` : `(${tasks.filter(t => t.status === f).length})`}
          </button>
        ))}
      </div>

      {/* Task Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filteredTasks.map(task => {
          const key = getTaskKey(task.id);
          const creator = users.find(u => u.id === task.createdBy);
          const pctUsed = (task.usedCredits / task.totalCredits) * 100;
          const isVideo = task.provider === 'seedance';
          
          return (
            <Card key={task.id} className="p-5">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-gray-900">{task.name}</h3>
                  <p className="text-xs text-gray-500 mt-0.5">{task.description}</p>
                </div>
                <Badge variant={task.status === 'active' ? 'success' : task.status === 'exhausted' ? 'danger' : 'warning'}>
                  {task.status}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="bg-gray-50 rounded-lg p-2.5">
                  <p className="text-xs text-gray-500">Model</p>
                  <p className="text-sm font-medium text-gray-900">{task.model}</p>
                </div>
                <div className="bg-gray-50 rounded-lg p-2.5">
                  <p className="text-xs text-gray-500">Department</p>
                  <p className="text-sm font-medium text-gray-900">{task.department}</p>
                </div>
                {isVideo && (
                  <>
                    <div className="bg-gray-50 rounded-lg p-2.5">
                      <p className="text-xs text-gray-500">Aspect Ratio</p>
                      <p className="text-sm font-medium text-gray-900">{task.aspectRatio || 'N/A'}</p>
                    </div>
                    <div className="bg-gray-50 rounded-lg p-2.5">
                      <p className="text-xs text-gray-500">Resolution</p>
                      <p className="text-sm font-medium text-gray-900">{task.resolution || 'N/A'}</p>
                    </div>
                  </>
                )}
              </div>

              {/* Credit Progress */}
              <div className="mb-3">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-medium text-gray-600">Credit Budget</span>
                  <span className="text-xs text-gray-500">{formatUSD(task.usedCredits * 0.5)} spent</span>
                </div>
                <ProgressBar value={task.usedCredits} max={task.totalCredits} color={pctUsed > 80 ? 'red' : pctUsed > 60 ? 'orange' : 'blue'} />
              </div>

              {/* Deliverable Progress */}
              <div className="mb-4">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs font-medium text-gray-600">Deliverables</span>
                  <span className="text-xs text-gray-500">{task.deliverablesUsed} / {task.deliverableCap}</span>
                </div>
                <ProgressBar value={task.deliverablesUsed} max={task.deliverableCap} color="purple" />
              </div>

              {/* API Key Info */}
              {key && (
                <div className="bg-violet-50 border border-violet-100 rounded-lg p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-medium text-violet-700">Virtual API Key</p>
                      <p className="text-xs font-mono text-violet-600 mt-0.5">{key.key.substring(0, 24)}...</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-violet-600">Rate: {key.rateLimitPerMin}/min</p>
                      <p className="text-xs text-violet-600">Exp: {new Date(key.expiresAt).toLocaleDateString()}</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
                <span className="text-xs text-gray-500">Created by {creator?.name}</span>
                <span className="text-xs text-gray-400">{new Date(task.createdAt).toLocaleDateString()}</span>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Create Task Modal */}
      <Modal isOpen={showCreate} onClose={() => setShowCreate(false)} title="Create New Task" size="lg">
        <div className="space-y-4">
          <Input label="Task Name" value={newName} onChange={setNewName} placeholder="e.g., FB & IG Reels Campaign - Batch 2" />
          <Input label="Description" value={newDesc} onChange={setNewDesc} placeholder="Describe the task purpose" />
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Provider"
              value={newProvider}
              onChange={(v) => {
                setNewProvider(v);
                const models: Record<string, string> = {
                  seedance: 'seedance-2.5',
                  anthropic: 'claude-sonnet-4-20250514',
                  openai: 'gpt-4o',
                  qwen: 'qwen-max',
                };
                setNewModel(models[v] || '');
              }}
              options={[
                { value: 'seedance', label: 'Seedance 2.5 (Video)' },
                { value: 'anthropic', label: 'Claude (Anthropic)' },
                { value: 'openai', label: 'ChatGPT (OpenAI)' },
                { value: 'qwen', label: 'Qwen (DashScope)' },
              ]}
            />
            <Input label="Model" value={newModel} onChange={setNewModel} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Credit Budget" value={newCredits} onChange={setNewCredits} type="number" placeholder="100" />
            <Input label="Deliverable Cap" value={newCap} onChange={setNewCap} type="number" placeholder="2" />
          </div>
          {newProvider === 'seedance' && (
            <div className="grid grid-cols-2 gap-4">
              <Select label="Aspect Ratio" value={newRatio} onChange={setNewRatio} options={[
                { value: '9:16', label: '9:16 (Vertical / Reels)' },
                { value: '16:9', label: '16:9 (Horizontal)' },
                { value: '1:1', label: '1:1 (Square)' },
              ]} />
              <Select label="Resolution" value={newRes} onChange={setNewRes} options={[
                { value: '480p', label: '480p (Draft)' },
                { value: '720p', label: '720p (Standard)' },
                { value: '1080p', label: '1080p (Full HD)' },
                { value: '4k', label: '4K (Ultra HD)' },
              ]} />
            </div>
          )}
          <Select label="Department" value={newDept} onChange={setNewDept} options={[
            { value: 'Marketing', label: 'Marketing' },
            { value: 'Engineering', label: 'Engineering' },
            { value: 'Finance', label: 'Finance' },
            { value: 'Operations', label: 'Operations' },
          ]} />
          
          <div className="bg-blue-50 border border-blue-100 rounded-lg p-3">
            <p className="text-xs text-blue-700">
              💡 <strong>Cost Estimate:</strong> {newProvider === 'seedance' 
                ? `${estimateVideoCredits(newModel, 15, newRes)} credits per 15s reel at ${newRes} ≈ ${formatUSD(estimateVideoCredits(newModel, 15, newRes) * 0.5)}`
                : `~2 credits per 1K tokens`
              }
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="secondary" onClick={() => setShowCreate(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={!newName || !newCredits}>Create Task & Generate Key</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
