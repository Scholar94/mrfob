import React, { useEffect, useState } from "react";
import { collection, doc, getDoc, getDocs, limit, query } from "firebase/firestore";
import { db } from "./firebase.js";

export const BACKUP_STALE_HOURS = 36;
const EXPORT_COLLECTIONS = ["orders", "measurements", "appointments", "payments", "refunds", "sales", "expenses", "products", "materials", "materialMovements", "suppliers", "qualityInspections", "posShifts", "reviews", "supportTickets"];

export function backupHealth(status, nowMs = Date.now()) {
  if (!status) return { level: "none", text: "No backup has been recorded. Scheduled backups are NOT running until the Apps Script backup is deployed and its daily trigger is installed." };
  if (status.status === "failed") return { level: "bad", text: "The last backup attempt failed: " + (status.message || "no detail recorded") };
  if (status.status === "running") return { level: "warn", text: "A backup is recorded as running. If this persists for hours, check the Apps Script executions." };
  const finished = status.finishedAt?.toMillis ? status.finishedAt.toMillis() : 0;
  const ageH = (nowMs - finished) / 3600000;
  if (!finished) return { level: "warn", text: "A backup is recorded but has no completion time." };
  if (ageH > BACKUP_STALE_HOURS) return { level: "bad", text: `The last successful backup is ${Math.floor(ageH)} hours old — the daily schedule appears to have stopped.` };
  return { level: "ok", text: `Last successful backup ${Math.max(0, Math.round(ageH))} hour(s) ago.` };
}

export default function BackupStatus() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    if (!db) { setLoading(false); return; }
    setLoading(true); setError("");
    try { const snap = await getDoc(doc(db, "systemBackups", "latest")); setStatus(snap.exists() ? snap.data() : null); }
    catch (err) { setError(err.message || "Could not read backup status."); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  async function manualExport() {
    setBusy(true); setError("");
    try {
      const out = { exportedAt: new Date().toISOString(), note: "MANUAL export for convenience. This is not an automated backup, is limited to 1000 documents per collection and excludes authentication accounts.", collections: {} };
      for (const name of EXPORT_COLLECTIONS) {
        const snap = await getDocs(query(collection(db, name), limit(1000)));
        out.collections[name] = snap.docs.map(d => ({ id: d.id, ...JSON.parse(JSON.stringify(d.data())) }));
      }
      const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
      const href = URL.createObjectURL(blob); const a = document.createElement("a");
      a.href = href; a.download = "mrfop-manual-export-" + new Date().toISOString().slice(0, 10) + ".json"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(href), 1000);
    } catch (err) { setError(err.message || "Export failed."); } finally { setBusy(false); }
  }

  const health = backupHealth(status);
  return <section className="backup-status customer-management" aria-labelledby="bk-title" data-testid="backup-status">
    <div className="customer-management-heading"><div><h3 id="bk-title">Backup status</h3><p>Shows what the scheduled Drive backup has actually recorded. Nothing here is assumed.</p></div><button type="button" onClick={load} disabled={loading}>{loading ? "Checking…" : "Refresh"}</button></div>
    {error && <p className="portal-error" role="alert">{error}</p>}
    <p className={health.level === "ok" ? "portal-success" : "portal-error"} role="status" data-testid="backup-health" data-level={health.level}>{health.text}</p>
    {status && status.status === "success" && <p className="portal-hint" data-testid="backup-detail">{status.collectionCount} collections · {status.documentCount} documents · finished {status.finishedAt?.toDate ? status.finishedAt.toDate().toLocaleString("en-NG") : "—"}</p>}
    <div className="finance-expense-heading"><h4>Manual export</h4><button type="button" onClick={manualExport} disabled={busy}>{busy ? "Exporting…" : "Download manual export (JSON)"}</button></div>
    <p className="portal-hint">A manual export is a convenience copy, not an automated backup. Store it securely: it contains customer, payment and measurement data. Restoring any backup over newer financial records requires reconciliation first — see docs/BACKUP-AND-RECOVERY.md.</p>
  </section>;
}
