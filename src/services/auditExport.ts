// ============================================================
// Quantum AI Hub — Monthly Audit Export Service
// Generates PDF, CSV, and XLSX reports
// ============================================================

import type { MonthlyAuditReport, AuditLogEntry } from '../types';
import { creditsToUSD, creditsToPKR, formatUSD, formatPKR } from './creditLedger';

// --- CSV Export ---
export function generateCSVReport(report: MonthlyAuditReport, logs: AuditLogEntry[]): string {
  const lines: string[] = [];
  
  // Header
  lines.push('Quantum AI Hub — Monthly Tools Audit Report');
  lines.push(`Period: ${report.periodStart} to ${report.periodEnd}`);
  lines.push(`Generated: ${new Date().toISOString()}`);
  lines.push('');
  
  // Section 1: Spend by Provider
  lines.push('=== SPEND BY PROVIDER ===');
  lines.push('Provider,Credits,USD,PKR');
  Object.entries(report.spendByProvider).forEach(([provider, credits]) => {
    lines.push(`${provider},${credits},${creditsToUSD(credits).toFixed(2)},${creditsToPKR(credits)}`);
  });
  lines.push('');
  
  // Section 2: Spend by Department
  lines.push('=== SPEND BY DEPARTMENT ===');
  lines.push('Department,Credits,USD,PKR');
  Object.entries(report.spendByDepartment).forEach(([dept, credits]) => {
    lines.push(`${dept},${credits},${creditsToUSD(credits).toFixed(2)},${creditsToPKR(credits)}`);
  });
  lines.push('');
  
  // Section 3: Subscription Utilization
  lines.push('=== SUBSCRIPTION UTILIZATION ===');
  lines.push('Provider,Account,Monthly Cost (USD),Usage %,Recommendation');
  report.subscriptionUtilization.forEach(sub => {
    lines.push(`${sub.provider},${sub.accountLabel},${sub.monthlyCost},${sub.usagePercent}%,${sub.recommendation}`);
  });
  lines.push('');
  
  // Section 4: Cost per Deliverable
  lines.push('=== COST PER DELIVERABLE ===');
  lines.push('Type,Count,Total Credits,Avg Credits/Unit,Total USD,Avg USD/Unit');
  report.costPerDeliverable.forEach(d => {
    lines.push(`${d.deliverableType},${d.count},${d.totalCredits},${d.avgCreditsPerUnit.toFixed(2)},${d.totalCostUSD.toFixed(2)},${d.avgCostPerUnitUSD.toFixed(2)}`);
  });
  lines.push('');
  
  // Section 5: Error Analysis
  lines.push('=== ERROR & WASTE ANALYSIS ===');
  lines.push(`Total Failed Jobs,${report.errorAnalysis.totalFailed}`);
  lines.push(`Total Retried,${report.errorAnalysis.totalRetried}`);
  lines.push(`Quota Breach Attempts,${report.errorAnalysis.totalQuotaBreaches}`);
  lines.push(`Credits Refunded,${report.errorAnalysis.totalRefunded}`);
  lines.push(`Failure Rate,${report.errorAnalysis.failureRate}%`);
  lines.push('');
  
  // Section 6: Router Efficiency
  lines.push('=== ROUTER EFFICIENCY & SAVINGS ===');
  lines.push(`Total Router Savings (USD),$${report.routerSavings.totalSavingsUSD.toFixed(2)}`);
  lines.push(`Total Router Savings (PKR),₨${report.routerSavings.totalSavingsPKR.toLocaleString()}`);
  lines.push(`Subscription-First Hits,${report.routerSavings.subscriptionFirstHits}`);
  lines.push(`Free Tier Fallbacks,${report.routerSavings.freeTierFallbacks}`);
  lines.push(`Cache Hits,${report.routerSavings.cacheHits}`);
  lines.push(`Cached Tokens Saved,${report.routerSavings.cachedTokensSaved}`);
  lines.push(`Token Compression Saved,${report.routerSavings.tokenCompressionSaved}`);
  lines.push(`Failover Events,${report.routerSavings.failoverCount}`);
  lines.push(`Cooldown Events,${report.routerSavings.cooldownEvents}`);
  lines.push('');
  lines.push('Savings by Category');
  Object.entries(report.routerSavings.savingsByCategory).forEach(([cat, amount]) => {
    lines.push(`  ${cat},$${amount.toFixed(2)}`);
  });
  lines.push('');
  
  // Section 7: Full Audit Log
  lines.push('=== FULL AUDIT LOG ===');
  lines.push('Timestamp,User,Action,Provider,Model,Auth Method,Credits Reserved,Credits Spent,Latency (ms),HTTP Status');
  logs.forEach(log => {
    lines.push([
      log.timestamp,
      log.userName,
      log.action,
      log.provider || '',
      log.model || '',
      log.authMethod || '',
      log.creditsReserved || '',
      log.creditsSpent || '',
      log.latencyMs || '',
      log.httpStatus || '',
    ].join(','));
  });
  
  return lines.join('\n');
}

// --- PDF Export (HTML-to-PDF via browser print) ---
export function generatePDFReport(report: MonthlyAuditReport): string {
  // Returns HTML that can be printed to PDF
  const totalSpend = Object.values(report.spendByProvider).reduce((a, b) => a + b, 0);
  
  return `
<!DOCTYPE html>
<html>
<head>
  <title>Quantum AI Hub — Monthly Audit Report — ${report.month}</title>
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
  <p><strong>Period:</strong> ${report.periodStart} to ${report.periodEnd}</p>
  <p><strong>Organization:</strong> Quantum Horizons Pvt Ltd</p>
  <p><strong>Generated:</strong> ${new Date().toLocaleDateString()}</p>
  
  <div class="summary">
    <div class="summary-card">
      <h3>${formatUSD(creditsToUSD(totalSpend))}</h3>
      <p>Total Spend</p>
    </div>
    <div class="summary-card">
      <h3>${totalSpend} QC</h3>
      <p>Credits Consumed</p>
    </div>
    <div class="summary-card">
      <h3>${report.errorAnalysis.failureRate}%</h3>
      <p>Failure Rate</p>
    </div>
    <div class="summary-card">
      <h3>${report.errorAnalysis.totalRefunded} QC</h3>
      <p>Auto-Refunded</p>
    </div>
  </div>
  
  <h2>1. Spend by Provider</h2>
  <table>
    <tr><th>Provider</th><th>Credits</th><th>USD</th><th>PKR</th><th>% of Total</th></tr>
    ${Object.entries(report.spendByProvider).map(([p, c]) => `
    <tr>
      <td>${p}</td>
      <td>${c} QC</td>
      <td>${formatUSD(creditsToUSD(c))}</td>
      <td>${formatPKR(creditsToPKR(c))}</td>
      <td>${((c / totalSpend) * 100).toFixed(1)}%</td>
    </tr>`).join('')}
  </table>
  
  <h2>2. Subscription & Seat Utilization</h2>
  <table>
    <tr><th>Provider</th><th>Account</th><th>Monthly Cost</th><th>Utilization</th><th>Recommendation</th></tr>
    ${report.subscriptionUtilization.map(s => `
    <tr>
      <td>${s.provider}</td>
      <td>${s.accountLabel}</td>
      <td>${formatUSD(s.monthlyCost)}/mo</td>
      <td>${s.usagePercent}%</td>
      <td class="recommendation-${s.recommendation}">${s.recommendation.toUpperCase()}</td>
    </tr>`).join('')}
  </table>
  
  <h2>3. Cost per Deliverable</h2>
  <table>
    <tr><th>Type</th><th>Count</th><th>Total Credits</th><th>Avg/Unit</th><th>Total USD</th><th>Avg USD/Unit</th></tr>
    ${report.costPerDeliverable.map(d => `
    <tr>
      <td>${d.deliverableType}</td>
      <td>${d.count}</td>
      <td>${d.totalCredits} QC</td>
      <td>${d.avgCreditsPerUnit.toFixed(2)}</td>
      <td>${formatUSD(d.totalCostUSD)}</td>
      <td>${formatUSD(d.avgCostPerUnitUSD)}</td>
    </tr>`).join('')}
  </table>
  
  <h2>4. Error & Waste Analysis</h2>
  <table>
    <tr><th>Metric</th><th>Value</th></tr>
    <tr><td>Total Failed Jobs</td><td>${report.errorAnalysis.totalFailed}</td></tr>
    <tr><td>Retried (Idempotency)</td><td>${report.errorAnalysis.totalRetried}</td></tr>
    <tr><td>Quota Breach Attempts</td><td>${report.errorAnalysis.totalQuotaBreaches}</td></tr>
    <tr><td>Credits Refunded</td><td>${report.errorAnalysis.totalRefunded} QC</td></tr>
    <tr><td>Overall Failure Rate</td><td>${report.errorAnalysis.failureRate}%</td></tr>
  </table>
  
  <h2>5. Router Efficiency & Savings</h2>
  <div class="summary">
    <div class="summary-card">
      <h3>${formatUSD(report.routerSavings.totalSavingsUSD)}</h3>
      <p>Total Router Savings (USD)</p>
    </div>
    <div class="summary-card">
      <h3>${formatPKR(report.routerSavings.totalSavingsPKR)}</h3>
      <p>Total Router Savings (PKR)</p>
    </div>
    <div class="summary-card">
      <h3>${report.routerSavings.subscriptionFirstHits}</h3>
      <p>Subscription-First Hits</p>
    </div>
    <div class="summary-card">
      <h3>${report.routerSavings.cacheHits}</h3>
      <p>Response Cache Hits</p>
    </div>
  </div>
  <table>
    <tr><th>Savings Category</th><th>Amount (USD)</th></tr>
    ${Object.entries(report.routerSavings.savingsByCategory).map(([cat, amount]) => `
    <tr>
      <td>${cat}</td>
      <td>${formatUSD(amount)}</td>
    </tr>`).join('')}
    <tr style="font-weight:bold">
      <td>Total</td>
      <td>${formatUSD(report.routerSavings.totalSavingsUSD)}</td>
    </tr>
  </table>
  <p><strong>Failover Events:</strong> ${report.routerSavings.failoverCount} | <strong>Cooldown Events:</strong> ${report.routerSavings.cooldownEvents} | <strong>Cached Tokens Saved:</strong> ${report.routerSavings.cachedTokensSaved.toLocaleString()}</p>
  
  <h2>6. Security & Session Compliance</h2>
  <table>
    <tr><th>Timestamp</th><th>Type</th><th>User</th><th>Details</th><th>Severity</th></tr>
    ${report.securityLog.map(e => `
    <tr>
      <td>${new Date(e.timestamp).toLocaleString()}</td>
      <td>${e.type}</td>
      <td>${e.userName}</td>
      <td>${e.details}</td>
      <td>${e.severity}</td>
    </tr>`).join('')}
  </table>
  
  <div class="footer">
    <p><strong>Quantum AI Hub</strong> — Credit-Governed API Gateway</p>
    <p>Quantum Horizons Pvt Ltd — Confidential — Generated ${new Date().toISOString()}</p>
    <p>This report is immutable. Audit logs cannot be modified or deleted.</p>
  </div>
</body>
</html>`;
}

// --- Trigger PDF download in browser ---
export function downloadPDF(report: MonthlyAuditReport): void {
  const html = generatePDFReport(report);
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
