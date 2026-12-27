# FinLedger — 参考成品构建与运行指南 | Reference Solution Build & Run Guide

## 运行环境要求 | Environment Requirements
- **Node.js >= 18**（零 `npm install`、零外部 CDN/字体、100% 离线运行 / zero npm install, zero external CDNs, 100% offline）。
- 现代桌面浏览器 / Modern web browser（Chrome, Edge, Firefox, Safari）。

## 干净环境冷启动 | Clean-Environment Launch
```bash
node 03_reference_solution/server.mjs
```
启动后在浏览器访问 `localhost` 端口 `4174`（默认加载英文高管界面；点击顶栏 **中文 / EN** 按钮可实时切换中英双语界面，或直接访问 `?lang=zh` / `?lang=en`）。  
Then open `localhost` port `4174` in your browser (click the topbar **中文 / EN** button to live-toggle between English and Chinese UI, or open with `?lang=zh` / `?lang=en`).

## 自动化验真 | Automated Verification
单独运行严格会计恒等式、杜邦拆解与敏感性推演 10 项定量断言：  
Run the strict 10-check accounting identity, DuPont & What-If verification suite:
```bash
node 03_reference_solution/tests/verify_accounting.mjs
```
或在交付包根目录运行全量总控验真脚本（含文件完整性与 SHA-256 清单、唯一性反占位检查、10 项定量断言、5/5 HTTP 200 冒烟及无头 Chrome 中英双语渲染截图）：  
Or run the master package verification script from the package root (manifest SHA-256, uniqueness guard, 10 quantitative assertions, 5/5 HTTP 200 smoke, and headless Chromium EN & ZH rendering checks):
```bash
node verify_all.mjs
```
