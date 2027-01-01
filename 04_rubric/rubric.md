# 评测与验收标准（中英双语）| Evaluation Rubric — FinLedger (`#10854` / `#01883`)

全部 24 条标准均为严格可判定的二元（**通过 / 不通过**，**Pass / Fail**）条件，覆盖视觉（8 条）、功能（8 条）与定量结果（8 条）。机器可读 JSON 定义见 `04_rubric/rubric.json`。  
All 24 criteria are strictly binary (**Pass / Fail**) spanning Visual (8), Functional (8), and Quantitative (8) dimensions. Machine-readable definitions live in `04_rubric/rubric.json`.

## 1. 视觉维度标准 | Visual Criteria (VIS-01 to VIS-08)
- **VIS-01**: 顶部 6 张 KPI 卡片在 >=1280px 视口下排版规整，含标准千分位数值格式与绿/红同比环比变化标记。  
  Top 6-card KPI strip renders cleanly at >=1280px with currency formatting and green/red YoY/QoQ deltas. (Pass/Fail)
- **VIS-02**: 利润瀑布桥使用分色柱条（蓝/青/红）、虚线连接桥与清晰数值/科目标签（支持中/英双语）。  
  Profit Waterfall Bridge plots color-coded bars (blue/teal/red) with dashed connectors and readable labels (EN/ZH). (Pass/Fail)
- **VIS-03**: 12 季度趋势图清晰绘制营业收入、毛利与净利润三条曲线，并高亮当前选中报告期。  
  12-Quarter Trend chart plots Revenue, Gross Profit, and Net Income with active-period highlight. (Pass/Fail)
- **VIS-04**: 三大财务报表数值列右对齐、合计行加粗区分，无遮挡截断或异常溢出。  
  Three-statement tables align numbers right, bold summary rows, and render cleanly without overflow clipping. (Pass/Fail)
- **VIS-05**: 杜邦 ROE 拆解树清晰展示根节点 ROE 与三因素子卡片及恒等公式栏。  
  DuPont ROE Tree displays ROE root and 3-factor decomposition cards cleanly. (Pass/Fail)
- **VIS-06**: 预算差异胶囊能针对营收与成本科目准确区分有利（绿色）与不利（红色）方向。  
  Budget variance pills distinguish favorable (green) vs unfavorable (red) accurately for cost and revenue lines. (Pass/Fail)
- **VIS-07**: 12 季度科目下钻画布清晰区分实线（实际值）与虚线（预算值）走势对比。  
  Account Drill-Down canvas renders solid Actual vs dashed Budget 12Q curve clearly. (Pass/Fail)
- **VIS-08**: 离线高管暗色/亮色主题与中/英双语界面均以零外部 CDN 请求干净加载。  
  Offline dark/light executive styling and ZH/EN UI load with zero external CDN requests. (Pass/Fail)

## 2. 功能维度标准 | Functional Criteria (FUN-01 to FUN-08)
- **FUN-01**: 报告期下拉框切换后，所有 KPI、图表、报表与杜邦树同步刷新。  
  Period selector dropdown synchronizes all KPIs, charts, tables, and DuPont tree. (Pass/Fail)
- **FUN-02**: 在多期趋势画布上点击任意报告期节点，可联动切换当前激活报告期。  
  Clicking a period on the Trend canvas updates the active reporting period. (Pass/Fail)
- **FUN-03**: 报表标签页可在利润表、资产负债表与现金流量表之间平滑无错切换。  
  Statement tabs switch cleanly across Income Statement, Balance Sheet, and Cash Flow Statement. (Pass/Fail)
- **FUN-04**: 按季度（12Q）与按年度（FY）模式切换能将每年 4 季度正确汇总并重算全部视图。  
  Quarterly (12Q) vs Annual (FY) toggle consolidates 4 quarters per year and recalculates all views. (Pass/Fail)
- **FUN-05**: 杜邦 ROE 树的折叠/展开按钮交互正常工作。  
  DuPont Tree Collapse/Expand toggle works cleanly. (Pass/Fail)
- **FUN-06**: 点击利润表任意科目行可联动更新 12 季度科目下钻曲线与标题。  
  Clicking an Income Statement row updates the 12Q Account Drill-Down curve. (Pass/Fail)
- **FUN-07**: 点击导出 CSV 可根据当前激活报表标签页（利润表 / 资产负债表 / 现金流量表）生成对应合法逗号分隔报表文件。  
  Export CSV outputs valid comma-separated data matching the currently active statement tab (Income / Balance / Cash Flow). (Pass/Fail)
- **FUN-08**: 点击导出 JSON 可生成当前激活报告期完整的三表结构化 JSON 文件（并支持顶栏 `中文 / EN` 实时切换语言）。  
  Export JSON outputs valid 3-statement JSON for the active period (alongside live `中文 / EN` language toggle). (Pass/Fail)

## 3. 定量维度标准 | Quantitative Criteria (QNT-01 to QNT-08)
- **QNT-01**: 资产负债表恒等式 `总资产 == 总负债 + 所有者权益` 在全部 12 个季度中严格保持 `0.00` 误差。  
  Balance Sheet identity `Total Assets == Total Liabilities + Total Equity` holds with `0.00` discrepancy across all 12 quarters. (Pass/Fail)
- **QNT-02**: 同比（YoY）与环比（QoQ）营收增速计算与基准公式误差 `< 1e-9`。  
  YoY & QoQ revenue growth calculations match reference formulas within `< 1e-9`. (Pass/Fail)
- **QNT-03**: 杜邦恒等式 `销售净利率 × 总资产周转率 × 权益乘数 == ROE` 在全部 12Q + 3FY 中误差 `< 1e-6`。  
  DuPont identity `NetMargin * AssetTurnover * EquityMultiplier == ROE` holds within `< 1e-6` across all 12Q + 3FY. (Pass/Fail)
- **QNT-04**: 利润瀑布桥各分段严格加总至净利润，全部 12Q + 3FY 误差为 `0.00`。  
  Profit Waterfall segments sum strictly to Net Income (`0.00` discrepancy) across all 12Q + 3FY. (Pass/Fail)
- **QNT-05**: 年度合并数据 `FY2024–FY2026` 与各自 4 个组成季度之和严格一致。  
  Annual FY2024–FY2026 sums strictly match their 4 constituent quarters. (Pass/Fail)
- **QNT-06**: 预算差异算术及成本/营收科目的有利/不利极性判定 100% 准确。  
  Budget variance arithmetic and cost/revenue favorability polarity pass 100% of rows. (Pass/Fail)
- **QNT-07**: 现金流量表净增加额与相邻季度资产负债表期末现金差额严格勾稽（`0.00` 误差）。  
  Cash Flow net change strictly reconciles quarter-over-quarter Balance Sheet ending cash (`0.00` discrepancy). (Pass/Fail)
- **QNT-08**: `node verify_all.mjs` 退出码为 `0`，通过 HTTP 200 离线冷启动、SHA-256 唯一性清单、12/12 定量断言及多状态原生 CDP 交互 E2E 零报错验真。  
  `node verify_all.mjs` exits `0` with HTTP 200 cold start, SHA-256 uniqueness manifest pass, 12/12 quantitative checks, and 0 browser errors across interactive CDP E2E states. (Pass/Fail)
