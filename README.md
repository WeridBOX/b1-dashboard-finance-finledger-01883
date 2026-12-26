# FinLedger — Financial Statements, DuPont ROE & Sensitivity Dashboard (`#10854` / `#01883`)

> Complete 4-Part Visual Coding Benchmark Package (B1 · Data Dashboard · Financial Statements · Medium)

![FinLedger Dashboard](verification_screenshot.png)

## Package Structure
- `01_prompt/`: Realistic multi-round FP&A prompt (`requirement.md`) and requirement-to-code-to-rubric traceability (`traceability.json`).
- `02_inputs/`: Deterministic synthetic 12-quarter financial generator (`generate_dataset.mjs`), balanced dataset (`financial_12q_synthetic.json`), accounting formulas (`accounting_formulas.md`), and reference wireframe (`layout_wireframe.svg`).
- `03_reference_solution/`: Zero-dependency offline web application (Node.js >= 18 + native HTML5 Canvas & ES Modules) with:
  - 6-card Executive KPI strip with YoY/QoQ deltas & margins
  - Interactive **Profit Waterfall Bridge** with hover tooltips & `0.00` reconciliation badge
  - Clickable **12Q / 3FY Multi-Period Trend** chart with hover crosshairs
  - **Three-Statement Switcher** (Income Statement Budget vs Actual variance pills, Balance Sheet, Cash Flow)
  - Expandable **Interactive DuPont 3-Factor ROE Tree** (`Δ < 1e-15`)
  - **12Q Account Drill-Down** comparison chart
  - **Accounting-Closed Pro-Forma What-If Sensitivity Bar** (Revenue Δ, COGS Ratio Δ, OpEx Δ conserving `A = L + E`)
  - **Dark / Light Executive Theme Toggle**, Custom JSON Import with balance validation, and CSV/JSON Export
- `04_rubric/`: 24 binary Pass/Fail evaluation criteria (`rubric.json`, `rubric.md`) across Visual (8), Functional (8), and Quantitative (8).
- `LICENSE_AND_PROVENANCE.md`, `provenance_manifest.json` (SHA-256), `UNIQUENESS_AND_ALIGNMENT.json`, `verify_all.mjs`, `verification_report.json`.

## Clean-Environment Launch & Verification
```bash
# Start offline server (Node.js >= 18, zero npm install, zero external CDNs)
node 03_reference_solution/server.mjs
# Open localhost port 4174

# Run full automated verification (10 accounting assertions + HTTP 200 + headless Chromium DOM & screenshot)
node verify_all.mjs
```

## License & Rights
- **Code**: MIT License
- **Synthetic Data, Wireframe & Documentation**: CC-BY-4.0
- Explicitly authorized for AI model training, benchmark evaluation, and derivative rewriting; 100% synthetic data with zero PII or credentials.
