# FinLedger — Reference Solution Build & Run Guide

## Environment Requirements
- **Node.js >= 18** (zero npm install, zero external CDNs, 100% offline).
- Modern web browser (Chrome, Edge, Firefox, Safari).

## Clean-Environment Launch
```bash
node 03_reference_solution/server.mjs
```
Then visit `http://127.0.0.1:4174`.

## Automated Verification
Run the strict accounting identity & metric verification suite:
```bash
node 03_reference_solution/tests/verify_accounting.mjs
```
Or run the master package verification script from the package root:
```bash
node verify_all.mjs
```
