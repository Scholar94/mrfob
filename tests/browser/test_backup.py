"""Backup status panel tests (section 27) + Apps Script backup logic run against mocked Google services.
Run: python3 tests/browser/test_backup.py"""
import os, subprocess, sys, tempfile, json
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = tempfile.mkdtemp()
subprocess.check_call(["node", ROOT + "/tests/harness/build.mjs", ROOT + "/tests/harness/entry-backup.jsx", OUT + "/b.js"])
open(OUT + "/b.html", "w").write('<!doctype html><html><body><div id="root"></div><script src="b.js"></script></body></html>')
res = []
def check(n, c, d=""):
    res.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ((" -> " + str(d)) if (d and not c) else ""))
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(); errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto("file://" + OUT + "/b.html"); page.wait_for_selector("[data-testid=backup-health]"); page.wait_for_timeout(300)
    def level(): page.click("button:has-text('Refresh')"); page.wait_for_timeout(250); return page.get_attribute("[data-testid=backup-health]", "data-level"), page.inner_text("[data-testid=backup-health]")
    lv, tx = level(); check("No record -> says backups are NOT running (never assumes)", lv == "none" and "NOT running" in tx, tx)
    now = "Date.now()"
    page.evaluate("__fb.seed('systemBackups/latest',{status:'success',collectionCount:39,documentCount:1200,finishedAt:new Date(Date.now()-3*3600*1000),startedAt:new Date()})")
    lv, tx = level(); check("Fresh success shown as ok", lv == "ok" and "3 hour" in tx, tx)
    check("Counts displayed", "39 collections" in page.inner_text("[data-testid=backup-detail]"))
    page.evaluate("__fb.seed('systemBackups/latest',{status:'success',collectionCount:39,documentCount:1200,finishedAt:new Date(Date.now()-50*3600*1000)})")
    lv, tx = level(); check("Stale (>36h) success flagged bad", lv == "bad" and "stopped" in tx, tx)
    page.evaluate("__fb.seed('systemBackups/latest',{status:'failed',message:'Firestore 403'})")
    lv, tx = level(); check("Failure surfaces the error", lv == "bad" and "403" in tx, tx)
    page.evaluate("__fb.seed('orders/o1',{orderNumber:'ORD-1',createdAt:new Date()})")
    with page.expect_download() as d: page.click("button:has-text('Download manual export')")
    path = d.value.path(); data = json.load(open(path))
    check("Manual export downloads and is labelled not-a-backup", d.value.suggested_filename.startswith("mrfop-manual-export-") and "not an automated backup" in data["note"])
    check("Manual export contains data", len(data["collections"]["orders"]) == 1 and data["collections"]["orders"][0]["orderNumber"] == "ORD-1")
    check("No page errors", not errors, errors); b.close()

# ---- Apps Script logic against mocked Google services ----
js = r'''
const fs = require("fs"), crypto = require("crypto");
let src = fs.readFileSync(process.argv[2], "utf8"); const out = {};
const props = { FIREBASE_PROJECT_ID: "proj", BACKUP_FOLDER_ID: "root", BACKUP_COLLECTIONS: "orders,payments,empty", BACKUP_RETENTION_DAYS: "30" };
const status = []; const folders = {}; let seq = 0;
const mkFolder = (name, created = Date.now()) => { const id = "f" + (++seq); const f = { id, name, created, files: {}, trashed: false }; folders[id] = f; return f; };
const root = mkFolder("root"); folders["root"] = root; const children = [];
const wrap = f => ({ createFile: (n, t) => { f.files[n] = t; return {}; }, getId: () => f.id, getName: () => f.name, getDateCreated: () => new Date(f.created), setTrashed: v => { f.trashed = v; },
  getFilesByName: n => { const has = f.files[n] !== undefined; return { hasNext: () => has, next: () => ({ getBlob: () => ({ getDataAsString: () => f.files[n] }) }) }; } });
const docsOf = { orders: [{ name: "o1" }, { name: "o2" }], payments: [{ name: "p1" }], empty: [] };
global.PropertiesService = { getScriptProperties: () => ({ getProperty: k => props[k] }) };
global.ScriptApp = { getOAuthToken: () => "tok", getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyDays: () => ({ atHour: () => ({ create: () => { out.trigger = true; } }) }) }) }) };
global.Utilities = { formatDate: () => "2026-11-29_0200", DigestAlgorithm: { SHA_256: "s" }, Charset: { UTF_8: "u" }, computeDigest: (a, t) => Array.from(crypto.createHash("sha256").update(t).digest()).map(b => b > 127 ? b - 256 : b) };
global.MimeType = { PLAIN_TEXT: "t" };
global.Logger = { log: () => {} };
global.DriveApp = { getFolderById: id => { const f = folders[id]; const w = wrap(f); w.createFolder = n => wrap(mkFolder(n)); w.getFolders = () => { const l = Object.values(folders).filter(x => x.id !== "root" && !x.trashed); let i = 0; return { hasNext: () => i < l.length, next: () => wrap(l[i++]) }; }; return w; } };
global.UrlFetchApp = { fetch: (url, o = {}) => {
  if (o.method === "patch") { status.push(JSON.parse(o.payload).fields); return { getResponseCode: () => 200, getContentText: () => "{}" }; }
  const m = url.match(/documents\/(\w+)\?/); return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ documents: docsOf[m[1]] }) }; } };
eval(src + "; global.runBackup = runBackup; global.verifyLatestBackup = verifyLatestBackup; global.installDailyTrigger = installDailyTrigger;");
(async () => {
  old = mkFolder("mrfop-backup-2026-10-01_0200", Date.now() - 40 * 86400000);
  runBackup();
  const names = Object.values(folders).filter(f => f.name === "mrfop-backup-2026-11-29_0200");
  out.backupFolders = names.length; out.files = Object.keys(names[0].files).sort();
  const manifest = JSON.parse(names[0].files["manifest.json"]); out.counts = Object.fromEntries(Object.entries(manifest.collections).map(([k, v]) => [k, v.documents]));
  out.statuses = status.map(s => s.status.stringValue); out.docCount = status[status.length - 1].documentCount.integerValue;
  out.oldTrashed = old.trashed; out.freshTrashed = names[0].trashed;
  out.verified = verifyLatestBackup();
  names[0].files["orders.json"] = "tampered"; try { verifyLatestBackup(); out.tamper = "NOT DETECTED"; } catch (e) { out.tamper = e.message; }
  installDailyTrigger();
  // failure path
  global.UrlFetchApp = { fetch: (url, o = {}) => o.method === "patch" ? (status.push(JSON.parse(o.payload).fields), { getResponseCode: () => 200, getContentText: () => "{}" }) : { getResponseCode: () => 403, getContentText: () => "denied" } };
  try { runBackup(); out.failThrown = false; } catch (e) { out.failThrown = true; }
  out.lastStatus = status[status.length - 1].status.stringValue;
  console.log(JSON.stringify(out));
})();
'''
open(OUT + "/gs_test.js", "w").write(js)
o = json.loads(subprocess.check_output(["node", OUT + "/gs_test.js", ROOT + "/google-apps-script/BackupExport.gs"]).decode())
check("GS: one dated backup folder created", o["backupFolders"] == 1)
check("GS: one JSON file per collection + manifest", o["files"] == ["empty.json", "manifest.json", "orders.json", "payments.json"], o["files"])
check("GS: manifest document counts correct", o["counts"] == {"orders": 2, "payments": 1, "empty": 0}, o["counts"])
check("GS: status written running -> success with total docs", o["statuses"][:2] == ["running", "success"] and o["docCount"] == "3", o)
check("GS: retention trashes only expired backup", o["oldTrashed"] is True and o["freshTrashed"] is False)
check("GS: verifyLatestBackup passes on intact backup", o["verified"].startswith("mrfop-backup-2026"))
check("GS: tampering detected by checksum", "orders" in o["tamper"] and "mismatch" in o["tamper"].lower(), o["tamper"])
check("GS: daily trigger installed", o.get("trigger") is True)
check("GS: failure is recorded as 'failed' and re-thrown", o["failThrown"] is True and o["lastStatus"] == "failed", o)
print(f"\n{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
