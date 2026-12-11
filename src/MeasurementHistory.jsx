import React, { useState } from "react";
import { collection, doc, getDocs, orderBy, query, serverTimestamp, writeBatch } from "firebase/firestore";
import { db } from "./firebase.js";
import { recordAuditEvent } from "./auditLog.js";
import { buildRevision, buildTimeline, roundCm, validateCorrection } from "./measurementHistory.js";
import { printMeasurementSheetDocument } from "./printDoc.js";

const label = key => key.replace(/([A-Z])/g, " $1").replace(/^./, c => c.toUpperCase());
const show = v => (v === null || v === undefined || v === "" ? "—" : String(v));

export default function MeasurementHistory({ measurement, fieldKeys, user, claims, canCorrect = false, customerName = "", onChanged }) {
  const [open, setOpen] = useState(false);
  const [timeline, setTimeline] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ field: "", value: "", reason: "" });
  const revisionCount = Number.isInteger(measurement.revision) ? measurement.revision : 0;
  const role = claims.superAdmin ? "superAdmin" : (claims.staffRole || "customer");

  async function load(current = measurement) {
    setLoading(true); setError("");
    try {
      const snap = await getDocs(query(collection(db, "measurements", measurement.id, "revisions"), orderBy("revision", "asc")));
      const built = buildTimeline(current, snap.docs.map(d => d.data()), fieldKeys);
      setTimeline(built);
      return built;
    } catch (err) { setError(err.message || "Could not load the measurement history."); return []; } finally { setLoading(false); }
  }
  async function toggle() { const next = !open; setOpen(next); if (next) await load(); }
  async function handlePrintSheet() {
    let loadedRevs = timeline;
    if (!loadedRevs.length && revisionCount > 0) loadedRevs = await load();
    printMeasurementSheetDocument(measurement, {
      customerName: customerName || measurement.customerName || measurement.customerEmail || "",
      fieldKeys,
      revisions: loadedRevs
    });
  }

  async function correct(e) {
    e.preventDefault(); setError(""); setMessage("");
    const problem = validateCorrection(form, fieldKeys); if (problem) { setError(problem); return; }
    setBusy(true);
    try {
      const revision = buildRevision({ measurement, fieldKeys, user, role, reason: form.reason });
      const batch = writeBatch(db);
      batch.set(doc(db, "measurements", measurement.id, "revisions", String(revision.revision)), { ...revision, createdAt: serverTimestamp() });
      batch.update(doc(db, "measurements", measurement.id), { [form.field]: roundCm(form.value), revision: revision.revision, updatedAt: serverTimestamp() });
      await batch.commit();
      await recordAuditEvent({ user, claims, action: "measurement_corrected", entityType: "measurement", entityId: measurement.id, summary: `${label(form.field)} ${show(measurement[form.field])} → ${roundCm(form.value)} cm. Reason: ${form.reason.trim()}` });
      setMessage("Correction recorded. The previous value is kept in the history."); setForm({ field: "", value: "", reason: "" });
      // the parent's copy refreshes asynchronously, so compare against the values we just wrote
      const updated = { ...measurement, [form.field]: roundCm(form.value), revision: revision.revision };
      if (onChanged) await onChanged();
      setTimeline([]); await load(updated);
    } catch (err) { setError(err.message || "The correction could not be saved."); } finally { setBusy(false); }
  }

  return <div className="measurement-history" data-testid={`mh-${measurement.id}`}>
    <div className="portal-actions">
      <button type="button" className="portal-submit secondary" onClick={toggle} aria-expanded={open}>{open ? "Hide history" : `Revision history (${revisionCount})`}</button>
      <button type="button" className="portal-submit secondary" onClick={handlePrintSheet}>Print measurement sheet</button>
    </div>
    {open && <div className="measurement-history-panel">
      {error && <p className="portal-error" role="alert">{error}</p>}{message && <p className="portal-success" role="status">{message}</p>}
      {canCorrect && <form className="portal-form" onSubmit={correct} data-testid="mh-correct">
        <h5>Record an authorised correction</h5>
        <label>Measurement<select value={form.field} onChange={e => setForm({ ...form, field: e.target.value })}><option value="">Choose…</option>{fieldKeys.filter(k => measurement[k] !== null && measurement[k] !== undefined).map(k => <option key={k} value={k}>{label(k)} (now {measurement[k]} cm)</option>)}</select></label>
        <label>Corrected value (cm)<input inputMode="decimal" value={form.value} onChange={e => setForm({ ...form, value: e.target.value })} /></label>
        <label>Reason for correction<input value={form.reason} maxLength={500} onChange={e => setForm({ ...form, reason: e.target.value })} /></label>
        <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save correction"}</button></form>}
      {loading ? <p>Loading history…</p> : timeline.length ? <ol className="measurement-timeline" data-testid="mh-timeline">{timeline.map(t => <li key={t.revision}>
        <strong>Revision {t.revision}</strong> · {t.changedByName} ({t.changedByRole}) · {t.createdAt?.toDate ? t.createdAt.toDate().toLocaleString("en-NG") : ""}
        <div>Reason: {t.reason}</div>
        <ul>{t.changes.length ? t.changes.map(c => <li key={c.field}>{label(c.field)}: {show(c.from)} → {show(c.to)}</li>) : <li>No value differences recorded.</li>}</ul></li>)}</ol>
        : <p className="staff-empty">{revisionCount ? "No revision records could be loaded." : "This profile has never been changed since it was created."}</p>}
    </div>}
  </div>;
}

