# FinLedger — 财务报表、杜邦 ROE 与敏感性推演看板 | Financial Statements, DuPont ROE & Sensitivity Dashboard (`#10854` / `#01883`)

> 完整 4 件套单仓库视觉编程评测交付包（B1 Visual Coding · 数据看板 · 财务报表 · 中等）  
> Complete 4-Part Single-Repo Visual Coding Benchmark Package (B1 · Data Dashboard · Financial Statements · Medium)

![FinLedger Dashboard (EN)](verification_screenshot.png)

![FinLedger Dashboard (中文模式)](verification_screenshot_zh.png)

---

## 目录结构 | Package Structure
- `01_prompt/`：中英双语 FP&A 两轮演进原始需求书（`requirement.md`）与需求-代码-评分标准双向追溯矩阵（`traceability.json`）。  
  Realistic multi-round FP&A bilingual prompt (`requirement.md`) and requirement-to-code-to-rubric traceability (`traceability.json`).
- `02_inputs/`：确定性 12 季度合成财务数据生成器（`generate_dataset.mjs`）、严格配平的 12Q 财务数据集（`financial_12q_synthetic.json`）、会计公式说明（`accounting_formulas.md`）及低保真线框图（`layout_wireframe.svg`）。  
  Deterministic synthetic 12-quarter financial generator (`generate_dataset.mjs`), balanced dataset (`financial_12q_synthetic.json`), accounting formulas (`accounting_formulas.md`), and reference wireframe (`layout_wireframe.svg`).
- `03_reference_solution/`：零依赖离线 Web 应用（Node.js >= 18 + 原生 HTML5 Canvas & ES Modules），提供：  
  Zero-dependency offline web application (Node.js >= 18 + native HTML5 Canvas & ES Modules) with:
  - **一键中/英双语 UI 切换（Live `EN / 中文` Switcher + `?lang=zh` / `?lang=en`）**：顶栏一键切换全部 KPI、利润瀑布桥、趋势图、三大报表、杜邦树、敏感性推演条及 CSV 表头。
  - **6 卡高管 KPI 指标条**：营收、毛利/毛利率、营业利润/营业利润率、净利润/净利率、年化/年度 ROE、经营活动现金流，带 YoY/QoQ 同比环比。  
    6-card Executive KPI strip with YoY/QoQ deltas & margins.
  - **交互式利润瀑布桥（Profit Waterfall Bridge）**：带悬停明细浮层与 `0.00` 严格加总校验徽章。  
    Interactive Profit Waterfall Bridge with hover tooltips & `0.00` reconciliation badge.
  - **12 季度 / 3 年度多期趋势图（Multi-Period Trend）**：支持点击切换报告期与十字准线悬停查看。  
    Clickable 12Q / 3FY Multi-Period Trend chart with hover crosshairs.
  - **三大财务报表切换器（Three-Statement Switcher）**：利润表预算 vs 实际差异徽章（区分营收/成本有利与不利方向）、资产负债表、现金流量表。  
    Income Statement Budget vs Actual variance pills, Balance Sheet, and Cash Flow Statement.
  - **可折叠交互式杜邦三因素 ROE 拆解树（Interactive DuPont ROE Tree）**：恒等误差 `Δ < 1e-15`。  
    Expandable 3-Factor DuPont ROE Tree (`Δ < 1e-15`).
  - **12 季度科目下钻对比图（12Q Account Drill-Down）**：点击利润表任意科目联动绘制实际 vs 预算 12Q 走势。
  - **会计闭合式 What-If 敏感性推演条**：调节营收变动、成本率变动、研发/销管费用变动时，严格同步守恒 `A = L + E`、瀑布桥加总、现金流钩稽与杜邦 ROE 恒等式。  
    Accounting-Closed Pro-Forma What-If Sensitivity Bar conserving `A = L + E`.
  - **暗色 / 亮色高管主题切换、自定义 JSON 导入（含资产负债表配平校验）与 CSV/JSON 一键导出**。  
    Dark / Light Executive Theme Toggle, Custom JSON Import with balance validation, and CSV/JSON Export.
- `04_rubric/`：24 条严格二元（通过 / 不通过）验收标准（`rubric.json`、`rubric.md`），覆盖视觉（8 条）、功能（8 条）与定量（8 条）。  
  24 binary Pass/Fail evaluation criteria (`rubric.json`, `rubric.md`) across Visual (8), Functional (8), and Quantitative (8).
- `LICENSE_AND_PROVENANCE.md`、`provenance_manifest.json`（SHA-256 指纹）、`UNIQUENESS_AND_ALIGNMENT.json`、`verify_all.mjs`、`verification_report.json`。

## 干净环境启动与自动化验真 | Clean-Environment Launch & Verification
```bash
# 1. 零依赖离线冷启动（Node.js >= 18，无需 npm install，零外部 CDN）
# Start offline server (Node.js >= 18, zero npm install, zero external CDNs)
node 03_reference_solution/server.mjs
# 浏览器打开 localhost port 4174（或加 ?lang=zh 直达中文界面，亦可点击顶栏「中文 / EN」实时切换）
# Open localhost port 4174 (append ?lang=zh for Chinese UI, or click topbar "中文 / EN" toggle)

# 2. 运行全自动验真套件（10 项会计/杜邦/What-If 断言 + HTTP 200 + 无头 Chrome 中/英双语 DOM 与截图验真）
# Run full automated verification (10 accounting assertions + HTTP 200 + headless Chromium EN & ZH DOM & screenshots)
node verify_all.mjs
```

## 许可与授权说明 | License & Rights
- **源码 / Code**：MIT License
- **合成数据集、线框图、文档与评分标准 / Synthetic Data, Wireframe & Documentation**：CC-BY-4.0
- 明确永久授权用于 AI 模型训练、微调、评测与二次改写加工；100% 合成虚构数据，零真实企业信息、零 PII、零密钥。  
  Explicitly authorized for AI model training, benchmark evaluation, and derivative rewriting; 100% synthetic data with zero PII or credentials.
