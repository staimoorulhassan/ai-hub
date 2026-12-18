import React, { useState } from 'react';
import { Card, Badge, Button, Tabs, CodeBlock, Input, Select } from '../components/ui';

export function GatewayPage() {
  const [activeTab, setActiveTab] = useState('chat');
  const [apiKey, setApiKey] = useState('qh_live_mkt_reels_b1_a8f3k2');
  const [chatResponse, setChatResponse] = useState<string | null>(null);
  const [videoResponse, setVideoResponse] = useState<string | null>(null);

  const baseUrl = 'https://ai-hub.quantumhorizons.com/v1';

  const chatCurl = `curl -X POST "${baseUrl}/chat/completions" \\
  -H "Authorization: Bearer ${apiKey}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "claude-sonnet-4-20250514",
    "messages": [
      {"role": "system", "content": "You are a helpful assistant."},
      {"role": "user", "content": "Explain quantum computing in 3 sentences."}
    ],
    "max_tokens": 200,
    "temperature": 0.7
  }'`;

  const chatResponseJson = `{
  "id": "qh_cc_8f3a2b1c",
  "object": "chat.completion",
  "created": 1705276800,
  "model": "claude-sonnet-4-20250514",
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "Quantum computing leverages quantum mechanical phenomena like superposition and entanglement to process information in fundamentally new ways. Unlike classical bits that are either 0 or 1, quantum bits (qubits) can exist in multiple states simultaneously, enabling parallel computation. This allows quantum computers to solve certain complex problems—like cryptography, drug discovery, and optimization—exponentially faster than traditional computers."
      },
      "finish_reason": "stop"
    }
  ],
  "usage": {
    "prompt_tokens": 28,
    "completion_tokens": 95,
    "total_tokens": 123
  }
}`;

  const videoCurl = `curl -X POST "${baseUrl}/videos" \\
  -H "Authorization: Bearer ${apiKey}" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: idem_reel_batch2_001" \\
  -d '{
    "prompt": "Elegant product showcase of quantum processor with holographic data visualization, smooth 360° camera orbit, dark studio with blue neon accents, professional corporate style",
    "duration": 15,
    "resolution": "1080p",
    "aspect_ratio": "9:16",
    "webhook_url": "https://hooks.quantumhorizons.com/video-callback"
  }'`;

  const videoResponseJson = `{
  "task_id": "vid_task_9x8k2m",
  "status": "queued",
  "estimated_completion": "2026-01-15T15:45:00Z",
  "credits_reserved": 48
}`;

  const videoStatusCurl = `curl -X GET "${baseUrl}/videos/vid_task_9x8k2m" \\
  -H "Authorization: Bearer ${apiKey}"`;

  const videoStatusResponse = `{
  "task_id": "vid_task_9x8k2m",
  "status": "completed",
  "output_url": "https://cdn.quantumhorizons.com/videos/vid_task_9x8k2m.mp4",
  "thumbnail_url": "https://cdn.quantumhorizons.com/videos/vid_task_9x8k2m_thumb.jpg",
  "duration": 15,
  "resolution": "1080p",
  "aspect_ratio": "9:16",
  "credits_spent": 48,
  "created_at": "2026-01-15T15:30:00Z",
  "completed_at": "2026-01-15T15:44:32Z"
}`;

  const modelsCurl = `curl -X GET "${baseUrl}/models" \\
  -H "Authorization: Bearer ${apiKey}"`;

  const modelsResponse = `{
  "object": "list",
  "data": [
    {"id": "claude-sonnet-4-20250514", "object": "model", "provider": "anthropic", "type": "chat"},
    {"id": "claude-opus-4-20250514", "object": "model", "provider": "anthropic", "type": "chat"},
    {"id": "gpt-4o", "object": "model", "provider": "openai", "type": "chat"},
    {"id": "gpt-4o-mini", "object": "model", "provider": "openai", "type": "chat"},
    {"id": "qwen-max", "object": "model", "provider": "qwen", "type": "chat"},
    {"id": "seedance-2.5", "object": "model", "provider": "seedance", "type": "video"}
  ]
}`;

  const error402 = `// HTTP 402 Payment Required — Quota Exceeded
{
  "error": {
    "type": "quota_exceeded",
    "message": "Deliverable cap reached (2/2). Task 'FB & IG Reels Campaign - Batch 1' has exhausted its deliverable limit.",
    "task_id": "t1",
    "credits_remaining": 4,
    "deliverables_used": 2,
    "deliverable_cap": 2
  }
}`;

  const simulateChat = () => {
    setChatResponse(chatResponseJson);
  };

  const simulateVideo = () => {
    setVideoResponse(videoResponseJson);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">API Gateway</h1>
          <p className="text-sm text-gray-500 mt-1">Unified API documentation and testing — OpenAI-compatible + Video Generation</p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="success">v1.0 Stable</Badge>
          <Badge variant="info">OpenAI Compatible</Badge>
        </div>
      </div>

      {/* Base URL + Key Config */}
      <Card className="p-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Base URL</label>
            <div className="bg-gray-900 text-emerald-400 font-mono text-sm px-4 py-2.5 rounded-lg">{baseUrl}</div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Virtual API Key (for testing)</label>
            <select
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="w-full bg-gray-900 text-amber-400 font-mono text-sm px-4 py-2.5 rounded-lg border-0 outline-none"
            >
              <option value="qh_live_mkt_reels_b1_a8f3k2">qh_live_mkt_reels_b1_a8f3k2 (Reels Batch 1)</option>
              <option value="qh_live_eng_support_x9d2m1">qh_live_eng_support_x9d2m1 (Support Bot)</option>
              <option value="qh_live_mkt_content_p4w7n3">qh_live_mkt_content_p4w7n3 (Content)</option>
            </select>
          </div>
        </div>
      </Card>

      {/* API Tabs */}
      <Tabs
        tabs={[
          { id: 'chat', label: '💬 Chat (OpenAI)' },
          { id: 'messages', label: '💬 Messages (Anthropic)' },
          { id: 'video', label: '🎬 Video Generation' },
          { id: 'models', label: '📋 Models' },
          { id: 'errors', label: '⚠️ Error Codes' },
        ]}
        active={activeTab}
        onChange={setActiveTab}
      />

      {/* Chat Completions */}
      {activeTab === 'chat' && (
        <div className="space-y-4">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-1">POST /v1/chat/completions</h3>
            <p className="text-xs text-gray-500 mb-4">OpenAI-compatible chat endpoint. Routes to Claude, ChatGPT, or Qwen based on model parameter.</p>
            <CodeBlock code={chatCurl} language="bash" />
          </Card>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-semibold text-gray-900">Response (200 OK)</h4>
                <Badge variant="success">200</Badge>
              </div>
              <CodeBlock code={chatResponseJson} language="json" />
            </Card>
            <Card className="p-5">
              <h4 className="text-sm font-semibold text-gray-900 mb-3">Routing Logic</h4>
              <div className="space-y-2 text-xs">
                <div className="bg-orange-50 p-2 rounded">model: <code>claude-*</code> → <strong>Anthropic</strong> (via OAuth/Browser)</div>
                <div className="bg-green-50 p-2 rounded">model: <code>gpt-4o*</code>, <code>o1*</code>, <code>o3*</code> → <strong>OpenAI</strong> (via OAuth)</div>
                <div className="bg-blue-50 p-2 rounded">model: <code>qwen-*</code> → <strong>DashScope</strong> (via API Key)</div>
              </div>
              <div className="mt-4">
                <Button size="sm" onClick={simulateChat}>▶ Simulate Request</Button>
              </div>
              {chatResponse && (
                <div className="mt-3 bg-emerald-50 border border-emerald-100 rounded-lg p-3">
                  <p className="text-xs text-emerald-700">✅ Request routed to Claude via OAuth. 123 tokens processed. 2 credits deducted.</p>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Anthropic Messages API */}
      {activeTab === 'messages' && (
        <div className="space-y-4">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-1">POST /v1/messages</h3>
            <p className="text-xs text-gray-500 mb-4">Anthropic-native Messages API. Routes through kRouter/CC Switch for Claude Code, Cursor, and coding agents.</p>
            <CodeBlock code={`curl -X POST "${baseUrl}/messages" \\
  -H "Authorization: Bearer ${apiKey}" \\
  -H "Content-Type: application/json" \\
  -H "anthropic-version: 2023-06-01" \\
  -d '{
    "model": "claude-sonnet-4-20250514",
    "max_tokens": 1024,
    "system": "You are a helpful coding assistant.",
    "messages": [
      {"role": "user", "content": "Write a Python function to sort a list using quicksort."}
    ]
  }'`} language="bash" />
          </Card>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-semibold text-gray-900">Response (200 OK)</h4>
                <Badge variant="success">200</Badge>
              </div>
              <CodeBlock code={`{
  "id": "msg_qh_8f3a2b1c",
  "type": "message",
  "role": "assistant",
  "model": "claude-sonnet-4-20250514",
  "content": [
    {
      "type": "text",
      "text": "Here's a quicksort implementation in Python:\\n\\ndef quicksort(arr):\\n    if len(arr) <= 1:\\n        return arr\\n    pivot = arr[len(arr) // 2]\\n    left = [x for x in arr if x < pivot]\\n    middle = [x for x in arr if x == pivot]\\n    right = [x for x in arr if x > pivot]\\n    return quicksort(left) + middle + quicksort(right)"
    }
  ],
  "stop_reason": "end_turn",
  "usage": {
    "input_tokens": 32,
    "output_tokens": 145,
    "cache_creation_input_tokens": 0,
    "cache_read_input_tokens": 0
  }
}`} language="json" />
            </Card>
            <Card className="p-5">
              <h4 className="text-sm font-semibold text-gray-900 mb-3">Router Routing Logic</h4>
              <div className="space-y-2 text-xs">
                <div className="bg-orange-50 p-2 rounded">
                  <strong>Protocol:</strong> anthropic (native)
                </div>
                <div className="bg-orange-50 p-2 rounded">
                  <strong>Combo:</strong> anthropic-native → oauth-sub first
                </div>
                <div className="bg-orange-50 p-2 rounded">
                  <strong>Fallback:</strong> byok-api if OAuth session expired
                </div>
                <div className="bg-purple-50 p-2 rounded">
                  <strong>Compatible with:</strong> Claude Code, Cursor, Cline, coding agents
                </div>
              </div>
              <div className="mt-4 bg-blue-50 border border-blue-100 rounded-lg p-3">
                <p className="text-xs text-blue-700">
                  💡 <strong>CC Switch Ready:</strong> Use the "Open in CC Switch" button in Virtual Keys to auto-configure Claude Code with this Base URL + key.
                </p>
              </div>
            </Card>
          </div>
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Supported Anthropic Headers</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="bg-gray-50 p-2 rounded font-mono">anthropic-version: 2023-06-01</div>
              <div className="bg-gray-50 p-2 rounded font-mono">x-api-key: qh_live_... (via Authorization)</div>
              <div className="bg-gray-50 p-2 rounded font-mono">Content-Type: application/json</div>
              <div className="bg-gray-50 p-2 rounded font-mono">Idempotency-Key: optional</div>
            </div>
          </Card>
        </div>
      )}

      {/* Video Generation */}
      {activeTab === 'video' && (
        <div className="space-y-4">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-1">POST /v1/videos</h3>
            <p className="text-xs text-gray-500 mb-4">Async video generation via Seedance 2.5. Returns 202 Accepted with task_id for polling.</p>
            <CodeBlock code={videoCurl} language="bash" />
          </Card>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-semibold text-gray-900">Response (202 Accepted)</h4>
                <Badge variant="info">202</Badge>
              </div>
              <CodeBlock code={videoResponseJson} language="json" />
            </Card>
            <Card className="p-5">
              <h4 className="text-sm font-semibold text-gray-900 mb-3">Seedance 2.5 Capabilities</h4>
              <div className="space-y-2 text-xs">
                <div className="bg-purple-50 p-2 rounded"><strong>Modes:</strong> text-to-video, image-to-video, reference-to-video</div>
                <div className="bg-purple-50 p-2 rounded"><strong>Aspect Ratios:</strong> 9:16 (Reels), 16:9, 1:1</div>
                <div className="bg-purple-50 p-2 rounded"><strong>Resolutions:</strong> 480p (draft) → 720p → 1080p → 4K</div>
                <div className="bg-purple-50 p-2 rounded"><strong>Audio:</strong> Native audio generation supported</div>
                <div className="bg-purple-50 p-2 rounded"><strong>Duration:</strong> 5s to 60s</div>
              </div>
              <div className="mt-4">
                <Button size="sm" onClick={simulateVideo}>▶ Simulate Request</Button>
              </div>
              {videoResponse && (
                <div className="mt-3 bg-emerald-50 border border-emerald-100 rounded-lg p-3">
                  <p className="text-xs text-emerald-700">✅ 48 credits reserved. Task queued via Seedance browser session. Polling or webhook for completion.</p>
                </div>
              )}
            </Card>
          </div>

          {/* Polling */}
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-1">GET /v1/videos/:id</h3>
            <p className="text-xs text-gray-500 mb-4">Poll for video generation status. Returns output URL when completed.</p>
            <CodeBlock code={videoStatusCurl} language="bash" />
            <div className="mt-4">
              <h4 className="text-sm font-semibold text-gray-900 mb-2">Completed Response</h4>
              <CodeBlock code={videoStatusResponse} language="json" />
            </div>
          </Card>
        </div>
      )}

      {/* Models */}
      {activeTab === 'models' && (
        <div className="space-y-4">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-1">GET /v1/models</h3>
            <p className="text-xs text-gray-500 mb-4">List all models available through this virtual key's permissions.</p>
            <CodeBlock code={modelsCurl} language="bash" />
          </Card>
          <Card className="p-5">
            <h4 className="text-sm font-semibold text-gray-900 mb-3">Response</h4>
            <CodeBlock code={modelsResponse} language="json" />
          </Card>
        </div>
      )}

      {/* Error Codes */}
      {activeTab === 'errors' && (
        <div className="space-y-4">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Error Response Codes</h3>
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-3 bg-red-50 rounded-lg">
                <Badge variant="danger">402</Badge>
                <div>
                  <p className="text-sm font-medium text-red-900">Payment Required / Quota Exceeded</p>
                  <p className="text-xs text-red-700 mt-1">Task has exhausted its credit budget or deliverable cap.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 bg-amber-50 rounded-lg">
                <Badge variant="warning">429</Badge>
                <div>
                  <p className="text-sm font-medium text-amber-900">Rate Limit Exceeded</p>
                  <p className="text-xs text-amber-700 mt-1">Virtual key has exceeded its per-minute rate limit.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 bg-orange-50 rounded-lg">
                <Badge variant="warning">403</Badge>
                <div>
                  <p className="text-sm font-medium text-orange-900">Model Not Permitted</p>
                  <p className="text-xs text-orange-700 mt-1">Requested model is not in the virtual key's allowed models list.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                <Badge variant="default">401</Badge>
                <div>
                  <p className="text-sm font-medium text-gray-900">Invalid or Revoked Key</p>
                  <p className="text-xs text-gray-600 mt-1">Virtual API key is invalid, expired, or has been revoked.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 bg-blue-50 rounded-lg">
                <Badge variant="info">503</Badge>
                <div>
                  <p className="text-sm font-medium text-blue-900">Provider Unavailable</p>
                  <p className="text-xs text-blue-700 mt-1">Upstream provider session expired or API unreachable. Failover attempted.</p>
                </div>
              </div>
            </div>
          </Card>
          <Card className="p-5">
            <h4 className="text-sm font-semibold text-gray-900 mb-3">Example: 402 Quota Exceeded</h4>
            <CodeBlock code={error402} language="json" />
          </Card>
        </div>
      )}
    </div>
  );
}
