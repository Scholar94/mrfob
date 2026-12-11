# Testing report

## Environment and honesty statement
Tests ran in a sandbox without internet: **no real Firebase, Vite build, Google Drive or physical devices.** The real React code was bundled with esbuild and run in headless Chromium against an **in-memory stand-in for Firebase** (`tests/harness/`). This verifies behaviour and business logic of the shipped code. It does **not** verify Firestore Security Rules (see `scripts/verify-firestore-rules.mjs`, which must be run under the Firebase Emulator) or live-service behaviour.

## How to run
```
npm install
bash tests/run-all.sh          # all suites below (needs python3 + playwright + chromium + opencv-python)
node scripts/verify-firestore-rules.mjs   # under the Firebase Emulator (CI already does this)
```

## Results (last full run)
| Suite | Checks | Result |
|---|---|---|
| unit: catalogue (filters, sorts, related, barcode lookup, availability) | 28 | pass |
| unit: public product projection (leak checks, image rule invariant, sync plan, JSON-LD) | 26 | pass |
| unit: reports engine (exact figures) | 66 | pass |
| unit: order stages vs rules drift guard | 10 | pass |
| unit: production task workflow | 11 | pass |
| unit: business configuration | 15 | pass |
| unit: measurement revision timeline | 12 | pass |
| browser: full-app smoke (visitor, customer, Super Admin) | 11 | pass |
| browser: signed-out public catalogue + admin publishing (real app) | 42 | pass |
| browser: catalogue on the real portal | 19 | pass |
| browser: quality control + QR codes (OpenCV decode) | 20 | pass |
| browser: materials, suppliers, stock | 26 | pass |
| browser: POS shifts + Z-report | 17 | pass |
| browser: POS barcode scanning → completed sale | 11 | pass |
| browser: production dashboard | 15 | pass |
| browser: production tasks (manager + tailor) | 17 | pass |
| browser: staff records | 11 | pass |
| browser: delivery & collection | 17 | pass |
| browser: backup status + Apps Script logic (mocked Google) | 17 | pass |
| browser: business reports UI (incl. XSS regression, charts) | 30 | pass |
| browser: measurement history on the real portal | 14 | pass |
| browser: business settings on the real app | 16 | pass |
| responsive + accessibility audit (8 screens × 5 sizes) | 40 | pass |
| rules structural lint (248 allow statements, 27 helpers; passes on the original rules and catches 5 injected typo classes) | — | pass |
| platform source verifier (69 required files) | — | pass |
| **Total** | **491** | **0 failures** |

Not executed: `scripts/verify-firestore-rules.mjs` (needs the Firebase Emulator).

## What the suites cover
- **Unit (exact figures):** reports engine (date ranges, sales/finance/production/inventory/customer/institute maths incl. float traps like 0.1+0.2), catalogue filter/sort/related/barcode, order stages vs rules (drift guard), production task workflow, business config validation, measurement revision timeline.
- **Browser, real components:** the signed-out public catalogue (private data never reachable or shown; filters, sorting, related designs, WhatsApp enquiry, structured data, empty and error states) and admin publish/unpublish/archive/sync, QC gate and QR scanning (decoded with OpenCV), materials/suppliers/stock, POS shifts/Z-report, POS barcode scan to completed sale, production dashboard, task allocation (manager and tailor views), staff records, delivery proof, reports UI (CSV, print, charts, role-denied and truncated datasets), measurement history on the real portal, business settings on the real app (customer and public pages follow the owner's settings), backup status + Apps Script logic against mocked Google services, full-app smoke (customer vs Super Admin).
- **Responsive + accessibility audit:** 8 screens × 5 viewport sizes (including the public catalogue with products) (Android 360, iPhone 390, tablet 768, laptop 1280, desktop 1920): no horizontal overflow, every control labelled, every image has alt text.
- **Security regressions:** hostile customer name is escaped in the screen and print views; CSV formula injection neutralised.

## Mapping to master-prompt section 34
| Area | Status |
|---|---|
| Customer: profile, measurements, orders, appointments, quotation review, tracking | Component/real-portal tests (simulated backend) |
| Financial: payment recording, balances, deposits, refunds, duplicate prevention | Existing emulator suite + report maths here; not re-run live |
| Production: assignment, status, fitting, QC, delivery, completion | Tested (this audit) |
| Inventory: add/reduce/adjust, low-stock, movement records | Tested (this audit) |
| Institute: registration → grading | Existing emulator suite; reports tested here |
| File uploads / Google Drive | **Not tested** (needs the company's Apps Script) |
| Responsive: Android, iPhone, tablet, desktop | Chromium device-size emulation only; **not physical devices** |
| Security rules | Written, **not executed here** |
| Authentication tests (live e-mail verification/reset) | **Not tested live** |

## Known limitations
Only the Chromium engine was used (no Safari/Firefox). Performance (Lighthouse) was not measured. The in-memory Firebase does not model rules, quotas, offline persistence or latency.
