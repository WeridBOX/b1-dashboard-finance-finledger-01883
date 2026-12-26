/**
 * FinLedger — Pure Accounting, Consolidation, DuPont ROE, Variance & What-If Engine
 * Zero dependencies; decoupled from DOM for exact numerical verification.
 * License: MIT
 */

export const round2 = (v) => Math.round(v * 100) / 100;

export function aggregateAnnual(quarters) {
  const byYear = new Map();
  for (const q of quarters) {
    if (!byYear.has(q.year)) byYear.set(q.year, []);
    byYear.get(q.year).push(q);
  }

  const annuals = [];
  for (const [year, list] of Array.from(byYear.entries()).sort((a, b) => a[0] - b[0])) {
    const sumKey = (section, key) => round2(list.reduce((acc, item) => acc + item[section][key], 0));
    const endQ = list[list.length - 1];

    const incomeStatement = {
      revenue: sumKey('incomeStatement', 'revenue'),
      cogs: sumKey('incomeStatement', 'cogs'),
      grossProfit: sumKey('incomeStatement', 'grossProfit'),
      rdExpense: sumKey('incomeStatement', 'rdExpense'),
      sgaExpense: sumKey('incomeStatement', 'sgaExpense'),
      operatingIncome: sumKey('incomeStatement', 'operatingIncome'),
      interestExpense: sumKey('incomeStatement', 'interestExpense'),
      taxExpense: sumKey('incomeStatement', 'taxExpense'),
      netIncome: sumKey('incomeStatement', 'netIncome')
    };

    const budget = {
      revenue: sumKey('budget', 'revenue'),
      cogs: sumKey('budget', 'cogs'),
      grossProfit: sumKey('budget', 'grossProfit'),
      rdExpense: sumKey('budget', 'rdExpense'),
      sgaExpense: sumKey('budget', 'sgaExpense'),
      operatingIncome: sumKey('budget', 'operatingIncome'),
      interestExpense: sumKey('budget', 'interestExpense'),
      taxExpense: sumKey('budget', 'taxExpense'),
      netIncome: sumKey('budget', 'netIncome')
    };

    const cashFlow = {
      netIncome: sumKey('cashFlow', 'netIncome'),
      depreciation: sumKey('cashFlow', 'depreciation'),
      workingCapChange: sumKey('cashFlow', 'workingCapChange'),
      operatingCashFlow: sumKey('cashFlow', 'operatingCashFlow'),
      capex: sumKey('cashFlow', 'capex'),
      investingCashFlow: sumKey('cashFlow', 'investingCashFlow'),
      debtRepayment: sumKey('cashFlow', 'debtRepayment'),
      dividends: sumKey('cashFlow', 'dividends'),
      financingCashFlow: sumKey('cashFlow', 'financingCashFlow'),
      netCashChange: sumKey('cashFlow', 'netCashChange'),
      endingCash: endQ.cashFlow.endingCash
    };

    annuals.push({
      period: `FY${year}`,
      year,
      quarter: null,
      isAnnual: true,
      incomeStatement,
      budget,
      balanceSheet: { ...endQ.balanceSheet },
      cashFlow
    });
  }
  return annuals;
}

/**
 * Accounting-closed What-If Pro-Forma Sensitivity Simulator
 * Strictly preserves A = L + E, Waterfall bridge identity, Cash Flow tie-out, and DuPont ROE identity.
 */
export function applyScenarioAdjustments(record, scenario = {}) {
  const revDeltaPct = Number(scenario.revDeltaPct || 0);
  const cogsRatioDeltaPct = Number(scenario.cogsRatioDeltaPct || 0);
  const opexDeltaPct = Number(scenario.opexDeltaPct || 0);

  if (revDeltaPct === 0 && cogsRatioDeltaPct === 0 && opexDeltaPct === 0) {
    return record;
  }

  const is = record.incomeStatement;
  const bs = record.balanceSheet;
  const cf = record.cashFlow;

  const baseCogsRatio = is.cogs / Math.max(is.revenue, 1e-6);
  const baseEbt = is.operatingIncome - is.interestExpense;
  const effTaxRate = baseEbt > 0 ? Math.max(0, Math.min(0.45, is.taxExpense / baseEbt)) : 0.15;

  const revenue = round2(is.revenue * (1 + revDeltaPct / 100));
  const cogsRatio = Math.max(0.1, Math.min(0.95, baseCogsRatio + cogsRatioDeltaPct / 100));
  const cogs = round2(revenue * cogsRatio);
  const grossProfit = round2(revenue - cogs);
  const rdExpense = round2(is.rdExpense * (1 + opexDeltaPct / 100));
  const sgaExpense = round2(is.sgaExpense * (1 + opexDeltaPct / 100));
  const operatingIncome = round2(grossProfit - rdExpense - sgaExpense);
  const interestExpense = is.interestExpense;
  const ebt = round2(operatingIncome - interestExpense);
  const taxExpense = ebt > 0 ? round2(ebt * effTaxRate) : 0;
  const netIncome = round2(ebt - taxExpense);

  // Propagate Net Income delta identically to Cash (Assets), Retained Earnings (Equity), and Operating Cash Flow
  const deltaNI = round2(netIncome - is.netIncome);
  const cash = round2(bs.cash + deltaNI);
  const currentAssets = round2(bs.currentAssets + deltaNI);
  const totalAssets = round2(bs.totalAssets + deltaNI);
  const retainedEarnings = round2(bs.retainedEarnings + deltaNI);
  const totalEquity = round2(bs.totalEquity + deltaNI);

  return {
    ...record,
    isProForma: true,
    incomeStatement: {
      revenue, cogs, grossProfit, rdExpense, sgaExpense,
      operatingIncome, interestExpense, taxExpense, netIncome
    },
    balanceSheet: {
      ...bs,
      cash,
      currentAssets,
      totalAssets,
      retainedEarnings,
      totalEquity
    },
    cashFlow: {
      ...cf,
      netIncome,
      operatingCashFlow: round2(cf.operatingCashFlow + deltaNI),
      netCashChange: round2(cf.netCashChange + deltaNI),
      endingCash: round2(cf.endingCash + deltaNI)
    }
  };
}

export function validateDataset(data) {
  if (!data || !Array.isArray(data.quarters) || data.quarters.length === 0) {
    return { valid: false, error: 'Missing non-empty quarters array', maxBalanceDiff: null };
  }
  let maxBalanceDiff = 0;
  for (const q of data.quarters) {
    if (!q.period || !q.incomeStatement || !q.balanceSheet || !q.cashFlow || !q.budget) {
      return { valid: false, error: `Incomplete statement object in period ${q?.period || '?'}`, maxBalanceDiff: null };
    }
    const diff = Math.abs(round2(q.balanceSheet.totalAssets - (q.balanceSheet.totalLiabilities + q.balanceSheet.totalEquity)));
    if (diff > maxBalanceDiff) maxBalanceDiff = diff;
  }
  return { valid: maxBalanceDiff === 0, error: maxBalanceDiff === 0 ? null : `Unbalanced A != L + E (max diff ${maxBalanceDiff.toFixed(2)})`, maxBalanceDiff };
}

export function computeKpis(record, prevQuarterRec = null, prevYearRec = null) {
  const is = record.incomeStatement;
  const bs = record.balanceSheet;
  const cf = record.cashFlow;
  const annFactor = record.isAnnual ? 1 : 4;

  const grossMargin = is.grossProfit / is.revenue;
  const operatingMargin = is.operatingIncome / is.revenue;
  const netMargin = is.netIncome / is.revenue;

  const annRevenue = is.revenue * annFactor;
  const annNetIncome = is.netIncome * annFactor;
  const assetTurnover = annRevenue / bs.totalAssets;
  const equityMultiplier = bs.totalAssets / bs.totalEquity;
  const roeDirect = annNetIncome / bs.totalEquity;
  const roeDupont = netMargin * assetTurnover * equityMultiplier;

  const pctChange = (cur, prev) => {
    if (prev == null || Math.abs(prev) < 1e-9) return null;
    return (cur - prev) / Math.abs(prev);
  };

  return {
    period: record.period,
    revenue: is.revenue,
    grossProfit: is.grossProfit,
    grossMargin,
    operatingIncome: is.operatingIncome,
    operatingMargin,
    netIncome: is.netIncome,
    netMargin,
    operatingCashFlow: cf.operatingCashFlow,
    totalAssets: bs.totalAssets,
    totalLiabilities: bs.totalLiabilities,
    totalEquity: bs.totalEquity,
    balanceIdentityDiff: round2(bs.totalAssets - (bs.totalLiabilities + bs.totalEquity)),
    dupont: {
      roe: roeDirect,
      roeProduct: roeDupont,
      roeIdentityErr: Math.abs(roeDirect - roeDupont),
      netMargin,
      assetTurnover,
      equityMultiplier,
      annRevenue,
      annNetIncome,
      totalAssets: bs.totalAssets,
      totalEquity: bs.totalEquity
    },
    yoy: prevYearRec ? {
      revenue: pctChange(is.revenue, prevYearRec.incomeStatement.revenue),
      grossProfit: pctChange(is.grossProfit, prevYearRec.incomeStatement.grossProfit),
      operatingIncome: pctChange(is.operatingIncome, prevYearRec.incomeStatement.operatingIncome),
      netIncome: pctChange(is.netIncome, prevYearRec.incomeStatement.netIncome),
      operatingCashFlow: pctChange(cf.operatingCashFlow, prevYearRec.cashFlow.operatingCashFlow)
    } : null,
    qoq: prevQuarterRec ? {
      revenue: pctChange(is.revenue, prevQuarterRec.incomeStatement.revenue),
      grossProfit: pctChange(is.grossProfit, prevQuarterRec.incomeStatement.grossProfit),
      operatingIncome: pctChange(is.operatingIncome, prevQuarterRec.incomeStatement.operatingIncome),
      netIncome: pctChange(is.netIncome, prevQuarterRec.incomeStatement.netIncome),
      operatingCashFlow: pctChange(cf.operatingCashFlow, prevQuarterRec.cashFlow.operatingCashFlow)
    } : null
  };
}

export function buildWaterfallBridge(record) {
  const is = record.incomeStatement;
  const rev = is.revenue;
  const cogs = is.cogs;
  const gp = is.grossProfit;
  const rd = is.rdExpense;
  const sga = is.sgaExpense;
  const op = is.operatingIncome;
  const intTax = round2(is.interestExpense + is.taxExpense);
  const net = is.netIncome;

  const segments = [
    { key: 'revenue', label: 'Revenue', type: 'total', value: rev, start: 0, end: rev },
    { key: 'cogs', label: '- COGS', type: 'negative', value: -cogs, start: rev, end: gp },
    { key: 'grossProfit', label: 'Gross Profit', type: 'subtotal', value: gp, start: 0, end: gp },
    { key: 'rdExpense', label: '- R&D', type: 'negative', value: -rd, start: gp, end: round2(gp - rd) },
    { key: 'sgaExpense', label: '- SG&A', type: 'negative', value: -sga, start: round2(gp - rd), end: op },
    { key: 'operatingIncome', label: 'Operating Inc.', type: 'subtotal', value: op, start: 0, end: op },
    { key: 'intTax', label: '- Int. & Tax', type: 'negative', value: -intTax, start: op, end: net },
    { key: 'netIncome', label: 'Net Income', type: 'total', value: net, start: 0, end: net }
  ];

  const bridgeSum = round2(rev - cogs - rd - sga - intTax);
  const discrepancy = round2(bridgeSum - net);
  return { segments, bridgeSum, expectedNetIncome: net, discrepancy };
}

export function computeIncomeVarianceRows(record) {
  const defs = [
    { key: 'revenue', label: 'Revenue (营业收入)', isCost: false, bold: true },
    { key: 'cogs', label: 'Cost of Goods Sold (营业成本)', isCost: true },
    { key: 'grossProfit', label: 'Gross Profit (毛利)', isCost: false, bold: true },
    { key: 'rdExpense', label: 'R&D Expenses (研发费用)', isCost: true },
    { key: 'sgaExpense', label: 'SG&A Expenses (销售与管理费用)', isCost: true },
    { key: 'operatingIncome', label: 'Operating Income (营业利润)', isCost: false, bold: true },
    { key: 'interestExpense', label: 'Interest Expense (利息费用)', isCost: true },
    { key: 'taxExpense', label: 'Income Tax Expense (所得税费用)', isCost: true },
    { key: 'netIncome', label: 'Net Income (净利润)', isCost: false, bold: true }
  ];

  return defs.map((d) => {
    const actual = record.incomeStatement[d.key];
    const budget = record.budget[d.key];
    const variance = round2(actual - budget);
    const variancePct = Math.abs(budget) > 1e-9 ? variance / Math.abs(budget) : 0;
    const favorable = d.isCost ? variance <= 0 : variance >= 0;
    return { ...d, actual, budget, variance, variancePct, favorable };
  });
}

export function exportRowsToCsv(headers, rows) {
  const esc = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
}
