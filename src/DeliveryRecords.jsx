import React, { useEffect, useMemo, useState } from "react";
import { collection, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, writeBatch } from "firebase/firestore";
import { db } from "./firebase.js";
import { recordAuditEvent } from "./auditLog.js";
import { uploadFileToGoogleDrive } from "./googleDrive.js";

export const DELIVERY_STATUSES = [["pending", "Pending"], ["dispatched", "Dispatched / awaiting collection"], ["delivered", "Delivered / collected"]];
const ELIGIBLE = ["completed", "ready_for_collection", "dispatched", "delivered"];
const blank = {
  orderId: "",
  method: "collection",
  status: "pending",
  deliveryAddress: "",
  dispatchDate: "",
  collectionDate: "",
  recipientName: "",
  customerConfirmed: false,
  proofNote: "",
  proofPhotoUrl: "",
  proofDriveFileId: "",
  proofFileName: "",
  notes: ""
};

export function validateDelivery(f) {
  if (!f.orderId) return "Select an order.";
  if (f.method === "dispatch" && !f.deliveryAddress.trim()) return "Enter the delivery address for a dispatch.";
  if (f.status === "dispatched" && f.method === "dispatch" && !f.dispatchDate) return "Enter the dispatch date.";
  if (f.proofPhotoUrl && !/^https:\/\//i.test(f.proofPhotoUrl.trim())) return "Proof photo URL must use https://.";
  if (f.status === "delivered") {
    if (!f.recipientName.trim()) return "Enter the name of the person who received the order.";
    if (!f.proofNote.trim() && !f.proofPhotoUrl.trim()) return "Add proof of delivery (signature note, receipt number, or proof photo).";
    if (!f.collectionDate) return "Enter the date of delivery or collection.";
    if (!f.customerConfirmed) return "Confirm that the customer has acknowledged receipt.";
  }
  return "";
}

export default function DeliveryRecords({ user, claims, orders = [] }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState(blank);
  const eligible = useMemo(() => orders.filter(o => ELIGIBLE.includes(o.status)), [orders]);
  const byOrder = useMemo(() => Object.fromEntries(items.map(i => [i.id, i])), [items]);
  const locked = form.orderId && byOrder[form.orderId]?.status === "delivered";

  async function load() {
    if (!db) { setLoading(false); return; }
    setLoading(true); setError("");
    try { const s = await getDocs(query(collection(db, "deliveries"), orderBy("updatedAt", "desc"), limit(200))); setItems(s.docs.map(d => ({ id: d.id, ...d.data() }))); }
    catch (err) { setError(err.message || "Could not load deliveries."); } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  function pick(orderId) {
    const existing = byOrder[orderId];
    setMessage(""); setError("");
    setForm(existing ? {
      orderId,
      method: existing.method,
      status: existing.status,
      deliveryAddress: existing.deliveryAddress || "",
      dispatchDate: existing.dispatchDate || "",
      collectionDate: existing.collectionDate || "",
      recipientName: existing.recipientName || "",
      customerConfirmed: !!existing.customerConfirmed,
      proofNote: existing.proofNote || "",
      proofPhotoUrl: existing.proofPhotoUrl || "",
      proofDriveFileId: existing.proofDriveFileId || "",
      proofFileName: existing.proofFileName || "",
      notes: existing.notes || ""
    } : { ...blank, orderId });
  }

  async function handleProofUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError("");
    setMessage("");
    try {
      const uploaded = await uploadFileToGoogleDrive(file, "delivery_proof");
      const url = uploaded.previewUrl || uploaded.viewUrl || uploaded.url || "";
      setForm(prev => ({
        ...prev,
        proofPhotoUrl: url,
        proofDriveFileId: uploaded.fileId || "",
        proofFileName: uploaded.name || file.name,
        proofNote: prev.proofNote || `Proof photo attached (${file.name})`
      }));
      setMessage("Delivery proof photo uploaded.");
    } catch (err) {
      setError(err.message || "Could not upload proof photo. You can paste an HTTPS image link instead.");
    } finally {
      setUploadingPhoto(false);
      event.target.value = "";
    }
  }

  async function save(e) {
    e.preventDefault(); setError(""); setMessage("");
    if (locked) { setError("A delivered order's record is permanent and cannot be edited."); return; }
    const problem = validateDelivery(form); if (problem) { setError(problem); return; }
    const order = orders.find(o => o.id === form.orderId); if (!order) { setError("Order not found."); return; }
    setBusy(true);
    try {
      if (form.status === "delivered" && order.status !== "delivered") {
        const approval = await getDoc(doc(db, "qualityApprovals", order.id));
        if (!approval.exists()) throw new Error("This order has no approved quality inspection, so it cannot be marked delivered.");
      }
      const batch = writeBatch(db); const exists = !!byOrder[order.id];
      const data = {
        method: form.method,
        status: form.status,
        deliveryAddress: form.deliveryAddress.trim(),
        dispatchDate: form.dispatchDate,
        collectionDate: form.collectionDate,
        recipientName: form.recipientName.trim(),
        customerConfirmed: !!form.customerConfirmed,
        proofNote: form.proofNote.trim() || (form.proofPhotoUrl.trim() ? "Proof photo attached" : ""),
        proofPhotoUrl: form.proofPhotoUrl.trim(),
        proofDriveFileId: form.proofDriveFileId.trim(),
        proofFileName: form.proofFileName.trim(),
        notes: form.notes.trim(),
        responsibleStaffUid: user.uid,
        responsibleStaffName: String(user.displayName || user.email || "Staff").slice(0, 120),
        updatedAt: serverTimestamp()
      };
      if (exists) batch.update(doc(db, "deliveries", order.id), data);
      else batch.set(doc(db, "deliveries", order.id), { ...data, orderId: order.id, orderNumber: String(order.orderNumber || order.id), customerUid: order.customerUid || "", createdAt: serverTimestamp() });
      const target = form.status === "delivered" ? "delivered" : form.status === "dispatched" ? (form.method === "dispatch" ? "dispatched" : "ready_for_collection") : null;
      if (target && order.status !== target && order.status !== "delivered") batch.update(doc(db, "orders", order.id), { status: target, updatedAt: serverTimestamp() });
      await batch.commit();
      await recordAuditEvent({ user, claims, action: "delivery_" + form.status, entityType: "order", entityId: order.id, summary: `Delivery for ${order.orderNumber || order.id}: ${form.status} (${form.method}).` });
      setMessage("Delivery record saved."); setForm(blank); await load();
    } catch (err) { setError(err.message || "The delivery record could not be saved."); } finally { setBusy(false); }
  }

  return <section className="delivery-records customer-management" aria-labelledby="dlv-title" data-testid="delivery-records">
    <div className="customer-management-heading"><div><h3 id="dlv-title">Delivery &amp; Collection</h3><p>Record dispatch or collection, who received the order, customer confirmation and proof photo/signature. Delivered records are permanent.</p></div><button type="button" onClick={load} disabled={loading}>{loading ? "Loading…" : "Refresh"}</button></div>
    {error && <p className="portal-error" role="alert">{error}</p>}{message && <p className="portal-success" role="status">{message}</p>}
    <form className="portal-form" onSubmit={save} data-testid="delivery-form">
      <label>Order (completed / ready / dispatched)<select value={form.orderId} onChange={e => pick(e.target.value)}><option value="">Select an order</option>{eligible.map(o => <option key={o.id} value={o.id}>{o.orderNumber || o.id} — {o.item || "Order"} ({byOrder[o.id] ? byOrder[o.id].status : "no record"})</option>)}</select></label>
      <label>Method<select value={form.method} disabled={locked} onChange={e => setForm({ ...form, method: e.target.value })}><option value="collection">Customer collection</option><option value="dispatch">Dispatch / delivery</option></select></label>
      <label>Delivery status<select value={form.status} disabled={locked} onChange={e => setForm({ ...form, status: e.target.value })}>{DELIVERY_STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      {form.method === "dispatch" && <label>Delivery address<input value={form.deliveryAddress} disabled={locked} onChange={e => setForm({ ...form, deliveryAddress: e.target.value })} /></label>}
      {form.method === "dispatch" && <label>Dispatch date<input type="date" value={form.dispatchDate} disabled={locked} onChange={e => setForm({ ...form, dispatchDate: e.target.value })} /></label>}
      <label>Date delivered / collected<input type="date" value={form.collectionDate} disabled={locked} onChange={e => setForm({ ...form, collectionDate: e.target.value })} /></label>
      <label>Received by<input value={form.recipientName} disabled={locked} onChange={e => setForm({ ...form, recipientName: e.target.value })} /></label>
      <label>Proof of delivery note<input value={form.proofNote} disabled={locked} onChange={e => setForm({ ...form, proofNote: e.target.value })} placeholder="Signature note, receipt no., handoff reference" /></label>
      <label>Upload proof photo (optional)<input type="file" accept="image/*" disabled={locked || uploadingPhoto} onChange={handleProofUpload} /></label>
      <label>Proof photo HTTPS link (optional)<input type="url" value={form.proofPhotoUrl} disabled={locked} onChange={e => setForm({ ...form, proofPhotoUrl: e.target.value })} placeholder="https://..." /></label>
      {form.proofPhotoUrl && <div className="delivery-proof-preview"><img src={form.proofPhotoUrl} alt="Delivery proof preview" referrerPolicy="no-referrer" /></div>}
      <label className="portal-check"><input type="checkbox" checked={form.customerConfirmed} disabled={locked} onChange={e => setForm({ ...form, customerConfirmed: e.target.checked })} /> Customer has confirmed receipt</label>
      <label>Delivery notes<input value={form.notes} disabled={locked} onChange={e => setForm({ ...form, notes: e.target.value })} /></label>
      <button type="submit" disabled={busy || locked || uploadingPhoto}>{busy ? "Saving…" : uploadingPhoto ? "Uploading photo…" : "Save delivery record"}</button>
    </form>
    <h4>Delivery history</h4>
    {items.length ? <div className="audit-log-list" data-testid="delivery-history">{items.map(i => <article className="audit-log-item" key={i.id}>
      <div className="audit-log-item-heading"><strong>{i.orderNumber} · {i.status}</strong><span>{i.method === "dispatch" ? "Dispatch" : "Collection"}</span></div>
      <p>{i.recipientName ? "Received by " + i.recipientName + " · " : ""}{i.proofNote || "No proof recorded yet"}{i.customerConfirmed ? " · Customer confirmed" : ""}</p>
      {i.proofPhotoUrl && <div className="delivery-proof-preview"><a href={i.proofPhotoUrl} target="_blank" rel="noreferrer"><img src={i.proofPhotoUrl} alt={`Proof for ${i.orderNumber}`} referrerPolicy="no-referrer" /></a></div>}
      <small>Responsible: {i.responsibleStaffName}</small></article>)}</div> : <p className="staff-empty">No delivery records yet.</p>}
  </section>;
}

