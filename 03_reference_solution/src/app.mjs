import {
  aggregateAnnual,
  applyScenarioAdjustments,
  validateDataset,
  computeKpis,
  buildWaterfallBridge,
  computeIncomeVarianceRows,
  exportRowsToCsv,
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
    scenTag: 'PRO-FORMA WHAT-IF',
    scenRev: 'Rev Δ',
    scenCogs: 'COGS Ratio Δ',
    scenOpex: 'OpEx Δ',
    reset: 'Reset',
    baselineImpact: 'Baseline (0.00 Δ NI)',
    proFormaImpact: (sign, val) => `Pro-Forma NI ${sign}${val} M`,
    idVerified: (d) => `A = L + E Verified (${d})`,
    idWarn: (d) => `Balance Warning Δ ${d}`,
    importErr: (m) => `Import Error: ${m}`,
    waterfallTitle: 'Profit Waterfall Bridge',
    waterfallBadge: (p, pf, d) => `${p}${pf ? ' [Pro-Forma]' : ''} · Sum Discrepancy: ${d}`,
    trendTitle: 'Multi-Period Trend (Click Period · Hover Inspect)',
    legendRev: 'Revenue',
    legendGp: 'Gross Profit',
    legendNi: 'Net Income',
    tabIncome: 'Income Statement (Budget vs Actual)',
    tabBalance: 'Balance Sheet',
    tabCashflow: 'Cash Flow Statement',
    stmtHint: 'Click any row for 12Q drill-down',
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
    yoy: 'YoY',
    qoq: 'QoQ',
    dupontErr: 'DuPont Err',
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
      totalAssets: 'Total Assets (资产总计)',
      accountsPayable: 'Accounts Payable (应付账款)',
      shortTermDebt: 'Short-Term Debt (短期借款)',
      accruedLiabilities: 'Accrued Liabilities (应付及其他流动负债)',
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
    dpIdentity: 'Identity Δ',
    drillPrefix: '12Q Drill-Down',
    drillStats: (p, a, b) => `${p} Actual ${a} vs Budget ${b}`,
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
    scenTag: '模拟敏感性推演',
    scenRev: '营收变动',
    scenCogs: '成本率变动',
    scenOpex: '费用变动',
    reset: '重置',
    baselineImpact: '基准情景 (净利润变动 0.00)',
    proFormaImpact: (sign, val) => `模拟净利润 ${sign}${val} 百万`,
    idVerified: (d) => `资产=负债+权益 已校验 (${d})`,
    idWarn: (d) => `资产负债不平 Δ ${d}`,
    importErr: (m) => `导入失败: ${m}`,
    waterfallTitle: '利润瀑布桥 (Profit Waterfall)',
    waterfallBadge: (p, pf, d) => `${p}${pf ? ' [模拟情景]' : ''} · 加总误差: ${d}`,
    trendTitle: '多期趋势联动 (点击切换报告期 · 悬停查看明细)',
    legendRev: '营业收入',
    legendGp: '毛利',
    legendNi: '净利润',
    tabIncome: '利润表 (预算 vs 实际)',
    tabBalance: '资产负债表',
    tabCashflow: '现金流量表',
    stmtHint: '点击任意科目下钻 12 季趋势',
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
    yoy: '同比',
    qoq: '环比',
    dupontErr: '杜邦误差',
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
      totalAssets: '资产总计 (Total Assets)',
      accountsPayable: '应付账款 (Accounts Payable)',
      shortTermDebt: '短期借款 (Short-Term Debt)',
      accruedLiabilities: '应付及其他流动负债 (Accrued Liabilities)',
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
    dpIdentity: '恒等误差 Δ',
    drillPrefix: '12 季科目下钻',
    drillStats: (p, a, b) => `${p} 实际 ${a} vs 预算 ${b}`,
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
  theme: 'dark',
  lang: detectInitialLang(),
  scenario: { revDeltaPct: 0, cogsRatioDeltaPct: 0, opexDeltaPct: 0 },
  drillKey: 'revenue',
  wfHitboxes: [],
  trendHitboxes: [],
  drillHitboxes: [],
  hoverTrendIdx: null,
  hoverWfIdx: null,
  hoverDrillIdx: null
};

const els = {
  entityLabel: document.getElementById('entityLabel'),
  btnFreqQ: document.getElementById('btnFreqQ'),
  btnFreqA: document.getElementById('btnFreqA'),
  periodLabel: document.getElementById('periodLabel'),
  periodSelect: document.getElementById('periodSelect'),
  identityBadge: document.getElementById('identityBadge'),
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
  statementHead: document.getElementById('statementHead'),
  statementBody: document.getElementById('statementBody'),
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
  btnImportText: document.getElementById('btnImportText'),
  fileImport: document.getElementById('fileImport'),
  btnExportCsv: document.getElementById('btnExportCsv'),
  btnExportJson: document.getElementById('btnExportJson'),
  tooltip: document.getElementById('chartTooltip')
};

const t = () => I18N[state.lang] || I18N.en;
const fmtNum = (v) => Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtPct = (v) => v == null ? '—' : `${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)}%`;
const fmtRatioPct = (v) => `${(v * 100).toFixed(2)}%`;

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
  els.btnImportText.textContent = tr.importJson;
  els.btnExportCsv.textContent = tr.exportCsv;
  els.btnExportJson.textContent = tr.exportJson;
  els.scenTag.textContent = tr.scenTag;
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
  els.stmtHint.textContent = tr.stmtHint;
  els.dupontTitle.textContent = tr.dupontTitle;
  els.btnToggleDupont.textContent = tr.toggleDupont;
}

function getPalette() {
  const s = getComputedStyle(document.documentElement);
  return {
    bg: s.getPropertyValue('--bg').trim() || '#0d1117',
    grid: s.getPropertyValue('--grid').trim() || '#1f2833',
    text: s.getPropertyValue('--text').trim() || '#e6edf3',
    muted: s.getPropertyValue('--muted').trim() || '#8b949e',
    blue: s.getPropertyValue('--blue').trim() || '#58a6ff',
    teal: s.getPropertyValue('--teal').trim() || '#2dd4bf',
    amber: s.getPropertyValue('--amber').trim() || '#f59e0b',
    red: s.getPropertyValue('--red').trim() || '#f85149'
  };
}

function activeList() {
  const base = state.freq === 'quarterly' ? state.quarters : state.annuals;
  return base.map((r) => applyScenarioAdjustments(r, state.scenario));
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
    ? tr.idVerified(kpis.balanceIdentityDiff.toFixed(2))
    : tr.idWarn(kpis.balanceIdentityDiff.toFixed(2));
  els.identityBadge.classList.toggle('badge-warn', !balanced);
  els.waterfallBadge.textContent = tr.waterfallBadge(rec.period, rec.isProForma, wf.discrepancy.toFixed(2));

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
  const cards = [
    { label: tr.kpiRev, value: fmtNum(k.revenue), yoy: k.yoy?.revenue, qoq: k.qoq?.revenue },
    { label: tr.kpiGp, value: `${fmtNum(k.grossProfit)}`, sub: `${tr.margin} ${fmtRatioPct(k.grossMargin)}`, yoy: k.yoy?.grossProfit },
    { label: tr.kpiOp, value: fmtNum(k.operatingIncome), sub: `${tr.margin} ${fmtRatioPct(k.operatingMargin)}`, yoy: k.yoy?.operatingIncome },
    { label: tr.kpiNi, value: fmtNum(k.netIncome), sub: `${tr.margin} ${fmtRatioPct(k.netMargin)}`, yoy: k.yoy?.netIncome },
    { label: state.freq === 'quarterly' ? tr.kpiRoeQ : tr.kpiRoeA, value: fmtRatioPct(k.dupont.roe), sub: `${tr.dupontErr} ${k.dupont.roeIdentityErr.toExponential(0)}` },
    { label: tr.kpiOcf, value: fmtNum(k.operatingCashFlow), yoy: k.yoy?.operatingCashFlow, qoq: k.qoq?.operatingCashFlow }
  ];

  els.kpiStrip.innerHTML = cards.map((c) => {
    const yoyClass = c.yoy == null ? 'delta-muted' : (c.yoy >= 0 ? 'delta-pos' : 'delta-neg');
    const qoqClass = c.qoq == null ? 'delta-muted' : (c.qoq >= 0 ? 'delta-pos' : 'delta-neg');
    return `
      <div class="kpi-card">
        <div class="kpi-label">${c.label}</div>
        <div class="kpi-value">${c.value}</div>
        <div class="kpi-deltas">
          ${c.yoy !== undefined ? `<span class="${yoyClass}">${tr.yoy} ${fmtPct(c.yoy)}</span>` : ''}
          ${c.qoq !== undefined ? `<span class="${qoqClass}">${tr.qoq} ${fmtPct(c.qoq)}</span>` : ''}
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
  const W = 640, H = 215;
  const { ctx, pal } = setupCanvas(els.waterfallCanvas, W, H);
  const pad = { l: 46, r: 14, t: 22, b: 30 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;
  const maxVal = Math.max(...wf.segments.map((s) => Math.max(s.start, s.end, 1))) * 1.15;
  const mapY = (v) => pad.t + ((maxVal - v) / maxVal) * ph;

  ctx.strokeStyle = pal.grid;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const val = (maxVal * i) / 4;
    const y = mapY(val);
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
    ctx.fillStyle = pal.muted;
    ctx.font = '10px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(val.toFixed(0), pad.l - 6, y + 3);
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
      ctx.strokeStyle = 'rgba(139, 148, 158, 0.45)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(cx + barW / 2, connY); ctx.lineTo(nextCx - barW / 2, connY); ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = pal.text;
    ctx.font = '10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(seg.value.toFixed(1), cx, yTop - 5);

    ctx.fillStyle = isHov ? pal.blue : pal.muted;
    ctx.font = '10px "Microsoft YaHei", "PingFang SC", sans-serif';
    ctx.fillText(displayLabel, cx, H - 10);

    state.wfHitboxes.push({ idx: i, x0: cx - barW / 2 - 4, x1: cx + barW / 2 + 4, seg, displayLabel, revShare: (seg.value / Math.max(totalRev, 1e-6)) * 100 });
  });
}

function drawTrend() {
  const list = activeList();
  const W = 640, H = 215;
  const { ctx, pal } = setupCanvas(els.trendCanvas, W, H);
  const pad = { l: 46, r: 18, t: 18, b: 30 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;

  const maxRev = Math.max(...list.map((r) => r.incomeStatement.revenue), 1) * 1.15;
  const mapX = (i) => list.length === 1 ? pad.l + pw / 2 : pad.l + (i / (list.length - 1)) * pw;
  const mapY = (v) => pad.t + ((maxRev - v) / maxRev) * ph;

  ctx.strokeStyle = pal.grid;
  for (let i = 0; i <= 4; i++) {
    const val = (maxRev * i) / 4;
    const y = mapY(val);
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(pad.l + pw, y); ctx.stroke();
    ctx.fillStyle = pal.muted;
    ctx.font = '10px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(val.toFixed(0), pad.l - 6, y + 3);
  }

  const selX = mapX(state.periodIdx);
  ctx.fillStyle = 'rgba(88, 166, 255, 0.13)';
  ctx.fillRect(selX - 16, pad.t, 32, ph);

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
    });
  }

  state.trendHitboxes = [];
  ctx.font = '9.5px monospace';
  ctx.textAlign = 'center';
  list.forEach((r, i) => {
    const x = mapX(i);
    ctx.fillStyle = i === state.periodIdx ? pal.blue : pal.muted;
    ctx.fillText(r.period, x, H - 10);
    state.trendHitboxes.push({ idx: i, x, rec: r });
  });
}

function renderStatementTable(rec) {
  const tr = t();
  if (state.statement === 'income') {
    els.statementHead.innerHTML = `<tr>${tr.incHeaders.map((h) => `<th>${h}</th>`).join('')}</tr>`;
    const rows = computeIncomeVarianceRows(rec);
    els.statementBody.innerHTML = rows.map((r) => {
      const displayLabel = tr.incLabels[r.key] || r.label;
      return `
      <tr class="clickable${r.bold ? ' row-bold' : ''}${state.drillKey === r.key ? ' selected-row' : ''}" data-key="${r.key}">
        <td>${displayLabel}</td>
        <td>${fmtNum(r.actual)}</td>
        <td>${fmtNum(r.budget)}</td>
        <td><span class="var-pill ${r.favorable ? 'var-fav' : 'var-unfav'}">${r.variance >= 0 ? '+' : ''}${fmtNum(r.variance)}</span></td>
        <td><span class="var-pill ${r.favorable ? 'var-fav' : 'var-unfav'}">${fmtPct(r.variancePct)}</span></td>
      </tr>`;
    }).join('');

    els.statementBody.querySelectorAll('tr.clickable').forEach((rowEl) => {
      rowEl.addEventListener('click', () => {
        state.drillKey = rowEl.dataset.key;
        renderStatementTable(rec);
        drawDrilldown();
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
      ['totalAssets', bs.totalAssets, true],
      ['accountsPayable', bs.accountsPayable, false],
      ['shortTermDebt', bs.shortTermDebt, false],
      ['accruedLiabilities', bs.accruedLiabilities, false],
      ['longTermDebt', bs.longTermDebt, false],
      ['totalLiabilities', bs.totalLiabilities, true],
      ['paidInCapital', bs.paidInCapital, false],
      ['retainedEarnings', bs.retainedEarnings, false],
      ['totalEquity', bs.totalEquity, true]
    ];
    els.statementHead.innerHTML = `<tr>${tr.bsHeaders.map((h) => `<th>${h}</th>`).join('')}</tr>`;
    els.statementBody.innerHTML = rows.map(([key, val, bold]) => `
      <tr class="${bold ? 'row-bold' : ''}">
        <td>${tr.bsLabels[key]}</td>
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
    els.statementHead.innerHTML = `<tr>${tr.cfHeaders.map((h) => `<th>${h}</th>`).join('')}</tr>`;
    els.statementBody.innerHTML = rows.map(([key, val, bold]) => `
      <tr class="${bold ? 'row-bold' : ''}">
        <td>${tr.cfLabels[key]}</td>
        <td>${fmtNum(val)}</td>
      </tr>`).join('');
  }
}

function renderDupont(k) {
  const tr = t();
  const dp = k.dupont;
  els.dupontContainer.innerHTML = `
    <div class="dp-root">
      <div>
        <div class="kpi-label">${tr.dpRoot}</div>
        <div style="font-size:11px;color:var(--muted)">${tr.dpFormulaLabel}</div>
      </div>
      <div class="dp-root-val">${fmtRatioPct(dp.roe)}</div>
    </div>
    ${state.dupontExpanded ? `
    <div class="dp-factors">
      <div class="dp-node">
        <div class="dp-node-title">${tr.dpNetMargin}</div>
        <div class="dp-node-val">${fmtRatioPct(dp.netMargin)}</div>
        <div class="dp-node-sub">${tr.dpAnnNi}: ${fmtNum(dp.annNetIncome)}<br/>${tr.dpAnnRev}: ${fmtNum(dp.annRevenue)}</div>
      </div>
      <div class="dp-node">
        <div class="dp-node-title">${tr.dpAssetTurnover}</div>
        <div class="dp-node-val">${dp.assetTurnover.toFixed(3)}x</div>
        <div class="dp-node-sub">${tr.dpAnnRev}: ${fmtNum(dp.annRevenue)}<br/>${tr.dpAssets}: ${fmtNum(dp.totalAssets)}</div>
      </div>
      <div class="dp-node">
        <div class="dp-node-title">${tr.dpEquityMult}</div>
        <div class="dp-node-val">${dp.equityMultiplier.toFixed(3)}x</div>
        <div class="dp-node-sub">${tr.dpAssets}: ${fmtNum(dp.totalAssets)}<br/>${tr.dpEquity}: ${fmtNum(dp.totalEquity)}</div>
      </div>
    </div>
    <div class="dp-formula">${fmtRatioPct(dp.netMargin)} × ${dp.assetTurnover.toFixed(3)} × ${dp.equityMultiplier.toFixed(3)} = ${fmtRatioPct(dp.roeProduct)} (${tr.dpIdentity} = ${dp.roeIdentityErr.toExponential(1)})</div>
    ` : ''}`;
}

function drawDrilldown() {
  const tr = t();
  const W = 460, H = 126;
  const { ctx, pal } = setupCanvas(els.drillCanvas, W, H);
  const qs = state.quarters.map((q) => applyScenarioAdjustments(q, state.scenario));
  const key = state.drillKey;
  els.drillTitle.textContent = `${tr.drillPrefix}: ${currentDrillLabel()}`;

  const actuals = qs.map((q) => q.incomeStatement[key]);
  const budgets = qs.map((q) => q.budget[key]);
  const minV = Math.min(...actuals, ...budgets) * 0.9;
  const maxV = Math.max(...actuals, ...budgets) * 1.08;
  const pad = { l: 42, r: 24, t: 14, b: 22 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;

  const mapX = (i) => pad.l + (i / Math.max(1, qs.length - 1)) * pw;
  const mapY = (v) => pad.t + ((maxV - v) / Math.max(1e-6, maxV - minV)) * ph;

  if (state.hoverDrillIdx !== null && state.hoverDrillIdx < qs.length) {
    const hx = mapX(state.hoverDrillIdx);
    ctx.strokeStyle = pal.muted;
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(hx, pad.t); ctx.lineTo(hx, pad.t + ph); ctx.stroke();
    ctx.setLineDash([]);
  }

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
    if (i === state.hoverDrillIdx) {
      ctx.fillStyle = pal.text;
      ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    }
    state.drillHitboxes.push({ idx: i, x, period: qs[i].period, actual: v, budget: budgets[i] });
  });

  ctx.fillStyle = pal.muted;
  ctx.font = '9.5px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(maxV.toFixed(0), pad.l - 5, pad.t + 8);
  ctx.fillText(minV.toFixed(0), pad.l - 5, pad.t + ph);
  ctx.textAlign = 'center';
  [0, 5, qs.length - 1].forEach((i) => ctx.fillText(qs[i].period, mapX(i), H - 6));

  const latest = actuals[actuals.length - 1];
  const latestB = budgets[budgets.length - 1];
  els.drillStats.textContent = tr.drillStats(qs[qs.length - 1].period, fmtNum(latest), fmtNum(latestB));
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
  applyLanguage();
  populatePeriodSelect();
  renderAll();
}

async function init() {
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
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', state.theme);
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

  els.fileImport.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const v = validateDataset(parsed);
      if (!parsed.quarters?.length) throw new Error(v.error || 'Invalid FinLedger JSON');
      loadDataset(parsed);
    } catch (err) {
      els.identityBadge.textContent = t().importErr(err.message);
      els.identityBadge.classList.add('badge-warn');
    }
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

  // Drilldown hover tooltip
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

  els.btnExportCsv.addEventListener('click', () => {
    const tr = t();
    const rec = activeRecord();
    const rows = computeIncomeVarianceRows(rec).map((r) => [tr.incLabels[r.key] || r.label, r.actual, r.budget, r.variance, (r.variancePct * 100).toFixed(2) + '%']);
    const csv = exportRowsToCsv(tr.incHeaders, rows);
    downloadFile(`finledger_${rec.period}_income_variance.csv`, csv, 'text/csv;charset=utf-8');
  });

  els.btnExportJson.addEventListener('click', () => {
    const rec = activeRecord();
    downloadFile(`finledger_${rec.period}_statements.json`, JSON.stringify(rec, null, 2), 'application/json');
  });

  window.__FINLEDGER_STATE__ = () => {
    const rec = activeRecord();
    const { prevQ, prevY } = getComparisonRecords();
    return { period: rec.period, freq: state.freq, theme: state.theme, lang: state.lang, scenario: state.scenario, kpis: computeKpis(rec, prevQ, prevY) };
  };
}

init();
