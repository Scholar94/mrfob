import React, { useEffect, useMemo, useState } from "react";
import { collection, doc, getDocs, limit, orderBy, query, serverTimestamp, writeBatch } from "firebase/firestore";
import { db } from "./firebase.js";
import { recordAuditEvent } from "./auditLog.js";

export const MATERIAL_CATEGORIES = ["Fabric", "Thread", "Buttons", "Zips", "Lining", "Accessories", "Packaging", "Other"];
export const MATERIAL_UNITS = ["metre", "yard", "piece", "roll", "spool", "pack", "kg", "box"];
export const MOVEMENT_TYPES = [["in", "Stock in (purchase / return)"], ["out", "Stock out (used / issued)"], ["adjust", "Adjustment (physical count)"], ["transfer", "Transfer to another storage location"]];

// ---- pure helpers (unit-tested) -------------------------------------------------------------
export const nairaToKobo = value => { const n = Number(String(value).replace(/[,\s₦]/g, "")); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN; };
export const koboToNaira = kobo => (Number(kobo || 0) / 100).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const roundQty = value => Math.round(Number(value) * 1000) / 1000;

export function stockStatus(item) {
  const qty = Number(item.quantity || 0), reorder = Number(item.reorderLevel || 0);
  if (qty <= 0) return "out";
  if (qty <= reorder) return "low";
  return "ok";
}
export const STATUS_LABEL = { ok: "In stock", low: "Low stock", out: "Out of stock" };

export function valuation(items) {
  const active = items.filter(item => item.active !== false);
  const byCategory = {};
  let totalKobo = 0;
  active.forEach(item => {
    const value = Math.round(Number(item.quantity || 0) * Number(item.costKobo || 0));
    totalKobo += value;
    byCategory[item.category || "Other"] = (byCategory[item.category || "Other"] || 0) + value;
  });
  return { totalKobo, byCategory, itemCount: active.length, lowStock: active.filter(i => stockStatus(i) === "low").length, outOfStock: active.filter(i => stockStatus(i) === "out").length };
}

export function planMovement(item, { type, quantity, toLocation }) {
  const prev = roundQty(item.quantity || 0);
  const q = roundQty(quantity);
  if (!Number.isFinite(q) || q < 0 || (type !== "adjust" && type !== "transfer" && q <= 0)) return { error: "Enter a valid quantity greater than zero." };
  if (type === "in") return { previousQty: prev, newQty: roundQty(prev + q), quantity: q };
  if (type === "out") { if (q > prev) return { error: `Only ${prev} ${item.unit || "units"} in stock — cannot remove ${q}.` }; return { previousQty: prev, newQty: roundQty(prev - q), quantity: q }; }
  if (type === "adjust") return { previousQty: prev, newQty: q, quantity: q };
  if (type === "transfer") { if (!String(toLocation || "").trim()) return { error: "Enter the destination storage location." }; return { previousQty: prev, newQty: prev, quantity: 0 }; }
  return { error: "Unknown movement type." };
}

export function stockReportCsv(items) {
  const rows = [["Item ref", "Name", "Category", "Unit", "Quantity", "Reorder level", "Status", "Cost price (NGN)", "Stock value (NGN)", "Supplier", "Location"]];
  items.forEach(i => rows.push([i.itemRef, i.name, i.category, i.unit, i.quantity, i.reorderLevel, STATUS_LABEL[stockStatus(i)], (Number(i.costKobo || 0) / 100).toFixed(2), (Number(i.quantity || 0) * Number(i.costKobo || 0) / 100).toFixed(2), i.supplierName || "", i.location || ""]));
  return rows.map(r => r.map(cell => { const t = String(cell ?? ""); const safe = /^[=+\-@]/.test(t) ? "'" + t : t; return /[",\n]/.test(safe) ? '"' + safe.replaceAll('"', '""') + '"' : safe; }).join(",")).join("\n");
}

const blankMaterial = { name: "", category: "Fabric", description: "", quantity: "0", unit: "metre", costNaira: "", sellingNaira: "", supplierId: "", reorderLevel: "0", location: "" };
const blankSupplier = { name: "", contactPerson: "", phone: "", email: "", address: "", notes: "" };
const blankMove = { materialId: "", type: "in", quantity: "", reason: "", orderRef: "", toLocation: "" };

export default function MaterialsInventory({ user, claims, orders = [] }) {
  const [materials, setMaterials] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [movements, setMovements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState(blankMaterial);
  const [editingId, setEditingId] = useState("");
  const [supplierForm, setSupplierForm] = useState(blankSupplier);
  const [move, setMove] = useState(blankMove);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [lowOnly, setLowOnly] = useState(false);

  async function load() {
    if (!db) { setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const [m, s, mv] = await Promise.all([
        getDocs(query(collection(db, "materials"), orderBy("name"), limit(500))),
        getDocs(query(collection(db, "suppliers"), orderBy("name"), limit(200))),
        getDocs(query(collection(db, "materialMovements"), orderBy("createdAt", "desc"), limit(60)))
      ]);
      setMaterials(m.docs.map(d => ({ id: d.id, ...d.data() })));
      setSuppliers(s.docs.map(d => ({ id: d.id, ...d.data() })));
      setMovements(mv.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) { setError(err.message || "Could not load inventory."); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const summary = useMemo(() => valuation(materials), [materials]);
  const lowItems = useMemo(() => materials.filter(i => i.active !== false && stockStatus(i) !== "ok"), [materials]);
  const visible = useMemo(() => materials.filter(i => (!category || i.category === category) && (!lowOnly || stockStatus(i) !== "ok")
    && [i.name, i.itemRef, i.supplierName, i.location].some(v => String(v || "").toLowerCase().includes(search.trim().toLowerCase()))), [materials, category, lowOnly, search]);

  function nextItemRef() {
    const highest = materials.reduce((max, i) => Math.max(max, Number(String(i.itemRef || "").replace(/\D/g, "")) || 0), 0);
    return "MAT-" + String(highest + 1).padStart(4, "0");
  }

  async function saveSupplier(event) {
    event.preventDefault(); setError(""); setMessage("");
    if (!supplierForm.name.trim()) { setError("Enter the supplier name."); return; }
    setBusy(true);
    try {
      const ref = doc(collection(db, "suppliers"));
      const batch = writeBatch(db);
      batch.set(ref, { name: supplierForm.name.trim(), contactPerson: supplierForm.contactPerson.trim(), phone: supplierForm.phone.trim(), email: supplierForm.email.trim(), address: supplierForm.address.trim(), notes: supplierForm.notes.trim(), active: true, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), createdBy: user.uid });
      await batch.commit();
      await recordAuditEvent({ user, claims, action: "supplier_created", entityType: "supplier", entityId: ref.id, summary: "Supplier " + supplierForm.name.trim() + " added." });
      setSupplierForm(blankSupplier); setMessage("Supplier saved."); await load();
    } catch (err) { setError(err.message || "Supplier could not be saved."); } finally { setBusy(false); }
  }

  async function saveMaterial(event) {
    event.preventDefault(); setError(""); setMessage("");
    if (!form.name.trim()) { setError("Enter the material name."); return; }
    const cost = form.costNaira === "" ? 0 : nairaToKobo(form.costNaira), selling = form.sellingNaira === "" ? 0 : nairaToKobo(form.sellingNaira);
    if (Number.isNaN(cost) || Number.isNaN(selling)) { setError("Prices must be valid amounts in naira."); return; }
    const reorder = Number(form.reorderLevel || 0); if (!(reorder >= 0)) { setError("Reorder level cannot be negative."); return; }
    const supplier = suppliers.find(s => s.id === form.supplierId);
    setBusy(true);
    try {
      const batch = writeBatch(db);
      if (editingId) {
        batch.update(doc(db, "materials", editingId), { name: form.name.trim(), category: form.category, description: form.description.trim(), unit: form.unit, costKobo: cost, sellingKobo: selling, supplierId: supplier?.id || "", supplierName: supplier?.name || "", reorderLevel: roundQty(reorder), location: form.location.trim(), updatedAt: serverTimestamp() });
        await batch.commit();
        await recordAuditEvent({ user, claims, action: "material_updated", entityType: "material", entityId: editingId, summary: "Material " + form.name.trim() + " details updated." });
        setMessage("Material updated.");
      } else {
        const qty = roundQty(form.quantity || 0); if (!(qty >= 0)) { setError("Opening quantity cannot be negative."); setBusy(false); return; }
        const ref = doc(collection(db, "materials")); const moveRef = doc(collection(db, "materialMovements"));
        const itemRef = nextItemRef();
        batch.set(ref, { itemRef, name: form.name.trim(), category: form.category, description: form.description.trim(), quantity: qty, unit: form.unit, costKobo: cost, sellingKobo: selling, supplierId: supplier?.id || "", supplierName: supplier?.name || "", reorderLevel: roundQty(reorder), location: form.location.trim(), active: true, lastMovementId: moveRef.id, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), createdBy: user.uid });
        batch.set(moveRef, { materialId: ref.id, itemRef, materialName: form.name.trim(), type: "in", quantity: qty, previousQty: 0, newQty: qty, reason: "Opening stock", orderId: "", orderNumber: "", fromLocation: "", toLocation: form.location.trim(), createdAt: serverTimestamp(), createdBy: user.uid, createdByRole: claims.superAdmin ? "superAdmin" : (claims.staffRole || "staff") });
        await batch.commit();
        await recordAuditEvent({ user, claims, action: "material_created", entityType: "material", entityId: ref.id, summary: `Material ${itemRef} ${form.name.trim()} added with opening stock ${qty}.` });
        setMessage(`Material ${itemRef} added.`);
      }
      setForm(blankMaterial); setEditingId(""); await load();
    } catch (err) { setError(err.message || "Material could not be saved."); } finally { setBusy(false); }
  }

  function startEdit(item) {
    setEditingId(item.id);
    setForm({ name: item.name || "", category: item.category || "Other", description: item.description || "", quantity: String(item.quantity ?? 0), unit: item.unit || "piece", costNaira: String((item.costKobo || 0) / 100), sellingNaira: item.sellingKobo ? String(item.sellingKobo / 100) : "", supplierId: item.supplierId || "", reorderLevel: String(item.reorderLevel ?? 0), location: item.location || "" });
    window.scrollTo?.({ top: 0, behavior: "smooth" });
  }

  async function archive(item) {
    setBusy(true); setError(""); setMessage("");
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, "materials", item.id), { active: item.active === false, updatedAt: serverTimestamp() });
      await batch.commit();
      await recordAuditEvent({ user, claims, action: item.active === false ? "material_restored" : "material_archived", entityType: "material", entityId: item.id, summary: `${item.name} ${item.active === false ? "restored" : "archived"}.` });
      await load();
    } catch (err) { setError(err.message || "Could not change the material status."); } finally { setBusy(false); }
  }

  async function recordMovement(event) {
    event.preventDefault(); setError(""); setMessage("");
    const item = materials.find(m => m.id === move.materialId);
    if (!item) { setError("Select a material."); return; }
    if (move.type !== "transfer" && !move.reason.trim()) { setError("Give a reason for the stock movement."); return; }
    const plan = planMovement(item, move);
    if (plan.error) { setError(plan.error); return; }
    const order = orders.find(o => o.id === move.orderRef);
    setBusy(true);
    try {
      const batch = writeBatch(db); const moveRef = doc(collection(db, "materialMovements"));
      batch.set(moveRef, { materialId: item.id, itemRef: item.itemRef || "", materialName: item.name, type: move.type, quantity: plan.quantity, previousQty: plan.previousQty, newQty: plan.newQty, reason: move.type === "transfer" ? (move.reason.trim() || "Location transfer") : move.reason.trim(), orderId: order?.id || "", orderNumber: order ? String(order.orderNumber || order.id) : "", fromLocation: move.type === "transfer" ? (item.location || "") : "", toLocation: move.type === "transfer" ? move.toLocation.trim() : "", createdAt: serverTimestamp(), createdBy: user.uid, createdByRole: claims.superAdmin ? "superAdmin" : (claims.staffRole || "staff") });
      const changes = { lastMovementId: moveRef.id, updatedAt: serverTimestamp() };
      if (move.type === "transfer") changes.location = move.toLocation.trim(); else changes.quantity = plan.newQty;
      batch.update(doc(db, "materials", item.id), changes);
      await batch.commit();
      await recordAuditEvent({ user, claims, action: "stock_" + move.type, entityType: "material", entityId: item.id, summary: `${item.name}: ${plan.previousQty} → ${plan.newQty} ${item.unit} (${move.type}${order ? ", order " + (order.orderNumber || order.id) : ""}).` });
      setMove(blankMove); setMessage("Stock movement recorded."); await load();
    } catch (err) { setError(err.message || "Stock movement could not be saved."); } finally { setBusy(false); }
  }

  function exportCsv() {
    const blob = new Blob([stockReportCsv(visible)], { type: "text/csv;charset=utf-8" });
    const href = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = href; a.download = "mrfop-stock-report-" + new Date().toISOString().slice(0, 10) + ".csv"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(href), 1000);
  }

  return <section className="materials-inventory customer-management" aria-labelledby="mat-title" data-testid="materials-inventory">
    <div className="customer-management-heading"><div><h3 id="mat-title">Materials, Suppliers &amp; Stock</h3><p>Fabrics, threads, buttons, zips, linings, accessories and packaging — with supplier records, reorder alerts and a permanent movement history.</p></div>
      <button type="button" onClick={load} disabled={loading}>{loading ? "Loading…" : "Refresh"}</button></div>
    <div className="finance-report-grid" data-testid="mat-summary">
      <article><span>Active materials</span><strong>{summary.itemCount}</strong></article>
      <article><span>Inventory valuation (at cost)</span><strong>₦{koboToNaira(summary.totalKobo)}</strong></article>
      <article><span>Low / out of stock</span><strong>{summary.lowStock} / {summary.outOfStock}</strong></article>
    </div>
    {lowItems.length > 0 && <div className="portal-error" role="alert" data-testid="mat-low-alert"><strong>Reorder needed:</strong> {lowItems.map(i => `${i.name} (${i.quantity} ${i.unit})`).join(", ")}</div>}
    {error && <p className="portal-error" role="alert">{error}</p>}
    {message && <p className="portal-success" role="status">{message}</p>}

    <form className="portal-form" onSubmit={saveMaterial} data-testid="mat-form">
      <h4>{editingId ? "Edit material details" : "Add a material"}</h4>
      <label>Name<input required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Black senator fabric" /></label>
      <label>Category<select value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>{MATERIAL_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Description<input value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></label>
      {!editingId && <label>Opening quantity<input type="number" min="0" step="0.001" value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} /></label>}
      <label>Unit<select value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })}>{MATERIAL_UNITS.map(u => <option key={u}>{u}</option>)}</select></label>
      <label>Cost price per unit (₦)<input inputMode="decimal" value={form.costNaira} onChange={e => setForm({ ...form, costNaira: e.target.value })} /></label>
      <label>Selling price per unit (₦, optional)<input inputMode="decimal" value={form.sellingNaira} onChange={e => setForm({ ...form, sellingNaira: e.target.value })} /></label>
      <label>Supplier<select value={form.supplierId} onChange={e => setForm({ ...form, supplierId: e.target.value })}><option value="">No supplier recorded</option>{suppliers.filter(s => s.active !== false).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label>Reorder level<input type="number" min="0" step="0.001" value={form.reorderLevel} onChange={e => setForm({ ...form, reorderLevel: e.target.value })} /></label>
      <label>Storage location<input value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="e.g. Shelf A2" /></label>
      <button type="submit" disabled={busy}>{busy ? "Saving…" : editingId ? "Save changes" : "Add material"}</button>
      {editingId && <button type="button" onClick={() => { setEditingId(""); setForm(blankMaterial); }}>Cancel editing</button>}
    </form>

    <form className="portal-form" onSubmit={recordMovement} data-testid="mat-move-form">
      <h4>Record stock movement</h4>
      <label>Material<select value={move.materialId} onChange={e => setMove({ ...move, materialId: e.target.value })}><option value="">Select a material</option>{materials.filter(m => m.active !== false).map(m => <option key={m.id} value={m.id}>{m.itemRef} — {m.name} ({m.quantity} {m.unit})</option>)}</select></label>
      <label>Movement<select value={move.type} onChange={e => setMove({ ...move, type: e.target.value })}>{MOVEMENT_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
      {move.type !== "transfer" && <label>{move.type === "adjust" ? "Counted quantity" : "Quantity"}<input type="number" min="0" step="0.001" value={move.quantity} onChange={e => setMove({ ...move, quantity: e.target.value })} /></label>}
      {move.type === "transfer" && <label>Destination location<input value={move.toLocation} onChange={e => setMove({ ...move, toLocation: e.target.value })} /></label>}
      <label>Reason / reference<input value={move.reason} onChange={e => setMove({ ...move, reason: e.target.value })} placeholder="e.g. Purchased from supplier, used for order" /></label>
      {move.type === "out" && <label>Linked production order (optional)<select value={move.orderRef} onChange={e => setMove({ ...move, orderRef: e.target.value })}><option value="">Not linked to an order</option>{orders.map(o => <option key={o.id} value={o.id}>{o.orderNumber || o.id} — {o.item || "Order"}</option>)}</select></label>}
      <button type="submit" disabled={busy}>{busy ? "Saving…" : "Record movement"}</button>
    </form>

    <form className="portal-form" onSubmit={saveSupplier} data-testid="supplier-form">
      <h4>Add a supplier</h4>
      <label>Supplier name<input required value={supplierForm.name} onChange={e => setSupplierForm({ ...supplierForm, name: e.target.value })} /></label>
      <label>Contact person<input value={supplierForm.contactPerson} onChange={e => setSupplierForm({ ...supplierForm, contactPerson: e.target.value })} /></label>
      <label>Phone<input value={supplierForm.phone} onChange={e => setSupplierForm({ ...supplierForm, phone: e.target.value })} /></label>
      <label>Email<input type="email" value={supplierForm.email} onChange={e => setSupplierForm({ ...supplierForm, email: e.target.value })} /></label>
      <label>Address<input value={supplierForm.address} onChange={e => setSupplierForm({ ...supplierForm, address: e.target.value })} /></label>
      <label>Notes<input value={supplierForm.notes} onChange={e => setSupplierForm({ ...supplierForm, notes: e.target.value })} /></label>
      <button type="submit" disabled={busy}>Save supplier</button>
    </form>
    {suppliers.length > 0 && <p className="portal-hint" data-testid="supplier-list">Suppliers: {suppliers.map(s => s.name + (s.phone ? " (" + s.phone + ")" : "")).join(" · ")}</p>}

    <div className="finance-expense-heading"><h4>Stock register</h4><div><button type="button" onClick={exportCsv}>Export CSV</button> <button type="button" onClick={() => window.print()}>Print</button></div></div>
    <div className="finance-expense-filters"><input placeholder="Search name, reference, supplier or location" value={search} onChange={e => setSearch(e.target.value)} aria-label="Search stock" />
      <select value={category} onChange={e => setCategory(e.target.value)} aria-label="Filter by category"><option value="">All categories</option>{MATERIAL_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select>
      <label><input type="checkbox" checked={lowOnly} onChange={e => setLowOnly(e.target.checked)} /> Low / out of stock only</label></div>
    {loading ? <p>Loading stock…</p> : visible.length ? <div className="finance-expense-list" data-testid="mat-list">{visible.map(item => <article className="finance-expense-card" key={item.id}>
      <div><strong>{item.itemRef} · {item.name}</strong><span>{item.category} · {item.quantity} {item.unit} · {STATUS_LABEL[stockStatus(item)]}{item.active === false ? " · Archived" : ""}</span></div>
      <p>Cost ₦{koboToNaira(item.costKobo)} / {item.unit} · Value ₦{koboToNaira(Math.round((item.quantity || 0) * (item.costKobo || 0)))} · Reorder at {item.reorderLevel} · {item.supplierName || "No supplier"} · {item.location || "No location"}</p>
      <div><button type="button" onClick={() => startEdit(item)}>Edit</button> <button type="button" onClick={() => archive(item)} disabled={busy}>{item.active === false ? "Restore" : "Archive"}</button></div>
    </article>)}</div> : <p className="staff-empty">No materials match.</p>}

    <h4>Stock movement history</h4>
    {movements.length ? <div className="audit-log-list" data-testid="mat-history">{movements.map(m => <article className="audit-log-item" key={m.id}>
      <div className="audit-log-item-heading"><strong>{m.itemRef} · {m.materialName} · {String(m.type).toUpperCase()}</strong><span>{m.createdAt?.toDate ? m.createdAt.toDate().toLocaleString("en-NG") : ""}</span></div>
      <p>{m.type === "transfer" ? `Moved ${m.fromLocation || "—"} → ${m.toLocation}` : `${m.previousQty} → ${m.newQty}`} · {m.reason}{m.orderNumber ? " · Order " + m.orderNumber : ""}</p>
    </article>)}</div> : <p className="staff-empty">No stock movements yet.</p>}
    <p className="portal-hint">Quantities change only through recorded movements, and movements cannot be edited or deleted — corrections are made with an adjustment. Costs are held in kobo (whole numbers) to avoid rounding errors.</p>
  </section>;
}
