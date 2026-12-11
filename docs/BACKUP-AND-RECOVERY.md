# Backup and recovery (master prompt section 27)

## Honest status
Scheduled backups are **not running** until the administrator completes the setup below. The Super Admin dashboard ("Backup status") reads `systemBackups/latest`, which only the backup script can write; if it has never run, the dashboard says so. A manual JSON export button also exists — it is a convenience copy, **not** an automated backup.

## What is backed up
Daily, at about 02:00, `google-apps-script/BackupExport.gs` copies the essential **top-level** Firestore collections (orders, payments, measurements, sales, expenses, materials, inspections, shifts, institute records, audit logs and others — see `DEFAULT_COLLECTIONS`) into a dated folder `mrfop-backup-YYYY-MM-DD_HHMM` in a private Drive folder. Each folder holds one JSON file per collection and `manifest.json` with document counts and SHA-256 checksums. Folders older than `BACKUP_RETENTION_DAYS` (default 30) are moved to Drive trash.

**Not covered:** Firebase Authentication accounts, sub-collections, and the Drive files themselves (they already live in company Drive — back that folder up separately if needed). Use `BACKUP_COLLECTIONS` to add collections.

## Cost
Free. It uses Apps Script, Drive and the Firestore REST API within the free quota (reads are counted; a daily export of a small business is a few thousand reads). Firestore's managed export is **not** used because it requires a billing account.

## One-time setup (company administrator)
1. Signed in as the Google account that owns the Firebase project, create a new Apps Script project and paste `BackupExport.gs`.
2. In Project Settings show `appsscript.json` and set the `oauthScopes` listed in the file header.
3. Create a private Drive folder only administrators can open; note its ID.
4. Script Properties: `FIREBASE_PROJECT_ID`, `BACKUP_FOLDER_ID` (optional: `BACKUP_RETENTION_DAYS`, `BACKUP_COLLECTIONS`).
5. Run `installDailyTrigger()` once and approve permissions.
6. Run `runBackup()` once. Open the dashboard: it should say "Last successful backup … ago".
7. Run `verifyLatestBackup()` — it re-reads the newest backup and checks every checksum.

No key, token or credential is stored in the script or in GitHub.

## Monitoring
The dashboard turns red if the last success is older than 36 hours or the last run failed (with the error). Apps Script's own failure e-mails can be enabled in the trigger settings.

## Recovery procedure
1. **Stop writes** if possible (tell staff to pause; do not delete anything).
2. Identify the newest verified backup folder; run `verifyLatestBackup()`.
3. **Never restore over newer financial records.** Restore into a *separate* test Firebase project first and compare.
4. For lost or damaged records, copy only the affected documents from the JSON (REST format: `fields` with typed values) and re-create them with the Firebase console or an admin script.
5. For payments, sales, refunds and shifts, **reconcile**: compare the backup against bank statements, receipts and the audit log; re-enter only missing transactions through the normal screens so the audit trail records them.
6. Record what was restored, who authorised it and why.

## Recovery testing
Quarterly: run `verifyLatestBackup()`, restore one collection into a scratch project, and confirm document counts equal `manifest.json`. Record the result.
