import React, { useEffect, useMemo, useState } from "react";
import { collection, doc, getDocs, limit, orderBy, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { db } from "./firebase.js";
import { recordAuditEvent } from "./auditLog.js";

export const QC_CRITERIA = [
  ["stitching", "Stitching quality"],
  ["measurementAccuracy", "Measurement accuracy"],
  ["fabricQuality", "Fabric quality"],
  ["finishing", "Finishing"],
  ["designAccuracy", "Design accuracy"],
  ["specifications", "Customer specifications met"]
];
export const QC_RESULTS = [["approved", "Approved"], ["requires_adjustment", "Requires adjustment"], ["rejected", "Rejected"]];
const RESULT_LABEL = Object.fromEntries(QC_RESULTS);
const MIN_APPROVAL_SCORE = 3;

export function validateInspection(form) {
  if (!form.orderId) return "Select the order being inspected.";
  if (!form.result) return "Choose an inspection result.";
  for (const [key, label] of QC_CRITERIA) {
    const value = Number(form[key]);
    if (!Number.isInteger(value) || value < 1 || value > 5) return `Score "${label}" from 1 to 5.`;
  }
  if (form.result === "approved") {
    const low = QC_CRITERIA.find(([key]) => Number(form[key]) < MIN_APPROVAL_SCORE);
    if (low) return `An order cannot be approved while "${low[1]}" is scored below ${MIN_APPROVAL_SCORE}. Choose "Requires adjustment" or improve the score after correction.`;
  } else if (!String(form.defects || "").trim()) {
    return "Describe the defects identified when an inspection is not approved.";
  }
  return "";
}

export function summariseInspections(items) {
  const counts = { approved: 0, requires_adjustment: 0, rejected: 0 };
  const latest = new Map();
  items.forEach(item => {
    if (counts[item.result] !== undefined) counts[item.result] += 1;
    const seen = latest.get(item.orderId);
    const t = item.createdAt?.toMillis ? item.createdAt.toMillis() : 0;
    if (!seen || t >= seen.t) latest.set(item.orderId, { t, result: item.result });
  });
  const cleared = [...latest.values()].filter(x => x.result === "approved").length;
  return { counts, total: items.length, ordersInspected: latest.size, ordersCurrentlyCleared: cleared };
}

const blankForm = () => ({ orderId: "", inspectionDate: new Date().toISOString().slice(0, 10), stitching: 4, measurementAccuracy: 4, fabricQuality: 4, finishing: 4, designAccuracy: 4, specifications: 4, result: "", defects: "", correctiveActions: "" });

export default function QualityControl({ user, claims, orders = [] }) {
  const canRecord = !!(claims.superAdmin || claims.staffRole === "manager");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState(blankForm);

  async function load() {
    if (!db) { setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const base = collection(db, "qualityInspections");
      const q = claims.staffRole === "tailor" && !claims.superAdmin
        ? query(base, where("assignedDesignerUid", "==", user.uid), limit(100))
        : query(base, orderBy("createdAt", "desc"), limit(100));
      const snap = await getDocs(q);
      const rows = snap.docs.map(row => ({ id: row.id, ...row.data() }));
      rows.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      setItems(rows);
    } catch (err) { setError(err.message || "Could not load quality inspections."); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user?.uid]);

  const inspectable = useMemo(() => orders.filter(order => order.status && order.status !== "received"), [orders]);
  const summary = useMemo(() => summariseInspections(items), [items]);

  async function submit(event) {
    event.preventDefault();
    if (!canRecord) return;
    const problem = validateInspection(form);
    if (problem) { setError(problem); setMessage(""); return; }
    const order = orders.find(item => item.id === form.orderId);
    if (!order) { setError("The selected order could not be found."); return; }
    setBusy(true); setError(""); setMessage("");
    try {
      const batch = writeBatch(db);
      const inspectionRef = doc(collection(db, "qualityInspections"));
      batch.set(inspectionRef, {
        orderId: order.id,
        orderNumber: String(order.orderNumber || order.id),
        customerUid: order.customerUid || "",
        assignedDesignerUid: order.assignedDesignerUid || "",
        inspectorUid: user.uid,
        inspectorName: String(user.displayName || user.email || "Inspector").slice(0, 120),
        inspectionDate: form.inspectionDate,
        stitching: Number(form.stitching), measurementAccuracy: Number(form.measurementAccuracy), fabricQuality: Number(form.fabricQuality),
        finishing: Number(form.finishing), designAccuracy: Number(form.designAccuracy), specifications: Number(form.specifications),
        result: form.result,
        defects: form.defects.trim(), correctiveActions: form.correctiveActions.trim(),
        createdAt: serverTimestamp()
      });
      const approvalRef = doc(db, "qualityApprovals", order.id);
      if (form.result === "approved") batch.set(approvalRef, { orderId: order.id, inspectionId: inspectionRef.id, approvedBy: user.uid, approvedAt: serverTimestamp() });
      else batch.delete(approvalRef); // a failed re-inspection withdraws any earlier clearance
      await batch.commit();
      await recordAuditEvent({ user, claims, action: "quality_inspection_" + form.result, entityType: "order", entityId: order.id, summary: `Inspection ${RESULT_LABEL[form.result]} for order ${order.orderNumber || order.id}.` });
      setMessage(form.result === "approved" ? "Inspection approved. The order can now be moved to completion, collection or dispatch." : "Inspection recorded. The order stays blocked from completion until an approved inspection is recorded.");
      setForm(blankForm());
      await load();
    } catch (err) { setError(err.message || "The inspection could not be saved."); }
    finally { setBusy(false); }
  }

  return <section className="quality-control customer-management" aria-labelledby="qc-title" data-testid="quality-control">
    <div className="customer-management-heading"><div><h3 id="qc-title">Quality Control</h3><p>Inspection records are permanent. An order cannot be completed, collected, dispatched or delivered until an inspection has been approved.</p></div>
      <button type="button" onClick={load} disabled={loading}>{loading ? "Loading…" : "Refresh inspections"}</button></div>
    <div className="finance-report-grid" data-testid="qc-summary">
      <article><span>Inspections recorded</span><strong>{summary.total}</strong></article>
      <article><span>Approved</span><strong>{summary.counts.approved}</strong></article>
      <article><span>Requires adjustment</span><strong>{summary.counts.requires_adjustment}</strong></article>
      <article><span>Rejected</span><strong>{summary.counts.rejected}</strong></article>
    </div>
    {error && <p className="portal-error" role="alert">{error}</p>}
    {message && <p className="portal-success" role="status">{message}</p>}
    {canRecord ? <form className="portal-form" onSubmit={submit} data-testid="qc-form">
      <h4>Record an inspection</h4>
      <label>Order<select required value={form.orderId} onChange={e => setForm({ ...form, orderId: e.target.value })}><option value="">Select an order in production</option>{inspectable.map(order => <option key={order.id} value={order.id}>{order.orderNumber || order.id} — {order.item || "Order"} ({order.customerName || "customer"})</option>)}</select></label>
      <label>Inspection date<input type="date" required value={form.inspectionDate} onChange={e => setForm({ ...form, inspectionDate: e.target.value })} /></label>
      {QC_CRITERIA.map(([key, label]) => <label key={key}>{label} (1 poor – 5 excellent)<select value={form[key]} onChange={e => setForm({ ...form, [key]: Number(e.target.value) })}>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}</select></label>)}
      <label>Result<select required value={form.result} onChange={e => setForm({ ...form, result: e.target.value })}><option value="">Choose a result</option>{QC_RESULTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label>Defects identified<textarea rows={3} maxLength={1500} value={form.defects} onChange={e => setForm({ ...form, defects: e.target.value })} placeholder="Required unless the result is Approved" /></label>
      <label>Corrective actions<textarea rows={3} maxLength={1500} value={form.correctiveActions} onChange={e => setForm({ ...form, correctiveActions: e.target.value })} /></label>
      <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save inspection"}</button>
    </form> : <p className="portal-hint">Quality inspections are recorded by the Manager or Super Admin. You can review results for your assigned orders below.</p>}
    <h4>Inspection history</h4>
    {loading ? <p>Loading inspections…</p> : items.length ? <div className="audit-log-list" data-testid="qc-history">{items.map(item => <article className="audit-log-item" key={item.id}>
      <div className="audit-log-item-heading"><strong>{item.orderNumber} · {RESULT_LABEL[item.result] || item.result}</strong><span>{item.inspectionDate}</span></div>
      <p>{QC_CRITERIA.map(([key, label]) => `${label}: ${item[key]}/5`).join(" · ")}</p>
      {item.defects && <p><strong>Defects:</strong> {item.defects}</p>}
      {item.correctiveActions && <p><strong>Corrective action:</strong> {item.correctiveActions}</p>}
      <small>Inspector: {item.inspectorName}</small>
    </article>)}</div> : <p className="staff-empty">No inspections have been recorded yet.</p>}
  </section>;
}
