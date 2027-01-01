#!/usr/bin/env node
/**
 * FinLedger One-Command Full Acceptance Verifier (verify_all.mjs)
 *
 * Zero external npm dependencies (Node.js >= 18 + local Chrome/Edge).
 * Verifies:
 * 1. Complete 17-file package tree & SHA-256 provenance_manifest.json
 * 2. Uniqueness, placeholder, fourth-wall & localhost-link audits
 * 3. Strict 12-check double-entry accounting, ΔWC, Cash tie-out, DuPont, What-If & CSV tests
 * 4. Ephemeral HTTP server cold start (startServer(0)) & path-traversal rejection
 * 5. Real multi-state interactive headless Chromium E2E via native CDP WebSocket:
 *    - ZH Dark (verification_screenshot.png), EN Dark (verification_screenshot_en.png), ZH Light (verification_screenshot_light.png)
 *    - Active-tab CSV export across Income / Balance / CashFlow tabs
 *    - Real click on earlier quarter (2025Q2) updating drillStats away from 2026Q4
 *    - What-If slider genuinely shifting YoY & QoQ growth while conserving A = L + E (0.00)
 *    - DuPont SVG tree connectors + interactive branch collapse/expand
 *    - Native <dialog> JSON Import guard rejecting unbalanced & negative-liability payloads with role="alert"
 *    - Zero IEEE-754 exponential noise in UI, semantic responsive table wrapper, zero overflow, zero console/page errors
 */
import fs from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runAccountingVerification } from './03_reference_solution/tests/verify_accounting.mjs';
import { startServer } from './03_reference_solution/server.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = __dirname;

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

function sha256File(absPath) {
  return crypto.createHash('sha256').update(fs.readFileSync(absPath)).digest('hex');
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const p = srv.address().port;
      srv.close(() => resolve(p));
    });
    srv.on('error', reject);
  });
}

function httpGetText(port, urlPath) {
  return new Promise((resolve, reject) => {
    const req = http.get({ host: '127.0.0.1', port, path: urlPath, timeout: 8000 }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error(`Timeout on ${urlPath}`)); });
  });
}

/**
 * Minimal zero-dependency RFC 6455 WebSocket client for Chrome DevTools Protocol (Node >= 18).
 */
class MiniCdpClient {
  constructor(wsUrl) {
    this.wsUrl = new URL(wsUrl);
    this.socket = null;
    this.buf = Buffer.alloc(0);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  connect() {
    return new Promise((resolve, reject) => {
      const key = crypto.randomBytes(16).toString('base64');
      const socket = net.createConnection({ host: this.wsUrl.hostname, port: Number(this.wsUrl.port) });
      this.socket = socket;
      let upgraded = false;
      let headerBuf = '';

      socket.on('error', reject);
      socket.on('connect', () => {
        const req =
          `GET ${this.wsUrl.pathname}${this.wsUrl.search} HTTP/1.1\r\n` +
          `Host: ${this.wsUrl.host}\r\n` +
          `Upgrade: websocket\r\n` +
          `Connection: Upgrade\r\n` +
          `Sec-WebSocket-Key: ${key}\r\n` +
          `Sec-WebSocket-Version: 13\r\n\r\n`;
        socket.write(req);
      });

      socket.on('data', (chunk) => {
        if (!upgraded) {
          headerBuf += chunk.toString('latin1');
          const idx = headerBuf.indexOf('\r\n\r\n');
          if (idx !== -1) {
            upgraded = true;
            const rest = Buffer.from(headerBuf.slice(idx + 4), 'latin1');
            if (rest.length > 0) this._onData(rest);
            resolve();
          }
        } else {
          this._onData(chunk);
        }
      });
    });
  }

  _onData(chunk) {
    this.buf = Buffer.concat([this.buf, chunk]);
    while (this.buf.length >= 2) {
      const b0 = this.buf[0];
      const b1 = this.buf[1];
      const opcode = b0 & 0x0f;
      let len = b1 & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (this.buf.length < 4) return;
        len = this.buf.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (this.buf.length < 10) return;
        len = Number(this.buf.readBigUInt64BE(2));
        offset = 10;
      }
      if (this.buf.length < offset + len) return;
      const payload = this.buf.subarray(offset, offset + len);
      this.buf = this.buf.subarray(offset + len);

      if (opcode === 0x08) {
        this.close();
        return;
      }
      if (opcode === 0x09) {
        this._sendFrame(0x0a, payload);
        continue;
      }
      if (opcode === 0x01) {
        let msg;
        try { msg = JSON.parse(payload.toString('utf8')); } catch { continue; }
        if (msg.id && this.pending.has(msg.id)) {
          const { resolve, reject } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
          else resolve(msg.result);
        } else if (msg.method && this.listeners.has(msg.method)) {
          for (const fn of this.listeners.get(msg.method)) fn(msg.params);
        }
      }
    }
  }

  _sendFrame(opcode, payloadBuf) {
    const mask = crypto.randomBytes(4);
    const len = payloadBuf.length;
    let header;
    if (len < 126) {
      header = Buffer.alloc(6);
      header[0] = 0x80 | opcode;
      header[1] = 0x80 | len;
      mask.copy(header, 2);
    } else if (len < 65536) {
      header = Buffer.alloc(8);
      header[0] = 0x80 | opcode;
      header[1] = 0x80 | 126;
      header.writeUInt16BE(len, 2);
      mask.copy(header, 4);
    } else {
      header = Buffer.alloc(14);
      header[0] = 0x80 | opcode;
      header[1] = 0x80 | 127;
      header.writeBigUInt64BE(BigInt(len), 2);
      mask.copy(header, 10);
    }
    const masked = Buffer.alloc(len);
    for (let i = 0; i < len; i++) masked[i] = payloadBuf[i] ^ mask[i & 3];
    this.socket.write(Buffer.concat([header, masked]));
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject });
      const data = Buffer.from(JSON.stringify({ id, method, params }), 'utf8');
      this._sendFrame(0x01, data);
    });
  }

  close() {
    try { this.socket?.end(); } catch {}
  }
}

async function waitForCdpTarget(debugPort, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await httpGetText(debugPort, '/json/list');
      if (res.status === 200) {
        const list = JSON.parse(res.body);
        const page = list.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
        if (page) return page;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for headless browser CDP target on port ${debugPort}`);
}

async function runInteractiveBrowserE2E(browserBin, port, dataset) {
  const debugPort = await getFreePort();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'finledger-cdp-'));
  const child = spawn(browserBin, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1366,920',
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${userDataDir}`,
    'about:blank'
  ], { stdio: 'ignore' });

  const consoleErrors = [];
  const pageExceptions = [];
  let cdp = null;

  try {
    const pageTarget = await waitForCdpTarget(debugPort);
    cdp = new MiniCdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1366,
      height: 920,
      deviceScaleFactor: 1,
      mobile: false
    });

    cdp.on('Runtime.exceptionThrown', (p) => {
      pageExceptions.push(p?.exceptionDetails?.text || 'RuntimeException');
    });
    cdp.on('Runtime.consoleAPICalled', (p) => {
      if (p.type === 'error') {
        const msg = (p.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
        consoleErrors.push(msg);
      }
    });

    const evalJs = async (expression) => {
      const res = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (res.exceptionDetails) {
        const desc = res.exceptionDetails.exception?.description || res.exceptionDetails.text;
        throw new Error(`Eval error: ${desc}`);
      }
      return res.result?.value;
    };

    const navigateAndWait = async (url) => {
      const loaded = new Promise((resolve) => {
        const handler = () => resolve();
        cdp.on('Page.loadEventFired', handler);
      });
      await cdp.send('Page.navigate', { url });
      await Promise.race([loaded, new Promise((r) => setTimeout(r, 6000))]);
      await new Promise((r) => setTimeout(r, 550));
    };

    const capturePng = async (filename) => {
      const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
      const buf = Buffer.from(shot.data, 'base64');
      const outPath = path.join(ROOT, filename);
      fs.writeFileSync(outPath, buf);
      return { path: filename, bytes: buf.length };
    };

    // 1) ZH Dark flagship state (verification_screenshot.png)
    await navigateAndWait(`http://127.0.0.1:${port}/?lang=zh&theme=dark`);
    const zhDarkMetrics = await evalJs(`(() => {
      const bodyText = document.body.innerText || '';
      const hasFloatNoise = /\\d+(?:\\.\\d+)?e-\\d+/i.test(bodyText);
      const wrap = document.querySelector('.table-wrap');
      const svgConn = document.querySelector('svg.dp-connectors');
      return {
        lang: document.documentElement.lang,
        theme: document.documentElement.getAttribute('data-theme'),
        colorSchemeMeta: document.querySelector('meta[name="color-scheme"]')?.content,
        quartersInSelect: document.querySelectorAll('#periodSelect option').length,
        identityBadge: document.getElementById('identityBadge')?.textContent?.trim(),
        drillStats: document.getElementById('drillStats')?.textContent?.trim(),
        hasFloatNoise,
        hasSvgConnectors: Boolean(svgConn),
        hasSemanticTableWrap: wrap?.getAttribute('role') === 'region' && wrap?.getAttribute('tabindex') === '0',
        overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth
      };
    })()`);
    const shotZhDark = await capturePng('verification_screenshot.png');

    // 2) Interactive Check A: Switch Income -> Balance -> CashFlow tabs & verify CSV export adapts
    const csvTabCheck = await evalJs(`(() => {
      document.getElementById('tabIncome').click();
      document.getElementById('btnExportCsv').click();
      const incExp = window.__FINLEDGER_API__.getLastExport();

      document.getElementById('tabBalance').click();
      const bsBodyText = document.getElementById('statementBody')?.innerText || '';
      document.getElementById('btnExportCsv').click();
      const bsExp = window.__FINLEDGER_API__.getLastExport();

      document.getElementById('tabCashflow').click();
      document.getElementById('btnExportCsv').click();
      const cfExp = window.__FINLEDGER_API__.getLastExport();

      // Switch back to Income for subsequent visual checks
      document.getElementById('tabIncome').click();
      return {
        incFile: incExp?.filename,
        bsFile: bsExp?.filename,
        cfFile: cfExp?.filename,
        incHasBudget: /预算|Budget/.test(incExp?.csv || ''),
        bsHasAccrued: /Accrued Liabilities/.test(bsExp?.csv || ''),
        bsNoNegativeAccrued: !/Accrued Liabilities[^\\n]*,-/.test(bsExp?.csv || ''),
        bsTableHasPositiveAccrued: bsBodyText.includes('Accrued Liabilities') && !/Accrued Liabilities[^\\n]*-\\d/.test(bsBodyText),
        cfHasEndingCash: /Ending Cash/.test(cfExp?.csv || ''),
        allDistinct: incExp?.csv !== bsExp?.csv && bsExp?.csv !== cfExp?.csv && incExp?.csv !== cfExp?.csv
      };
    })()`);

    // 3) Interactive Check B: Click earlier quarter (2025Q2, idx 5) on Trend canvas & verify drillStats updates
    const quarterClickCheck = await evalJs(`(() => {
      const canvas = document.getElementById('trendCanvas');
      const rect = canvas.getBoundingClientRect();
      const hbs = window.__FINLEDGER_API__.getTrendHitboxes();
      const target = hbs.find((h) => h.period === '2025Q2');
      const clientX = rect.left + (target.x / 640) * rect.width;
      const clientY = rect.top + rect.height * 0.5;
      canvas.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX, clientY }));
      const st = window.__FINLEDGER_STATE__();
      const drillStatsAfter = document.getElementById('drillStats')?.textContent?.trim();
      // Return to 2026Q4 for subsequent checks
      const last = hbs[hbs.length - 1];
      const backX = rect.left + (last.x / 640) * rect.width;
      canvas.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: backX, clientY }));
      const drillStatsBack = document.getElementById('drillStats')?.textContent?.trim();
      return {
        clickedPeriod: st.period,
        drillStatsAfter,
        drillStatsUpdatedTo2025Q2: Boolean(drillStatsAfter && drillStatsAfter.includes('2025Q2') && !drillStatsAfter.includes('2026Q4')),
        drillStatsBackTo2026Q4: Boolean(drillStatsBack && drillStatsBack.includes('2026Q4'))
      };
    })()`);

    // 4) Interactive Check C: What-If slider genuinely changes YoY & QoQ while conserving A = L + E
    const whatIfCheck = await evalJs(`(() => {
      const base = window.__FINLEDGER_STATE__().kpis;
      document.getElementById('btnScenario').click();
      const revSlider = document.getElementById('scenRev');
      revSlider.value = '12';
      revSlider.dispatchEvent(new Event('input', { bubbles: true }));
      const shocked = window.__FINLEDGER_STATE__().kpis;
      const badgeWhileShocked = document.getElementById('identityBadge')?.textContent?.trim();
      document.getElementById('btnResetScenario').click();
      document.getElementById('btnScenario').click();
      return {
        baseYoyRev: base.yoy.revenue,
        shockedYoyRev: shocked.yoy.revenue,
        baseQoqRev: base.qoq.revenue,
        shockedQoqRev: shocked.qoq.revenue,
        yoyIncreased: shocked.yoy.revenue - base.yoy.revenue > 0.08,
        qoqIncreased: shocked.qoq.revenue - base.qoq.revenue > 0.08,
        bsBalanced: shocked.balanceIdentityDiff === 0 && /0\\.00/.test(badgeWhileShocked || '')
      };
    })()`);

    // 5) Interactive Check D: DuPont individual branch expand/collapse + master toggle
    const dupontCheck = await evalJs(`(() => {
      const marginBtn = document.querySelector('.dp-branch-btn[data-branch="margin"]');
      const beforeLeaves = document.querySelectorAll('.dp-branch[data-branch="margin"] .dp-leaves').length;
      marginBtn.click();
      const collapsedLeaves = document.querySelectorAll('.dp-branch[data-branch="margin"] .dp-leaves').length;
      const expandedAttrAfter = document.querySelector('.dp-branch-btn[data-branch="margin"]')?.getAttribute('aria-expanded');
      document.querySelector('.dp-branch-btn[data-branch="margin"]').click();
      const restoredLeaves = document.querySelectorAll('.dp-branch[data-branch="margin"] .dp-leaves').length;
      return {
        beforeLeaves,
        collapsedLeaves,
        expandedAttrAfter,
        restoredLeaves,
        pass: beforeLeaves === 1 && collapsedLeaves === 0 && expandedAttrAfter === 'false' && restoredLeaves === 1
      };
    })()`);

    // 6) Interactive Check E: Native <dialog> JSON Import guard rejects unbalanced & negative-liability JSON
    const badUnbalanced = JSON.parse(JSON.stringify(dataset));
    badUnbalanced.quarters[0].balanceSheet.totalAssets += 9.5;
    const badNegLiab = JSON.parse(JSON.stringify(dataset));
    badNegLiab.quarters[0].balanceSheet.accruedLiabilities = -4.25;
    badNegLiab.quarters[0].balanceSheet.shortTermDebt += 4.25;

    const importGuardCheck = await evalJs(`(() => {
      const beforePeriod = window.__FINLEDGER_STATE__().period;
      const beforeRev = window.__FINLEDGER_STATE__().kpis.revenue;
      document.getElementById('btnImportOpen').click();
      const dlg = document.getElementById('importDialog');
      const opened = dlg.open === true;
      const ta = document.getElementById('importJsonText');
      const alertEl = document.getElementById('importAlert');

      // Case A: unbalanced JSON
      ta.value = ${JSON.stringify(JSON.stringify(badUnbalanced))};
      document.getElementById('btnImportApply').click();
      const unbalancedRejected = dlg.open === true && !alertEl.classList.contains('hidden') && alertEl.getAttribute('role') === 'alert' && alertEl.textContent.length > 5;

      // Case B: negative accruedLiabilities JSON
      ta.value = ${JSON.stringify(JSON.stringify(badNegLiab))};
      document.getElementById('btnImportApply').click();
      const negLiabRejected = dlg.open === true && !alertEl.classList.contains('hidden') && /accruedLiabilities|Negative/i.test(alertEl.textContent);

      const afterSt = window.__FINLEDGER_STATE__();
      const stateIntact = afterSt.period === beforePeriod && afterSt.kpis.revenue === beforeRev;

      document.getElementById('btnImportCancel').click();
      // Clear page globalAlert so screenshots stay clean
      document.getElementById('globalAlert').classList.add('hidden');
      return {
        opened,
        unbalancedRejected,
        negLiabRejected,
        stateIntact,
        closed: dlg.open === false
      };
    })()`);

    // 7) Interactive Check F: Annual (FY) toggle -> back to Quarterly
    const annualToggleCheck = await evalJs(`(() => {
      document.getElementById('btnFreqA').click();
      const fyCount = document.querySelectorAll('#periodSelect option').length;
      const fyPeriod = window.__FINLEDGER_STATE__().period;
      document.getElementById('btnFreqQ').click();
      const qCount = document.querySelectorAll('#periodSelect option').length;
      return { fyCount, fyPeriod, qCount, pass: fyCount === 3 && fyPeriod === 'FY2026' && qCount === 12 };
    })()`);

    // 8) EN Dark state (verification_screenshot_en.png)
    await evalJs(`document.getElementById('btnLang').click();`);
    await new Promise((r) => setTimeout(r, 250));
    const enDarkMetrics = await evalJs(`(() => ({
      lang: document.documentElement.lang,
      theme: document.documentElement.getAttribute('data-theme'),
      identityBadge: document.getElementById('identityBadge')?.textContent?.trim(),
      hasFloatNoise: /\\d+(?:\\.\\d+)?e-\\d+/i.test(document.body.innerText || ''),
      overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth
    }))()`);
    const shotEnDark = await capturePng('verification_screenshot_en.png');

    // 9) ZH Light state (verification_screenshot_light.png)
    await evalJs(`
      document.getElementById('btnLang').click();
      document.getElementById('btnTheme').click();
    `);
    await new Promise((r) => setTimeout(r, 250));
    const zhLightMetrics = await evalJs(`(() => ({
      lang: document.documentElement.lang,
      theme: document.documentElement.getAttribute('data-theme'),
      colorSchemeMeta: document.querySelector('meta[name="color-scheme"]')?.content,
      hasFloatNoise: /\\d+(?:\\.\\d+)?e-\\d+/i.test(document.body.innerText || ''),
      overflowX: document.documentElement.scrollWidth > document.documentElement.clientWidth
    }))()`);
    const shotZhLight = await capturePng('verification_screenshot_light.png');

    const pass =
      consoleErrors.length === 0 &&
      pageExceptions.length === 0 &&
      zhDarkMetrics.lang === 'zh-CN' &&
      zhDarkMetrics.colorSchemeMeta === 'dark' &&
      zhDarkMetrics.quartersInSelect === 12 &&
      zhDarkMetrics.identityBadge?.includes('0.00') &&
      !zhDarkMetrics.hasFloatNoise &&
      zhDarkMetrics.hasSvgConnectors &&
      zhDarkMetrics.hasSemanticTableWrap &&
      !zhDarkMetrics.overflowX &&
      csvTabCheck.incHasBudget &&
      csvTabCheck.bsHasAccrued &&
      csvTabCheck.bsNoNegativeAccrued &&
      csvTabCheck.bsTableHasPositiveAccrued &&
      csvTabCheck.cfHasEndingCash &&
      csvTabCheck.allDistinct &&
      quarterClickCheck.clickedPeriod === '2025Q2' &&
      quarterClickCheck.drillStatsUpdatedTo2025Q2 &&
      quarterClickCheck.drillStatsBackTo2026Q4 &&
      whatIfCheck.yoyIncreased &&
      whatIfCheck.qoqIncreased &&
      whatIfCheck.bsBalanced &&
      dupontCheck.pass &&
      importGuardCheck.opened &&
      importGuardCheck.unbalancedRejected &&
      importGuardCheck.negLiabRejected &&
      importGuardCheck.stateIntact &&
      importGuardCheck.closed &&
      annualToggleCheck.pass &&
      enDarkMetrics.lang === 'en' &&
      enDarkMetrics.identityBadge?.includes('A = L + E Verified (0.00)') &&
      !enDarkMetrics.hasFloatNoise &&
      !enDarkMetrics.overflowX &&
      zhLightMetrics.lang === 'zh-CN' &&
      zhLightMetrics.colorSchemeMeta === 'light' &&
      !zhLightMetrics.hasFloatNoise &&
      !zhLightMetrics.overflowX &&
      shotZhDark.bytes > 15000 &&
      shotEnDark.bytes > 15000 &&
      shotZhLight.bytes > 15000;

    return {
      pass,
      browser: path.basename(browserBin),
      console_errors: consoleErrors,
      page_exceptions: pageExceptions,
      zhDarkMetrics,
      csvTabCheck,
      quarterClickCheck,
      whatIfCheck,
      dupontCheck,
      importGuardCheck,
      annualToggleCheck,
      enDarkMetrics,
      zhLightMetrics,
      screenshots: [shotZhDark, shotEnDark, shotZhLight]
    };
  } finally {
    try { cdp?.close(); } catch {}
    try { child.kill(); } catch {}
    await new Promise((r) => setTimeout(r, 300));
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

async function main() {
  const t0 = Date.now();
  const report = {
    order_id: 10854,
    sub_code: '#01883',
    verified_at: new Date().toISOString(),
    duration_ms: 0,
    node_version: process.version,
    manifest_check: 'PENDING',
    uniqueness_check: 'PENDING',
    fourth_wall_leaks: [],
    localhost_link_leaks: [],
    accounting_check: null,
    http_smoke_check: null,
    headless_browser_check: null,
    overall_pass: false
  };

  // 1. Required files + SHA-256 provenance manifest
  const missing = [];
  const hashes = {};
  for (const rel of REQUIRED_FILES) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs) || fs.statSync(abs).size === 0) {
      missing.push(rel);
    } else {
      hashes[rel] = { bytes: fs.statSync(abs).size, sha256: sha256File(abs) };
    }
  }
  report.manifest_check = missing.length === 0 ? 'PASS' : `FAIL (missing: ${missing.join(', ')})`;

  fs.writeFileSync(path.join(ROOT, 'provenance_manifest.json'), JSON.stringify({
    order_id: 10854,
    sub_code: '#01883',
    license_code: 'MIT',
    license_assets_docs: 'CC-BY-4.0',
    ai_training_and_derivative_authorized: true,
    generated_at: report.verified_at,
    files: hashes
  }, null, 2) + '\n', 'utf8');

  // 2. Uniqueness, placeholder, fourth-wall & localhost-link audits
  const ua = JSON.parse(fs.readFileSync(path.join(ROOT, 'UNIQUENESS_AND_ALIGNMENT.json'), 'utf8'));
  const placeholderHits = [];
  for (const rel of REQUIRED_FILES) {
    const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    if (/\blorem ipsum\b|\[placeholder\]|\bTODO_REPLACE\b/i.test(txt)) placeholderHits.push(rel);
  }
  const reqText = fs.readFileSync(path.join(ROOT, '01_prompt', 'requirement.md'), 'utf8');
  if (/\bOrder ID\b|Track:\s*B1|1366x920|verify_all\.mjs/i.test(reqText)) {
    report.fourth_wall_leaks.push('01_prompt/requirement.md');
  }
  const linkCheckFiles = [
    '01_prompt/requirement.md',
    'README.md',
    '03_reference_solution/README.md',
    '03_reference_solution/index.html',
    '03_reference_solution/src/app.mjs'
  ];
  for (const rel of linkCheckFiles) {
    const abs = path.join(ROOT, rel);
    if (fs.existsSync(abs)) {
      const txt = fs.readFileSync(abs, 'utf8');
      if (/https?:\/\/(localhost|127\.0\.0\.1)/i.test(txt)) {
        report.localhost_link_leaks.push(rel);
      }
    }
  }

  const uniquenessPass =
    ua.order_id === 10854 &&
    ua.sub_code === '#01883' &&
    placeholderHits.length === 0 &&
    report.fourth_wall_leaks.length === 0 &&
    report.localhost_link_leaks.length === 0;
  report.uniqueness_check = uniquenessPass ? 'PASS' : 'FAIL';

  fs.writeFileSync(path.join(ROOT, 'uniqueness_report.json'), JSON.stringify({
    order_id: ua.order_id,
    sub_code: ua.sub_code,
    scene: ua.scene,
    difficulty: ua.difficulty,
    placeholder_hits: placeholderHits,
    fourth_wall_leaks: report.fourth_wall_leaks,
    localhost_link_leaks: report.localhost_link_leaks,
    file_count: Object.keys(hashes).length,
    pass: uniquenessPass
  }, null, 2) + '\n', 'utf8');

  // 3. Accounting, ΔWC, Cash tie-out, DuPont, What-If & CSV quantitative verification
  report.accounting_check = runAccountingVerification();

  // 4. Clean-environment HTTP server cold start + path traversal guard
  const bootStart = Date.now();
  const { server, port } = await startServer(0);
  const coldStartMs = Date.now() - bootStart;
  try {
    const endpoints = ['/', '/styles.css', '/src/app.mjs', '/src/finance/calculator.mjs', '/api/dataset'];
    const httpResults = [];
    for (const ep of endpoints) {
      const r = await httpGetText(port, ep);
      httpResults.push({ endpoint: ep, status: r.status, bytes: r.body.length });
    }
    const trav = await httpGetText(port, '/%2e%2e/LICENSE_AND_PROVENANCE.md');
    const ds = JSON.parse((await httpGetText(port, '/api/dataset')).body);
    const httpPass =
      httpResults.every((x) => x.status === 200 && x.bytes > 0) &&
      (trav.status === 403 || trav.status === 404) &&
      ds.quarters?.length === 12 &&
      coldStartMs < 3000;
    report.http_smoke_check = {
      pass: httpPass,
      cold_start_ms: coldStartMs,
      path_traversal_status: trav.status,
      endpoints: httpResults,
      quarters_loaded: ds.quarters?.length || 0
    };

    // 5. Real multi-state interactive headless Chromium E2E via native CDP
    const chromeCandidates = [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/usr/bin/google-chrome'
    ];
    const chromeBin = chromeCandidates.find((p) => fs.existsSync(p));
    if (chromeBin) {
      report.headless_browser_check = await runInteractiveBrowserE2E(chromeBin, port, ds);
    } else {
      report.headless_browser_check = { pass: false, error: 'Missing required local Chrome/Edge/Chromium binary' };
    }
  } finally {
    server.close();
  }

  report.duration_ms = Date.now() - t0;
  report.overall_pass =
    report.manifest_check === 'PASS' &&
    report.uniqueness_check === 'PASS' &&
    report.accounting_check.allPassed &&
    report.http_smoke_check.pass &&
    report.headless_browser_check.pass;

  fs.writeFileSync(path.join(ROOT, 'verification_report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify({
    overall_pass: report.overall_pass,
    manifest_check: report.manifest_check,
    uniqueness_check: report.uniqueness_check,
    accounting: `${report.accounting_check.passedCount}/${report.accounting_check.totalCount}`,
    http_smoke_pass: report.http_smoke_check.pass,
    cold_start_ms: report.http_smoke_check.cold_start_ms,
    browser_e2e_pass: report.headless_browser_check.pass,
    console_errors: report.headless_browser_check.console_errors?.length ?? -1,
    page_exceptions: report.headless_browser_check.page_exceptions?.length ?? -1,
    screenshots: report.headless_browser_check.screenshots
  }, null, 2));
  process.exit(report.overall_pass ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
