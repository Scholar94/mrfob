# Administrator setup guide

For the company owner / Super Administrator. Everything here is free-tier; no credit card is needed for the core application.

## 1. One-time Firebase steps (already done once; repeat only if rebuilding)
1. Keep the existing Firebase project. **Do not create a second one.**
2. Authentication → Sign-in method: Email/Password enabled. Authorised domain: `scholar94.github.io`.
3. Firestore Database created. Publish the rules from this repo: `firebase deploy --only firestore:rules` (or paste `firestore.rules` into the console). **Re-deploy the rules after every update of this project** — new features (quality gate, materials, shifts, tasks, deliveries, measurement history, configuration) depend on the new rules.
4. GitHub → Settings → Secrets: the `VITE_FIREBASE_*` values are public web configuration (not secrets in the security sense) and are already stored there.

## 2. Create the first Super Administrator
Follow `docs/ADMIN-BOOTSTRAP.md`. Afterwards, other staff are given roles from **Staff Management**; the **Staff Records** panel then holds their staff ID, department and employment status.

## 3. Business Settings (Super Admin portal → Business Settings)
| Setting | Effect |
|---|---|
| Appointment types | Options customers see when requesting an appointment (also enforced by the rules). 1–12 entries. |
| Expense categories | Options in the expense form. |
| Product categories | Options in the product form. |
| Order stage names | Renames stages for staff and customers. The workflow logic does not change. |
| Terms / Privacy text | Replaces the built-in policy pages. Blank line = new paragraph; `# ` starts a heading. |
Press **Save settings**. Customers see changes on their next page load.

## 4. Google Drive uploads (needs the company Google account)
1. Create an Apps Script project signed in as the company account; paste `google-apps-script/PaymentEvidenceUpload.gs` and follow `google-apps-script/README.md`.
2. Authorise the requested Drive access **as the company**; deploy as a web app; put its URL in **Drive integration** settings.
3. Upload a test file from the app and confirm it appears in the company Drive folder. Uploads are only reported successful when the script confirms the save.

## 5. Scheduled backups (needs the company Google account)
Follow `docs/BACKUP-AND-RECOVERY.md` (new Apps Script `BackupExport.gs`, daily trigger, `verifyLatestBackup()`). **Until that is done the Backup status panel will say backups are not running.** A restore drill once a quarter is recommended.

## 6. Printing QR codes
Super Admin / Manager / Sales portal → **Official QR codes**: download SVG (best for print) or PNG, or **Print QR sheet**. Test a printed copy with a phone camera before large print runs.

## 6b. Publishing products on the website
The public website has a **Catalogue** page that signed-out visitors can see. It shows only what you choose to publish, and never cost price, stock level, SKU or barcode.
1. Open **Inventory & Product Management** (Super Admin).
2. Add or edit a product, tick **Publish to the public website catalogue**, choose its **Availability** (Available / Made to order / Sold out) and press save. The public copy is created in the same save.
3. To hide a product: untick Publish, or use **Archive product** (archiving also removes it for customers). **Restore product** brings it back.
4. **Existing products are not public until you publish them.** After the first deployment, publish the products you want, or tick Publish on several and press **Sync public catalogue**, which also repairs any mismatch.
5. Use HTTPS photo links only; the form refuses other links.

## 7. Day-to-day modules
| Module | Who | Purpose |
|---|---|---|
| Business Dashboard & Reports | Super Admin, Manager, Finance | KPIs and six reports for Today / Week / Month / Year / Custom range; CSV and print |
| Production Dashboard / Tasks | Super Admin, Manager (tasks: tailors see their own) | Stage buckets, overdue work, workload, per-step tasks with deadlines |
| Quality Control | Super Admin, Manager (tailors read) | Record inspections; orders cannot pass *Final approval* until one is approved |
| Delivery & Collection | Super Admin, Manager | Dispatch/collection, recipient, proof, customer confirmation |
| Materials, Suppliers & Stock | Super Admin, Manager | Materials, suppliers, stock movements, low-stock alerts, valuation |
| POS Shifts & Z-report | Super Admin | Open/close till, variance, daily Z-report. Barcode scanners type into the scan box. |
| Staff Records | Super Admin (Manager reads) | HR record per staff account |
| Backup status | Super Admin | Real status of the scheduled backup |

## 8. External authorisations still required
Google Drive upload script · Backup script · Firebase rules deployment · Firebase Auth e-mail template/sender check · (optional) any payment-provider integration, which is not required and not enabled.

## 9. Updating the site
Push to `main`; the GitHub Pages workflow builds and deploys (`docs/DEPLOYMENT.md`). The service-worker cache version is bumped in `public/sw.js` when visual changes ship so returning visitors get the new files.
