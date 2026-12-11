# MR FOP FASHIONS — Feature-by-feature acceptance report

Audited against the 38-section **Master Project Prompt**. Supersedes `MASTER-PROMPT-TRACEABILITY.md` (24-section register, kept for history).

## How to read this report
| Status | Meaning |
|---|---|
| **A — Fully implemented and tested** | Works; verified by a real test with nothing simulated that matters. |
| **B — Implemented but not fully verified** | Present in source and verified against the in-memory test backend; **not** verified on live Firebase / real devices, and its Firestore rules have not been executed. |
| **C — Partially implemented** | Part exists; the gaps are named. |
| **D — Not implemented** | Absent. |
| **E — Requires external authorisation** | Code exists; the company administrator must authorise or deploy something first. |

**Verification environment.** Offline sandbox: the real React code ran in headless Chromium against an in-memory stand-in for Firebase (`tests/harness/`). That proves behaviour and business logic. It does **not** prove Firestore Security Rules or live-service behaviour. Rule tests exist in `scripts/verify-firestore-rules.mjs` and **must be run under the Firebase Emulator before release** (CI already does this). Results: `docs/TESTING-REPORT.md`. Security review: `docs/SECURITY-REPORT.md`.

## Section by section
| § | Requirement | Status | Evidence / gaps |
|---|---|---|---|
| 1–2 | Identity, objective | B | Lifecycle covered end to end; gaps listed below. |
| 3 | Brand identity (orange / black / white, three logos) | **A** palette · B logos | Whole stylesheet migrated to the logos' orange + black + white and checked visually. Responsive audit clean (below). Per-section logo placement not re-audited. |
| 4 | Public website | B | Home, about, services, courses, contact, FAQ, terms/privacy and the **new signed-out `/catalogue` page** render (smoke + audit at 5 sizes). Admin-editable About/Services text not individually verified. |
| 4E | Catalogue features | B | **Public, signed-out catalogue** backed by a sanitised `publicProducts` projection (no cost price, stock, SKU or barcode — enforced by rules and a pinned allow-list test): search, category, size, price range, hide-sold-out, featured filter, 5 sorts, related products, detail view, WhatsApp enquiry per product, structured data for search engines, friendly empty/error states (26 unit + 42 browser tests). The signed-in customer catalogue keeps stock-based filters. |
| 5 | Customer accounts | B | Registration, verification, reset, dashboard in source; live Auth not tested. |
| 6 | Custom order workflow | B | 19 stages now follow the prompt's sequence incl. **Final approval**; stage keys are centralised and a test fails if rules and app disagree; completion gated on an approved inspection. |
| 7 | Measurements | B | Profiles, printable sheets, warnings; **new: append-only revision history, authorised staff corrections with reason, history view** (12 unit + 14 browser tests). Gap: custom measurement field names are not admin-configurable. |
| 8 | Appointments | B | Requests, slots, reschedule/cancel, calendar; types now configurable. Not re-verified live. |
| 9 | Quotations & invoices | B | Itemised quotations, acceptance, printable invoices/receipts (print → Save as PDF; no server-side PDF). Print paths verified to escape user data. |
| 10 | Payments & finance | B | Declarations, verification, ledger, refunds, expenses. Reports compute in integer kobo with exact-figure tests. |
| 11 | Production & workshop | B | **New:** Production Dashboard (buckets, overdue, workload) and **per-step task allocation with deadlines and tailor workflow** (15 + 11 + 17 tests). |
| 12 | Quality control & delivery | B | Scored inspections (append-only) + completion gate; delivery records with recipient, customer confirmation, proof note; delivered records permanent. Gap: proof is a text reference, no photo attachment. |
| 13 | Inventory & fabrics | B | Materials, suppliers, movements, low-stock alerts, valuation, CSV, order linkage (26 tests). |
| 14 | POS | B | Cart, receipts, stock deduction, **shifts, variance, daily Z-report, barcode scanning (keyboard scanners), product barcodes** (17 + 11 tests). Gaps: per-permission discount controls, returns inside shifts, cashiers other than Super Admin, tax configuration. |
| 15 | Product management | B | CRUD, gallery, **publish / unpublish**, **availability (available / made to order / sold out)**, **archive / restore** (new buttons), sizes, featured, barcode, configurable categories, **Sync public catalogue** repair tool; all audited. |
| 16 | CRM | C | Customer records, loyalty, referrals, support, order frequency / returning-customer report. Segmentation and follow-up reminders not built. |
| 17 | Reviews & feedback | B | Verified reviews, moderation, private complaints; satisfaction in Customer report. |
| 18 | Staff / HR | B | Roles enforced; **staff ID (unique), department, employment status** (11 tests). Staff photo not in the HR record. |
| 19 | Vocational institute | B | Applications → enrolment → lessons/assignments/attendance/assessments/certificates; Institute report added. |
| 20 | Documents & Drive | **E** | Upload broker exists; needs the company's Apps Script authorisation. |
| 21 | Notifications & WhatsApp | B | In-app notifications; `wa.me/2348055472913` links; no automated WhatsApp claimed. |
| 22 | QR codes | **A** | Both official codes decoded with OpenCV; encoder verified for versions 1–10. |
| 23 | Admin dashboard | B | 17 live KPIs; **Today / This week / This month / This year / Custom range**; charts; data limits disclosed (30 tests). |
| 24 | Reporting | B | **Six reports** (sales, financial, production, inventory, customers, institute) with tables, charts, CSV, print/PDF. Definitions are documented in each report's notes. |
| 25 | Security | B | See `SECURITY-REPORT.md`. Rules not executed here. |
| 26 | Audit logging | B | Append-only logs written by all new modules. |
| 27 | Backups & recovery | **E** | `BackupExport.gs` (daily, checksums, retention, verify) + status panel + runbook; logic tested against mocked Google services. Not running until deployed; the app says so. |
| 28–29 | Architecture, Firebase config | B | Preserved; not re-audited against the live project. |
| 30 | PWA | B | Manifest, service worker (cache bumped), offline page. |
| 31 | Performance & accessibility | B | Audit: 8 screens × 5 sizes clean for overflow, labels, alt text. Not measured: Lighthouse, real devices, screen readers. |
| 32 | SEO | B | Titles, descriptions, canonical, structured data, sitemap. |
| 33 | System settings | C | **Configurable now:** appointment types, expense categories, product categories, order stage names, terms/privacy text, company/bank/Drive settings. **Not configurable:** measurement fields, payment methods, staff roles, notification preferences. |
| 34 | Testing | C | See TESTING-REPORT. Not done: emulator run, live Auth/Drive, physical devices, Safari/Firefox. |
| 35–36 | Process & deliverables | B | All 28 deliverables exist; see list below. |
| 37 | Zero cost | **A** | No paid service added. |
| 38 | Final acceptance | **Not yet met** | Needs the go-live steps below. |

## Deliverables (§36)
Source ✔ · public site ✔ · customer, staff, Super Admin/Manager/Sales, tailor, institute, instructor and student portals ✔ · Firebase guidance (`FIREBASE-SETUP.md`) ✔ · data structure (`FIRESTORE-STRUCTURE.md`, generated) ✔ · rules (`firestore.rules`) ✔ · indexes (none needed; documented) ✔ · Apps Script backend ✔ · Drive instructions ✔ · roles (`ROLES-AND-PERMISSIONS.md`, generated) ✔ · deployment ✔ · admin guide ✔ · user guide ✔ · testing report ✔ · security report ✔ · backup/recovery ✔ · this report ✔.

## External authorisations still required
1. Google Apps Script + Drive (uploads) — company Google account.
2. Scheduled backup script — deploy, set properties, install trigger, run `verifyLatestBackup`.
3. Deploy the updated `firestore.rules` (new features depend on it).
4. Firebase Auth e-mail templates / sender check.

## Remaining defects and gaps (complete list)
**Not built:** CRM segmentation/follow-ups · configurable measurement fields, payment methods and notification preferences · photo attachments for delivery proof and staff records · POS discount permissions, returns within shifts, non-admin cashiers, tax settings · server-side PDF · production-step history report.
**Unverified:** all Firestore rules · live Auth/Firestore/Drive · physical devices and other browsers · Lighthouse and screen-reader use.
**Design limits:** POS shifts are Super-Admin-only because only Super Admin may create sales; backups cover top-level collections and not Authentication accounts; reports read the newest 500–1500 records per dataset and say so when a limit is hit.

## Go-live checklist
1. `npm install && npm run build`.
2. `bash tests/run-all.sh` and `node scripts/verify-firestore-rules.mjs` under the Firebase Emulator — all green (`node scripts/lint-rules.mjs` already passes offline).
3. Deploy rules; deploy both Apps Scripts; run a backup and a restore drill.
4. Walk `docs/QA-TEST-PLAN.md` on real Android and iPhone devices.
5. After deploying the rules, open each product you want on the website, tick **Publish to the public website catalogue**, save (or tick it on several and press **Sync public catalogue**). Existing products are *not* public until you do this.
