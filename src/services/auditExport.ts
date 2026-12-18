// ============================================================
// Quantum AI Hub — Monthly Audit Export Service
// Generates CSV and printable HTML reports
// ============================================================

import type { MonthlyAuditReport, AuditLogEntry } from '../types';
import { creditsToUSD, creditsToPKR, formatUSD, formatPKR } from './creditLedger';

function csvRow(...cells: (string | number)[]): string {
  return cells.map(cell => {
    const value = String(cell);
    return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  }).join(',');
}

// --- CSV Export ---
export function generateCSVReport(report: MonthlyAuditReport, logs: AuditLogEntry[]): string {
  const lines: string[] = [];
  
  // Header
  lines.push('Quantum AI Hub — Monthly Tools Audit Report');
  lines.push(csvRow(`Period: ${report.periodStart} to ${report.periodEnd}`));
  lines.push(csvRow(`Generated: ${new Date().toISOString()}`));
  lines.push('');
  
  // Section 1: Spend by Provider
  lines.push('=== SPEND BY PROVIDER ===');
  lines.push(csvRow('Provider', 'Credits', 'USD', 'PKR'));
  Object.entries(report.spendByProvider).forEach(([provider, credits]) => {
    lines.push(csvRow(provider, credits, creditsToUSD(credits).toFixed(2), creditsToPKR(credits)));
  });
  lines.push('');
  
  // Section 2: Spend by Department
  lines.push('=== SPEND BY DEPARTMENT ===');
  lines.push(csvRow('Department', 'Credits', 'USD', 'PKR'));
  Object.entries(report.spendByDepartment).forEach(([dept, credits]) => {
    lines.push(csvRow(dept, credits, creditsToUSD(credits).toFixed(2), creditsToPKR(credits)));
  });
  lines.push('');
  
  // Section 3: Subscription Utilization
  lines.push('=== SUBSCRIPTION UTILIZATION ===');
  lines.push(csvRow('Provider', 'Account', 'Monthly Cost (USD)', 'Usage %', 'Recommendation'));
  report.subscriptionUtilization.forEach(sub => {
    lines.push(csvRow(sub.provider, sub.accountLabel, sub.monthlyCost, `${sub.usagePercent}%`, sub.recommendation));
  });
  lines.push('');
  
  // Section 4: Cost per Deliverable
  lines.push('=== COST PER DELIVERABLE ===');
  lines.push(csvRow('Type', 'Count', 'Total Credits', 'Avg Credits/Unit', 'Total USD', 'Avg USD/Unit'));
  report.costPerDeliverable.forEach(d => {
    lines.push(csvRow(d.deliverableType, d.count, d.totalCredits, d.avgCreditsPerUnit.toFixed(2), d.totalCostUSD.toFixed(2), d.avgCostPerUnitUSD.toFixed(2)));
  });
  lines.push('');
  
  // Section 5: Error Analysis
  lines.push('=== ERROR & WASTE ANALYSIS ===');
  lines.push(csvRow('Total Failed Jobs', report.errorAnalysis.totalFailed));
  lines.push(csvRow('Total Retried', report.errorAnalysis.totalRetried));
  lines.push(csvRow('Quota Breach Attempts', report.errorAnalysis.totalQuotaBreaches));
  lines.push(csvRow('Credits Refunded', report.errorAnalysis.totalRefunded));
  lines.push(csvRow('Failure Rate', `${report.errorAnalysis.failureRate}%`));
  lines.push('');
  
  // Section 6: Router Efficiency
  lines.push('=== ROUTER EFFICIENCY & SAVINGS ===');
  lines.push(csvRow('Total Router Savings (USD)', report.routerSavings.totalSavingsUSD.toFixed(2)));
  lines.push(csvRow('Total Router Savings (PKR)', report.routerSavings.totalSavingsPKR));
  lines.push(csvRow('Subscription-First Hits', report.routerSavings.subscriptionFirstHits));
  lines.push(csvRow('Free Tier Fallbacks', report.routerSavings.freeTierFallbacks));
  lines.push(csvRow('Cache Hits', report.routerSavings.cacheHits));
  lines.push(csvRow('Cached Tokens Saved', report.routerSavings.cachedTokensSaved));
  lines.push(csvRow('Token Compression Saved', report.routerSavings.tokenCompressionSaved));
  lines.push(csvRow('Failover Events', report.routerSavings.failoverCount));
  lines.push(csvRow('Cooldown Events', report.routerSavings.cooldownEvents));
  lines.push('');
  lines.push('Savings by Category');
  Object.entries(report.routerSavings.savingsByCategory).forEach(([cat, amount]) => {
    lines.push(csvRow(cat, amount.toFixed(2)));
  });
  lines.push('');
  
  // Section 7: Full Audit Log
  lines.push('=== FULL AUDIT LOG ===');
  lines.push(csvRow('Timestamp', 'User', 'Action', 'Provider', 'Model', 'Auth Method', 'Credits Reserved', 'Credits Spent', 'Latency (ms)', 'HTTP Status'));
  logs.forEach(log => {
    lines.push(csvRow(
      log.timestamp,
      log.userName,
      log.action,
      log.provider || '',
      log.model || '',
      log.authMethod || '',
      log.creditsReserved ?? '',
      log.creditsSpent ?? '',
      log.latencyMs ?? '',
      log.httpStatus ?? '',
    ));
  });
  
  return lines.join('\n');
}

function escapeHtml(value: string | number): string {
  return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// --- Printable HTML export ---
export function generatePrintableHTML(report: MonthlyAuditReport): string {
  // Returns HTML that can be printed to PDF
  const totalSpend = Object.values(report.spendByProvider).reduce((a, b) => a + b, 0);
  
  return `
<!DOCTYPE html>
<html>
<head>
  <title>Quantum AI Hub — Monthly Audit Report — ${escapeHtml(report.month)}</title>
  <style>
    body { font-family: 'Inter', sans-serif; margin: 40px; color: #1f2937; }
    h1 { color: #1e40af; border-bottom: 2px solid #3b82f6; padding-bottom: 10px; }
    h2 { color: #374151; margin-top: 30px; }
    table { width: 100%; border-collapse: collapse; margin: 15px 0; }
    th, td { border: 1px solid #e5e7eb; padding: 8px 12px; text-align: left; font-size: 12px; }
    th { background: #f3f4f6; font-weight: 600; }
    .summary { display: flex; gap: 20px; margin: 20px 0; }
    .summary-card { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 15px; flex: 1; text-align: center; }
    .summary-card h3 { font-size: 24px; margin: 0; color: #1e40af; }
    .summary-card p { font-size: 11px; color: #6b7280; margin: 5px 0 0; }
    .recommendation-keep { color: #059669; }
    .recommendation-downgrade { color: #d97706; }
    .recommendation-cancel { color: #dc2626; }
    .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 10px; color: #9ca3af; }
  </style>
</head>
<body>
  <h1>🔮 Quantum AI Hub — Monthly Tools Audit</h1>
  <p><strong>Period:</strong> ${escapeHtml(report.periodStart)} to ${escapeHtml(report.periodEnd)}</p>
  <p><strong>Organization:</strong> Quantum Horizons Pvt Ltd</p>
  <p><strong>Generated:</strong> ${escapeHtml(new Date().toLocaleDateString())}</p>
  
  <div class="summary">
    <div class="summary-card">
      <h3>${escapeHtml(formatUSD(creditsToUSD(totalSpend)))}</h3>
      <p>Total Spend</p>
    </div>
    <div class="summary-card">
      <h3>${escapeHtml(totalSpend)} QC</h3>
      <p>Credits Consumed</p>
    </div>
    <div class="summary-card">
      <h3>${escapeHtml(report.errorAnalysis.failureRate)}%</h3>
      <p>Failure Rate</p>
    </div>
    <div class="summary-card">
      <h3>${escapeHtml(report.errorAnalysis.totalRefunded)} QC</h3>
      <p>Auto-Refunded</p>
    </div>
  </div>
  
  <h2>1. Spend by Provider</h2>
  <table>
    <tr><th>Provider</th><th>Credits</th><th>USD</th><th>PKR</th><th>% of Total</th></tr>
    ${Object.entries(report.spendByProvider).map(([p, c]) => `
    <tr>
      <td>${escapeHtml(p)}</td>
      <td>${escapeHtml(c)} QC</td>
      <td>${escapeHtml(formatUSD(creditsToUSD(c)))}</td>
      <td>${escapeHtml(formatPKR(creditsToPKR(c)))}</td>
      <td>${escapeHtml(totalSpend === 0 ? '0' : ((c / totalSpend) * 100).toFixed(1))}%</td>
    </tr>`).join('')}
  </table>
  
  <h2>2. Subscription & Seat Utilization</h2>
  <table>
    <tr><th>Provider</th><th>Account</th><th>Monthly Cost</th><th>Utilization</th><th>Recommendation</th></tr>
    ${report.subscriptionUtilization.map(s => `
    <tr>
      <td>${escapeHtml(s.provider)}</td>
      <td>${escapeHtml(s.accountLabel)}</td>
      <td>${escapeHtml(formatUSD(s.monthlyCost))}/mo</td>
      <td>${escapeHtml(s.usagePercent)}%</td>
      <td class="recommendation-${escapeHtml(s.recommendation)}">${escapeHtml(s.recommendation.toUpperCase())}</td>
    </tr>`).join('')}
  </table>
  
  <h2>3. Cost per Deliverable</h2>
  <table>
    <tr><th>Type</th><th>Count</th><th>Total Credits</th><th>Avg/Unit</th><th>Total USD</th><th>Avg USD/Unit</th></tr>
    ${report.costPerDeliverable.map(d => `
    <tr>
      <td>${escapeHtml(d.deliverableType)}</td>
      <td>${escapeHtml(d.count)}</td>
      <td>${escapeHtml(d.totalCredits)} QC</td>
      <td>${escapeHtml(d.avgCreditsPerUnit.toFixed(2))}</td>
      <td>${escapeHtml(formatUSD(d.totalCostUSD))}</td>
      <td>${escapeHtml(formatUSD(d.avgCostPerUnitUSD))}</td>
    </tr>`).join('')}
  </table>
  
  <h2>4. Error & Waste Analysis</h2>
  <table>
    <tr><th>Metric</th><th>Value</th></tr>
    <tr><td>Total Failed Jobs</td><td>${escapeHtml(report.errorAnalysis.totalFailed)}</td></tr>
    <tr><td>Retried (Idempotency)</td><td>${escapeHtml(report.errorAnalysis.totalRetried)}</td></tr>
    <tr><td>Quota Breach Attempts</td><td>${escapeHtml(report.errorAnalysis.totalQuotaBreaches)}</td></tr>
    <tr><td>Credits Refunded</td><td>${escapeHtml(report.errorAnalysis.totalRefunded)} QC</td></tr>
    <tr><td>Overall Failure Rate</td><td>${escapeHtml(report.errorAnalysis.failureRate)}%</td></tr>
  </table>
  
  <h2>5. Router Efficiency & Savings</h2>
  <div class="summary">
    <div class="summary-card">
      <h3>${escapeHtml(formatUSD(report.routerSavings.totalSavingsUSD))}</h3>
      <p>Total Router Savings (USD)</p>
    </div>
    <div class="summary-card">
      <h3>${escapeHtml(formatPKR(report.routerSavings.totalSavingsPKR))}</h3>
      <p>Total Router Savings (PKR)</p>
    </div>
    <div class="summary-card">
      <h3>${escapeHtml(report.routerSavings.subscriptionFirstHits)}</h3>
      <p>Subscription-First Hits</p>
    </div>
    <div class="summary-card">
      <h3>${escapeHtml(report.routerSavings.cacheHits)}</h3>
      <p>Response Cache Hits</p>
    </div>
  </div>
  <table>
    <tr><th>Savings Category</th><th>Amount (USD)</th></tr>
    ${Object.entries(report.routerSavings.savingsByCategory).map(([cat, amount]) => `
    <tr>
      <td>${escapeHtml(cat)}</td>
      <td>${escapeHtml(formatUSD(amount))}</td>
    </tr>`).join('')}
    <tr style="font-weight:bold">
      <td>Total</td>
      <td>${escapeHtml(formatUSD(report.routerSavings.totalSavingsUSD))}</td>
    </tr>
  </table>
  <p><strong>Failover Events:</strong> ${escapeHtml(report.routerSavings.failoverCount)} | <strong>Cooldown Events:</strong> ${escapeHtml(report.routerSavings.cooldownEvents)} | <strong>Cached Tokens Saved:</strong> ${escapeHtml(report.routerSavings.cachedTokensSaved.toLocaleString())}</p>
  
  <h2>6. Security & Session Compliance</h2>
  <table>
    <tr><th>Timestamp</th><th>Type</th><th>User</th><th>Details</th><th>Severity</th></tr>
    ${report.securityLog.map(e => `
    <tr>
      <td>${escapeHtml(new Date(e.timestamp).toLocaleString())}</td>
      <td>${escapeHtml(e.type)}</td>
      <td>${escapeHtml(e.userName)}</td>
      <td>${escapeHtml(e.details)}</td>
      <td>${escapeHtml(e.severity)}</td>
    </tr>`).join('')}
  </table>
  
  <div class="footer">
    <p><strong>Quantum AI Hub</strong> — Credit-Governed API Gateway</p>
    <p>Quantum Horizons Pvt Ltd — Confidential — Generated ${escapeHtml(new Date().toISOString())}</p>
    <p>To make a PDF for submission, use your browser’s Print menu and choose Save as PDF.</p>
    <p>This report is immutable. Audit logs cannot be modified or deleted.</p>
  </div>
</body>
</html>`;
}

// --- Download printable HTML in browser ---
export function downloadPrintableHTML(report: MonthlyAuditReport): void {
  const html = generatePrintableHTML(report);
  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Quantum_AI_Hub_Audit_${report.month.replace(' ', '_')}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

// --- Trigger CSV download ---
export function downloadCSV(report: MonthlyAuditReport, logs: AuditLogEntry[]): void {
  const csv = generateCSVReport(report, logs);
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Quantum_AI_Hub_Audit_${report.month.replace(' ', '_')}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
