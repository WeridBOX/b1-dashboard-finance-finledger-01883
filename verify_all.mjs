import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { runAccountingVerification } from './03_reference_solution/tests/verify_accounting.mjs';
import { startServer } from './03_reference_solution/server.mjs';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const REQUIRED_FILES = [
  '01_prompt/requirement.md',
  '01_prompt/traceability.json',
  '02_inputs/generate_dataset.mjs',
  '02_inputs/financial_12q_synthetic.json',
  '02_inputs/accounting_formulas.md',
  '02_inputs/layout_wireframe.svg',
  '03_reference_solution/README.md',
  '03_reference_solution/server.mjs',
  '03_reference_solution/index.html',
  '03_reference_solution/styles.css',
  '03_reference_solution/src/app.mjs',
  '03_reference_solution/src/finance/calculator.mjs',
  '03_reference_solution/tests/verify_accounting.mjs',
  '04_rubric/rubric.json',
  '04_rubric/rubric.md',
  'LICENSE_AND_PROVENANCE.md',
  'UNIQUENESS_AND_ALIGNMENT.json'
];

function sha256File(p) {
  return crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
}

async function main() {
  const report = {
    order_id: 10854,
    sub_code: '#01883',
    verified_at: new Date().toISOString(),
    node_version: process.version,
    manifest_check: 'PENDING',
    uniqueness_check: 'PENDING',
    accounting_check: null,
    http_smoke_check: null,
    headless_browser_check: null,
    overall_pass: false
  };

  // 1. Required files + SHA-256 provenance manifest
  const missing = [];
  const hashes = {};
  for (const rel of REQUIRED_FILES) {
    const abs = path.join(__dirname, rel);
    if (!fs.existsSync(abs) || fs.statSync(abs).size === 0) {
      missing.push(rel);
    } else {
      hashes[rel] = { bytes: fs.statSync(abs).size, sha256: sha256File(abs) };
    }
  }
  report.manifest_check = missing.length === 0 ? 'PASS' : `FAIL (missing: ${missing.join(', ')})`;

  fs.writeFileSync(path.join(__dirname, 'provenance_manifest.json'), JSON.stringify({
    order_id: 10854,
    sub_code: '#01883',
    license_code: 'MIT',
    license_assets_docs: 'CC-BY-4.0',
    ai_training_and_derivative_authorized: true,
    generated_at: report.verified_at,
    files: hashes
  }, null, 2), 'utf8');

  // 2. Uniqueness & alignment verification
  const ua = JSON.parse(fs.readFileSync(path.join(__dirname, 'UNIQUENESS_AND_ALIGNMENT.json'), 'utf8'));
  const placeholderHits = [];
  for (const rel of REQUIRED_FILES) {
    const txt = fs.readFileSync(path.join(__dirname, rel), 'utf8');
    if (/\blorem ipsum\b|\[placeholder\]/i.test(txt)) placeholderHits.push(rel);
  }
  const uniquenessPass = ua.order_id === 10854 && ua.sub_code === '#01883' && placeholderHits.length === 0;
  report.uniqueness_check = uniquenessPass ? 'PASS' : 'FAIL';
  fs.writeFileSync(path.join(__dirname, 'uniqueness_report.json'), JSON.stringify({
    order_id: ua.order_id,
    sub_code: ua.sub_code,
    scene: ua.scene,
    difficulty: ua.difficulty,
    placeholder_hits: placeholderHits,
    file_count: Object.keys(hashes).length,
    pass: uniquenessPass
  }, null, 2), 'utf8');

  // 3. Accounting & DuPont quantitative verification
  report.accounting_check = runAccountingVerification();

  // 4. Clean-environment HTTP server cold start
  const { server, url } = await startServer(0);
  try {
    const endpoints = ['/', '/styles.css', '/src/app.mjs', '/src/finance/calculator.mjs', '/api/dataset'];
    const httpResults = [];
    for (const ep of endpoints) {
      const r = await fetch(`${url}${ep}`);
      const body = await r.text();
      httpResults.push({ endpoint: ep, status: r.status, bytes: body.length });
    }
    const ds = await (await fetch(`${url}/api/dataset`)).json();
    const httpPass = httpResults.every((x) => x.status === 200 && x.bytes > 0) && ds.quarters?.length === 12;
    report.http_smoke_check = { pass: httpPass, endpoints: httpResults, quarters_loaded: ds.quarters?.length || 0 };

    // 5. Headless Chromium screenshot & DOM check
    const chromeCandidates = [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      '/usr/bin/chromium',
      '/usr/bin/google-chrome'
    ];
    const chromeBin = chromeCandidates.find((p) => fs.existsSync(p));
    if (chromeBin) {
      const shotPath = path.join(__dirname, 'verification_screenshot.png');
      const shotZhPath = path.join(__dirname, 'verification_screenshot_zh.png');
      const commonFlags = [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--no-first-run',
        '--no-default-browser-check',
        '--window-size=1366,920',
        '--virtual-time-budget=2500'
      ];
      await execFileAsync(chromeBin, [...commonFlags, `--screenshot=${shotPath}`, url], { timeout: 25000 });
      const { stdout: dom } = await execFileAsync(chromeBin, [...commonFlags, '--dump-dom', url], {
        timeout: 25000,
        maxBuffer: 5 * 1024 * 1024
      });

      const zhUrl = `${url}/?lang=zh`;
      await execFileAsync(chromeBin, [...commonFlags, `--screenshot=${shotZhPath}`, zhUrl], { timeout: 25000 });
      const { stdout: domZh } = await execFileAsync(chromeBin, [...commonFlags, '--dump-dom', zhUrl], {
        timeout: 25000,
        maxBuffer: 5 * 1024 * 1024
      });

      const shotBytes = fs.existsSync(shotPath) ? fs.statSync(shotPath).size : 0;
      const shotZhBytes = fs.existsSync(shotZhPath) ? fs.statSync(shotZhPath).size : 0;
      const hasIdentity = dom.includes('A = L + E Verified (0.00)');
      const hasTwelveQuarters = (dom.match(/<option value="/g) || []).length === 12;
      const hasDupont = dom.includes('Return on Equity (ROE)') && dom.includes('Asset Turnover');
      const hasIncomeRows = dom.includes('Net Income (净利润)') && dom.includes('var-pill');
      const hasLangToggle = dom.includes('id="btnLang"') && dom.includes('>中文<');
      const zhIdentity = domZh.includes('资产=负债+权益 已校验 (0.00)');
      const zhDupont = domZh.includes('净资产收益率 (ROE)') && domZh.includes('总资产周转率');
      const zhWaterfall = domZh.includes('利润瀑布桥');
      const zhToggle = domZh.includes('>EN<');
      report.headless_browser_check = {
        browser: path.basename(chromeBin),
        screenshot_bytes: shotBytes,
        screenshot_zh_bytes: shotZhBytes,
        identity_badge_in_dom: hasIdentity,
        quarters_in_select: hasTwelveQuarters,
        dupont_rendered: hasDupont,
        variance_table_rendered: hasIncomeRows,
        bilingual_toggle_present: hasLangToggle,
        zh_mode_verified: zhIdentity && zhDupont && zhWaterfall && zhToggle,
        pass: shotBytes > 15000 && shotZhBytes > 15000 && hasIdentity && hasTwelveQuarters && hasDupont && hasIncomeRows && hasLangToggle && zhIdentity && zhDupont && zhWaterfall && zhToggle
      };
    } else {
      report.headless_browser_check = { skipped: true, reason: 'No local Chrome/Edge binary found', pass: true };
    }
  } finally {
    server.close();
  }

  report.overall_pass =
    report.manifest_check === 'PASS' &&
    report.uniqueness_check === 'PASS' &&
    report.accounting_check.allPassed &&
    report.http_smoke_check.pass &&
    report.headless_browser_check.pass;

  fs.writeFileSync(path.join(__dirname, 'verification_report.json'), JSON.stringify(report, null, 2), 'utf8');
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.overall_pass ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
