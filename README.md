# FinLedger — 财务报表、杜邦 ROE 与敏感性推演看板 | Financial Statements, DuPont ROE & Sensitivity Dashboard

> 面向精密制造企业 FP&A 的离线多季度三表联动、交互式杜邦 ROE 拆解与敏感性推演看板  
> Offline-Capable Multi-Quarter Three-Statement, Interactive DuPont ROE & Pro-Forma Sensitivity Dashboard

![FinLedger Dashboard (中文暗色 / ZH Dark)](verification_screenshot.png)

![FinLedger Dashboard (EN Dark)](verification_screenshot_en.png)

![FinLedger Dashboard (中文亮色 / ZH Light)](verification_screenshot_light.png)

---

## 目录结构 | Package Structure
- `01_prompt/`：中英双语 FP&A 两轮演进需求书（`requirement.md`）与需求-代码-评分标准双向追溯矩阵（`traceability.json`）。  
  Multi-round FP&A bilingual prompt (`requirement.md`) and requirement-to-code-to-rubric traceability (`traceability.json`).
- `02_inputs/`：复式记账闭合的 12 季度合成财务数据生成器（`generate_dataset.mjs`）、严格配平且全科目非负的 12Q 财务数据集（`financial_12q_synthetic.json`）、会计公式说明（`accounting_formulas.md`）及低保真线框图（`layout_wireframe.svg`）。  
  Double-entry 12-quarter synthetic financial generator (`generate_dataset.mjs`), balanced dataset with strictly positive accounts and exact ΔWC / Cash tie-out (`financial_12q_synthetic.json`), accounting formulas (`accounting_formulas.md`), and layout wireframe (`layout_wireframe.svg`).
- `03_reference_solution/`：零依赖离线 Web 应用（Node.js >= 18 + 原生 HTML5 Canvas & ES Modules），提供：  
  Zero-dependency offline web application (Node.js >= 18 + native HTML5 Canvas & ES Modules) with:
  - **一键中/英双语 UI 切换（Live `EN / 中文` Switcher + `?lang=zh` / `?lang=en`）**：顶栏实时切换全部 KPI、利润瀑布桥、趋势图、三大报表、杜邦树、敏感性推演条及导出表头。
  - **双明暗高管主题（Obsidian Slate Dark / Ivory Ledger Light）**：支持 `<meta name="color-scheme" content="light dark">`、CSS `light-dark()` 与顶栏一键切换。
  - **6 卡高管 KPI 指标条**：营收、毛利/毛利率、营业利润/营业利润率、净利润/净利率、年化/年度 ROE（附 ROA 与同比百分点变动）、经营活动现金流，带 YoY/QoQ 同比环比与等宽数字排版（`tabular-nums`）。
  - **交互式利润瀑布桥（Profit Waterfall Bridge）**：整洁圆整 Y 轴刻度、悬停明细浮层与 `0.00` 严格加总校验。
  - **12 季度 / 3 年度多期趋势图（Multi-Period Trend）**：支持点击切换任意报告期（同步刷新科目下钻统计）与十字准线悬停查看。
  - **三大财务报表切换器（Three-Statement Switcher）**：语义化可键盘滚动表格容器、利润表预算 vs 实际差异徽章、资产负债表（全科目为正且无负负债插值）与现金流量表（ΔWC 与期末现金严格勾稽）；**导出 CSV 自动匹配当前激活报表标签页**。
  - **交互式连接线杜邦三因素 ROE 拆解树（Connected DuPont ROE Tree）**：SVG 正交树状连线，支持总开关及三大因素分支独立折叠/展开至底层财务科目。
  - **12 季度科目下钻对比图（12Q Account Drill-Down）**：点击利润表任意科目联动绘制实际 vs 预算 12Q 走势，状态徽章严格同步当前选中报告期。
  - **目标期会计闭合式 What-If 敏感性推演条**：调节营收变动、成本率变动、费用变动仅作用于当前选中报告期，真实改变 YoY/QoQ 同比环比并严格守恒 `A = L + E`、瀑布桥加总、现金流滚存与杜邦 ROE 恒等式。
  - **原生 `<dialog>` 自定义 JSON 导入校验与 CSV/JSON 一键导出**：严格拦截不平或负负债 JSON，通过 `role="alert"` 提示错误且不破坏实时状态。
- `04_rubric/`：24 条严格二元（通过 / 不通过）验收标准（`rubric.json`、`rubric.md`），覆盖视觉（8 条）、功能（8 条）与定量（8 条）。
- `LICENSE_AND_PROVENANCE.md`、`provenance_manifest.json`（SHA-256 指纹）、`UNIQUENESS_AND_ALIGNMENT.json`、`verify_all.mjs`、`verification_report.json`。

## 干净环境启动与自动化验真 | Clean-Environment Launch & Verification
```bash
# 1. 零依赖离线冷启动（Node.js >= 18，无需 npm install，零外部 CDN）
# Start offline server (Node.js >= 18, zero npm install, zero external CDNs)
node 03_reference_solution/server.mjs
# 在浏览器打开本机 4174 端口（支持 ?lang=zh / ?lang=en 与 ?theme=dark / ?theme=light，亦可点击顶栏按钮实时切换）
# Open local port 4174 in your browser (supports ?lang=zh / ?lang=en and ?theme=dark / ?theme=light, or topbar toggles)

# 2. 运行全自动验真套件（12 项会计/ΔWC/杜邦/What-If/CSV 断言 + HTTP 200 + 原生 CDP 多状态交互 E2E 与 3 态截图验真）
# Run full automated verification (12 accounting assertions + HTTP 200 + native CDP multi-state E2E & 3 screenshots)
node verify_all.mjs
```

## 许可与授权说明 | License & Rights
- **源码 / Code**：MIT License
- **合成数据集、线框图、文档与评分标准 / Synthetic Data, Wireframe & Documentation**：CC-BY-4.0
- 明确永久授权用于 AI 模型训练、微调、评测与二次改写加工；100% 合成虚构数据，零真实企业信息、零 PII、零密钥。
