/**
 * MR FOP FASHIONS — scheduled Firestore backup to the company Google Drive (free; no billing account).
 *
 * WHAT IT DOES: once a day it copies the essential Firestore collections to a dated folder in Drive
 * (raw Firestore REST JSON, one file per collection, plus manifest.json with counts and SHA-256 checksums),
 * deletes backup folders older than the retention period, and records the outcome in Firestore document
 * systemBackups/latest so the Super Admin dashboard can show the REAL last-run status.
 *
 * WHAT IT DOES NOT DO: it does not back up Firebase Authentication accounts, Drive files themselves
 * (they already live in Drive), or sub-collections. It never restores automatically.
 *
 * SETUP (company administrator, one time):
 *  1. Create a NEW Apps Script project while signed in as the company Google account that owns the Firebase project.
 *  2. Paste this file; in Project Settings tick "Show appsscript.json" and set oauthScopes to:
 *       ["https://www.googleapis.com/auth/datastore","https://www.googleapis.com/auth/drive","https://www.googleapis.com/auth/script.scriptapp","https://www.googleapis.com/auth/script.external_request"]
 *  3. Script Properties: FIREBASE_PROJECT_ID, BACKUP_FOLDER_ID (a private Drive folder only administrators can open),
 *     optional BACKUP_RETENTION_DAYS (default 30), optional BACKUP_COLLECTIONS (comma-separated override).
 *  4. Run installDailyTrigger() once and approve the permissions. Run runBackup() once manually and confirm
 *     systemBackups/latest shows status "success". Then run verifyLatestBackup().
 * The account running this script needs Firestore access on the project (the Firebase owner has it by default).
 * No credentials are stored in this file or in GitHub.
 */
var DEFAULT_COLLECTIONS = [
  "users", "roles", "orders", "progressUpdates", "measurements", "appointments", "appointmentSlots", "payments", "paymentDeclarations", "refunds",
  "sales", "expenses", "products", "inventoryMovements", "materials", "materialMovements", "suppliers", "qualityInspections", "qualityApprovals",
  "posShifts", "reviews", "supportTickets", "notifications", "auditLogs", "siteMedia", "publicSettings", "loyaltyTransactions", "referralClaims",
  "instituteApplications", "instituteCourses", "instituteEnrollments", "instituteLessons", "instituteAssignments", "instituteSubmissions",
  "instituteAttendance", "instituteAssessments", "instituteAssessmentSubmissions", "instituteCertificates", "instituteAnnouncements"
];
var FS_BASE = "https://firestore.googleapis.com/v1/projects/";

function cfg_() {
  var p = PropertiesService.getScriptProperties();
  var projectId = p.getProperty("FIREBASE_PROJECT_ID"), folderId = p.getProperty("BACKUP_FOLDER_ID");
  if (!projectId || !folderId) throw new Error("Set FIREBASE_PROJECT_ID and BACKUP_FOLDER_ID in Script Properties.");
  var list = (p.getProperty("BACKUP_COLLECTIONS") || "").split(",").map(function (s) { return s.trim(); }).filter(String);
  return { projectId: projectId, folderId: folderId, retentionDays: Number(p.getProperty("BACKUP_RETENTION_DAYS") || 30), collections: list.length ? list : DEFAULT_COLLECTIONS };
}
function fsFetch_(url, options) {
  var opts = options || {};
  opts.headers = { Authorization: "Bearer " + ScriptApp.getOAuthToken() };
  opts.muteHttpExceptions = true;
  var res = UrlFetchApp.fetch(url, opts);
  if (res.getResponseCode() >= 300) throw new Error("Firestore " + res.getResponseCode() + ": " + res.getContentText().slice(0, 300));
  return JSON.parse(res.getContentText());
}
function readCollection_(projectId, name) {
  var docs = [], token = "";
  do {
    var url = FS_BASE + encodeURIComponent(projectId) + "/databases/(default)/documents/" + encodeURIComponent(name) + "?pageSize=300" + (token ? "&pageToken=" + encodeURIComponent(token) : "");
    var page = fsFetch_(url);
    (page.documents || []).forEach(function (d) { docs.push(d); });
    token = page.nextPageToken || "";
  } while (token);
  return docs;
}
function sha256_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8).map(function (b) { return ("0" + (b < 0 ? b + 256 : b).toString(16)).slice(-2); }).join("");
}
function writeStatus_(projectId, fields) {
  var f = {};
  Object.keys(fields).forEach(function (k) {
    var v = fields[k];
    f[k] = typeof v === "number" ? { integerValue: String(v) } : (v && v.__ts ? { timestampValue: v.__ts } : { stringValue: String(v) });
  });
  var mask = Object.keys(fields).map(function (k) { return "updateMask.fieldPaths=" + encodeURIComponent(k); }).join("&");
  fsFetch_(FS_BASE + encodeURIComponent(projectId) + "/databases/(default)/documents/systemBackups/latest?" + mask, { method: "patch", contentType: "application/json", payload: JSON.stringify({ fields: f }) });
}
function runBackup() {
  var c = cfg_(), started = new Date().toISOString();
  writeStatus_(c.projectId, { status: "running", startedAt: { __ts: started }, message: "Backup started." });
  try {
    var stamp = Utilities.formatDate(new Date(), "Africa/Lagos", "yyyy-MM-dd_HHmm");
    var folder = DriveApp.getFolderById(c.folderId).createFolder("mrfop-backup-" + stamp);
    var manifest = { createdAt: started, projectId: c.projectId, collections: {}, note: "Raw Firestore REST documents. Authentication accounts and sub-collections are not included." };
    var total = 0;
    c.collections.forEach(function (name) {
      var docs = readCollection_(c.projectId, name), text = JSON.stringify(docs);
      folder.createFile(name + ".json", text, MimeType.PLAIN_TEXT);
      manifest.collections[name] = { documents: docs.length, sha256: sha256_(text) };
      total += docs.length;
    });
    folder.createFile("manifest.json", JSON.stringify(manifest, null, 2), MimeType.PLAIN_TEXT);
    pruneOldBackups_(c);
    writeStatus_(c.projectId, { status: "success", startedAt: { __ts: started }, finishedAt: { __ts: new Date().toISOString() }, collectionCount: c.collections.length, documentCount: total, folderId: folder.getId(), message: "Backup completed and checksummed." });
  } catch (err) {
    try { writeStatus_(c.projectId, { status: "failed", startedAt: { __ts: started }, finishedAt: { __ts: new Date().toISOString() }, message: String(err.message || err).slice(0, 400) }); } catch (ignore) {}
    throw err;
  }
}
function pruneOldBackups_(c) {
  var cutoff = Date.now() - c.retentionDays * 86400000, it = DriveApp.getFolderById(c.folderId).getFolders();
  while (it.hasNext()) { var f = it.next(); if (/^mrfop-backup-/.test(f.getName()) && f.getDateCreated().getTime() < cutoff) f.setTrashed(true); }
}
/** Recovery test: re-reads the newest backup and confirms every file still matches its recorded checksum. */
function verifyLatestBackup() {
  var c = cfg_(), it = DriveApp.getFolderById(c.folderId).getFolders(), newest = null;
  while (it.hasNext()) { var f = it.next(); if (/^mrfop-backup-/.test(f.getName()) && (!newest || f.getName() > newest.getName())) newest = f; }
  if (!newest) throw new Error("No backup folder found.");
  var mf = newest.getFilesByName("manifest.json");
  if (!mf.hasNext()) throw new Error("Newest backup " + newest.getName() + " has no manifest.json (incomplete backup).");
  var manifest = JSON.parse(mf.next().getBlob().getDataAsString()), bad = [];
  Object.keys(manifest.collections).forEach(function (name) {
    var files = newest.getFilesByName(name + ".json");
    if (!files.hasNext() || sha256_(files.next().getBlob().getDataAsString()) !== manifest.collections[name].sha256) bad.push(name);
  });
  if (bad.length) throw new Error("Checksum mismatch or missing file: " + bad.join(", "));
  Logger.log("Backup " + newest.getName() + " verified: " + Object.keys(manifest.collections).length + " collections.");
  return newest.getName();
}
function installDailyTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === "runBackup") ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger("runBackup").timeBased().everyDays(1).atHour(2).create();
}
