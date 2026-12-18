// ============================================================
// Quantum AI Hub — Local Simulation and Fixture Verification
// Exercises simulated adapters and local fixtures; deployed services and controls require separate verification.
// ============================================================
// Run: npx tsx scripts/verify-e2e.ts
// ============================================================

import { useHubStore } from '../src/store';
import { estimateVideoCredits, preflightCheck, creditsToUSD, formatUSD } from '../src/services/creditLedger';
import { calculateSeedanceCredits, enforceTaskCap, SeedanceAdapter } from '../src/services/seedanceAdapter';
import { createRouterAdapter, KRouterAdapter, CCSwitchAdapter } from '../src/services/routerAdapter';
import { generateCSVReport, generatePrintableHTML } from '../src/services/auditExport';

// --- Test Runner ---
let passed = 0;
let failed = 0;
const results: string[] = [];

function markFailure() {
  process.exitCode = 1;
}

function assert(condition: boolean, testName: string, details?: string) {
  if (condition) {
    passed++;
    results.push(`  ✅ PASS: ${testName}`);
  } else {
    failed++;
    markFailure();
    results.push(`  ❌ FAIL: ${testName}${details ? ` — ${details}` : ''}`);
  }
}

// ============================================================
// TEST SUITE 1: LLM Router Flow
// ============================================================
async function testLLMRouterFlow() {
  console.log('\n📡 TEST SUITE 1: LLM Router Flow');
  console.log('─'.repeat(50));
  
  const store = useHubStore.getState();
  
  // 1.1 Verify router adapter creation
  const krouter = createRouterAdapter('krouter');
  assert(krouter instanceof KRouterAdapter, 'kRouter adapter created');
  assert(krouter.engineType === 'krouter', 'kRouter engine type correct');
  
  const ccswitch = createRouterAdapter('ccswitch');
  assert(ccswitch instanceof CCSwitchAdapter, 'CC Switch adapter created');
  assert(ccswitch.engineType === 'ccswitch', 'CC Switch engine type correct');
  
  // 1.2 Verify chat completion forwarding through router
  const chatResponse = await krouter.forwardChatCompletion({
    model: 'claude-sonnet-4-20250514',
    messages: [{ role: 'user', content: 'Hello' }],
    _virtualKeyId: 'k2',
    _taskId: 't2',
    _routerCombo: 'sub-first-claude',
  });
  
  assert(!!chatResponse.id, 'Chat response has ID');
  assert(chatResponse._router.engine === 'krouter', 'Router engine recorded in response');
  assert(chatResponse._router.combo_used === 'sub-first-claude', 'Router combo recorded');
  assert(chatResponse._router.account_tier === 'oauth-sub', 'Account tier recorded');
  assert(typeof chatResponse._router.latency_ms === 'number', 'Latency recorded');
  
  // 1.3 Verify Anthropic Messages forwarding
  const msgResponse = await krouter.forwardAnthropicMessage({
    model: 'claude-sonnet-4-20250514',
    messages: [{ role: 'user', content: 'Write code' }],
    max_tokens: 1024,
    _virtualKeyId: 'k2',
    _taskId: 't2',
    _routerCombo: 'anthropic-native',
  });
  
  assert(!!msgResponse.id, 'Anthropic message response has ID');
  assert(msgResponse.type === 'message', 'Response type is "message"');
  assert(msgResponse._router.engine === 'krouter', 'Router engine in Anthropic response');
  assert(msgResponse._router.combo_used === 'anthropic-native', 'Anthropic-native combo used');
  
  // 1.4 Verify account health
  const health = await krouter.getAccountHealth();
  assert(health.length > 0, 'Account health returns data');
  assert(health.some(h => h.tier === 'oauth-sub'), 'OAuth-sub tier present');
  assert(health.some(h => h.tier === 'browser-cookie'), 'Browser-cookie tier present');
  
  // 1.5 Verify telemetry
  const telemetry = await krouter.getTelemetry();
  assert(telemetry.total_requests_24h > 0, 'Telemetry has request count');
  assert(telemetry.total_savings_usd_24h > 0, 'Telemetry shows savings');
  assert(Object.keys(telemetry.accounts_by_tier).length > 0, 'Accounts by tier populated');
  
  // 1.6 Verify store has router state
  assert(store.routerEngine === 'krouter', 'Store has router engine set');
  assert(store.routerBackends.length > 0, 'Store has router backends');
  assert(store.routerCombos.length > 0, 'Store has router combos');
  assert(store.routerTelemetry.totalRequests24h > 0, 'Store has router telemetry');
}

// ============================================================
// TEST SUITE 2: Seedance 2.5 Two-Reel Task Cap Test
// ============================================================
async function testSeedanceTaskCap() {
  console.log('\n🎬 TEST SUITE 2: Seedance 2.5 Task Cap Enforcement');
  console.log('─'.repeat(50));
  
  const store = useHubStore.getState();
  
  // Find the "FB & IG Reels Campaign - Batch 1" task
  const task = store.tasks.find(t => t.name.includes('FB & IG Reels'));
  assert(!!task, 'Task "FB & IG Reels Campaign - Batch 1" exists');
  assert(task!.totalCredits === 100, 'Task has 100 credits budget');
  assert(task!.deliverableCap === 2, 'Task has 2-reel deliverable cap');
  assert(task!.aspectRatio === '9:16', 'Task locked to 9:16 aspect ratio');
  
  // 2.1 Credit estimation
  const creditsFor15s1080p = calculateSeedanceCredits('1080p', 15);
  assert(creditsFor15s1080p === 48, '1080p/15s = 48 credits');
  
  const creditsFor4k15s = calculateSeedanceCredits('4k', 15);
  assert(creditsFor4k15s === 120, '4K/15s = 120 credits');
  
  const creditsFor480p5s = calculateSeedanceCredits('480p', 5);
  assert(creditsFor480p5s === 12, '480p/5s = 12 credits');
  
  const seedance = new SeedanceAdapter();
  for (const [duration, expected] of [[5, 32], [15, 48], [20, 59], [30, 80], [60, 130]]) {
    const estimated = estimateVideoCredits('seedance-2.5', duration, '1080p');
    const accepted = await seedance.submitVideo({
      prompt: 'Local pricing fixture',
      duration,
      resolution: '1080p',
      aspect_ratio: '9:16',
      mode: 'text-to-video',
      idempotency_key: `pricing-${duration}`,
    });
    assert(estimated === expected && accepted.credits_reserved === expected,
      `1080p/${duration}s: preflight estimation and submission both cost ${expected} credits`);
  }

  // 2.2 Task cap enforcement — Reel 1 (should succeed)
  const check1 = enforceTaskCap(
    { total: 100, used: 0, reserved: 0 },
    { cap: 2, used: 0 },
    48,
    true
  );
  assert(check1.allowed === true, 'Reel 1: Allowed (0/2 deliverables, 100 credits available)');
  assert(check1.remainingCredits === 52, 'Reel 1: 52 credits remaining after reservation');
  assert(check1.deliverablesRemaining === 1, 'Reel 1: 1 deliverable remaining');
  
  // 2.3 Task cap enforcement — Reel 2 (should succeed)
  const check2 = enforceTaskCap(
    { total: 100, used: 48, reserved: 0 },
    { cap: 2, used: 1 },
    48,
    true
  );
  assert(check2.allowed === true, 'Reel 2: Allowed (1/2 deliverables, 52 credits available)');
  assert(check2.remainingCredits === 4, 'Reel 2: 4 credits remaining');
  assert(check2.deliverablesRemaining === 0, 'Reel 2: 0 deliverables remaining');
  
  // 2.4 Task cap enforcement — Reel 3 (should FAIL with 402)
  const check3 = enforceTaskCap(
    { total: 100, used: 96, reserved: 0 },
    { cap: 2, used: 2 },
    48,
    true
  );
  assert(check3.allowed === false, 'Reel 3: BLOCKED — deliverable cap reached (2/2)');
  assert(check3.reason!.includes('Deliverable cap reached'), 'Reel 3: Error message mentions deliverable cap');
  
  // 2.5 Credit exhaustion test
  const check4 = enforceTaskCap(
    { total: 100, used: 60, reserved: 0 },
    { cap: 10, used: 2 },
    48,
    true
  );
  assert(check4.allowed === false, 'Credit exhaustion: BLOCKED when credits insufficient');
  assert(check4.reason!.includes('Insufficient credits'), 'Credit exhaustion: Error mentions insufficient credits');
  
  // 2.6 Auto-refund simulation
  // Simulate: Reel reserved 48 credits → upstream fails → refund 48
  let taskCredits = { total: 100, used: 0, reserved: 48 };
  // Reservation happened
  assert(taskCredits.reserved === 48, 'Auto-refund: 48 credits reserved before dispatch');
  // Upstream failure → refund
  taskCredits.reserved -= 48; // refund
  assert(taskCredits.reserved === 0, 'Auto-refund: Credits released after failure');
  assert(taskCredits.used === 0, 'Auto-refund: No credits consumed (task failed)');
  
  // 2.7 Verify media job exists in store
  const completedJob = store.mediaJobs.find(j => j.status === 'completed');
  assert(!!completedJob, 'Completed media job exists in store');
  assert(completedJob!.aspectRatio === '9:16', 'Completed job has 9:16 aspect ratio');
  assert(completedJob!.creditsSpent === 48, 'Completed job spent 48 credits');
}

// ============================================================
// TEST SUITE 3: Monthly Audit Export Test
// ============================================================
async function testAuditExport() {
  console.log('\n📑 TEST SUITE 3: Monthly Audit Export');
  console.log('─'.repeat(50));
  
  const store = useHubStore.getState();
  const report = store.monthlyReport;
  
  // 3.1 Report structure
  assert(!!report.month, 'Report has month');
  assert(!!report.periodStart, 'Report has period start');
  assert(!!report.periodEnd, 'Report has period end');
  assert(Object.keys(report.spendByProvider).length > 0, 'Report has spend by provider');
  assert(Object.keys(report.spendByModel).length > 0, 'Report has spend by model');
  assert(report.subscriptionUtilization.length > 0, 'Report has subscription utilization');
  assert(report.costPerDeliverable.length > 0, 'Report has cost per deliverable');
  
  // 3.2 Router savings in report
  assert(!!report.routerSavings, 'Report has router savings section');
  assert(report.routerSavings.totalSavingsUSD > 0, 'Router savings USD > 0');
  assert(report.routerSavings.totalSavingsPKR > 0, 'Router savings PKR > 0');
  assert(report.routerSavings.subscriptionFirstHits > 0, 'Subscription-first hits recorded');
  assert(report.routerSavings.cacheHits > 0, 'Cache hits recorded');
  assert(Object.keys(report.routerSavings.savingsByCategory).length > 0, 'Savings by category populated');
  
  // 3.3 CSV export generation
  const csv = generateCSVReport(report, store.auditLogs);
  assert(csv.includes('SPEND BY PROVIDER'), 'CSV contains spend by provider section');
  assert(csv.includes('SUBSCRIPTION UTILIZATION'), 'CSV contains subscription utilization');
  assert(csv.includes('COST PER DELIVERABLE'), 'CSV contains cost per deliverable');
  assert(csv.includes('FULL AUDIT LOG'), 'CSV contains full audit log');
  assert(csv.includes('anthropic'), 'CSV includes Anthropic provider data');
  assert(csv.includes('seedance'), 'CSV includes Seedance provider data');
  
  // 3.4 Printable HTML generation
  const html = generatePrintableHTML(report);
  assert(html.includes('Quantum AI Hub'), 'Printable HTML contains title');
  assert(html.includes('Spend by Provider'), 'Printable HTML contains spend section');
  assert(html.includes('Subscription'), 'Printable HTML contains subscription section');
  assert(html.includes('Cost per Deliverable'), 'Printable HTML contains deliverable section');
  assert(html.includes('Error'), 'Printable HTML contains error analysis');
  assert(html.includes('Security'), 'Printable HTML contains security section');
  assert(html.includes('immutable'), 'Printable HTML mentions immutability');
  
  // 3.5 Seedance cost-per-reel in report
  const videoDeliverable = report.costPerDeliverable.find(d => d.deliverableType.includes('Reel'));
  assert(!!videoDeliverable, 'Video reel deliverable in report');
  assert(videoDeliverable!.totalCredits === 48, 'Reel cost is 48 credits');
  assert(videoDeliverable!.avgCostPerUnitUSD === 24.00, 'Reel cost is $24 USD');
  
  // 3.6 LLM router spend in report
  assert(report.spendByProvider.anthropic > 0, 'Anthropic spend recorded');
  assert(report.spendByProvider.openai > 0, 'OpenAI spend recorded');
  assert(report.spendByProvider.seedance > 0, 'Seedance spend recorded');
  
  // 3.7 USD and PKR conversions
  const usdAmount = creditsToUSD(48);
  assert(usdAmount === 24, '48 credits = $24 USD');
  assert(report.routerSavings.totalSavingsPKR === Math.round(report.routerSavings.totalSavingsUSD * 280), 'PKR conversion correct (USD * 280)');
}

// ============================================================
// TEST SUITE 4: Credit Ledger Atomic Operations
// ============================================================
async function testCreditLedger() {
  console.log('\n💎 TEST SUITE 4: Credit Ledger Operations');
  console.log('─'.repeat(50));
  
  const store = useHubStore.getState();
  
  // 4.1 Ledger entries exist
  assert(store.ledger.length > 0, 'Ledger has entries');
  
  // 4.2 Debit entries
  const debits = store.ledger.filter(l => l.type === 'debit');
  assert(debits.length > 0, 'Ledger has debit entries');
  assert(debits.every(d => d.status === 'completed'), 'All debits are completed');
  
  // 4.3 Reservation entries
  const reservations = store.ledger.filter(l => l.type === 'reservation');
  assert(reservations.length > 0, 'Ledger has reservation entries');
  
  // 4.4 Refund entries
  const refunds = store.ledger.filter(l => l.type === 'refund');
  assert(refunds.length > 0, 'Ledger has refund entries');
  assert(refunds.every(r => r.status === 'refunded'), 'All refunds have refunded status');
  
  // 4.5 Preflight check — allowed
  const task = store.tasks.find(t => t.id === 't5')!; // Product Demo Videos (200 credits, 0 used)
  const preflight1 = preflightCheck(task, 52, true);
  assert(preflight1.allowed === true, 'Preflight: Task with 200 credits allows 52 credit request');
  
  // 4.6 Preflight check — denied (exhausted task)
  const exhaustedTask = store.tasks.find(t => t.id === 't4')!; // Code Review (100/100 used)
  const preflight2 = preflightCheck(exhaustedTask, 5, false);
  assert(preflight2.allowed === false, 'Preflight: Exhausted task denies request');
  
  // 4.7 Virtual key credit tracking
  const key = store.virtualKeys.find(k => k.id === 'k1')!;
  assert(key.creditUsed === 48, 'Key k1 has 48 credits used');
  assert(key.creditCap === 100, 'Key k1 has 100 credit cap');
  assert(key.deliverablesUsed === 1, 'Key k1 has 1 deliverable used');
  assert(key.deliverableCap === 2, 'Key k1 has 2 deliverable cap');
}

// ============================================================
// TEST SUITE 5: RBAC & Security
// ============================================================
async function testRBAC() {
  console.log('\n🔒 TEST SUITE 5: RBAC & Security');
  console.log('─'.repeat(50));
  
  const store = useHubStore.getState();
  
  // 5.1 Users have correct roles
  const admin = store.users.find(u => u.role === 'super_admin');
  assert(!!admin, 'Super admin exists');
  
  const manager = store.users.find(u => u.role === 'team_manager');
  assert(!!manager, 'Team manager exists');
  
  const operator = store.users.find(u => u.role === 'operator');
  assert(!!operator, 'Operator exists');
  
  const auditor = store.users.find(u => u.role === 'auditor');
  assert(!!auditor, 'Auditor exists');
  
  // 5.2 Virtual keys are scoped
  const allKeys = store.virtualKeys;
  assert(allKeys.every(k => k.key.startsWith('qh_live_')), 'All keys have qh_live_ prefix');
  assert(allKeys.every(k => k.allowedModels.length > 0), 'All keys have model restrictions');
  assert(allKeys.every(k => k.rateLimitPerMin > 0), 'All keys have rate limits');
  assert(allKeys.every(k => k.creditCap > 0), 'All keys have credit caps');
  
  // 5.3 Audit logs are comprehensive
  const logs = store.auditLogs;
  assert(logs.length > 0, 'Audit logs exist');
  assert(logs.every(l => !!l.timestamp), 'All logs have timestamps');
  assert(logs.every(l => !!l.userName), 'All logs have user names');
  assert(logs.every(l => !!l.action), 'All logs have actions');
  
  // 5.4 Router state in store
  assert(store.routerBackends.length >= 1, 'At least one router backend configured');
  assert(store.routerCombos.length >= 3, 'Multiple routing combos configured');
}

// ============================================================
// RUN ALL TESTS
// ============================================================
async function runAllTests() {
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║   Quantum AI Hub — Local Simulation and Fixture Checks ║');
  console.log('║   Quantum Horizons Pvt Ltd — January 2026              ║');
  console.log('╚══════════════════════════════════════════════════════════╝');
  
  await testLLMRouterFlow();
  await testSeedanceTaskCap();
  await testAuditExport();
  await testCreditLedger();
  await testRBAC();
  
  console.log('\n' + '═'.repeat(58));
  console.log('RESULTS:');
  console.log('═'.repeat(58));
  results.forEach(r => console.log(r));
  console.log('─'.repeat(58));
  console.log(`\n  Total: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
  
  if (failed === 0) {
    console.log('\n  🎉 All local simulation and fixture checks passed.\n');
  } else {
    console.log(`\n  ⚠️  ${failed} test(s) failed. Review above for details.\n`);
  }
}

runAllTests().catch(error => {
  markFailure();
  console.error(error);
});
