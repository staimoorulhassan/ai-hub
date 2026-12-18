import React, { useState } from 'react';
import { useHubStore } from '../store';
import { Card, Badge, Button, Tabs, Table, ProgressBar } from '../components/ui';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area } from 'recharts';
import { formatUSD, formatPKR, creditsToUSD } from '../services/creditLedger';
import { downloadPrintableHTML, downloadCSV } from '../services/auditExport';

export function AuditPage() {
  const { auditLogs, monthlyReport, tasks, providers, virtualKeys, metrics } = useHubStore();
  const [activeTab, setActiveTab] = useState('overview');
  const [exportFormat, setExportFormat] = useState<'html' | 'csv' | 'xlsx'>('html');

  const COLORS = ['#3b82f6', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#06b6d4'];

  const spendByProviderData = Object.entries(monthlyReport.spendByProvider).map(([name, value]) => ({
    name: name.charAt(0).toUpperCase() + name.slice(1),
    credits: value,
    usd: creditsToUSD(value),
  }));

  const spendByDeptData = Object.entries(monthlyReport.spendByDepartment).map(([name, value]) => ({
    name,
    credits: value,
  }));

  const dailySpendData = [
    { date: 'Jan 1', credits: 12 }, { date: 'Jan 5', credits: 28 },
    { date: 'Jan 8', credits: 35 }, { date: 'Jan 10', credits: 48 },
    { date: 'Jan 12', credits: 52 }, { date: 'Jan 13', credits: 41 },
    { date: 'Jan 14', credits: 38 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Monthly Tools Audit</h1>
          <p className="text-sm text-gray-500 mt-1">Comprehensive governance report for Quantum Horizons Pvt Ltd leadership</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="info">📅 January 2026</Badge>
          <div className="flex gap-1 bg-gray-100 rounded-lg p-0.5">
            {(['html', 'csv', 'xlsx'] as const).map(fmt => (
              <button
                key={fmt}
                onClick={() => setExportFormat(fmt)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${exportFormat === fmt ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500'}`}
              >
                {fmt === 'html' ? 'Printable HTML' : fmt.toUpperCase()}
              </button>
            ))}
          </div>
          <Button onClick={() => {
            if (exportFormat === 'html') {
              downloadPrintableHTML(monthlyReport);
            } else if (exportFormat === 'csv') {
              downloadCSV(monthlyReport, auditLogs);
            } else {
              downloadCSV(monthlyReport, auditLogs); // XLSX falls back to CSV in browser
            }
          }}>
            {exportFormat === 'html' ? '📥 Download Printable HTML' : '📥 Export Report'}
          </Button>
        </div>
      </div>

      {exportFormat === 'html' && (
        <p className="text-sm text-gray-500">For PDF submission, open the HTML file and choose Print → Save as PDF.</p>
      )}

      <Tabs
        tabs={[
          { id: 'overview', label: '📊 Overview' },
          { id: 'router', label: '🔀 Router Efficiency' },
          { id: 'spend', label: '💰 Spend Analysis' },
          { id: 'subscriptions', label: '📋 Subscriptions' },
          { id: 'deliverables', label: '🎯 Cost/Deliverable' },
          { id: 'errors', label: '⚠️ Errors & Waste' },
          { id: 'security', label: '🔒 Security' },
          { id: 'logs', label: '📜 Full Logs' },
        ]}
        active={activeTab}
        onChange={setActiveTab}
      />

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="p-4">
              <p className="text-xs text-gray-500">Total Spend</p>
              <p className="text-xl font-bold text-gray-900">{formatUSD(metrics.monthlySpendUSD)}</p>
              <p className="text-xs text-gray-400">{formatPKR(metrics.monthlySpendPKR)}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-gray-500">Credits Consumed</p>
              <p className="text-xl font-bold text-gray-900">{metrics.totalCreditsUsed} QC</p>
              <p className="text-xs text-gray-400">of {metrics.totalCreditsMinted} minted</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-gray-500">Failure Rate</p>
              <p className="text-xl font-bold text-emerald-600">{monthlyReport.errorAnalysis.failureRate}%</p>
              <p className="text-xs text-gray-400">{monthlyReport.errorAnalysis.totalFailed} failures</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-gray-500">Refunded Credits</p>
              <p className="text-xl font-bold text-amber-600">{monthlyReport.errorAnalysis.totalRefunded} QC</p>
              <p className="text-xs text-gray-400">Auto-refunded on failure</p>
            </Card>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">Daily Credit Consumption</h3>
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={dailySpendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="credits" stroke="#8b5cf6" fill="#8b5cf620" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </Card>

            <Card className="p-5">
              <h3 className="text-sm font-semibold text-gray-900 mb-4">Spend Distribution</h3>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={spendByProviderData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={80}
                    dataKey="credits"
                    nameKey="name"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {spendByProviderData.map((_, index) => (
                      <Cell key={index} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => [`${value} QC (${formatUSD(value * 0.5)})`, 'Credits']} />
                </PieChart>
              </ResponsiveContainer>
            </Card>
          </div>

          {/* Department Breakdown */}
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Department Spend Breakdown</h3>
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={spendByDeptData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value: number) => [`${value} QC (${formatUSD(value * 0.5)})`, 'Credits']} />
                <Bar dataKey="credits" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>
      )}

      {/* Router Efficiency Tab */}
      {activeTab === 'router' && (
        <div className="space-y-6">
          {/* Router Savings Summary */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="p-4 text-center bg-gradient-to-br from-emerald-50 to-emerald-100">
              <p className="text-2xl font-bold text-emerald-700">{formatUSD(monthlyReport.routerSavings.totalSavingsUSD)}</p>
              <p className="text-xs text-emerald-600 mt-1">Total Router Savings</p>
              <p className="text-xs text-emerald-500">{formatPKR(monthlyReport.routerSavings.totalSavingsPKR)}</p>
            </Card>
            <Card className="p-4 text-center">
              <p className="text-2xl font-bold text-blue-600">{monthlyReport.routerSavings.subscriptionFirstHits}</p>
              <p className="text-xs text-gray-500 mt-1">Subscription-First Hits</p>
              <p className="text-xs text-gray-400">Used OAuth subs instead of API</p>
            </Card>
            <Card className="p-4 text-center">
              <p className="text-2xl font-bold text-violet-600">{monthlyReport.routerSavings.cacheHits}</p>
              <p className="text-xs text-gray-500 mt-1">Cache Hits</p>
              <p className="text-xs text-gray-400">{(monthlyReport.routerSavings.cachedTokensSaved / 1000).toFixed(0)}K tokens saved</p>
            </Card>
            <Card className="p-4 text-center">
              <p className="text-2xl font-bold text-amber-600">{monthlyReport.routerSavings.failoverCount}</p>
              <p className="text-xs text-gray-500 mt-1">Failover Events</p>
              <p className="text-xs text-gray-400">{monthlyReport.routerSavings.cooldownEvents} cooldowns</p>
            </Card>
          </div>

          {/* Savings Breakdown */}
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Savings by Category</h3>
            <div className="space-y-3">
              {Object.entries(monthlyReport.routerSavings.savingsByCategory).map(([category, amount]) => {
                const total = monthlyReport.routerSavings.totalSavingsUSD;
                const pct = (amount / total * 100).toFixed(1);
                const labels: Record<string, string> = {
                  'subscription-first': '🟢 Subscription-First Routing',
                  'response-caching': '🔵 Response Caching',
                  'free-tier-fallback': '🟡 Free Tier Fallbacks',
                  'token-compression': '🟣 Token Compression',
                };
                return (
                  <div key={category} className="flex items-center gap-4">
                    <div className="w-48 text-sm text-gray-700">{labels[category] || category}</div>
                    <div className="flex-1">
                      <div className="w-full bg-gray-100 rounded-full h-2.5">
                        <div className="bg-blue-500 h-2.5 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <div className="w-24 text-right">
                      <span className="text-sm font-medium text-gray-900">{formatUSD(amount)}</span>
                      <span className="text-xs text-gray-500 ml-1">({pct}%)</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Failover & Cooldown Log */}
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Failover & Cooldown Events</h3>
            <Table headers={['Timestamp', 'Provider', 'From Tier', 'To Tier', 'Reason', 'Duration']}>
              <tr className="hover:bg-gray-50">
                <td className="px-4 py-2.5 text-xs text-gray-500">2026-01-14 11:23</td>
                <td className="px-4 py-2.5 text-xs font-medium">Anthropic</td>
                <td className="px-4 py-2.5"><Badge variant="success">oauth-sub</Badge></td>
                <td className="px-4 py-2.5"><Badge variant="warning">byok-api</Badge></td>
                <td className="px-4 py-2.5 text-xs text-gray-600">OAuth session expired</td>
                <td className="px-4 py-2.5 text-xs text-gray-500">4 min</td>
              </tr>
              <tr className="hover:bg-gray-50">
                <td className="px-4 py-2.5 text-xs text-gray-500">2026-01-13 22:15</td>
                <td className="px-4 py-2.5 text-xs font-medium">OpenAI</td>
                <td className="px-4 py-2.5"><Badge variant="default">free</Badge></td>
                <td className="px-4 py-2.5"><Badge variant="warning">byok-api</Badge></td>
                <td className="px-4 py-2.5 text-xs text-gray-600">Free tier rate limit</td>
                <td className="px-4 py-2.5 text-xs text-gray-500">12 min</td>
              </tr>
              <tr className="hover:bg-gray-50">
                <td className="px-4 py-2.5 text-xs text-gray-500">2026-01-12 09:45</td>
                <td className="px-4 py-2.5 text-xs font-medium">OpenAI</td>
                <td className="px-4 py-2.5"><Badge variant="success">oauth-sub</Badge></td>
                <td className="px-4 py-2.5"><Badge variant="default">free</Badge></td>
                <td className="px-4 py-2.5 text-xs text-gray-600">Subscription cooldown</td>
                <td className="px-4 py-2.5 text-xs text-gray-500">1 min</td>
              </tr>
            </Table>
          </Card>

          {/* Subscription Flags */}
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">Subscription Renewal Flags</h3>
            <div className="space-y-2">
              {monthlyReport.subscriptionUtilization.filter(s => s.usagePercent < 15).map((sub, i) => (
                <div key={i} className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-red-900">{sub.accountLabel} — {sub.usagePercent}% utilized</p>
                    <p className="text-xs text-red-600">Below 15% threshold. Consider cancellation or downgrade.</p>
                  </div>
                  <Badge variant="danger">{sub.recommendation.toUpperCase()}</Badge>
                </div>
              ))}
              {monthlyReport.subscriptionUtilization.filter(s => s.usagePercent >= 15).map((sub, i) => (
                <div key={i} className="flex items-center justify-between p-3 bg-emerald-50 rounded-lg">
                  <div>
                    <p className="text-sm font-medium text-emerald-900">{sub.accountLabel} — {sub.usagePercent}% utilized</p>
                    <p className="text-xs text-emerald-600">Healthy utilization. Router is leveraging this subscription effectively.</p>
                  </div>
                  <Badge variant="success">KEEP</Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Spend Analysis Tab */}
      {activeTab === 'spend' && (
        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Spend by Provider</h3>
            <Table headers={['Provider', 'Credits Used', 'USD Cost', 'PKR Cost', '% of Total']}>
              {Object.entries(monthlyReport.spendByProvider).map(([provider, credits]) => {
                const totalCredits = Object.values(monthlyReport.spendByProvider).reduce((a, b) => a + b, 0);
                const pct = (credits / totalCredits * 100).toFixed(1);
                return (
                  <tr key={provider} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900 capitalize">{provider}</td>
                    <td className="px-4 py-3">{credits} QC</td>
                    <td className="px-4 py-3">{formatUSD(creditsToUSD(credits))}</td>
                    <td className="px-4 py-3">{formatPKR(Math.round(creditsToUSD(credits) * 280))}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <ProgressBar value={credits} max={totalCredits} size="sm" showLabel={false} color="blue" />
                        <span className="text-xs text-gray-500">{pct}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </Table>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Spend by Model</h3>
            <Table headers={['Model', 'Provider', 'Credits Used', 'USD Cost']}>
              {Object.entries(monthlyReport.spendByModel).map(([model, credits]) => {
                const provider = model.includes('claude') ? 'Anthropic' : model.includes('gpt') || model.includes('o1') ? 'OpenAI' : model.includes('qwen') ? 'Qwen' : 'Seedance';
                return (
                  <tr key={model} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-mono text-sm text-gray-900">{model}</td>
                    <td className="px-4 py-3"><Badge variant="default">{provider}</Badge></td>
                    <td className="px-4 py-3">{credits} QC</td>
                    <td className="px-4 py-3">{formatUSD(creditsToUSD(credits))}</td>
                  </tr>
                );
              })}
            </Table>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Spend by Task</h3>
            <Table headers={['Task', 'Department', 'Credits', 'USD', 'Status']}>
              {Object.entries(monthlyReport.spendByTask).map(([taskName, credits]) => {
                const task = tasks.find(t => t.name.includes(taskName.substring(0, 10)));
                return (
                  <tr key={taskName} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900 text-sm">{taskName}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{task?.department || '-'}</td>
                    <td className="px-4 py-3">{credits} QC</td>
                    <td className="px-4 py-3">{formatUSD(creditsToUSD(credits))}</td>
                    <td className="px-4 py-3"><Badge variant={task?.status === 'active' ? 'success' : 'danger'}>{task?.status || '-'}</Badge></td>
                  </tr>
                );
              })}
            </Table>
          </Card>
        </div>
      )}

      {/* Subscriptions Tab */}
      {activeTab === 'subscriptions' && (
        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-2">Subscription & Seat Utilization Audit</h3>
            <p className="text-xs text-gray-500 mb-4">Flag underutilized accounts with renewal/cancellation recommendations</p>
            <Table headers={['Provider', 'Account', 'Monthly Cost', 'Utilization', 'Recommendation']}>
              {monthlyReport.subscriptionUtilization.map((sub, i) => (
                <tr key={i} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900 capitalize">{sub.provider}</td>
                  <td className="px-4 py-3 text-sm text-gray-700">{sub.accountLabel}</td>
                  <td className="px-4 py-3">{formatUSD(sub.monthlyCost)}/mo</td>
                  <td className="px-4 py-3 w-48">
                    <div className="flex items-center gap-2">
                      <ProgressBar
                        value={sub.usagePercent}
                        max={100}
                        color={sub.usagePercent < 15 ? 'red' : sub.usagePercent < 50 ? 'orange' : 'green'}
                        size="sm"
                        showLabel={false}
                      />
                      <span className="text-xs font-medium text-gray-700">{sub.usagePercent}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={sub.recommendation === 'keep' ? 'success' : sub.recommendation === 'downgrade' ? 'warning' : 'danger'}>
                      {sub.recommendation === 'keep' ? '✅ Keep' : sub.recommendation === 'downgrade' ? '⚠️ Downgrade' : '❌ Cancel'}
                    </Badge>
                    {sub.usagePercent < 15 && (
                      <p className="text-xs text-red-600 mt-1">Below 15% threshold</p>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          </Card>

          <Card className="p-5 bg-amber-50 border-amber-200">
            <h4 className="text-sm font-semibold text-amber-900 mb-2">💡 Recommendations</h4>
            <ul className="text-xs text-amber-800 space-y-1">
              <li>• <strong>Seedance 2.5</strong> at 12% utilization — Consider downgrading to pay-per-use plan or consolidating video tasks into monthly batches.</li>
              <li>• <strong>ChatGPT Team</strong> at 45% — Monitor for next month; consider reducing seats if usage doesn't increase.</li>
              <li>• <strong>Qwen DashScope</strong> at 95% — Consider upgrading plan or adding credit buffer to avoid interruptions.</li>
            </ul>
          </Card>
        </div>
      )}

      {/* Cost per Deliverable Tab */}
      {activeTab === 'deliverables' && (
        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Cost-Per-Deliverable Analytics</h3>
            <Table headers={['Deliverable Type', 'Count', 'Total Credits', 'Avg Credits/Unit', 'Total Cost (USD)', 'Avg Cost/Unit']}>
              {monthlyReport.costPerDeliverable.map((d, i) => (
                <tr key={i} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{d.deliverableType}</td>
                  <td className="px-4 py-3">{d.count}</td>
                  <td className="px-4 py-3">{d.totalCredits} QC</td>
                  <td className="px-4 py-3">{d.avgCreditsPerUnit.toFixed(2)} QC</td>
                  <td className="px-4 py-3">{formatUSD(d.totalCostUSD)}</td>
                  <td className="px-4 py-3">{formatUSD(d.avgCostPerUnitUSD)}</td>
                </tr>
              ))}
            </Table>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">ROI Analysis</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-emerald-50 rounded-lg p-4 text-center">
                <p className="text-2xl font-bold text-emerald-700">{formatUSD(24.00)}</p>
                <p className="text-xs text-emerald-600 mt-1">Cost per Published Reel</p>
                <p className="text-xs text-emerald-500">(Seedance 2.5 + Caption Gen)</p>
              </div>
              <div className="bg-blue-50 rounded-lg p-4 text-center">
                <p className="text-2xl font-bold text-blue-700">{formatUSD(0.43)}</p>
                <p className="text-xs text-blue-600 mt-1">Cost per Chat Response</p>
                <p className="text-xs text-blue-500">(Avg across all LLM models)</p>
              </div>
              <div className="bg-violet-50 rounded-lg p-4 text-center">
                <p className="text-2xl font-bold text-violet-700">{formatUSD(187.50)}</p>
                <p className="text-xs text-violet-600 mt-1">Total Monthly AI Spend</p>
                <p className="text-xs text-violet-500">({formatPKR(52500)} PKR)</p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Errors & Waste Tab */}
      {activeTab === 'errors' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Card className="p-4 text-center">
              <p className="text-2xl font-bold text-red-600">{monthlyReport.errorAnalysis.totalFailed}</p>
              <p className="text-xs text-gray-500">Failed Jobs</p>
            </Card>
            <Card className="p-4 text-center">
              <p className="text-2xl font-bold text-amber-600">{monthlyReport.errorAnalysis.totalRetried}</p>
              <p className="text-xs text-gray-500">Retried (Idempotency)</p>
            </Card>
            <Card className="p-4 text-center">
              <p className="text-2xl font-bold text-orange-600">{monthlyReport.errorAnalysis.totalQuotaBreaches}</p>
              <p className="text-xs text-gray-500">Quota Breach Attempts</p>
            </Card>
            <Card className="p-4 text-center">
              <p className="text-2xl font-bold text-emerald-600">{monthlyReport.errorAnalysis.totalRefunded} QC</p>
              <p className="text-xs text-gray-500">Auto-Refunded</p>
            </Card>
          </div>

          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Waste Analysis</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-red-900">Failed Video Generations</p>
                  <p className="text-xs text-red-600">Upstream timeouts and processing errors</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-red-700">3 jobs</p>
                  <p className="text-xs text-red-500">{formatUSD(18.00)} wasted → refunded</p>
                </div>
              </div>
              <div className="flex items-center justify-between p-3 bg-amber-50 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-amber-900">Quota Breach Attempts</p>
                  <p className="text-xs text-amber-600">Requests blocked by credit/deliverable limits</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-amber-700">1 attempt</p>
                  <p className="text-xs text-amber-500">System working correctly</p>
                </div>
              </div>
              <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                <div>
                  <p className="text-sm font-medium text-blue-900">Idempotency Key Replays</p>
                  <p className="text-xs text-blue-600">Duplicate requests caught by idempotency</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-blue-700">2 replays</p>
                  <p className="text-xs text-blue-500">No double charges</p>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Security Tab */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">Security & Session Compliance Log</h3>
            <Table headers={['Timestamp', 'Type', 'User', 'Details', 'Severity']}>
              {monthlyReport.securityLog.map(event => (
                <tr key={event.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-xs text-gray-500">{new Date(event.timestamp).toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <Badge variant={
                      event.type === 'login' ? 'success' :
                      event.type === 'token_refresh' ? 'info' :
                      event.type === 'key_revoked' ? 'warning' :
                      event.type === 'anomaly' ? 'danger' : 'warning'
                    }>
                      {event.type.replace('_', ' ')}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-900">{event.userName}</td>
                  <td className="px-4 py-3 text-xs text-gray-600">{event.details}</td>
                  <td className="px-4 py-3">
                    <Badge variant={event.severity === 'info' ? 'default' : event.severity === 'warning' ? 'warning' : 'danger'}>
                      {event.severity}
                    </Badge>
                  </td>
                </tr>
              ))}
            </Table>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-semibold text-gray-900 mb-3">🔒 Security Summary</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-3 bg-emerald-50 rounded-lg">
                <p className="text-xl font-bold text-emerald-700">0</p>
                <p className="text-xs text-emerald-600">Unauthorized Access</p>
              </div>
              <div className="text-center p-3 bg-blue-50 rounded-lg">
                <p className="text-xl font-bold text-blue-700">12</p>
                <p className="text-xs text-blue-600">Token Refreshes</p>
              </div>
              <div className="text-center p-3 bg-amber-50 rounded-lg">
                <p className="text-xl font-bold text-amber-700">1</p>
                <p className="text-xs text-amber-600">Anomalies Detected</p>
              </div>
              <div className="text-center p-3 bg-violet-50 rounded-lg">
                <p className="text-xl font-bold text-violet-700">2</p>
                <p className="text-xs text-violet-600">Keys Revoked</p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Full Logs Tab */}
      {activeTab === 'logs' && (
        <Card>
          <div className="p-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gray-900">Immutable Audit Log</h3>
            <Badge variant="default">{auditLogs.length} entries</Badge>
          </div>
          <Table headers={['Timestamp', 'User', 'Action', 'Provider/Model', 'Auth', 'Credits', 'Latency', 'Status']}>
            {auditLogs.map(log => (
              <tr key={log.id} className="hover:bg-gray-50">
                <td className="px-4 py-2.5 text-xs text-gray-500">{new Date(log.timestamp).toLocaleString()}</td>
                <td className="px-4 py-2.5 text-xs font-medium text-gray-900">{log.userName}</td>
                <td className="px-4 py-2.5 text-xs text-gray-700">{log.action}</td>
                <td className="px-4 py-2.5">
                  {log.model && <span className="text-xs font-mono text-gray-600">{log.model}</span>}
                </td>
                <td className="px-4 py-2.5">
                  {log.authMethod && <Badge variant="default">{log.authMethod}</Badge>}
                </td>
                <td className="px-4 py-2.5 text-xs text-gray-700">
                  {log.creditsSpent ? `-${log.creditsSpent}` : log.creditsReserved ? `~${log.creditsReserved}` : '-'}
                </td>
                <td className="px-4 py-2.5 text-xs text-gray-500">{log.latencyMs ? `${(log.latencyMs / 1000).toFixed(1)}s` : '-'}</td>
                <td className="px-4 py-2.5">
                  {log.httpStatus && (
                    <Badge variant={log.httpStatus < 300 ? 'success' : log.httpStatus === 402 ? 'danger' : 'warning'}>
                      {log.httpStatus}
                    </Badge>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
    </div>
  );
}
