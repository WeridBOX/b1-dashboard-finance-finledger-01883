# Original Task Prompt — FinLedger Financial Statements & DuPont Analysis Dashboard

> Client: Qingfeng Precision Co., Ltd. (青峰精密制造有限公司) · FP&A Division | Scope: Multi-Quarter Financial Statements & DuPont Analysis Dashboard

## 中文需求摘要（两轮演进任务说明）
你受虚构精密制造企业 **青峰精密制造有限公司（Qingfeng Precision Co., Ltd.）** 的 FP&A（财务规划与分析）团队委托，构建一套可完全离线运行、浏览器原生的多季度财务报表与杜邦分析看板 **FinLedger**（支持中英双语一键切换与明暗主题切换）：
- **第一轮（核心 KPI、利润瀑布桥与三大报表联动）**：① 顶部 6 卡片 KPI 指标条（营业收入、毛利与毛利率、营业利润、净利润与净利率、ROE、经营活动现金流，均附同比 YoY / 环比 QoQ）；② 交互式利润瀑布桥（`营业收入 → -营业成本 → 毛利 → -研发费用 → -销管费用 → 营业利润 → -息税 → 净利润`，严格以 `0.00` 误差加总至净利润）；③ 12 季度（`2024Q1–2026Q4`）营收/毛利/净利润多期联动趋势图（支持点击选期与悬停查看）；④ 利润表、资产负债表、现金流量表三表切换器，全 12 季度严格满足会计恒等式 `资产总计 == 负债合计 + 所有者权益合计`。
- **第二轮（季/年汇总切换、交互式杜邦 ROE 树、预算差异下钻与导出）**：① 按季度（12Q）与按年度（FY2024–FY2026）实时汇总切换；② 可折叠/展开的交互式杜邦三因素 ROE 拆解树（$\text{ROE} = \text{销售净利率} \times \text{总资产周转率} \times \text{权益乘数}$）；③ 利润表预算 vs 实际差异分析（区分营收/成本有利与不利方向着色，点击任意科目下钻 12 季度实际 vs 预算走势）；④ 一键导出 CSV/JSON、会计闭合式 What-If 敏感性推演及 Node.js >= 18 零依赖离线冷启动。

---

## Background
You are commissioned by the FP&A (Financial Planning & Analysis) team of a fictional precision manufacturing company, **Qingfeng Precision Co., Ltd. (青峰精密制造)**, to build an offline-capable, browser-native multi-quarter financial statements dashboard called **FinLedger**.

## Round 1 — Core KPIs, Profit Waterfall Bridge & Three-Statement Explorer
1. **Top KPI Strip**: Display key financial metrics for the selected reporting period (Quarter or Full Year): Revenue, Gross Profit & Gross Margin (%), Operating Income, Net Income & Net Margin (%), ROE (%), and Operating Cash Flow, each accompanied by YoY (Year-over-Year) and QoQ (Quarter-over-Quarter) percentage change indicators.
2. **Profit Waterfall Bridge Chart**: Render an interactive SVG/Canvas waterfall chart bridging `Revenue` → `-COGS` → `Gross Profit` → `-R&D` → `-SG&A` → `Operating Income` → `-Interest & Tax` → `Net Income`, where every bridge segment sums strictly to Net Income with `0.00` discrepancy.
3. **12-Quarter Trend Chart**: Plot Revenue, Gross Profit, and Net Income across all 12 quarters (`2024Q1`–`2026Q4`) with clickable period selection and hover tooltips.
4. **Three Financial Statements Switcher**: Provide tabbed views for the **Income Statement (利润表)**, **Balance Sheet (资产负债表)**, and **Cash Flow Statement (现金流量表)**, strictly enforcing the accounting identity `Total Assets == Total Liabilities + Total Equity` across every single quarter.

## Round 2 — Period Mode Toggle, Interactive DuPont ROE Tree, Budget Variance & Export
1. **Quarterly vs. Annual Aggregation Toggle**: Allow switching between single-quarter reporting (`2024Q1`–`2026Q4`) and full-year consolidated reporting (`FY2024`, `FY2025`, `FY2026`), dynamically recalculating all KPIs, waterfall bridges, charts, and statement tables.
2. **Interactive DuPont ROE Decomposition Tree**: Render an expandable visual tree verifying:
   $$\text{ROE} = \text{Net Profit Margin} \times \text{Asset Turnover} \times \text{Equity Multiplier}$$
   allowing users to expand/collapse branches down to raw line items (Revenue, Net Income, Total Assets, Total Equity).
3. **Budget vs. Actual Variance Highlighting**: For every Income Statement line item, display Actual, Budget, Variance (`Actual - Budget`), and Variance %, with visual favorable/unfavorable color badges and row click drill-down showing the 12-quarter sparkline history of that account.
4. **Data Export & Offline Execution**: Provide one-click **Export CSV** and **Export JSON** of the active filtered period and statement; zero external CDNs or build step required (`node server.mjs` cold-starts cleanly on Node.js >= 18).
