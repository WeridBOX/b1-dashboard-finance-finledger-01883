# Accounting Formulas & Metric Definitions — FinLedger

All figures are denominated in **CNY Millions** (`0.01` precision).

1. **Balance Sheet Identity (Double-Entry Closed)**:
   $$\text{Total Assets} = \text{Total Liabilities} + \text{Total Equity}$$
   Required discrepancy: `0.00` across all 12 quarters (`2024Q1`–`2026Q4`), with all asset, liability, and equity lines strictly positive (zero negative plugs).
2. **Working Capital Cash Flow Reconciliation**:
   $$\Delta\text{WC}_t = -\bigl(\Delta\text{AR}_t + \Delta\text{Inventory}_t\bigr) + \Delta\text{AP}_t + \Delta\text{Accrued Liabilities}_t$$
   $$\text{OCF}_t = \text{Net Income}_t + \text{D\&A}_t + \Delta\text{WC}_t$$
3. **Cash Roll-Forward Identity**:
   $$\text{Ending Cash}_t = \text{Beginning Cash}_t + \text{OCF}_t + \text{ICF}_t + \text{FCF}_t$$
4. **Gross Profit & Margin**:
   $$\text{Gross Profit} = \text{Revenue} - \text{COGS}, \quad \text{Gross Margin} = \frac{\text{Gross Profit}}{\text{Revenue}}$$
5. **Operating Income**:
   $$\text{Operating Income} = \text{Gross Profit} - \text{R\&D} - \text{SG\&A}$$
6. **Net Income & Net Margin**:
   $$\text{Net Income} = \text{Operating Income} - \text{Interest Expense} - \text{Tax Expense}, \quad \text{Net Margin} = \frac{\text{Net Income}}{\text{Revenue}}$$
7. **DuPont 3-Factor ROE Decomposition** (annualized on quarterly views by multiplying quarterly flow by 4, or exact annual flow on FY views):
   $$\text{ROE} = \underbrace{\frac{\text{Net Income}_{\text{ann}}}{\text{Revenue}_{\text{ann}}}}_{\text{Net Margin}} \times \underbrace{\frac{\text{Revenue}_{\text{ann}}}{\text{Total Assets}}}_{\text{Asset Turnover}} \times \underbrace{\frac{\text{Total Assets}}{\text{Total Equity}}}_{\text{Equity Multiplier}} = \frac{\text{Net Income}_{\text{ann}}}{\text{Total Equity}}$$
8. **Growth Rates**:
   - **YoY %**: $(V_t - V_{t-4}) / |V_{t-4}|$ (quarterly) or $(V_y - V_{y-1}) / |V_{y-1}|$ (annual).
   - **QoQ %**: $(V_t - V_{t-1}) / |V_{t-1}|$.
9. **Budget Variance**:
   - $\text{Variance} = \text{Actual} - \text{Budget}$, $\text{Variance \%} = \frac{\text{Actual} - \text{Budget}}{|\text{Budget}|}$.
   - For cost/expense lines (`COGS`, `R&D`, `SG&A`, `Interest`, `Tax`), negative variance (spending below budget) is favorable; for revenue/profit lines, positive variance is favorable.
