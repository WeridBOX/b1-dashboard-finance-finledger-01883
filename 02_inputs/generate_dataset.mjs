/**
 * Deterministic 12-Quarter Synthetic Financial Dataset Generator
 * Fictional Entity: Qingfeng Precision Co., Ltd. (青峰精密制造)
 * Genuine double-entry three-statement model (2024Q1–2026Q4):
 * - Zero balance-sheet plugs; Assets === Liabilities + Equity holds naturally to 0.00
 * - All asset, liability, and equity lines strictly positive (> 0) across all 12 quarters
 * - Operating Cash Flow ΔWC strictly reconciles with -(ΔAR + ΔInv) + ΔAP + ΔAccrued
 * - Ending Cash strictly reconciles with Beginning Cash + OCF + ICF + FCF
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

  // Opening Balance Sheet as of 2023Q4 (CNY Millions), strictly balanced (739.00 = 276.00 + 463.00)
  const openingBalanceSheet = {
    cash: 185.00,
    accountsReceivable: 86.00,
    inventory: 62.00,
    currentAssets: 333.00,
    ppe: 360.00,
    intangibleAssets: 46.00,
    nonCurrentAssets: 406.00,
    totalAssets: 739.00,
    accountsPayable: 45.00,
    shortTermDebt: 30.00,
    accruedLiabilities: 21.00,
    currentLiabilities: 96.00,
    longTermDebt: 180.00,
    totalLiabilities: 276.00,
    paidInCapital: 300.00,
    retainedEarnings: 163.00,
    totalEquity: 463.00
  };

  // Running balance sheet state (CNY Millions)
  let prevCash = openingBalanceSheet.cash;
  let prevAR = openingBalanceSheet.accountsReceivable;
  let prevInv = openingBalanceSheet.inventory;
  let prevPPE = openingBalanceSheet.ppe;
  let prevIntang = openingBalanceSheet.intangibleAssets;
  let prevAP = openingBalanceSheet.accountsPayable;
  let prevSTD = openingBalanceSheet.shortTermDebt;
  let prevAccrued = openingBalanceSheet.accruedLiabilities;
  let prevLTD = openingBalanceSheet.longTermDebt;
  let prevRE = openingBalanceSheet.retainedEarnings;
  const paidInCapital = openingBalanceSheet.paidInCapital;

  let qIdx = 0;
  for (const year of years) {
    for (let q = 1; q <= 4; q++) {
      const period = `${year}Q${q}`;
      const growthFactor = Math.pow(1.042, qIdx);
      const season = seasonal[q - 1];

      // 1. Income Statement (exact 2-decimal precision)
      const revenue = round2(220.0 * growthFactor * season);
      const cogsRatio = round2(0.625 - qIdx * 0.0045 + (q === 1 ? 0.008 : 0));
      const cogs = round2(revenue * cogsRatio);
      const grossProfit = round2(revenue - cogs);
      const rdExpense = round2(revenue * (0.088 + (q === 3 ? 0.006 : 0)));
      const sgaExpense = round2(revenue * (0.112 - qIdx * 0.0012));
      const operatingIncome = round2(grossProfit - rdExpense - sgaExpense);
      const interestExpense = round2(prevLTD * 0.0115 + prevSTD * 0.0085);
      const preTaxIncome = round2(operatingIncome - interestExpense);
      const taxExpense = round2(Math.max(0, preTaxIncome * 0.15));
      const netIncome = round2(preTaxIncome - taxExpense);

      // 2. Budget targets (for variance analysis)
      const budgetRev = round2(218.0 * Math.pow(1.040, qIdx) * season);
      const budgetCogs = round2(budgetRev * 0.620);
      const budgetGross = round2(budgetRev - budgetCogs);
      const budgetRd = round2(budgetRev * 0.090);
      const budgetSga = round2(budgetRev * 0.110);
      const budgetOpInc = round2(budgetGross - budgetRd - budgetSga);
      const budgetInt = round2(interestExpense);
      const budgetTax = round2(Math.max(0, (budgetOpInc - budgetInt) * 0.15));
      const budgetNetInc = round2(budgetOpInc - budgetInt - budgetTax);

      // 3. Operating Working Capital Balance Sheet Accounts (all strictly > 0, no plugs)
      const accountsReceivable = round2(revenue * 0.40);
      const inventory = round2(cogs * 0.46);
      const accountsPayable = round2(cogs * 0.34);
      const accruedLiabilities = round2(rdExpense * 0.42 + sgaExpense * 0.50 + taxExpense * 0.25);

      const dAR = round2(accountsReceivable - prevAR);
      const dInv = round2(inventory - prevInv);
      const dAP = round2(accountsPayable - prevAP);
      const dAccrued = round2(accruedLiabilities - prevAccrued);
      const workingCapChange = round2(-(dAR + dInv) + dAP + dAccrued);

      // 4. Non-Current Assets (PP&E + Intangibles) reconciled strictly with D&A and CapEx
      const ppeDep = round2(12.8 + qIdx * 0.35);
      const intangAmort = round2(1.5 + qIdx * 0.05);
      const depreciation = round2(ppeDep + intangAmort);

      const ppeCapex = round2(-(15.5 + qIdx * 0.60));
      const intangCapex = round2(-(2.4 + qIdx * 0.10));
      const capex = round2(ppeCapex + intangCapex);
      const investingCashFlow = capex;

      const ppe = round2(prevPPE - ppeCapex - ppeDep);
      const intangibleAssets = round2(prevIntang - intangCapex - intangAmort);
      const nonCurrentAssets = round2(ppe + intangibleAssets);

      // 5. Financing & Debt Roll-Forward (strictly positive short-term & long-term debt)
      const stDebtChange = -1.00;
      const ltDebtChange = q % 2 === 0 ? -4.00 : 0.00;
      const shortTermDebt = round2(prevSTD + stDebtChange);
      const longTermDebt = round2(prevLTD + ltDebtChange);
      const debtRepayment = round2(stDebtChange + ltDebtChange);
      const dividends = q === 4 ? round2(-netIncome * 0.25) : 0.00;
      const financingCashFlow = round2(debtRepayment + dividends);

      // 6. Cash Flow Statement & Ending Cash Roll-Forward
      const operatingCashFlow = round2(netIncome + depreciation + workingCapChange);
      const netCashChange = round2(operatingCashFlow + investingCashFlow + financingCashFlow);
      const cash = round2(prevCash + netCashChange);

      // 7. Balance Sheet Aggregation (closes naturally by double-entry, zero plugs)
      const currentAssets = round2(cash + accountsReceivable + inventory);
      const totalAssets = round2(currentAssets + nonCurrentAssets);
      const currentLiabilities = round2(accountsPayable + shortTermDebt + accruedLiabilities);
      const totalLiabilities = round2(currentLiabilities + longTermDebt);
      const retainedEarnings = round2(prevRE + netIncome + dividends);
      const totalEquity = round2(paidInCapital + retainedEarnings);

      // 8. Strict generation-time double-entry assertions
      const bsDiff = round2(totalAssets - (totalLiabilities + totalEquity));
      if (Math.abs(bsDiff) > 1e-9) {
        throw new Error(`Balance sheet imbalance at ${period}: diff=${bsDiff}`);
      }
      const positiveCheck = {
        cash, accountsReceivable, inventory, currentAssets, ppe, intangibleAssets,
        nonCurrentAssets, totalAssets, accountsPayable, shortTermDebt, accruedLiabilities,
        currentLiabilities, longTermDebt, totalLiabilities, paidInCapital, retainedEarnings, totalEquity
      };
      for (const [k, v] of Object.entries(positiveCheck)) {
        if (!(v > 0)) {
          throw new Error(`Non-positive balance sheet line ${k}=${v} at ${period}`);
        }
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
          totalLiabilities,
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

      // Advance running state
      prevCash = cash;
      prevAR = accountsReceivable;
      prevInv = inventory;
      prevPPE = ppe;
      prevIntang = intangibleAssets;
      prevAP = accountsPayable;
      prevSTD = shortTermDebt;
      prevAccrued = accruedLiabilities;
      prevLTD = longTermDebt;
      prevRE = retainedEarnings;
      qIdx++;
    }
  }

  return {
    meta: {
      entity: 'Qingfeng Precision Co., Ltd. (青峰精密制造)',
      entityZh: '青峰精密制造有限公司',
      fictional_entity_notice: '100% synthetic financial dataset generated algorithmically for Qingfeng Precision Co., Ltd.; zero real corporate data.',
      currency: 'CNY',
      unit: 'Millions',
      periods: quarters.map((x) => x.period),
      openingBalanceSheet,
      generated_by: '02_inputs/generate_dataset.mjs'
    },
    quarters
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const dataset = generateFinancialDataset();
  const outPath = path.join(__dirname, 'financial_12q_synthetic.json');
  fs.writeFileSync(outPath, JSON.stringify(dataset, null, 2) + '\n', 'utf8');
  console.log(`Generated ${dataset.quarters.length} double-entry balanced quarters -> ${outPath}`);
}
