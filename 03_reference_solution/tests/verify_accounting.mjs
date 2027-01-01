import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  aggregateAnnual,
  applyScenarioAdjustments,
  applyScenarioToSeries,
  validateDataset,
  computeKpis,
  buildWaterfallBridge,
  computeIncomeVarianceRows,
  buildActiveStatementCsv,
  round2
} from '../src/finance/calculator.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataPath = path.resolve(__dirname, '../../02_inputs/financial_12q_synthetic.json');

export function runAccountingVerification() {
  const dataset = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  const qs = dataset.quarters;
  const openingBS = dataset.meta?.openingBalanceSheet || null;
  const annuals = aggregateAnnual(qs);
  const checks = [];
  const add = (id, name, actual, expected, pass) => checks.push({ id, name, actual, expected, pass });

  // 1. Balance Sheet Identity across all 12 quarters: Assets == Liabilities + Equity (0.00 error)
  let maxBsDiff = 0;
  for (const q of qs) {
    const diff = Math.abs(round2(q.balanceSheet.totalAssets - (q.balanceSheet.totalLiabilities + q.balanceSheet.totalEquity)));
    if (diff > maxBsDiff) maxBsDiff = diff;
  }
  add('QNT-BS-IDENTITY', 'Balance Sheet identity A = L + E across all 12 quarters', `max_diff=${maxBsDiff.toFixed(6)}`, '0.000000', maxBsDiff === 0);

  // 2. Strict positivity & subtotal consistency of ALL Balance Sheet accounts (including accruedLiabilities > 0)
  const bsPositiveFields = [
    'cash', 'accountsReceivable', 'inventory', 'currentAssets',
    'ppe', 'intangibleAssets', 'nonCurrentAssets', 'totalAssets',
    'accountsPayable', 'shortTermDebt', 'accruedLiabilities', 'currentLiabilities',
    'longTermDebt', 'totalLiabilities', 'paidInCapital', 'retainedEarnings', 'totalEquity'
  ];
  let minAccrued = Infinity;
  let minAnyBs = Infinity;
  let subtotalsExact = true;
  for (const q of qs) {
    const bs = q.balanceSheet;
    if (bs.accruedLiabilities < minAccrued) minAccrued = bs.accruedLiabilities;
    for (const f of bsPositiveFields) {
      if (bs[f] < minAnyBs) minAnyBs = bs[f];
    }
    if (
      round2(bs.cash + bs.accountsReceivable + bs.inventory) !== bs.currentAssets ||
      round2(bs.ppe + bs.intangibleAssets) !== bs.nonCurrentAssets ||
      round2(bs.currentAssets + bs.nonCurrentAssets) !== bs.totalAssets ||
      round2(bs.accountsPayable + bs.shortTermDebt + bs.accruedLiabilities) !== bs.currentLiabilities ||
      round2(bs.currentLiabilities + bs.longTermDebt) !== bs.totalLiabilities ||
      round2(bs.paidInCapital + bs.retainedEarnings) !== bs.totalEquity
    ) {
      subtotalsExact = false;
    }
  }
  add(
    'QNT-BS-NONNEGATIVE',
    'All 12Q Balance Sheet lines strictly positive (accruedLiabilities > 0) & subtotals exact',
    `min_accrued=${minAccrued.toFixed(2)}, min_any_bs=${minAnyBs.toFixed(2)}, subtotals_exact=${subtotalsExact}`,
    'min > 0, subtotals_exact=true',
    minAccrued > 0 && minAnyBs > 0 && subtotalsExact
  );

  // 3. Working Capital Cash Flow reconciliation: ΔWC == -(ΔAR + ΔInv) + ΔAP + ΔAccrued across all 12Q
  let maxWcDiff = 0;
  for (let i = 0; i < qs.length; i++) {
    const prevBs = i === 0 ? openingBS : qs[i - 1].balanceSheet;
    if (!prevBs) {
      maxWcDiff = Infinity;
      break;
    }
    const curBs = qs[i].balanceSheet;
    const expectedWc = round2(
      -(round2(curBs.accountsReceivable - prevBs.accountsReceivable) + round2(curBs.inventory - prevBs.inventory)) +
      round2(curBs.accountsPayable - prevBs.accountsPayable) +
      round2(curBs.accruedLiabilities - prevBs.accruedLiabilities)
    );
    const diff = Math.abs(round2(qs[i].cashFlow.workingCapChange - expectedWc));
    if (diff > maxWcDiff) maxWcDiff = diff;
  }
  add(
    'QNT-WC-RECONCILIATION',
    'Operating Cash Flow ΔWC strictly reconciles with -(ΔAR + ΔInv) + ΔAP + ΔAccrued (12Q)',
    `max_wc_diff=${maxWcDiff.toFixed(6)}`,
    '0.000000',
    maxWcDiff === 0
  );

  // 4. Cash Flow tie-out: Beginning Cash + OCF + ICF + FCF == Ending Cash across all 12 quarters
  let maxCashDiff = 0;
  for (let i = 0; i < qs.length; i++) {
    const begCash = i === 0 ? openingBS?.cash : qs[i - 1].cashFlow.endingCash;
    if (!Number.isFinite(begCash)) {
      maxCashDiff = Infinity;
      break;
    }
    const cf = qs[i].cashFlow;
    const ocfCheck = Math.abs(round2(cf.netIncome + cf.depreciation + cf.workingCapChange - cf.operatingCashFlow));
    const netCheck = Math.abs(round2(cf.operatingCashFlow + cf.investingCashFlow + cf.financingCashFlow - cf.netCashChange));
    const rollCheck = Math.abs(round2(begCash + cf.netCashChange - cf.endingCash));
    const bsCashCheck = Math.abs(round2(cf.endingCash - qs[i].balanceSheet.cash));
    const worst = Math.max(ocfCheck, netCheck, rollCheck, bsCashCheck);
    if (worst > maxCashDiff) maxCashDiff = worst;
  }
  add('QNT-CASH-TIEOUT', 'Cash Flow roll-forward (Beg + OCF + ICF + FCF = Ending Cash) exact across all 12Q', `max_diff=${maxCashDiff.toFixed(6)}`, '0.000000', maxCashDiff === 0);

  // 5. Waterfall Bridge exact sum to Net Income across all 12 quarters + 3 FYs
  let maxWfDiff = 0;
  for (const rec of [...qs, ...annuals]) {
    const wf = buildWaterfallBridge(rec);
    if (Math.abs(wf.discrepancy) > maxWfDiff) maxWfDiff = Math.abs(wf.discrepancy);
  }
  add('QNT-WATERFALL-SUM', 'Profit waterfall segments sum strictly to Net Income (12Q + 3FY)', `max_discrepancy=${maxWfDiff.toFixed(6)}`, '0.000000', maxWfDiff === 0);

  // 6. DuPont 3-factor ROE identity error < 1e-6 across all periods
  let maxDupontErr = 0;
  for (let i = 0; i < qs.length; i++) {
    const k = computeKpis(qs[i], i > 0 ? qs[i - 1] : null, i >= 4 ? qs[i - 4] : null);
    if (k.dupont.roeIdentityErr > maxDupontErr) maxDupontErr = k.dupont.roeIdentityErr;
  }
  for (let i = 0; i < annuals.length; i++) {
    const k = computeKpis(annuals[i], null, i > 0 ? annuals[i - 1] : null);
    if (k.dupont.roeIdentityErr > maxDupontErr) maxDupontErr = k.dupont.roeIdentityErr;
  }
  add('QNT-DUPONT-IDENTITY', 'DuPont ROE = NetMargin * AssetTurnover * EquityMultiplier', `max_err=${maxDupontErr.toExponential(2)}`, '< 1e-6', maxDupontErr < 1e-6);

  // 7. Annual Consolidation exact sum of 4 quarters for FY2024, FY2025, FY2026
  let annualExact = true;
  for (const fy of annuals) {
    const sub = qs.filter((q) => q.year === fy.year);
    const revSum = round2(sub.reduce((a, b) => a + b.incomeStatement.revenue, 0));
    const niSum = round2(sub.reduce((a, b) => a + b.incomeStatement.netIncome, 0));
    if (revSum !== fy.incomeStatement.revenue || niSum !== fy.incomeStatement.netIncome) annualExact = false;
  }
  add('QNT-ANNUAL-CONSOL', 'Annual FY2024–FY2026 sums strictly match 4 constituent quarters', `annuals=${annuals.length}, exact=${annualExact}`, '3 FYs exact', annuals.length === 3 && annualExact);

  // 8. YoY & QoQ exact math on 2026Q4
  const kLast = computeKpis(qs[11], qs[10], qs[7]);
  const expectedYoyRev = (qs[11].incomeStatement.revenue - qs[7].incomeStatement.revenue) / qs[7].incomeStatement.revenue;
  const expectedQoqRev = (qs[11].incomeStatement.revenue - qs[10].incomeStatement.revenue) / qs[10].incomeStatement.revenue;
  const growthErr = Math.max(Math.abs(kLast.yoy.revenue - expectedYoyRev), Math.abs(kLast.qoq.revenue - expectedQoqRev));
  add('QNT-GROWTH-MATH', '2026Q4 YoY & QoQ revenue growth exact tolerance', `max_err=${growthErr.toExponential(2)} (YoY=${(kLast.yoy.revenue * 100).toFixed(2)}%)`, '< 1e-9', growthErr < 1e-9);

  // 9. Budget variance & favorability polarity check
  const varRows = computeIncomeVarianceRows(qs[11]);
  const cogsRow = varRows.find((r) => r.key === 'cogs');
  const revRow = varRows.find((r) => r.key === 'revenue');
  const varExact = varRows.every((r) => round2(r.actual - r.budget) === r.variance) &&
    (cogsRow.favorable === (cogsRow.variance <= 0)) &&
    (revRow.favorable === (revRow.variance >= 0));
  add('QNT-BUDGET-VARIANCE', 'Budget variance arithmetic and cost/revenue favorability polarity', `rows=${varRows.length}, exact=${varExact}`, '9 rows exact', varRows.length === 9 && varExact);

  // 10. What-If Pro-Forma Sensitivity conserves A = L + E, Waterfall, DuPont, Cash tie-out AND genuinely changes YoY/QoQ
  const shockedSeries = applyScenarioToSeries(qs, 11, { revDeltaPct: 12, cogsRatioDeltaPct: -2, opexDeltaPct: 5 });
  const pfUp = shockedSeries[11];
  const pfDown = applyScenarioAdjustments(qs[11], { revDeltaPct: -15, cogsRatioDeltaPct: 3, opexDeltaPct: -8 });
  const pfBsMax = Math.max(
    Math.abs(round2(pfUp.balanceSheet.totalAssets - (pfUp.balanceSheet.totalLiabilities + pfUp.balanceSheet.totalEquity))),
    Math.abs(round2(pfDown.balanceSheet.totalAssets - (pfDown.balanceSheet.totalLiabilities + pfDown.balanceSheet.totalEquity)))
  );
  const pfWfMax = Math.max(Math.abs(buildWaterfallBridge(pfUp).discrepancy), Math.abs(buildWaterfallBridge(pfDown).discrepancy));
  const pfCashTie = Math.abs(round2((pfUp.cashFlow.endingCash - shockedSeries[10].cashFlow.endingCash) - pfUp.cashFlow.netCashChange));
  const pfKpi = computeKpis(pfUp, shockedSeries[10], shockedSeries[7]);
  const yoyChanged = pfKpi.yoy.revenue - kLast.yoy.revenue > 0.08;
  const qoqChanged = pfKpi.qoq.revenue - kLast.qoq.revenue > 0.08;
  add(
    'QNT-WHATIF-SENSITIVITY',
    'Pro-forma What-If conserves A=L+E, Waterfall, DuPont, Cash tie-out and shifts YoY/QoQ',
    `bs=${pfBsMax.toFixed(2)}, wf=${pfWfMax.toFixed(2)}, cash=${pfCashTie.toFixed(2)}, yoyΔ=+${((pfKpi.yoy.revenue - kLast.yoy.revenue) * 100).toFixed(1)}pp, qoqΔ=+${((pfKpi.qoq.revenue - kLast.qoq.revenue) * 100).toFixed(1)}pp`,
    'all diffs=0.00, yoy/qoq shift > 8pp',
    pfBsMax === 0 && pfWfMax === 0 && pfCashTie === 0 && pfKpi.dupont.roeIdentityErr < 1e-6 && yoyChanged && qoqChanged
  );

  // 11. Active-tab CSV export generates distinct statement-specific CSVs for Income, Balance, and Cash Flow
  const dummyLabels = {
    incHeaders: ['Line Item', 'Actual', 'Budget', 'Variance', 'Var %'],
    bsHeaders: ['Balance Sheet Account', 'Amount (CNY M)', '% of Assets'],
    cfHeaders: ['Cash Flow Line Item', 'Amount (CNY M)'],
    incLabels: { revenue: 'Revenue', netIncome: 'Net Income' },
    bsLabels: { cash: 'Cash', accruedLiabilities: 'Accrued Liabilities', totalAssets: 'Total Assets' },
    cfLabels: { operatingCashFlow: 'Operating Cash Flow', endingCash: 'Ending Cash' }
  };
  const csvInc = buildActiveStatementCsv(qs[11], 'income', dummyLabels);
  const csvBs = buildActiveStatementCsv(qs[11], 'balance', dummyLabels);
  const csvCf = buildActiveStatementCsv(qs[11], 'cashflow', dummyLabels);
  const csvOk =
    csvInc.csv.includes('Budget,Variance') &&
    csvBs.csv.includes('Accrued Liabilities') &&
    csvBs.csv.includes('% of Assets') &&
    csvCf.csv.includes('Operating Cash Flow') &&
    csvCf.csv.includes('Ending Cash') &&
    csvInc.csv !== csvBs.csv &&
    csvBs.csv !== csvCf.csv;
  add('QNT-CSV-ACTIVE-TAB', 'CSV export adapts to active Income / Balance / CashFlow tab', `inc=${csvInc.filename}, bs=${csvBs.filename}, cf=${csvCf.filename}`, '3 distinct statement CSVs', csvOk);

  // 12. Strict JSON dataset validator accepts balanced dataset & rejects unbalanced AND negative-liability JSON
  const validRes = validateDataset(dataset);
  const unbalanced = JSON.parse(JSON.stringify(dataset));
  unbalanced.quarters[0].balanceSheet.totalAssets = round2(unbalanced.quarters[0].balanceSheet.totalAssets + 1.25);
  const unbalancedRes = validateDataset(unbalanced);

  const negLiab = JSON.parse(JSON.stringify(dataset));
  negLiab.quarters[0].balanceSheet.accruedLiabilities = -5.00;
  negLiab.quarters[0].balanceSheet.shortTermDebt = round2(negLiab.quarters[0].balanceSheet.shortTermDebt + 5.00);
  const negLiabRes = validateDataset(negLiab);

  add(
    'QNT-DATASET-VALIDATOR',
    'Dataset validator accepts clean JSON and rejects unbalanced AND negative-liability payloads',
    `valid=${validRes.valid}, unbalanced_caught=${!unbalancedRes.valid}, neg_liab_caught=${!negLiabRes.valid}`,
    'valid=true, both bad cases caught',
    validRes.valid && !unbalancedRes.valid && !negLiabRes.valid
  );

  return {
    allPassed: checks.every((c) => c.pass),
    passedCount: checks.filter((c) => c.pass).length,
    totalCount: checks.length,
    checks
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const res = runAccountingVerification();
  console.log(JSON.stringify(res, null, 2));
  process.exit(res.allPassed ? 0 : 1);
}
