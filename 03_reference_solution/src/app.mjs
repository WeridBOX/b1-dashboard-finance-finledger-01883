import {
  aggregateAnnual,
  applyScenarioToSeries,
  validateDataset,
  computeKpis,
  buildWaterfallBridge,
  computeIncomeVarianceRows,
  buildActiveStatementCsv,
  round2
} from './finance/calculator.mjs';

function detectInitialLang() {
  const q = new URLSearchParams(window.location.search).get('lang');
  if (q === 'zh' || q === 'en') return q;
  try {
    const saved = window.localStorage.getItem('finledger_lang');
    if (saved === 'zh' || saved === 'en') return saved;
  } catch { /* ignore storage restrictions */ }
  return 'en';
}

function detectInitialTheme() {
  const q = new URLSearchParams(window.location.search).get('theme');
  if (q === 'light' || q === 'dark') return q;
  try {
    const saved = window.localStorage.getItem('finledger_theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* ignore storage restrictions */ }
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

function hasPinnedTheme() {
  const q = new URLSearchParams(window.location.search).get('theme');
  if (q === 'light' || q === 'dark') return true;
  try {
    const saved = window.localStorage.getItem('finledger_theme');
    return saved === 'light' || saved === 'dark';
  } catch {
    return false;
  }
}

/**
 * Heckbert nice-number axis scale so Y-axis ticks always fall on clean round intervals.
 */
function niceScale(rawMin, rawMax, desiredTicks = 5) {
  const lo = Number.isFinite(rawMin) ? rawMin : 0;
  let hi = Number.isFinite(rawMax) ? rawMax : 100;
  if (hi <= lo) hi = lo + 10;

  const roughStep = (hi - lo) / Math.max(1, desiredTicks);
  const mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const frac = roughStep / mag;
  let niceFrac;
  if (frac <= 1.05) niceFrac = 1;
  else if (frac <= 2.1) niceFrac = 2;
  else if (frac <= 2.6) niceFrac = 2.5;
  else if (frac <= 5.2) niceFrac = 5;
  else niceFrac = 10;

  const step = niceFrac * mag;
  const min = Math.floor(lo / step) * step;
  const max = Math.ceil(hi / step) * step;
  const ticks = [];
  for (let v = min; v <= max + step * 0.001; v += step) {
    ticks.push(Math.round(v * 1000) / 1000);
  }
  return { min, max, step, ticks };
}

const cleanZero = (v) => (Math.abs(v) < 1e-9 ? 0 : v);
const fmtFixed2 = (v) => cleanZero(v).toFixed(2);
const fmtNum = (v) => cleanZero(Number(v)).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtPct = (v) => v == null ? '—' : `${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)}%`;
const fmtPp = (v) => v == null ? '—' : `${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)}pp`;
const fmtRatioPct = (v) => `${(v * 100).toFixed(2)}%`;

const I18N = {
  en: {
    pageTitle: 'FinLedger — Financial Statements, DuPont ROE & Sensitivity Dashboard',
    entityDefault: 'Qingfeng Precision Co., Ltd.',
    unitDefault: 'CNY Millions',
    freqQ: 'Quarterly (12Q)',
    freqA: 'Annual (FY)',
    periodLabel: 'Period',
    whatIf: 'What-If',
    langBtn: '中文',
    themeLight: 'Light',
    themeDark: 'Dark',
    importJson: 'Import JSON',
    exportCsv: 'Export CSV',
    exportJson: 'Export JSON',
    scenTag: (p) => `PRO-FORMA WHAT-IF · ${p}`,
    scenRev: 'Rev Δ',
    scenCogs: 'COGS Ratio Δ',
    scenOpex: 'OpEx Δ',
    reset: 'Reset',
    baselineImpact: 'Baseline (0.00 Δ NI)',
    proFormaImpact: (sign, val) => `Pro-Forma NI ${sign}${val} M`,
    idVerified: (d) => `A = L + E Verified (${d})`,
    idWarn: (d) => `Balance Warning Δ ${d}`,
    importErr: (m) => `Import rejected: ${m}`,
    importEmpty: 'Please choose a JSON file or paste dataset JSON.',
    importDialogTitle: 'Import Financial Dataset (JSON)',
    importDialogDesc: 'Upload a FinLedger JSON file or paste JSON below. Every quarter is validated for positive balance-sheet accounts and exact Assets = Liabilities + Equity reconciliation before loading.',
    importFileLabel: 'Choose JSON File',
    importPasteLabel: 'Or Paste Dataset JSON',
    importCancel: 'Cancel',
    importApply: 'Validate & Load',
    waterfallTitle: 'Profit Waterfall Bridge',
    waterfallBadge: (p, pf, d) => `${p}${pf ? ' [Pro-Forma]' : ''} · Sum Δ ${d}`,
    trendTitle: 'Multi-Period Trend (Click Period · Hover Inspect)',
    legendRev: 'Revenue',
    legendGp: 'Gross Profit',
    legendNi: 'Net Income',
    tabIncome: 'Income Statement (Budget vs Actual)',
    tabBalance: 'Balance Sheet',
    tabCashflow: 'Cash Flow Statement',
    stmtHintIncome: 'Click any row for 12Q drill-down',
    stmtHintBalance: 'Double-entry closed · All lines > 0',
    stmtHintCashflow: 'Indirect OCF reconciled to Ending Cash',
    stmtFooter: (bs, cf) => `<span><strong>${bs.period || ''}</strong> Balance Check: <strong>A ${bs.a}</strong> = L ${bs.l} + E ${bs.e}</span><span>Ending Cash: <strong>${cf.cash}</strong> · ΔWC: ${cf.wc}</span>`,
    dupontTitle: 'Interactive DuPont ROE Tree',
    toggleDupont: 'Collapse / Expand',
    kpiRev: 'Revenue',
    kpiGp: 'Gross Profit',
    kpiOp: 'Operating Income',
    kpiNi: 'Net Income',
    kpiRoeQ: 'Annualized ROE',
    kpiRoeA: 'Full-Year ROE',
    kpiOcf: 'Operating Cash Flow',
    margin: 'Margin',
    roa: 'ROA',
    yoy: 'YoY',
    qoq: 'QoQ',
    wfLabels: {
      revenue: 'Revenue',
      cogs: '- COGS',
      grossProfit: 'Gross Profit',
      rdExpense: '- R&D',
      sgaExpense: '- SG&A',
      operatingIncome: 'Operating Inc.',
      intTax: '- Int. & Tax',
      netIncome: 'Net Income'
    },
    incHeaders: ['Line Item', 'Actual', 'Budget', 'Variance', 'Var %'],
    bsHeaders: ['Balance Sheet Account', 'Amount (CNY M)', '% of Assets'],
    cfHeaders: ['Cash Flow Line Item', 'Amount (CNY M)'],
    incLabels: {
      revenue: 'Revenue (营业收入)',
      cogs: 'Cost of Goods Sold (营业成本)',
      grossProfit: 'Gross Profit (毛利)',
      rdExpense: 'R&D Expenses (研发费用)',
      sgaExpense: 'SG&A Expenses (销售与管理费用)',
      operatingIncome: 'Operating Income (营业利润)',
      interestExpense: 'Interest Expense (利息费用)',
      taxExpense: 'Income Tax Expense (所得税费用)',
      netIncome: 'Net Income (净利润)'
    },
    bsLabels: {
      cash: 'Cash & Equivalents (货币资金)',
      accountsReceivable: 'Accounts Receivable (应收账款)',
      inventory: 'Inventory (存货)',
      currentAssets: 'Total Current Assets (流动资产合计)',
      ppe: 'Property, Plant & Equipment (固定资产)',
      intangibleAssets: 'Intangible Assets (无形资产)',
      nonCurrentAssets: 'Total Non-Current Assets (非流动资产合计)',
      totalAssets: 'Total Assets (资产总计)',
      accountsPayable: 'Accounts Payable (应付账款)',
      shortTermDebt: 'Short-Term Debt (短期借款)',
      accruedLiabilities: 'Accrued Liabilities (应付及其他流动负债)',
      currentLiabilities: 'Total Current Liabilities (流动负债合计)',
      longTermDebt: 'Long-Term Debt (长期借款)',
      totalLiabilities: 'Total Liabilities (负债合计)',
      paidInCapital: 'Paid-in Capital (实收资本)',
      retainedEarnings: 'Retained Earnings (留存收益)',
      totalEquity: 'Total Shareholders Equity (所有者权益合计)'
    },
    cfLabels: {
      netIncome: 'Net Income (净利润)',
      depreciation: 'Depreciation & Amortization (折旧与摊销)',
      workingCapChange: 'Working Capital Changes (营运资金变动)',
      operatingCashFlow: 'Operating Cash Flow (经营活动现金流净额)',
      capex: 'Capital Expenditures (资本性支出)',
      investingCashFlow: 'Investing Cash Flow (投资活动现金流净额)',
      debtRepayment: 'Debt Repayment (偿还债务)',
      dividends: 'Dividends Paid (分红支出)',
      financingCashFlow: 'Financing Cash Flow (筹资活动现金流净额)',
      netCashChange: 'Net Change in Cash (现金净增加额)',
      endingCash: 'Ending Cash Balance (期末现金余额)'
    },
    dpRoot: 'Return on Equity (ROE)',
    dpFormulaLabel: 'Net Margin × Asset Turnover × Equity Multiplier',
    dpNetMargin: 'Net Profit Margin',
    dpAssetTurnover: 'Asset Turnover',
    dpEquityMult: 'Equity Multiplier',
    dpAnnNi: 'Ann. NI',
    dpAnnRev: 'Ann. Rev',
    dpAssets: 'Assets',
    dpEquity: 'Equity',
    dpReconciled: 'Reconciled',
    drillPrefix: '12Q Drill-Down',
    drillStats: (p, a, b) => `${p} · Actual ${a} vs Budget ${b}`,
    ttAmount: 'Amount',
    ttRevShare: '% of Rev',
    ttRunEnd: 'Running End',
    ttActual: 'Actual',
    ttBudget: 'Budget',
    ttVar: 'Var',
    unitSuffix: 'M'
  },
  zh: {
    pageTitle: 'FinLedger — 财务报表、杜邦 ROE 与敏感性推演看板',
    entityDefault: '青峰精密制造有限公司',
    unitDefault: '百万元人民币',
    freqQ: '按季度 (12Q)',
    freqA: '按年度 (FY)',
    periodLabel: '报告期',
    whatIf: '敏感性推演',
    langBtn: 'EN',
    themeLight: '亮色',
    themeDark: '暗色',
    importJson: '导入 JSON',
    exportCsv: '导出 CSV',
    exportJson: '导出 JSON',
    scenTag: (p) => `模拟敏感性推演 · ${p}`,
    scenRev: '营收变动',
    scenCogs: '成本率变动',
    scenOpex: '费用变动',
    reset: '重置',
    baselineImpact: '基准情景 (净利润变动 0.00)',
    proFormaImpact: (sign, val) => `模拟净利润 ${sign}${val} 百万`,
    idVerified: (d) => `资产=负债+权益 已校验 (${d})`,
    idWarn: (d) => `资产负债不平 Δ ${d}`,
    importErr: (m) => `导入已拦截：${m}`,
    importEmpty: '请选择 JSON 文件或粘贴财务数据集 JSON。',
    importDialogTitle: '导入财务数据集 (JSON)',
    importDialogDesc: '上传 FinLedger JSON 文件或在下方粘贴 JSON。系统将校验全季度资产负债非负性与「资产 = 负债 + 权益」零误差配平后再加载。',
    importFileLabel: '选择 JSON 文件',
    importPasteLabel: '或直接粘贴数据集 JSON',
    importCancel: '取消',
    importApply: '校验并加载',
    waterfallTitle: '利润瀑布桥 (Profit Waterfall)',
    waterfallBadge: (p, pf, d) => `${p}${pf ? ' [模拟情景]' : ''} · 加总差额 ${d}`,
    trendTitle: '多期趋势联动 (点击切换报告期 · 悬停查看明细)',
    legendRev: '营业收入',
    legendGp: '毛利',
    legendNi: '净利润',
    tabIncome: '利润表 (预算 vs 实际)',
    tabBalance: '资产负债表',
    tabCashflow: '现金流量表',
    stmtHintIncome: '点击任意科目下钻 12 季趋势',
    stmtHintBalance: '复式记账闭合 · 全科目严格为正',
    stmtHintCashflow: '经营现金流与期末现金严格勾稽',
    stmtFooter: (bs, cf) => `<span><strong>${bs.period || ''}</strong> 复式勾稽：<strong>总资产 ${bs.a}</strong> = 负债 ${bs.l} + 权益 ${bs.e}</span><span>期末现金 <strong>${cf.cash}</strong> · ΔWC ${cf.wc}</span>`,
    dupontTitle: '交互式杜邦 ROE 拆解树',
    toggleDupont: '折叠 / 展开',
    kpiRev: '营业收入',
    kpiGp: '毛利',
    kpiOp: '营业利润',
    kpiNi: '净利润',
    kpiRoeQ: '年化净资产收益率 (ROE)',
    kpiRoeA: '全年度净资产收益率 (ROE)',
    kpiOcf: '经营活动现金流',
    margin: '利润率',
    roa: '总资产报酬率',
    yoy: '同比',
    qoq: '环比',
    wfLabels: {
      revenue: '营业收入',
      cogs: '- 营业成本',
      grossProfit: '毛利',
      rdExpense: '- 研发费用',
      sgaExpense: '- 销管费用',
      operatingIncome: '营业利润',
      intTax: '- 息税',
      netIncome: '净利润'
    },
    incHeaders: ['利润表科目', '实际值', '预算值', '差异额', '差异率'],
    bsHeaders: ['资产负债表科目', '金额 (百万元)', '占总资产比'],
    cfHeaders: ['现金流量表科目', '金额 (百万元)'],
    incLabels: {
      revenue: '营业收入 (Revenue)',
      cogs: '营业成本 (COGS)',
      grossProfit: '毛利 (Gross Profit)',
      rdExpense: '研发费用 (R&D)',
      sgaExpense: '销售与管理费用 (SG&A)',
      operatingIncome: '营业利润 (Operating Income)',
      interestExpense: '利息费用 (Interest)',
      taxExpense: '所得税费用 (Income Tax)',
      netIncome: '净利润 (Net Income)'
    },
    bsLabels: {
      cash: '货币资金 (Cash & Equivalents)',
      accountsReceivable: '应收账款 (Accounts Receivable)',
      inventory: '存货 (Inventory)',
      currentAssets: '流动资产合计 (Total Current Assets)',
      ppe: '固定资产 (PP&E)',
      intangibleAssets: '无形资产 (Intangible Assets)',
      nonCurrentAssets: '非流动资产合计 (Non-Current Assets)',
      totalAssets: '资产总计 (Total Assets)',
      accountsPayable: '应付账款 (Accounts Payable)',
      shortTermDebt: '短期借款 (Short-Term Debt)',
      accruedLiabilities: '应付及其他流动负债 (Accrued Liabilities)',
      currentLiabilities: '流动负债合计 (Current Liabilities)',
      longTermDebt: '长期借款 (Long-Term Debt)',
      totalLiabilities: '负债合计 (Total Liabilities)',
      paidInCapital: '实收资本 (Paid-in Capital)',
      retainedEarnings: '留存收益 (Retained Earnings)',
      totalEquity: '所有者权益合计 (Total Equity)'
    },
    cfLabels: {
      netIncome: '净利润 (Net Income)',
      depreciation: '折旧与摊销 (D&A)',
      workingCapChange: '营运资金变动 (Working Capital)',
      operatingCashFlow: '经营活动现金流净额 (Operating CF)',
      capex: '资本性支出 (CapEx)',
      investingCashFlow: '投资活动现金流净额 (Investing CF)',
      debtRepayment: '偿还债务 (Debt Repayment)',
      dividends: '分红支出 (Dividends)',
      financingCashFlow: '筹资活动现金流净额 (Financing CF)',
      netCashChange: '现金净增加额 (Net Cash Change)',
      endingCash: '期末现金余额 (Ending Cash)'
    },
    dpRoot: '净资产收益率 (ROE)',
    dpFormulaLabel: '销售净利率 × 总资产周转率 × 权益乘数',
    dpNetMargin: '销售净利率',
    dpAssetTurnover: '总资产周转率',
    dpEquityMult: '权益乘数',
    dpAnnNi: '年化净利',
    dpAnnRev: '年化营收',
    dpAssets: '总资产',
    dpEquity: '净资产',
    dpReconciled: '已校验配平',
    drillPrefix: '12 季科目下钻',
    drillStats: (p, a, b) => `${p} · 实际 ${a} vs 预算 ${b}`,
    ttAmount: '金额',
    ttRevShare: '占营收比',
    ttRunEnd: '累计结余',
    ttActual: '实际值',
    ttBudget: '预算值',
    ttVar: '差异',
    unitSuffix: '百万'
  }
};

const state = {
  raw: null,
  quarters: [],
  annuals: [],
  freq: 'quarterly',
  periodIdx: 11,
  statement: 'income',
  dupontExpanded: true,
  dupontBranches: { margin: true, turnover: true, leverage: true },
  theme: detectInitialTheme(),
  themePinned: hasPinnedTheme(),
  lang: detectInitialLang(),
  scenario: { revDeltaPct: 0, cogsRatioDeltaPct: 0, opexDeltaPct: 0 },
  drillKey: 'revenue',
  wfHitboxes: [],
  trendHitboxes: [],
  drillHitboxes: [],
  hoverTrendIdx: null,
  hoverWfIdx: null,
  hoverDrillIdx: null,
  lastExport: null
};

const els = {
  entityLabel: document.getElementById('entityLabel'),
  btnFreqQ: document.getElementById('btnFreqQ'),
  btnFreqA: document.getElementById('btnFreqA'),
  periodLabel: document.getElementById('periodLabel'),
  periodSelect: document.getElementById('periodSelect'),
  identityBadge: document.getElementById('identityBadge'),
  globalAlert: document.getElementById('globalAlert'),
  kpiStrip: document.getElementById('kpiStrip'),
  waterfallTitle: document.getElementById('waterfallTitle'),
  waterfallBadge: document.getElementById('waterfallBadge'),
  waterfallCanvas: document.getElementById('waterfallCanvas'),
  trendTitle: document.getElementById('trendTitle'),
  legendRev: document.getElementById('legendRev'),
  legendGp: document.getElementById('legendGp'),
  legendNi: document.getElementById('legendNi'),
  trendCanvas: document.getElementById('trendCanvas'),
  tabIncome: document.getElementById('tabIncome'),
  tabBalance: document.getElementById('tabBalance'),
  tabCashflow: document.getElementById('tabCashflow'),
  stmtHint: document.getElementById('stmtHint'),
  stmtTableCaption: document.getElementById('stmtTableCaption'),
  statementHead: document.getElementById('statementHead'),
  statementBody: document.getElementById('statementBody'),
  stmtFooter: document.getElementById('stmtFooter'),
  dupontTitle: document.getElementById('dupontTitle'),
  dupontContainer: document.getElementById('dupontContainer'),
  btnToggleDupont: document.getElementById('btnToggleDupont'),
  drillTitle: document.getElementById('drillTitle'),
  drillStats: document.getElementById('drillStats'),
  drillCanvas: document.getElementById('drillCanvas'),
  btnScenario: document.getElementById('btnScenario'),
  scenarioBar: document.getElementById('scenarioBar'),
  scenTag: document.getElementById('scenTag'),
  scenRevLabel: document.getElementById('scenRevLabel'),
  scenCogsLabel: document.getElementById('scenCogsLabel'),
  scenOpexLabel: document.getElementById('scenOpexLabel'),
  scenRev: document.getElementById('scenRev'),
  scenCogs: document.getElementById('scenCogs'),
  scenOpex: document.getElementById('scenOpex'),
  scenRevVal: document.getElementById('scenRevVal'),
  scenCogsVal: document.getElementById('scenCogsVal'),
  scenOpexVal: document.getElementById('scenOpexVal'),
  scenImpact: document.getElementById('scenImpact'),
  btnResetScenario: document.getElementById('btnResetScenario'),
  btnLang: document.getElementById('btnLang'),
  btnTheme: document.getElementById('btnTheme'),
  btnImportOpen: document.getElementById('btnImportOpen'),
  importDialog: document.getElementById('importDialog'),
  importDialogTitle: document.getElementById('importDialogTitle'),
  importDialogDesc: document.getElementById('importDialogDesc'),
  importFileLabel: document.getElementById('importFileLabel'),
  importPasteLabel: document.getElementById('importPasteLabel'),
  fileImport: document.getElementById('fileImport'),
  importJsonText: document.getElementById('importJsonText'),
  importAlert: document.getElementById('importAlert'),
  btnImportCancel: document.getElementById('btnImportCancel'),
  btnImportCloseX: document.getElementById('btnImportCloseX'),
  btnImportApply: document.getElementById('btnImportApply'),
  btnExportCsv: document.getElementById('btnExportCsv'),
  btnExportJson: document.getElementById('btnExportJson'),
  tooltip: document.getElementById('chartTooltip')
};

const t = () => I18N[state.lang] || I18N.en;

function applyTheme(theme, persist = false) {
  state.theme = theme === 'light' ? 'light' : 'dark';
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (persist) {
    state.themePinned = true;
    if (meta) meta.content = state.theme;
    document.documentElement.setAttribute('data-theme', state.theme);
    try { window.localStorage.setItem('finledger_theme', state.theme); } catch { /* ignore */ }
  } else if (state.themePinned) {
    if (meta) meta.content = state.theme;
    document.documentElement.setAttribute('data-theme', state.theme);
  }
  if (els.btnTheme) {
    const tr = t();
    els.btnTheme.textContent = state.theme === 'dark' ? tr.themeLight : tr.themeDark;
  }
}

function showGlobalAlert(msg) {
  if (!msg) {
    els.globalAlert.textContent = '';
    els.globalAlert.classList.add('hidden');
    return;
  }
  els.globalAlert.textContent = msg;
  els.globalAlert.classList.remove('hidden');
}

function showDialogAlert(msg) {
  if (!msg) {
    els.importAlert.textContent = '';
    els.importAlert.classList.add('hidden');
    return;
  }
  els.importAlert.textContent = msg;
  els.importAlert.classList.remove('hidden');
}

function currentDrillLabel() {
  return t().incLabels[state.drillKey] || state.drillKey;
}

function updateEntityLabel() {
  const tr = t();
  const meta = state.raw?.meta;
  if (state.lang === 'zh') {
    const entity = meta?.entityZh || (meta?.entity && !/Qingfeng/i.test(meta.entity) ? meta.entity : tr.entityDefault);
    els.entityLabel.textContent = `${entity} · ${tr.unitDefault}`;
  } else {
    els.entityLabel.textContent = `${meta?.entity || tr.entityDefault} · ${meta?.currency || 'CNY'} ${meta?.unit || 'Millions'}`;
  }
}

function updateStatementMeta() {
  const tr = t();
  if (state.statement === 'balance') {
    els.stmtHint.textContent = tr.stmtHintBalance;
    els.stmtTableCaption.textContent = tr.tabBalance;
  } else if (state.statement === 'cashflow') {
    els.stmtHint.textContent = tr.stmtHintCashflow;
    els.stmtTableCaption.textContent = tr.tabCashflow;
  } else {
    els.stmtHint.textContent = tr.stmtHintIncome;
    els.stmtTableCaption.textContent = tr.tabIncome;
  }
}

function applyLanguage() {
  const tr = t();
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
  document.title = tr.pageTitle;
  updateEntityLabel();
  els.btnFreqQ.textContent = tr.freqQ;
  els.btnFreqA.textContent = tr.freqA;
  els.periodLabel.textContent = tr.periodLabel;
  els.btnScenario.textContent = tr.whatIf;
  els.btnLang.textContent = tr.langBtn;
  els.btnTheme.textContent = state.theme === 'dark' ? tr.themeLight : tr.themeDark;
  els.btnImportOpen.textContent = tr.importJson;
  els.btnExportCsv.textContent = tr.exportCsv;
  els.btnExportJson.textContent = tr.exportJson;
  els.scenRevLabel.textContent = tr.scenRev;
  els.scenCogsLabel.textContent = tr.scenCogs;
  els.scenOpexLabel.textContent = tr.scenOpex;
  els.btnResetScenario.textContent = tr.reset;
  els.waterfallTitle.textContent = tr.waterfallTitle;
  els.trendTitle.textContent = tr.trendTitle;
  els.legendRev.textContent = tr.legendRev;
  els.legendGp.textContent = tr.legendGp;
  els.legendNi.textContent = tr.legendNi;
  els.tabIncome.textContent = tr.tabIncome;
  els.tabBalance.textContent = tr.tabBalance;
  els.tabCashflow.textContent = tr.tabCashflow;
  els.dupontTitle.textContent = tr.dupontTitle;
  els.btnToggleDupont.textContent = tr.toggleDupont;
  els.importDialogTitle.textContent = tr.importDialogTitle;
  els.importDialogDesc.textContent = tr.importDialogDesc;
  els.importFileLabel.textContent = tr.importFileLabel;
  els.importPasteLabel.textContent = tr.importPasteLabel;
  els.btnImportCancel.textContent = tr.importCancel;
  els.btnImportApply.textContent = tr.importApply;
  updateStatementMeta();
}

function getPalette() {
  const s = getComputedStyle(document.documentElement);
  return {
    bg: s.getPropertyValue('--surface').trim() || '#111c25',
    grid: s.getPropertyValue('--grid').trim() || '#1e3140',
    border: s.getPropertyValue('--border').trim() || '#5c7386',
    text: s.getPropertyValue('--text').trim() || '#f1f5f7',
    muted: s.getPropertyValue('--muted').trim() || '#a2b6c7',
    accent: s.getPropertyValue('--accent').trim() || '#e5b95c',
    blue: s.getPropertyValue('--blue').trim() || '#5cb8eb',
    teal: s.getPropertyValue('--teal').trim() || '#2dd4bf',
    amber: s.getPropertyValue('--amber').trim() || '#f0b94b',
    red: s.getPropertyValue('--red').trim() || '#ff7a8a',
    tintBlue: s.getPropertyValue('--tint-blue').trim() || 'rgba(92, 184, 235, 0.14)'
  };
}

function activeList() {
  const base = state.freq === 'quarterly' ? state.quarters : state.annuals;
  return applyScenarioToSeries(base, state.periodIdx, state.scenario);
}

function activeBaseRecord() {
  const list = state.freq === 'quarterly' ? state.quarters : state.annuals;
  return list[Math.min(state.periodIdx, list.length - 1)];
}

function activeRecord() {
  const list = activeList();
  return list[Math.min(state.periodIdx, list.length - 1)];
}

function getComparisonRecords() {
  const list = activeList();
  const idx = Math.min(state.periodIdx, list.length - 1);
  if (state.freq === 'quarterly') {
    return {
      prevQ: idx >= 1 ? list[idx - 1] : null,
      prevY: idx >= 4 ? list[idx - 4] : null
    };
  }
  return { prevQ: null, prevY: idx >= 1 ? list[idx - 1] : null };
}

function populatePeriodSelect() {
  const list = activeList();
  els.periodSelect.innerHTML = list.map((r, i) => `<option value="${i}">${r.period}</option>`).join('');
  state.periodIdx = Math.min(state.periodIdx, list.length - 1);
  els.periodSelect.value = String(state.periodIdx);
}

function showTooltip(e, html) {
  els.tooltip.innerHTML = html;
  els.tooltip.classList.remove('hidden');
  const pad = 14;
  let x = e.clientX + pad;
  let y = e.clientY + pad;
  const r = els.tooltip.getBoundingClientRect();
  if (x + r.width > window.innerWidth - 8) x = e.clientX - r.width - pad;
  if (y + r.height > window.innerHeight - 8) y = e.clientY - r.height - pad;
  els.tooltip.style.left = `${Math.max(8, x)}px`;
  els.tooltip.style.top = `${Math.max(8, y)}px`;
}

function hideTooltip() {
  els.tooltip.classList.add('hidden');
}

function renderAll() {
  const tr = t();
  const rec = activeRecord();
  const baseRec = activeBaseRecord();
  const { prevQ, prevY } = getComparisonRecords();
  const kpis = computeKpis(rec, prevQ, prevY);
  const wf = buildWaterfallBridge(rec);

  const balanced = Math.abs(kpis.balanceIdentityDiff) < 1e-6;
  els.identityBadge.textContent = balanced
    ? tr.idVerified(fmtFixed2(kpis.balanceIdentityDiff))
    : tr.idWarn(fmtFixed2(kpis.balanceIdentityDiff));
  els.identityBadge.classList.toggle('badge-warn', !balanced);
  els.waterfallBadge.textContent = tr.waterfallBadge(rec.period, rec.isProForma, fmtFixed2(wf.discrepancy));
  els.scenTag.textContent = tr.scenTag(rec.period);

  const niDelta = round2(rec.incomeStatement.netIncome - baseRec.incomeStatement.netIncome);
  els.scenImpact.textContent = rec.isProForma
    ? tr.proFormaImpact(niDelta >= 0 ? '+' : '', fmtNum(niDelta))
    : tr.baselineImpact;

  renderKpis(kpis);
  drawWaterfall(wf, rec.incomeStatement.revenue);
  drawTrend();
  renderStatementTable(rec);
  renderDupont(kpis);
  drawDrilldown();
}

function renderKpis(k) {
  const tr = t();
  const roeYoy = k.dupont.roeDeltaYoy;
  const roeQoq = k.dupont.roeDeltaQoq;
  const cards = [
    { label: tr.kpiRev, value: fmtNum(k.revenue), yoy: k.yoy?.revenue, qoq: k.qoq?.revenue },
    { label: tr.kpiGp, value: fmtNum(k.grossProfit), sub: `${tr.margin} ${fmtRatioPct(k.grossMargin)}`, yoy: k.yoy?.grossProfit },
    { label: tr.kpiOp, value: fmtNum(k.operatingIncome), sub: `${tr.margin} ${fmtRatioPct(k.operatingMargin)}`, yoy: k.yoy?.operatingIncome },
    { label: tr.kpiNi, value: fmtNum(k.netIncome), sub: `${tr.margin} ${fmtRatioPct(k.netMargin)}`, yoy: k.yoy?.netIncome },
    {
      label: state.freq === 'quarterly' ? tr.kpiRoeQ : tr.kpiRoeA,
      value: fmtRatioPct(k.dupont.roe),
      sub: `${tr.roa} ${fmtRatioPct(k.roa)}`,
      ppYoy: roeYoy,
      ppQoq: roeQoq
    },
    { label: tr.kpiOcf, value: fmtNum(k.operatingCashFlow), yoy: k.yoy?.operatingCashFlow, qoq: k.qoq?.operatingCashFlow }
  ];

  els.kpiStrip.innerHTML = cards.map((c) => {
    const yoyClass = c.yoy == null ? 'delta-muted' : (c.yoy >= 0 ? 'delta-pos' : 'delta-neg');
    const qoqClass = c.qoq == null ? 'delta-muted' : (c.qoq >= 0 ? 'delta-pos' : 'delta-neg');
    const ppYoyClass = c.ppYoy == null ? 'delta-muted' : (c.ppYoy >= 0 ? 'delta-pos' : 'delta-neg');
    return `
      <div class="kpi-card">
        <div class="kpi-label">${c.label}</div>
        <div class="kpi-value">${c.value}</div>
        <div class="kpi-deltas">
          ${c.yoy !== undefined ? `<span class="${yoyClass}">${tr.yoy} ${fmtPct(c.yoy)}</span>` : ''}
          ${c.qoq !== undefined ? `<span class="${qoqClass}">${tr.qoq} ${fmtPct(c.qoq)}</span>` : ''}
          ${c.ppYoy !== undefined ? `<span class="${ppYoyClass}">${tr.yoy} ${fmtPp(c.ppYoy)}</span>` : ''}
          ${c.sub ? `<span class="delta-muted">${c.sub}</span>` : ''}
        </div>
      </div>`;
  }).join('');
}

function setupCanvas(canvas, w, h) {
  const pal = getPalette();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, w, h);
  return { ctx, pal };
}

function drawWaterfall(wf, totalRev) {
  const tr = t();
  const W = 640, H = 206;
  const { ctx, pal } = setupCanvas(els.waterfallCanvas, W, H);
  const pad = { l: 50, r: 16, t: 22, b: 30 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;

  const rawMax = Math.max(...wf.segments.map((s) => Math.max(s.start, s.end, 1))) * 1.08;
  const yScale = niceScale(0, rawMax, 5);
  const mapY = (v) => pad.t + ((yScale.max - v) / Math.max(1e-6, yScale.max - yScale.min)) * ph;

  ctx.strokeStyle = pal.grid;
  ctx.lineWidth = 1;
  for (const val of yScale.ticks) {
    const y = mapY(val);
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
    ctx.fillStyle = pal.muted;
    ctx.font = '10px "Cascadia Mono", Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(String(val), pad.l - 7, y + 3.5);
  }

  const slotW = pw / wf.segments.length;
  const barW = slotW * 0.56;
  state.wfHitboxes = [];

  wf.segments.forEach((seg, i) => {
    const displayLabel = tr.wfLabels[seg.key] || seg.label;
    const cx = pad.l + (i + 0.5) * slotW;
    const yTop = mapY(Math.max(seg.start, seg.end));
    const yBot = mapY(Math.min(seg.start, seg.end));
    const h = Math.max(2, yBot - yTop);
    const isHov = state.hoverWfIdx === i;

    ctx.fillStyle = seg.type === 'total' ? pal.blue : seg.type === 'subtotal' ? pal.teal : pal.red;
    ctx.globalAlpha = isHov ? 1.0 : 0.9;
    ctx.fillRect(cx - barW / 2, yTop, barW, h);
    ctx.globalAlpha = 1.0;
    if (isHov) {
      ctx.strokeStyle = pal.text;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - barW / 2, yTop, barW, h);
    }

    if (i < wf.segments.length - 1) {
      const nextCx = pad.l + (i + 1.5) * slotW;
      const connY = mapY(seg.end);
      ctx.strokeStyle = pal.border;
      ctx.globalAlpha = 0.55;
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(cx + barW / 2, connY); ctx.lineTo(nextCx - barW / 2, connY); ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1.0;
    }

    ctx.fillStyle = pal.text;
    ctx.font = '10px "Cascadia Mono", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(seg.value.toFixed(1), cx, Math.max(pad.t - 6, yTop - 5));

    ctx.fillStyle = isHov ? pal.accent : pal.muted;
    ctx.font = '10px "Segoe UI", "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(displayLabel, cx, H - 10);

    state.wfHitboxes.push({
      idx: i,
      x0: cx - barW / 2 - 4,
      x1: cx + barW / 2 + 4,
      seg,
      displayLabel,
      revShare: (seg.value / Math.max(totalRev, 1e-6)) * 100
    });
  });
}

function drawTrend() {
  const list = activeList();
  const W = 640, H = 206;
  const { ctx, pal } = setupCanvas(els.trendCanvas, W, H);
  const pad = { l: 50, r: 20, t: 18, b: 30 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;
  const innerPad = 24;
  const plotLeft = pad.l;
  const plotRight = pad.l + pw;

  const rawMax = Math.max(...list.map((r) => r.incomeStatement.revenue), 1) * 1.08;
  const yScale = niceScale(0, rawMax, 5);
  const mapX = (i) => list.length === 1
    ? plotLeft + pw / 2
    : plotLeft + innerPad + (i / (list.length - 1)) * (pw - 2 * innerPad);
  const mapY = (v) => pad.t + ((yScale.max - v) / Math.max(1e-6, yScale.max - yScale.min)) * ph;

  ctx.strokeStyle = pal.grid;
  ctx.lineWidth = 1;
  for (const val of yScale.ticks) {
    const y = mapY(val);
    ctx.beginPath(); ctx.moveTo(plotLeft, y); ctx.lineTo(plotRight, y); ctx.stroke();
    ctx.fillStyle = pal.muted;
    ctx.font = '10px "Cascadia Mono", Consolas, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(String(val), plotLeft - 7, y + 3.5);
  }

  // Active-period highlight bar clamped strictly inside [plotLeft, plotRight]
  const selX = mapX(state.periodIdx);
  const stepX = list.length > 1 ? (pw - 2 * innerPad) / (list.length - 1) : 44;
  const hlW = Math.min(32, Math.max(18, stepX * 0.72));
  const hlLeft = Math.max(plotLeft, Math.min(plotRight - hlW, selX - hlW / 2));
  ctx.fillStyle = pal.tintBlue;
  ctx.fillRect(hlLeft, pad.t, hlW, ph);
  ctx.strokeStyle = pal.accent;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1;
  ctx.strokeRect(hlLeft + 0.5, pad.t + 0.5, hlW - 1, ph - 1);
  ctx.globalAlpha = 1.0;

  if (state.hoverTrendIdx !== null && state.hoverTrendIdx < list.length) {
    const hx = mapX(state.hoverTrendIdx);
    ctx.strokeStyle = pal.muted;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(hx, pad.t); ctx.lineTo(hx, pad.t + ph); ctx.stroke();
    ctx.setLineDash([]);
  }

  const series = [
    { key: 'revenue', color: pal.blue },
    { key: 'grossProfit', color: pal.teal },
    { key: 'netIncome', color: pal.amber }
  ];

  for (const s of series) {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    list.forEach((r, i) => {
      const x = mapX(i), y = mapY(r.incomeStatement[s.key]);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();

    list.forEach((r, i) => {
      const x = mapX(i), y = mapY(r.incomeStatement[s.key]);
      const active = i === state.periodIdx || i === state.hoverTrendIdx;
      ctx.fillStyle = active ? pal.text : s.color;
      ctx.beginPath();
      ctx.arc(x, y, active ? 4.5 : 2.8, 0, Math.PI * 2);
      ctx.fill();
      if (active) {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    });
  }

  state.trendHitboxes = [];
  ctx.font = '9.5px "Cascadia Mono", Consolas, monospace';
  ctx.textAlign = 'center';
  list.forEach((r, i) => {
    const x = mapX(i);
    ctx.fillStyle = i === state.periodIdx ? pal.accent : pal.muted;
    ctx.fillText(r.period, x, H - 10);
    state.trendHitboxes.push({ idx: i, x, rec: r });
  });
}

function renderStatementTable(rec) {
  const tr = t();
  updateStatementMeta();

  if (state.statement === 'income') {
    els.statementHead.innerHTML = `<tr>${tr.incHeaders.map((h) => `<th scope="col">${h}</th>`).join('')}</tr>`;
    const rows = computeIncomeVarianceRows(rec);
    els.statementBody.innerHTML = rows.map((r) => {
      const displayLabel = tr.incLabels[r.key] || r.label;
      return `
      <tr class="clickable${r.bold ? ' row-bold' : ''}${state.drillKey === r.key ? ' selected-row' : ''}" data-key="${r.key}" tabindex="0" aria-selected="${state.drillKey === r.key ? 'true' : 'false'}">
        <th scope="row">${displayLabel}</th>
        <td>${fmtNum(r.actual)}</td>
        <td>${fmtNum(r.budget)}</td>
        <td><span class="var-pill ${r.favorable ? 'var-fav' : 'var-unfav'}">${r.variance >= 0 ? '+' : ''}${fmtNum(r.variance)}</span></td>
        <td><span class="var-pill ${r.favorable ? 'var-fav' : 'var-unfav'}">${fmtPct(r.variancePct)}</span></td>
      </tr>`;
    }).join('');

    els.statementBody.querySelectorAll('tr.clickable').forEach((rowEl) => {
      const activate = () => {
        state.drillKey = rowEl.dataset.key;
        renderStatementTable(rec);
        drawDrilldown();
      };
      rowEl.addEventListener('click', activate);
      rowEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          activate();
        }
      });
    });
  } else if (state.statement === 'balance') {
    const bs = rec.balanceSheet;
    const rows = [
      ['cash', bs.cash, false],
      ['accountsReceivable', bs.accountsReceivable, false],
      ['inventory', bs.inventory, false],
      ['currentAssets', bs.currentAssets, true],
      ['ppe', bs.ppe, false],
      ['intangibleAssets', bs.intangibleAssets, false],
      ['nonCurrentAssets', bs.nonCurrentAssets, true],
      ['totalAssets', bs.totalAssets, true],
      ['accountsPayable', bs.accountsPayable, false],
      ['shortTermDebt', bs.shortTermDebt, false],
      ['accruedLiabilities', bs.accruedLiabilities, false],
      ['currentLiabilities', bs.currentLiabilities, true],
      ['longTermDebt', bs.longTermDebt, false],
      ['totalLiabilities', bs.totalLiabilities, true],
      ['paidInCapital', bs.paidInCapital, false],
      ['retainedEarnings', bs.retainedEarnings, false],
      ['totalEquity', bs.totalEquity, true]
    ];
    els.statementHead.innerHTML = `<tr>${tr.bsHeaders.map((h) => `<th scope="col">${h}</th>`).join('')}</tr>`;
    els.statementBody.innerHTML = rows.map(([key, val, bold]) => `
      <tr class="${bold ? 'row-bold' : ''}">
        <th scope="row">${tr.bsLabels[key]}</th>
        <td>${fmtNum(val)}</td>
        <td>${((val / bs.totalAssets) * 100).toFixed(1)}%</td>
      </tr>`).join('');
  } else {
    const cf = rec.cashFlow;
    const rows = [
      ['netIncome', cf.netIncome, false],
      ['depreciation', cf.depreciation, false],
      ['workingCapChange', cf.workingCapChange, false],
      ['operatingCashFlow', cf.operatingCashFlow, true],
      ['capex', cf.capex, false],
      ['investingCashFlow', cf.investingCashFlow, true],
      ['debtRepayment', cf.debtRepayment, false],
      ['dividends', cf.dividends, false],
      ['financingCashFlow', cf.financingCashFlow, true],
      ['netCashChange', cf.netCashChange, true],
      ['endingCash', cf.endingCash, true]
    ];
    els.statementHead.innerHTML = `<tr>${tr.cfHeaders.map((h) => `<th scope="col">${h}</th>`).join('')}</tr>`;
    els.statementBody.innerHTML = rows.map(([key, val, bold]) => `
      <tr class="${bold ? 'row-bold' : ''}">
        <th scope="row">${tr.cfLabels[key]}</th>
        <td>${fmtNum(val)}</td>
      </tr>`).join('');
  }

  if (els.stmtFooter) {
    const bs = rec.balanceSheet;
    const cf = rec.cashFlow;
    const wcStr = `${cf.workingCapChange >= 0 ? '+' : ''}${fmtNum(cf.workingCapChange)}`;
    els.stmtFooter.innerHTML = tr.stmtFooter(
      { period: rec.period, a: fmtNum(bs.totalAssets), l: fmtNum(bs.totalLiabilities), e: fmtNum(bs.totalEquity) },
      { cash: fmtNum(cf.endingCash), wc: wcStr }
    );
  }
}

function renderDupont(k) {
  const tr = t();
  const dp = k.dupont;
  els.btnToggleDupont.setAttribute('aria-expanded', String(state.dupontExpanded));

  const branches = [
    {
      id: 'margin',
      title: tr.dpNetMargin,
      value: fmtRatioPct(dp.netMargin),
      topLabel: tr.dpAnnNi,
      topVal: fmtNum(dp.annNetIncome),
      botLabel: tr.dpAnnRev,
      botVal: fmtNum(dp.annRevenue)
    },
    {
      id: 'turnover',
      title: tr.dpAssetTurnover,
      value: `${dp.assetTurnover.toFixed(3)}×`,
      topLabel: tr.dpAnnRev,
      topVal: fmtNum(dp.annRevenue),
      botLabel: tr.dpAssets,
      botVal: fmtNum(dp.totalAssets)
    },
    {
      id: 'leverage',
      title: tr.dpEquityMult,
      value: `${dp.equityMultiplier.toFixed(3)}×`,
      topLabel: tr.dpAssets,
      topVal: fmtNum(dp.totalAssets),
      botLabel: tr.dpEquity,
      botVal: fmtNum(dp.totalEquity)
    }
  ];

  const errClean = dp.roeIdentityErr < 1e-6 ? '0.00' : dp.roeIdentityErr.toFixed(4);

  els.dupontContainer.innerHTML = `
    <div class="dp-root">
      <div>
        <div class="kpi-label">${tr.dpRoot}</div>
        <div class="dp-root-sub">${tr.dpFormulaLabel}</div>
      </div>
      <div class="dp-root-val">${fmtRatioPct(dp.roe)}</div>
    </div>
    ${state.dupontExpanded ? `
    <svg class="dp-connectors" viewBox="0 0 300 22" preserveAspectRatio="none" aria-hidden="true">
      <path d="M150 0 V11 M50 11 H250 M50 11 V22 M150 11 V22 M250 11 V22" />
    </svg>
    <div class="dp-factors">
      ${branches.map((b) => {
        const open = state.dupontBranches[b.id] !== false;
        return `
        <div class="dp-branch" data-branch="${b.id}">
          <button type="button" class="dp-branch-btn" data-branch="${b.id}" aria-expanded="${open}">
            <div class="dp-branch-head">
              <span class="dp-node-title">${b.title}</span>
              <span class="dp-chevron" aria-hidden="true">▾</span>
            </div>
            <div class="dp-node-val">${b.value}</div>
          </button>
          ${open ? `
          <div class="dp-stem" aria-hidden="true"></div>
          <div class="dp-leaves">
            <div class="dp-leaf-row"><span class="dp-leaf-label">${b.topLabel}</span><span class="dp-leaf-val">${b.topVal}</span></div>
            <div class="dp-leaf-div" aria-hidden="true"></div>
            <div class="dp-leaf-row"><span class="dp-leaf-label">${b.botLabel}</span><span class="dp-leaf-val">${b.botVal}</span></div>
          </div>` : ''}
        </div>`;
      }).join('')}
    </div>
    <div class="dp-formula">${fmtRatioPct(dp.netMargin)} × ${dp.assetTurnover.toFixed(3)} × ${dp.equityMultiplier.toFixed(3)} = ${fmtRatioPct(dp.roeProduct)} · ${tr.dpReconciled} (Δ ${errClean})</div>
    ` : ''}`;

  els.dupontContainer.querySelectorAll('.dp-branch-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.branch;
      state.dupontBranches[id] = !state.dupontBranches[id];
      const { prevQ, prevY } = getComparisonRecords();
      renderDupont(computeKpis(activeRecord(), prevQ, prevY));
    });
  });
}

function drawDrilldown() {
  const tr = t();
  const W = 460, H = 122;
  const { ctx, pal } = setupCanvas(els.drillCanvas, W, H);

  // Apply scenario strictly to the selected quarter when in quarterly mode
  const qs = state.freq === 'quarterly'
    ? applyScenarioToSeries(state.quarters, state.periodIdx, state.scenario)
    : state.quarters;
  const key = state.drillKey;
  els.drillTitle.textContent = `${tr.drillPrefix}: ${currentDrillLabel()}`;

  const actuals = qs.map((q) => q.incomeStatement[key]);
  const budgets = qs.map((q) => q.budget[key]);
  const rawMin = Math.min(...actuals, ...budgets) * 0.92;
  const rawMax = Math.max(...actuals, ...budgets) * 1.06;
  const yScale = niceScale(Math.max(0, rawMin), rawMax, 4);

  const pad = { l: 44, r: 18, t: 12, b: 22 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;
  const innerPad = 14;

  const mapX = (i) => pad.l + innerPad + (i / Math.max(1, qs.length - 1)) * (pw - 2 * innerPad);
  const mapY = (v) => pad.t + ((yScale.max - v) / Math.max(1e-6, yScale.max - yScale.min)) * ph;

  // Horizontal nice gridlines
  ctx.strokeStyle = pal.grid;
  ctx.lineWidth = 1;
  ctx.fillStyle = pal.muted;
  ctx.font = '9.5px "Cascadia Mono", Consolas, monospace';
  ctx.textAlign = 'right';
  const yTicks = yScale.ticks.length > 5
    ? [yScale.ticks[0], yScale.ticks[Math.floor(yScale.ticks.length / 2)], yScale.ticks[yScale.ticks.length - 1]]
    : yScale.ticks;
  for (const val of yTicks) {
    const y = mapY(val);
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
    ctx.fillText(String(val), pad.l - 6, y + 3);
  }

  // Highlight selected quarter (or active FY's 4 quarters in annual mode)
  const selectedQIdx = state.freq === 'quarterly' ? Math.min(state.periodIdx, qs.length - 1) : -1;
  if (selectedQIdx >= 0) {
    const sx = mapX(selectedQIdx);
    const bandW = 20;
    const bandLeft = Math.max(pad.l, Math.min(pad.l + pw - bandW, sx - bandW / 2));
    ctx.fillStyle = pal.tintBlue;
    ctx.fillRect(bandLeft, pad.t, bandW, ph);
  } else {
    const activeFy = activeRecord();
    const fyIndices = qs.map((q, idx) => (q.year === activeFy.year ? idx : -1)).filter((i) => i >= 0);
    if (fyIndices.length > 0) {
      const x0 = Math.max(pad.l, mapX(fyIndices[0]) - 8);
      const x1 = Math.min(pad.l + pw, mapX(fyIndices[fyIndices.length - 1]) + 8);
      ctx.fillStyle = pal.tintBlue;
      ctx.fillRect(x0, pad.t, x1 - x0, ph);
    }
  }

  if (state.hoverDrillIdx !== null && state.hoverDrillIdx < qs.length) {
    const hx = mapX(state.hoverDrillIdx);
    ctx.strokeStyle = pal.muted;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(hx, pad.t); ctx.lineTo(hx, pad.t + ph); ctx.stroke();
    ctx.setLineDash([]);
  }

  // Dashed Budget series
  ctx.strokeStyle = pal.muted;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  budgets.forEach((v, i) => {
    const x = mapX(i), y = mapY(v);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.setLineDash([]);

  // Solid Actual series
  ctx.strokeStyle = pal.blue;
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  actuals.forEach((v, i) => {
    const x = mapX(i), y = mapY(v);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();

  state.drillHitboxes = [];
  actuals.forEach((v, i) => {
    const x = mapX(i), y = mapY(v);
    const isSel = i === selectedQIdx;
    const isHov = i === state.hoverDrillIdx;
    if (isSel || isHov) {
      ctx.fillStyle = isHov ? pal.text : pal.accent;
      ctx.beginPath(); ctx.arc(x, y, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = pal.blue;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    } else {
      ctx.fillStyle = pal.blue;
      ctx.beginPath(); ctx.arc(x, y, 2.3, 0, Math.PI * 2); ctx.fill();
    }
    state.drillHitboxes.push({ idx: i, x, period: qs[i].period, actual: v, budget: budgets[i] });
  });

  ctx.fillStyle = pal.muted;
  ctx.font = '9.5px "Cascadia Mono", Consolas, monospace';
  ctx.textAlign = 'center';
  const tickIdxs = Array.from(new Set([0, Math.floor((qs.length - 1) / 2), qs.length - 1]));
  tickIdxs.forEach((i) => {
    ctx.fillStyle = i === selectedQIdx ? pal.accent : pal.muted;
    ctx.fillText(qs[i].period, mapX(i), H - 7);
  });

  // Update drillStats strictly for the currently SELECTED period (quarterly or annual)
  if (state.freq === 'quarterly' && selectedQIdx >= 0) {
    els.drillStats.textContent = tr.drillStats(
      qs[selectedQIdx].period,
      fmtNum(actuals[selectedQIdx]),
      fmtNum(budgets[selectedQIdx])
    );
  } else {
    const activeFy = activeRecord();
    els.drillStats.textContent = tr.drillStats(
      activeFy.period,
      fmtNum(activeFy.incomeStatement[key]),
      fmtNum(activeFy.budget[key])
    );
  }
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function loadDataset(raw) {
  state.raw = raw;
  state.quarters = raw.quarters;
  state.annuals = aggregateAnnual(state.quarters);
  state.periodIdx = activeList().length - 1;
  showGlobalAlert('');
  applyLanguage();
  populatePeriodSelect();
  renderAll();
}

function processImportedJsonText(rawText, fromDialog = true) {
  const tr = t();
  const trimmed = String(rawText || '').trim();
  if (!trimmed) {
    if (fromDialog) showDialogAlert(tr.importEmpty);
    else showGlobalAlert(tr.importEmpty);
    return false;
  }
  try {
    const parsed = JSON.parse(trimmed);
    const v = validateDataset(parsed);
    if (!v.valid) {
      const msg = tr.importErr(v.error || 'Invalid dataset schema or unbalanced statements');
      if (fromDialog) showDialogAlert(msg);
      showGlobalAlert(msg);
      return false;
    }
    showDialogAlert('');
    showGlobalAlert('');
    loadDataset(parsed);
    if (els.importDialog.open) els.importDialog.close('imported');
    return true;
  } catch (err) {
    const msg = tr.importErr(err.message || 'Malformed JSON');
    if (fromDialog) showDialogAlert(msg);
    showGlobalAlert(msg);
    return false;
  }
}

function installDialogLightDismissFallback() {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  els.importDialog.addEventListener('pointerdown', (e) => {
    pressedOutside = outside(e, els.importDialog);
  });
  els.importDialog.addEventListener('pointerup', (e) => {
    if (pressedOutside && outside(e, els.importDialog)) els.importDialog.close('cancel');
  });
}

async function init() {
  applyTheme(state.theme, state.themePinned);
  installDialogLightDismissFallback();

  if (window.matchMedia) {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', (ev) => {
      if (!state.themePinned) {
        applyTheme(ev.matches ? 'dark' : 'light', false);
        renderAll();
      }
    });
  }

  const res = await fetch('/api/dataset');
  const raw = await res.json();
  loadDataset(raw);

  els.periodSelect.addEventListener('change', () => {
    state.periodIdx = Number(els.periodSelect.value);
    renderAll();
  });

  document.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.seg-btn').forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      state.freq = btn.dataset.freq;
      state.periodIdx = activeList().length - 1;
      populatePeriodSelect();
      renderAll();
    });
  });

  document.querySelectorAll('.stmt-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.stmt-tab').forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      state.statement = btn.dataset.stmt;
      renderStatementTable(activeRecord());
    });
  });

  els.btnToggleDupont.addEventListener('click', () => {
    state.dupontExpanded = !state.dupontExpanded;
    const { prevQ, prevY } = getComparisonRecords();
    renderDupont(computeKpis(activeRecord(), prevQ, prevY));
  });

  els.btnLang.addEventListener('click', () => {
    state.lang = state.lang === 'en' ? 'zh' : 'en';
    try { window.localStorage.setItem('finledger_lang', state.lang); } catch { /* ignore */ }
    applyLanguage();
    renderAll();
  });

  els.btnTheme.addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark', true);
    applyLanguage();
    renderAll();
  });

  els.btnScenario.addEventListener('click', () => {
    const open = els.scenarioBar.classList.toggle('hidden') === false;
    els.btnScenario.classList.toggle('btn-active', open);
    els.btnScenario.setAttribute('aria-expanded', String(open));
  });

  const syncScenario = () => {
    state.scenario.revDeltaPct = Number(els.scenRev.value);
    state.scenario.cogsRatioDeltaPct = Number(els.scenCogs.value);
    state.scenario.opexDeltaPct = Number(els.scenOpex.value);
    els.scenRevVal.textContent = `${state.scenario.revDeltaPct >= 0 ? '+' : ''}${state.scenario.revDeltaPct}%`;
    els.scenCogsVal.textContent = `${state.scenario.cogsRatioDeltaPct >= 0 ? '+' : ''}${state.scenario.cogsRatioDeltaPct.toFixed(1)}%`;
    els.scenOpexVal.textContent = `${state.scenario.opexDeltaPct >= 0 ? '+' : ''}${state.scenario.opexDeltaPct}%`;
    renderAll();
  };
  els.scenRev.addEventListener('input', syncScenario);
  els.scenCogs.addEventListener('input', syncScenario);
  els.scenOpex.addEventListener('input', syncScenario);
  els.btnResetScenario.addEventListener('click', () => {
    els.scenRev.value = '0';
    els.scenCogs.value = '0';
    els.scenOpex.value = '0';
    syncScenario();
  });

  // Native <dialog> JSON Import
  els.btnImportOpen.addEventListener('click', () => {
    showDialogAlert('');
    els.fileImport.value = '';
    els.importDialog.showModal();
  });
  els.btnImportCancel.addEventListener('click', () => els.importDialog.close('cancel'));
  els.btnImportCloseX.addEventListener('click', () => els.importDialog.close('cancel'));
  els.importDialog.addEventListener('close', () => {
    els.importDialog.returnValue = '';
  });
  els.btnImportApply.addEventListener('click', () => {
    processImportedJsonText(els.importJsonText.value, true);
  });
  els.fileImport.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    els.importJsonText.value = text;
    processImportedJsonText(text, els.importDialog.open);
    els.fileImport.value = '';
  });

  // Waterfall hover tooltip
  els.waterfallCanvas.addEventListener('mousemove', (e) => {
    const tr = t();
    const rect = els.waterfallCanvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 640;
    const hit = state.wfHitboxes.find((h) => x >= h.x0 && x <= h.x1);
    const nextIdx = hit ? hit.idx : null;
    if (nextIdx !== state.hoverWfIdx) {
      state.hoverWfIdx = nextIdx;
      const rec = activeRecord();
      drawWaterfall(buildWaterfallBridge(rec), rec.incomeStatement.revenue);
    }
    if (hit) {
      showTooltip(e, `<strong>${hit.displayLabel}</strong><br/>${tr.ttAmount}: ${fmtNum(hit.seg.value)} ${tr.unitSuffix}<br/>${tr.ttRevShare}: ${hit.revShare.toFixed(1)}%<br/>${tr.ttRunEnd}: ${fmtNum(hit.seg.end)} ${tr.unitSuffix}`);
    } else {
      hideTooltip();
    }
  });
  els.waterfallCanvas.addEventListener('mouseleave', () => {
    state.hoverWfIdx = null;
    hideTooltip();
    const rec = activeRecord();
    drawWaterfall(buildWaterfallBridge(rec), rec.incomeStatement.revenue);
  });

  // Trend click + hover tooltip
  els.trendCanvas.addEventListener('click', (e) => {
    const rect = els.trendCanvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 640;
    let best = null, bestDist = Infinity;
    for (const hb of state.trendHitboxes) {
      const d = Math.abs(hb.x - x);
      if (d < bestDist) { bestDist = d; best = hb; }
    }
    if (best && bestDist < 28) {
      state.periodIdx = best.idx;
      els.periodSelect.value = String(best.idx);
      renderAll();
    }
  });
  els.trendCanvas.addEventListener('mousemove', (e) => {
    const tr = t();
    const rect = els.trendCanvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 640;
    let best = null, bestDist = Infinity;
    for (const hb of state.trendHitboxes) {
      const d = Math.abs(hb.x - x);
      if (d < bestDist) { bestDist = d; best = hb; }
    }
    const nextIdx = best && bestDist < 32 ? best.idx : null;
    if (nextIdx !== state.hoverTrendIdx) {
      state.hoverTrendIdx = nextIdx;
      drawTrend();
    }
    if (best && bestDist < 32) {
      const is = best.rec.incomeStatement;
      showTooltip(e, `<strong>${best.rec.period}</strong><br/>${tr.kpiRev}: ${fmtNum(is.revenue)} ${tr.unitSuffix}<br/>${tr.kpiGp}: ${fmtNum(is.grossProfit)} ${tr.unitSuffix} (${fmtRatioPct(is.grossProfit / is.revenue)})<br/>${tr.kpiNi}: ${fmtNum(is.netIncome)} ${tr.unitSuffix} (${fmtRatioPct(is.netIncome / is.revenue)})`);
    } else {
      hideTooltip();
    }
  });
  els.trendCanvas.addEventListener('mouseleave', () => {
    state.hoverTrendIdx = null;
    hideTooltip();
    drawTrend();
  });

  // Drilldown click + hover tooltip
  els.drillCanvas.addEventListener('click', (e) => {
    if (state.freq !== 'quarterly') return;
    const rect = els.drillCanvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 460;
    let best = null, bestDist = Infinity;
    for (const hb of state.drillHitboxes) {
      const d = Math.abs(hb.x - x);
      if (d < bestDist) { bestDist = d; best = hb; }
    }
    if (best && bestDist < 26) {
      state.periodIdx = best.idx;
      els.periodSelect.value = String(best.idx);
      renderAll();
    }
  });
  els.drillCanvas.addEventListener('mousemove', (e) => {
    const tr = t();
    const rect = els.drillCanvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 460;
    let best = null, bestDist = Infinity;
    for (const hb of state.drillHitboxes) {
      const d = Math.abs(hb.x - x);
      if (d < bestDist) { bestDist = d; best = hb; }
    }
    const nextIdx = best && bestDist < 26 ? best.idx : null;
    if (nextIdx !== state.hoverDrillIdx) {
      state.hoverDrillIdx = nextIdx;
      drawDrilldown();
    }
    if (best && bestDist < 26) {
      const diff = round2(best.actual - best.budget);
      showTooltip(e, `<strong>${best.period} · ${currentDrillLabel()}</strong><br/>${tr.ttActual}: ${fmtNum(best.actual)} ${tr.unitSuffix}<br/>${tr.ttBudget}: ${fmtNum(best.budget)} ${tr.unitSuffix}<br/>${tr.ttVar}: ${diff >= 0 ? '+' : ''}${fmtNum(diff)} ${tr.unitSuffix}`);
    } else {
      hideTooltip();
    }
  });
  els.drillCanvas.addEventListener('mouseleave', () => {
    state.hoverDrillIdx = null;
    hideTooltip();
    drawDrilldown();
  });

  // Active-tab CSV export
  els.btnExportCsv.addEventListener('click', () => {
    const tr = t();
    const rec = activeRecord();
    const exported = buildActiveStatementCsv(rec, state.statement, tr);
    state.lastExport = { type: 'csv', ...exported };
    downloadFile(exported.filename, exported.csv, 'text/csv;charset=utf-8');
  });

  els.btnExportJson.addEventListener('click', () => {
    const rec = activeRecord();
    const filename = `finledger_${rec.period}_statements.json`;
    const content = JSON.stringify(rec, null, 2);
    state.lastExport = { type: 'json', statement: state.statement, filename, content };
    downloadFile(filename, content, 'application/json');
  });

  window.__FINLEDGER_STATE__ = () => {
    const rec = activeRecord();
    const { prevQ, prevY } = getComparisonRecords();
    return {
      period: rec.period,
      periodIdx: state.periodIdx,
      freq: state.freq,
      statement: state.statement,
      theme: state.theme,
      lang: state.lang,
      dupontExpanded: state.dupontExpanded,
      dupontBranches: { ...state.dupontBranches },
      scenario: { ...state.scenario },
      kpis: computeKpis(rec, prevQ, prevY)
    };
  };

  window.__FINLEDGER_API__ = {
    setTheme: (theme) => { applyTheme(theme, true); applyLanguage(); renderAll(); },
    setLang: (lang) => { state.lang = lang === 'zh' ? 'zh' : 'en'; applyLanguage(); renderAll(); },
    getLastExport: () => state.lastExport,
    getTrendHitboxes: () => state.trendHitboxes.map((h) => ({ idx: h.idx, x: h.x, period: h.rec.period }))
  };
}

init();
