import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  aggregateAnnual,
  applyScenarioAdjustments,
  validateDataset,
  computeKpis,
  buildWaterfallBridge,
  computeIncomeVarianceRows,
  round2
} from '../src/finance/calculator.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataPath = path.resolve(__dirname, '../../02_inputs/financial_12q_synthetic.json');

export function runAccountingVerification() {
  const dataset = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  const qs = dataset.quarters;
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

  // 2. Waterfall Bridge exact sum to Net Income across all 12 quarters + 3 FYs
  let maxWfDiff = 0;
  for (const rec of [...qs, ...annuals]) {
    const wf = buildWaterfallBridge(rec);
    if (Math.abs(wf.discrepancy) > maxWfDiff) maxWfDiff = Math.abs(wf.discrepancy);
  }
  add('QNT-WATERFALL-SUM', 'Profit waterfall segments sum strictly to Net Income (12Q + 3FY)', `max_discrepancy=${maxWfDiff.toFixed(6)}`, '0.000000', maxWfDiff === 0);

  // 3. DuPont 3-factor ROE identity error < 1e-6 across all periods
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

  // 4. Annual Consolidation exact sum of 4 quarters for FY2024, FY2025, FY2026
  let annualExact = true;
  for (const fy of annuals) {
    const sub = qs.filter((q) => q.year === fy.year);
    const revSum = round2(sub.reduce((a, b) => a + b.incomeStatement.revenue, 0));
    const niSum = round2(sub.reduce((a, b) => a + b.incomeStatement.netIncome, 0));
    if (revSum !== fy.incomeStatement.revenue || niSum !== fy.incomeStatement.netIncome) annualExact = false;
  }
  add('QNT-ANNUAL-CONSOL', 'Annual FY2024–FY2026 sums strictly match 4 constituent quarters', `annuals=${annuals.length}, exact=${annualExact}`, '3 FYs exact', annuals.length === 3 && annualExact);

  // 5. YoY & QoQ exact math on 2026Q4
  const kLast = computeKpis(qs[11], qs[10], qs[7]);
  const expectedYoyRev = (qs[11].incomeStatement.revenue - qs[7].incomeStatement.revenue) / qs[7].incomeStatement.revenue;
  const expectedQoqRev = (qs[11].incomeStatement.revenue - qs[10].incomeStatement.revenue) / qs[10].incomeStatement.revenue;
  const growthErr = Math.max(Math.abs(kLast.yoy.revenue - expectedYoyRev), Math.abs(kLast.qoq.revenue - expectedQoqRev));
  add('QNT-GROWTH-MATH', '2026Q4 YoY & QoQ revenue growth exact tolerance', `max_err=${growthErr.toExponential(2)} (YoY=${(kLast.yoy.revenue * 100).toFixed(2)}%)`, '< 1e-9', growthErr < 1e-9);

  // 6. Cash Flow tie-out: endingCash_t - endingCash_{t-1} == netCashChange_t
  let maxCashDiff = 0;
  for (let i = 1; i < qs.length; i++) {
    const diff = Math.abs(round2((qs[i].cashFlow.endingCash - qs[i - 1].cashFlow.endingCash) - qs[i].cashFlow.netCashChange));
    if (diff > maxCashDiff) maxCashDiff = diff;
  }
  add('QNT-CASH-TIEOUT', 'Cash Flow net change strictly reconciles Balance Sheet ending cash', `max_diff=${maxCashDiff.toFixed(6)}`, '0.000000', maxCashDiff === 0);

  // 7. Budget variance & favorability polarity check
  const varRows = computeIncomeVarianceRows(qs[11]);
  const cogsRow = varRows.find((r) => r.key === 'cogs');
  const revRow = varRows.find((r) => r.key === 'revenue');
  const varExact = varRows.every((r) => round2(r.actual - r.budget) === r.variance) &&
    (cogsRow.favorable === (cogsRow.variance <= 0)) &&
    (revRow.favorable === (revRow.variance >= 0));
  add('QNT-BUDGET-VARIANCE', 'Budget variance arithmetic and cost/revenue favorability polarity', `rows=${varRows.length}, exact=${varExact}`, '9 rows exact', varRows.length === 9 && varExact);

  // 8. What-If Pro-Forma Sensitivity conserves A = L + E and Waterfall sum under +12% rev / -2% COGS / +5% OpEx
  const pfUp = applyScenarioAdjustments(qs[11], { revDeltaPct: 12, cogsRatioDeltaPct: -2, opexDeltaPct: 5 });
  const pfDown = applyScenarioAdjustments(qs[11], { revDeltaPct: -15, cogsRatioDeltaPct: 3, opexDeltaPct: -8 });
  const pfBsMax = Math.max(
    Math.abs(round2(pfUp.balanceSheet.totalAssets - (pfUp.balanceSheet.totalLiabilities + pfUp.balanceSheet.totalEquity))),
    Math.abs(round2(pfDown.balanceSheet.totalAssets - (pfDown.balanceSheet.totalLiabilities + pfDown.balanceSheet.totalEquity)))
  );
  const pfWfMax = Math.max(Math.abs(buildWaterfallBridge(pfUp).discrepancy), Math.abs(buildWaterfallBridge(pfDown).discrepancy));
  add('QNT-WHATIF-CONSERVATION', 'Pro-forma What-If scenarios strictly conserve A = L + E and Waterfall sum', `bs_diff=${pfBsMax.toFixed(6)}, wf_diff=${pfWfMax.toFixed(6)}`, '0.000000 / 0.000000', pfBsMax === 0 && pfWfMax === 0);

  // 9. What-If Pro-Forma DuPont ROE identity error < 1e-6
  const pfKpi = computeKpis(pfUp, qs[10], qs[7]);
  add('QNT-WHATIF-DUPONT', 'Pro-forma What-If DuPont 3-factor ROE identity exactness', `err=${pfKpi.dupont.roeIdentityErr.toExponential(2)} (ROE=${(pfKpi.dupont.roe * 100).toFixed(2)}%)`, '< 1e-6', pfKpi.dupont.roeIdentityErr < 1e-6);

  // 10. Custom JSON dataset validator accepts balanced dataset & rejects unbalanced injection
  const validRes = validateDataset(dataset);
  const broken = JSON.parse(JSON.stringify(dataset));
  broken.quarters[0].balanceSheet.totalAssets += 1.25;
  const brokenRes = validateDataset(broken);
  add('QNT-DATASET-VALIDATOR', 'Dataset validator confirms balanced JSON and flags unbalanced A != L + E', `valid=${validRes.valid}, broken_caught=${!brokenRes.valid}`, 'valid=true, broken_caught=true', validRes.valid && !brokenRes.valid);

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
