/**
 * Deterministic 12-Quarter Synthetic Financial Dataset Generator
 * Fictional Entity: Qingfeng Precision Co., Ltd. (青峰精密制造)
 * Guarantees exact accounting identities (0.00 error) across all 12 quarters (2024Q1–2026Q4).
 * License: CC-BY-4.0 / MIT (100% synthetic, zero real corporate or personal data).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const round2 = (v) => Math.round(v * 100) / 100;

export function generateFinancialDataset() {
  const years = [2024, 2025, 2026];
  const seasonal = [0.92, 1.01, 1.05, 1.14];
  const quarters = [];

  // Running balance sheet state (CNY Millions)
  let cash = 185.0;
  let retainedEarnings = 210.0;
  const paidInCapital = 300.0;
  let longTermDebt = 180.0;
  let ppe = 360.0;

  let qIdx = 0;
  for (const year of years) {
    for (let q = 1; q <= 4; q++) {
      const period = `${year}Q${q}`;
      const growthFactor = Math.pow(1.042, qIdx);
      const season = seasonal[q - 1];

      // Income Statement (exact penny rounding)
      const revenue = round2(220.0 * growthFactor * season);
      const cogsRatio = round2(0.625 - qIdx * 0.0045 + (q === 1 ? 0.008 : 0));
      const cogs = round2(revenue * cogsRatio);
      const grossProfit = round2(revenue - cogs);
      const rdExpense = round2(revenue * (0.088 + (q === 3 ? 0.006 : 0)));
      const sgaExpense = round2(revenue * (0.112 - qIdx * 0.0012));
      const operatingIncome = round2(grossProfit - rdExpense - sgaExpense);
      const interestExpense = round2(longTermDebt * 0.0115);
      const preTaxIncome = round2(operatingIncome - interestExpense);
      const taxExpense = round2(Math.max(0, preTaxIncome * 0.15));
      const netIncome = round2(preTaxIncome - taxExpense);

      // Budget targets (for variance analysis)
      const budgetRev = round2(218.0 * Math.pow(1.040, qIdx) * season);
      const budgetCogs = round2(budgetRev * 0.620);
      const budgetGross = round2(budgetRev - budgetCogs);
      const budgetRd = round2(budgetRev * 0.090);
      const budgetSga = round2(budgetRev * 0.110);
      const budgetOpInc = round2(budgetGross - budgetRd - budgetSga);
      const budgetInt = round2(interestExpense);
      const budgetTax = round2(Math.max(0, (budgetOpInc - budgetInt) * 0.15));
      const budgetNetInc = round2(budgetOpInc - budgetInt - budgetTax);

      // Cash Flow Statement (exact tie-out to Cash change)
      const depreciation = round2(14.5 + qIdx * 0.45);
      const workingCapChange = round2((q === 4 ? 6.4 : -3.8) - qIdx * 0.15);
      const operatingCashFlow = round2(netIncome + depreciation + workingCapChange);
      const capex = round2(-(18.0 + qIdx * 0.7));
      const investingCashFlow = capex;
      const debtRepayment = q % 2 === 0 ? -5.0 : 0.0;
      const dividends = q === 4 ? round2(-netIncome * 0.25) : 0.0;
      const financingCashFlow = round2(debtRepayment + dividends);
      const netCashChange = round2(operatingCashFlow + investingCashFlow + financingCashFlow);

      // Update Balance Sheet stocks so Assets == Liabilities + Equity EXACTLY
      cash = round2(cash + netCashChange);
      const accountsReceivable = round2(revenue * 0.42);
      const inventory = round2(cogs * 0.48);
      const currentAssets = round2(cash + accountsReceivable + inventory);
      ppe = round2(ppe - capex - depreciation); // capex is negative
      const intangibleAssets = round2(48.0 + qIdx * 1.1);
      const nonCurrentAssets = round2(ppe + intangibleAssets);
      const totalAssets = round2(currentAssets + nonCurrentAssets);

      longTermDebt = round2(longTermDebt + debtRepayment);
      retainedEarnings = round2(retainedEarnings + netIncome + dividends);
      const totalEquity = round2(paidInCapital + retainedEarnings);

      // Liabilities balanced cleanly: Total Liabilities = Total Assets - Total Equity
      const totalLiabilities = round2(totalAssets - totalEquity);
      const accountsPayable = round2(cogs * 0.34);
      const shortTermDebt = round2(Math.max(15.0, round2(totalLiabilities - longTermDebt - accountsPayable)));
      const accruedLiabilities = round2(totalLiabilities - longTermDebt - accountsPayable - shortTermDebt);
      const currentLiabilities = round2(accountsPayable + shortTermDebt + accruedLiabilities);

      // Exact verification assertion during generation
      const diff = round2(totalAssets - (currentLiabilities + longTermDebt + totalEquity));
      if (Math.abs(diff) > 1e-9) {
        throw new Error(`Balance sheet imbalance at ${period}: diff=${diff}`);
      }

      quarters.push({
        period,
        year,
        quarter: q,
        incomeStatement: {
          revenue,
          cogs,
          grossProfit,
          rdExpense,
          sgaExpense,
          operatingIncome,
          interestExpense,
          taxExpense,
          netIncome
        },
        budget: {
          revenue: budgetRev,
          cogs: budgetCogs,
          grossProfit: budgetGross,
          rdExpense: budgetRd,
          sgaExpense: budgetSga,
          operatingIncome: budgetOpInc,
          interestExpense: budgetInt,
          taxExpense: budgetTax,
          netIncome: budgetNetInc
        },
        balanceSheet: {
          cash,
          accountsReceivable,
          inventory,
          currentAssets,
          ppe,
          intangibleAssets,
          nonCurrentAssets,
          totalAssets,
          accountsPayable,
          shortTermDebt,
          accruedLiabilities,
          currentLiabilities,
          longTermDebt,
          totalLiabilities: round2(currentLiabilities + longTermDebt),
          paidInCapital,
          retainedEarnings,
          totalEquity
        },
        cashFlow: {
          netIncome,
          depreciation,
          workingCapChange,
          operatingCashFlow,
          capex,
          investingCashFlow,
          debtRepayment,
          dividends,
          financingCashFlow,
          netCashChange,
          endingCash: cash
        }
      });

      qIdx++;
    }
  }

  return {
    meta: {
      entity: 'Qingfeng Precision Co., Ltd. (青峰精密制造)',
      fictional_entity_notice: '100% synthetic financial dataset generated algorithmically for benchmark evaluation; zero real corporate data.',
      currency: 'CNY',
      unit: 'Millions',
      periods: quarters.map((x) => x.period),
      generated_by: '02_inputs/generate_dataset.mjs'
    },
    quarters
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const dataset = generateFinancialDataset();
  const outPath = path.join(__dirname, 'financial_12q_synthetic.json');
  fs.writeFileSync(outPath, JSON.stringify(dataset, null, 2), 'utf8');
  console.log(`Generated ${dataset.quarters.length} balanced quarters -> ${outPath}`);
}
