import React from 'react';
import { useHubStore } from '../store';
import { Card, StatCard, Badge, ProgressBar, Table } from '../components/ui';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend } from 'recharts';
import { creditsToUSD, creditsToPKR, formatUSD, formatPKR } from '../services/creditLedger';

export function DashboardPage() {
  const { metrics, tasks, providers, virtualKeys, mediaJobs, socialPosts, auditLogs, monthlyReport } = useHubStore();

  const providerChartData = Object.entries(monthlyReport.spendByProvider).map(([name, value]) => ({
    name: name.charAt(0).toUpperCase() + name.slice(1),
    credits: value,
    usd: creditsToUSD(value),
  }));

  const deptChartData = Object.entries(monthlyReport.spendByDepartment).map(([name, value]) => ({
    name,
    credits: value,
  }));

  const weeklyData = [
    { day: 'Mon', requests: 45, credits: 23 },
    { day: 'Tue', requests: 62, credits: 38 },
    { day: 'Wed', requests: 38, credits: 19 },
    { day: 'Thu', requests: 71, credits: 42 },
    { day: 'Fri', requests: 55, credits: 31 },
    { day: 'Sat', requests: 22, credits: 12 },
    { day: 'Sun', requests: 18, credits: 9 },
  ];

  const COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#06b6d4'];

  const recentActivity = auditLogs.slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">Quantum AI Hub — January 2026 Overview</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="info">📊 Monthly Audit Ready</Badge>
          <Badge variant="success">🟢 All Systems Operational</Badge>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Credits Minted" value={metrics.totalCreditsMinted} subValue={`${formatUSD(metrics.totalCreditsMinted * 0.5)} / ${formatPKR(metrics.totalCreditsMinted * 0.5 * 280)}`} icon="💎" color="blue" />
        <StatCard label="Credits Consumed" value={metrics.totalCreditsUsed} subValue={`${((metrics.totalCreditsUsed / metrics.totalCreditsMinted) * 100).toFixed(0)}% utilization`} icon="⚡" color="purple" trend={{ value: '12% vs last month', positive: true }} />
        <StatCard label="Credits Reserved" value={metrics.totalCreditsReserved} subValue="Pending completion" icon="🔒" color="orange" />
        <StatCard label="Monthly Spend" value={formatUSD(metrics.monthlySpendUSD)} subValue={formatPKR(metrics.monthlySpendPKR)} icon="💰" color="green" />
      </div>

      {/* Second Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active Tasks" value={metrics.activeTasks} icon="📋" color="cyan" />
        <StatCard label="Active API Keys" value={metrics.activeKeys} icon="🔑" color="blue" />
        <StatCard label="Videos Generated" value={metrics.jobsCompleted} subValue={`${metrics.jobsFailed} failed`} icon="🎬" color="purple" />
        <StatCard label="Posts Published" value={metrics.postsPublished} subValue="FB & IG Reels" icon="📱" color="green" />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Spend by Provider */}
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-gray-900 mb-4">Spend by Provider (Credits)</h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={providerChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(value: number) => [`${value} QC ($${(value * 0.5).toFixed(2)})`, 'Credits']} />
              <Bar dataKey="credits" radius={[4, 4, 0, 0]}>
                {providerChartData.map((_, index) => (
                  <Cell key={index} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        {/* Weekly Activity */}
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-gray-900 mb-4">Weekly Activity</h3>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={weeklyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="day" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="requests" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} name="Requests" />
              <Line type="monotone" dataKey="credits" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 3 }} name="Credits" />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Task Overview */}
        <Card className="p-5 col-span-1 lg:col-span-2">
          <h3 className="text-sm font-semibold text-gray-900 mb-4">Active Tasks</h3>
          <Table headers={['Task', 'Model', 'Credits', 'Deliverables', 'Status']}>
            {tasks.filter(t => t.status === 'active').map(task => (
              <tr key={task.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <div className="font-medium text-gray-900 text-sm">{task.name}</div>
                  <div className="text-xs text-gray-500">{task.department}</div>
                </td>
                <td className="px-4 py-3">
                  <Badge variant="purple">{task.model}</Badge>
                </td>
                <td className="px-4 py-3 w-40">
                  <ProgressBar value={task.usedCredits} max={task.totalCredits} color={task.usedCredits / task.totalCredits > 0.8 ? 'red' : 'blue'} size="sm" />
                </td>
                <td className="px-4 py-3">
                  <span className="text-sm text-gray-700">{task.deliverablesUsed}/{task.deliverableCap}</span>
                </td>
                <td className="px-4 py-3">
                  <Badge variant={task.status === 'active' ? 'success' : task.status === 'exhausted' ? 'danger' : 'warning'}>
                    {task.status}
                  </Badge>
                </td>
              </tr>
            ))}
          </Table>
        </Card>

        {/* Provider Health */}
        <Card className="p-5">
          <h3 className="text-sm font-semibold text-gray-900 mb-4">Provider Health</h3>
          <div className="space-y-3">
            {providers.map(p => (
              <div key={p.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-gray-50">
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${p.status === 'active' ? 'bg-emerald-500' : p.status === 'expired' ? 'bg-red-500' : 'bg-amber-500'}`} />
                  <div>
                    <p className="text-sm font-medium text-gray-900">{p.label}</p>
                    <p className="text-xs text-gray-500">{p.authMethod === 'browser_session' ? '🌐 Browser Session' : p.authMethod === 'oauth' ? '🔐 OAuth' : '🔑 API Key'}</p>
                  </div>
                </div>
                <Badge variant={p.status === 'active' ? 'success' : 'danger'}>{p.status}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Recent Activity */}
      <Card className="p-5">
        <h3 className="text-sm font-semibold text-gray-900 mb-4">Recent Activity</h3>
        <div className="space-y-2">
          {recentActivity.map(log => (
            <div key={log.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-gray-50">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm ${
                log.httpStatus === 200 ? 'bg-emerald-100 text-emerald-700' :
                log.httpStatus === 202 ? 'bg-blue-100 text-blue-700' :
                log.httpStatus === 402 ? 'bg-red-100 text-red-700' :
                'bg-gray-100 text-gray-700'
              }`}>
                {log.action?.includes('video') ? '🎬' : log.action?.includes('chat') ? '💬' : log.action?.includes('key') ? '🔑' : '📱'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-900 truncate">
                  <span className="font-medium">{log.userName}</span> — {log.action} {log.model && `(${log.model})`}
                </p>
                <p className="text-xs text-gray-500">
                  {new Date(log.timestamp).toLocaleString()} • {log.httpStatus && `HTTP ${log.httpStatus}`} {log.creditsSpent && `• ${log.creditsSpent} QC spent`} {log.creditsReserved && `• ${log.creditsReserved} QC reserved`}
                </p>
              </div>
              {log.httpStatus && (
                <Badge variant={log.httpStatus < 300 ? 'success' : log.httpStatus === 402 ? 'danger' : 'warning'}>
                  {log.httpStatus}
                </Badge>
              )}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
