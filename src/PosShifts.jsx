import React, { useEffect, useMemo, useState } from "react";
import { collection, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { db } from "./firebase.js";
import { recordAuditEvent } from "./auditLog.js";

export const POS_METHODS = ["Cash", "Bank transfer", "POS", "Card", "Other"];
const kobo = naira => Math.round(Number(naira || 0) * 100);
export const money = k => "₦" + (Number(k || 0) / 100).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const millis = t => (t?.toMillis ? t.toMillis() : (t instanceof Date ? t.getTime() : 0));
const localDay = ms => { const d = new Date(ms); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

// Pure figures for one shift: sales made by the cashier since the shift opened.
export function shiftFigures({ openedAtMs, openingCashKobo, cashierUid }, sales, closedAtMs = Date.now()) {
  const mine = sales.filter(s => s.createdBy === cashierUid && millis(s.createdAt) >= openedAtMs && millis(s.createdAt) <= closedAtMs);
  const methodTotals = Object.fromEntries(POS_METHODS.map(m => [m, 0]));
  let gross = 0;
  mine.forEach(s => { gross += kobo(s.total); const m = POS_METHODS.includes(s.paymentMethod) ? s.paymentMethod : "Other"; methodTotals[m] += kobo(s.amountPaid); });
  const cashSalesKobo = methodTotals.Cash;
  const otherSalesKobo = Object.entries(methodTotals).filter(([m]) => m !== "Cash").reduce((n, [, v]) => n + v, 0);
  return { salesCount: mine.length, grossSalesKobo: gross, cashSalesKobo, otherSalesKobo, methodTotals, expectedCashKobo: openingCashKobo + cashSalesKobo };
}

export function zReport(shifts, day) {
  const closed = shifts.filter(s => s.status === "closed" && localDay(millis(s.closedAt)) === day);
  const sum = key => closed.reduce((n, s) => n + Number(s[key] || 0), 0);
  const methodTotals = Object.fromEntries(POS_METHODS.map(m => [m, closed.reduce((n, s) => n + Number(s.methodTotals?.[m] || 0), 0)]));
  return { reportNumber: "Z-" + day.replaceAll("-", ""), day, shiftCount: closed.length, salesCount: sum("salesCount"), grossSalesKobo: sum("grossSalesKobo"), methodTotals, openingCashKobo: sum("openingCashKobo"), expectedCashKobo: sum("expectedCashKobo"), actualCashKobo: sum("actualCashKobo"), varianceKobo: sum("varianceKobo"), shifts: closed };
}

export default function PosShifts({ user, claims }) {
  const canOperate = !!claims.superAdmin;
  const [open, setOpen] = useState(null);
  const [history, setHistory] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [openingCash, setOpeningCash] = useState("");
  const [actualCash, setActualCash] = useState("");
  const [notes, setNotes] = useState("");
  const [day, setDay] = useState(localDay(Date.now()));

  async function load() {
    setLoading(true); setError("");
    try {
      const marker = await getDoc(doc(db, "posOpenShifts", user.uid));
      let current = null;
      if (marker.exists()) { const s = await getDoc(doc(db, "posShifts", marker.data().shiftId)); if (s.exists()) current = { id: s.id, ...s.data() }; }
      setOpen(current);
      const h = await getDocs(query(collection(db, "posShifts"), orderBy("openedAt", "desc"), limit(60)));
      setHistory(h.docs.map(d => ({ id: d.id, ...d.data() })));
      const sl = await getDocs(query(collection(db, "sales"), where("createdBy", "==", user.uid), limit(500)));
      setSales(sl.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) { setError(err.message || "Could not load shifts."); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user?.uid]);

  const figures = useMemo(() => open ? shiftFigures({ openedAtMs: millis(open.openedAt), openingCashKobo: open.openingCashKobo, cashierUid: open.cashierUid }, sales) : null, [open, sales]);
  const z = useMemo(() => zReport(history, day), [history, day]);

  async function openShift(e) {
    e.preventDefault(); setError(""); setMessage("");
    const amount = Number(String(openingCash).replace(/[,\s₦]/g, ""));
    if (!Number.isFinite(amount) || amount < 0 || openingCash === "") { setError("Enter the opening cash amount (0 if the till is empty)."); return; }
    setBusy(true);
    try {
      const ref = doc(collection(db, "posShifts")); const batch = writeBatch(db);
      batch.set(ref, { cashierUid: user.uid, cashierName: String(user.displayName || user.email || "Cashier").slice(0, 120), status: "open", openingCashKobo: kobo(amount), openedAt: serverTimestamp() });
      batch.set(doc(db, "posOpenShifts", user.uid), { shiftId: ref.id, openedAt: serverTimestamp() });
      await batch.commit();
      await recordAuditEvent({ user, claims, action: "pos_shift_opened", entityType: "posShift", entityId: ref.id, summary: "Shift opened with " + money(kobo(amount)) + " opening cash." });
      setOpeningCash(""); setMessage("Shift opened."); await load();
    } catch (err) { setError(err.message || "The shift could not be opened (is another shift already open?)."); } finally { setBusy(false); }
  }

  async function closeShift(e) {
    e.preventDefault(); setError(""); setMessage("");
    if (!open || !figures) return;
    const actual = Number(String(actualCash).replace(/[,\s₦]/g, ""));
    if (!Number.isFinite(actual) || actual < 0 || actualCash === "") { setError("Count the cash in the till and enter the actual closing balance."); return; }
    const actualKobo = kobo(actual); const variance = actualKobo - figures.expectedCashKobo;
    if (variance !== 0 && !notes.trim()) { setError("The till is " + money(Math.abs(variance)) + (variance < 0 ? " short" : " over") + ". Explain the variance in the notes before closing."); return; }
    setBusy(true);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, "posShifts", open.id), { status: "closed", closedAt: serverTimestamp(), salesCount: figures.salesCount, grossSalesKobo: figures.grossSalesKobo, cashSalesKobo: figures.cashSalesKobo, otherSalesKobo: figures.otherSalesKobo, methodTotals: figures.methodTotals, expectedCashKobo: figures.expectedCashKobo, actualCashKobo: actualKobo, varianceKobo: variance, notes: notes.trim() });
      batch.delete(doc(db, "posOpenShifts", user.uid));
      await batch.commit();
      await recordAuditEvent({ user, claims, action: "pos_shift_closed", entityType: "posShift", entityId: open.id, summary: `Shift closed: expected ${money(figures.expectedCashKobo)}, counted ${money(actualKobo)}, variance ${money(variance)}.` });
      setActualCash(""); setNotes(""); setMessage("Shift closed. The shift report is in the Z-report below."); await load();
    } catch (err) { setError(err.message || "The shift could not be closed."); } finally { setBusy(false); }
  }

  return <section className="pos-shifts customer-management" aria-labelledby="shift-title" data-testid="pos-shifts">
    <div className="customer-management-heading"><div><h3 id="shift-title">POS Shifts &amp; Z-Report</h3><p>Open a till with a cash float, close it with a counted balance, and review the end-of-day Z-report. Closed shifts cannot be edited.</p></div><button type="button" onClick={load} disabled={loading}>{loading ? "Loading…" : "Refresh"}</button></div>
    {error && <p className="portal-error" role="alert">{error}</p>}
    {message && <p className="portal-success" role="status">{message}</p>}
    {canOperate && !open && <form className="portal-form" onSubmit={openShift} data-testid="shift-open-form"><h4>Open a shift</h4>
      <label>Opening cash in till (₦)<input inputMode="decimal" value={openingCash} onChange={e => setOpeningCash(e.target.value)} /></label>
      <button type="submit" disabled={busy}>Open shift</button></form>}
    {open && figures && <form className="portal-form" onSubmit={closeShift} data-testid="shift-close-form"><h4>Current shift — {open.cashierName}</h4>
      <div className="finance-report-grid" data-testid="shift-live">
        <article><span>Opening cash</span><strong>{money(open.openingCashKobo)}</strong></article>
        <article><span>Cash sales this shift</span><strong>{money(figures.cashSalesKobo)}</strong></article>
        <article><span>Expected closing cash</span><strong>{money(figures.expectedCashKobo)}</strong></article>
        <article><span>Other payment methods</span><strong>{money(figures.otherSalesKobo)}</strong></article>
        <article><span>Sales made</span><strong>{figures.salesCount}</strong></article>
        <article><span>Gross sales value</span><strong>{money(figures.grossSalesKobo)}</strong></article></div>
      <label>Actual cash counted (₦)<input inputMode="decimal" value={actualCash} onChange={e => setActualCash(e.target.value)} /></label>
      <label>Notes (required if the count differs)<input value={notes} onChange={e => setNotes(e.target.value)} /></label>
      <button type="submit" disabled={busy}>Close shift</button></form>}
    <h4>Daily Z-report</h4>
    <label>Date<input type="date" value={day} onChange={e => setDay(e.target.value)} /></label>
    <div className="z-report" data-testid="z-report"><strong>{z.reportNumber}</strong> · MR FOP FASHIONS · {z.day}
      {z.shiftCount ? <><div className="finance-report-grid">
        <article><span>Shifts closed</span><strong>{z.shiftCount}</strong></article><article><span>Sales</span><strong>{z.salesCount}</strong></article><article><span>Gross sales</span><strong>{money(z.grossSalesKobo)}</strong></article>
        <article><span>Opening cash</span><strong>{money(z.openingCashKobo)}</strong></article><article><span>Expected cash</span><strong>{money(z.expectedCashKobo)}</strong></article><article><span>Actual cash</span><strong>{money(z.actualCashKobo)}</strong></article></div>
        <p data-testid="z-variance"><strong>Variance:</strong> {money(z.varianceKobo)} {z.varianceKobo < 0 ? "(short)" : z.varianceKobo > 0 ? "(over)" : "(balanced)"}</p>
        <p>{POS_METHODS.map(m => `${m}: ${money(z.methodTotals[m])}`).join(" · ")}</p>
        <ul>{z.shifts.map(s => <li key={s.id}>{s.cashierName}: {s.salesCount} sale(s), variance {money(s.varianceKobo)}{s.notes ? " — " + s.notes : ""}</li>)}</ul>
        <button type="button" onClick={() => window.print()}>Print Z-report</button></> : <p className="staff-empty">No shifts were closed on this date.</p>}</div>
    <p className="portal-hint">Figures come from POS sales recorded by the cashier during the shift. Customer-order payments and refunds are managed in the Finance modules and are not netted into this till count.</p>
  </section>;
}
