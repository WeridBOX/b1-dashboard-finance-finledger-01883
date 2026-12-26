# Original Task Prompt — FinLedger Financial Statements & DuPont Analysis Dashboard

> Order ID: `#10854` (`#01883`) | Track: B1 Visual Coding (Data Dashboard) | Scene: Financial Statements (`财务报表`) | Difficulty: Medium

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
