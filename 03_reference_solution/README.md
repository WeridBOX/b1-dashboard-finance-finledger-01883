# FinLedger — 参考成品构建与运行指南 | Reference Solution Build & Run Guide

## 运行环境要求 | Environment Requirements
- **Node.js >= 18**（零 `npm install`、零外部 CDN/字体、100% 离线运行 / zero npm install, zero external CDNs, 100% offline）。
- 现代桌面浏览器 / Modern web browser（Chrome, Edge, Firefox, Safari）。

## 干净环境冷启动 | Clean-Environment Launch
```bash
node 03_reference_solution/server.mjs
```
启动后在浏览器访问本机 `4174` 端口（支持点击顶栏 **中文 / EN** 与 **暗色 / 亮色** 按钮实时切换，或通过 `?lang=zh` / `?lang=en` 与 `?theme=dark` / `?theme=light` 参数指定初始语言和主题）。  
Then open local port `4174` in your browser (use the topbar **中文 / EN** and **Light / Dark** buttons to live-toggle language and theme, or pass `?lang=zh` / `?lang=en` and `?theme=dark` / `?theme=light`).

## 自动化验真 | Automated Verification
单独运行严格复式记账恒等式、营运资金 ΔWC 勾稽、杜邦拆解、敏感性推演与 CSV 导出 12 项定量断言：  
Run the strict 12-check double-entry accounting, ΔWC tie-out, DuPont, What-If & CSV verification suite:
```bash
node 03_reference_solution/tests/verify_accounting.mjs
```
或在交付包根目录运行全量总控验真脚本（含文件完整性与 SHA-256 清单、唯一性与防漏词检查、12 项定量断言、HTTP 200 冒烟及原生 CDP 多状态交互 E2E 与 3 态截图）：  
Or run the master package verification script from the package root (manifest SHA-256, uniqueness guard, 12 quantitative assertions, HTTP 200 smoke, and native CDP multi-state E2E & 3 screenshots):
```bash
node verify_all.mjs
```
