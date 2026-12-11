import React, { useEffect, useMemo, useState } from "react";
import { collection, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { db } from "./firebase.js";
import { recordAuditEvent } from "./auditLog.js";
import useBusinessConfig from "./useBusinessConfig.js";
import { POS_METHODS, money, shiftFigures, zReport } from "./posShiftLogic.js";

export { POS_METHODS, money, shiftFigures, zReport };
const kobo = naira => Math.round(Number(naira || 0) * 100);
const millis = t => (t?.toMillis ? t.toMillis() : (t instanceof Date ? t.getTime() : 0));

export default function PosShifts({ user, claims }) {
  const businessConfig = useBusinessConfig();
  const sym = businessConfig?.businessRules?.currencySymbol || "₦";
  const canOperate = !!(claims.superAdmin || ["manager", "sales", "finance"].includes(claims.staffRole));
  const [open, setOpen] = useState(null);
  const [history, setHistory] = useState([]);
  const [sales, setSales] = useState([]);
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [openingCash, setOpeningCash] = useState("");
  const [actualCash, setActualCash] = useState("");
  const [notes, setNotes] = useState("");
  const [day, setDay] = useState(localDay(Date.now()));

  async function load() {
    if (!db || !user?.uid) { setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const marker = await getDoc(doc(db, "posOpenShifts", user.uid));
      let current = null;
      if (marker.exists() && marker.data()?.shiftId) { const s = await getDoc(doc(db, "posShifts", marker.data().shiftId)); if (s.exists()) current = { id: s.id, ...s.data() }; }
      setOpen(current);
      const isSupervisor = !!(claims.superAdmin || claims.staffRole === "manager" || claims.staffRole === "finance");
      const h = await getDocs(isSupervisor
        ? query(collection(db, "posShifts"), orderBy("openedAt", "desc"), limit(60))
        : query(collection(db, "posShifts"), where("cashierUid", "==", user.uid), orderBy("openedAt", "desc"), limit(60)));
      setHistory(h.docs.map(d => ({ id: d.id, ...d.data() })));
      const sl = await getDocs(query(collection(db, "sales"), where("createdBy", "==", user.uid), limit(500)));
      setSales(sl.docs.map(d => ({ id: d.id, ...d.data() })));
      try {
        const retSnap = await getDocs(query(collection(db, "posReturns"), where("cashierUid", "==", user.uid), limit(300)));
        setReturns(retSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch {
        setReturns([]);
      }
    } catch (err) { setError(err.message || "Could not load shifts."); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user?.uid]);

  const figures = useMemo(() => open ? shiftFigures({ openedAtMs: millis(open.openedAt), openingCashKobo: open.openingCashKobo, cashierUid: open.cashierUid }, sales, Date.now(), returns) : null, [open, sales, returns]);
  const z = useMemo(() => zReport(history, day), [history, day]);

  async function openShift(e) {
    e.preventDefault(); setError(""); setMessage("");
    const amount = Number(String(openingCash).replace(/[,\s₦$£€]/g, ""));
    if (!Number.isFinite(amount) || amount < 0 || openingCash === "") { setError("Enter the opening cash amount (0 if the till is empty)."); return; }
    setBusy(true);
    try {
      const ref = doc(collection(db, "posShifts")); const batch = writeBatch(db);
      batch.set(ref, { cashierUid: user.uid, cashierName: String(user.displayName || user.email || "Cashier").slice(0, 120), status: "open", openingCashKobo: kobo(amount), openedAt: serverTimestamp() });
      batch.set(doc(db, "posOpenShifts", user.uid), { shiftId: ref.id, openedAt: serverTimestamp() });
      await batch.commit();
      await recordAuditEvent({ user, claims, action: "pos_shift_opened", entityType: "posShift", entityId: ref.id, summary: "Shift opened with " + money(kobo(amount), sym) + " opening cash." });
      setOpeningCash(""); setMessage("Shift opened."); await load();
    } catch (err) { setError(err.message || "The shift could not be opened (is another shift already open?)."); } finally { setBusy(false); }
  }

  async function closeShift(e) {
    e.preventDefault(); setError(""); setMessage("");
    if (!open || !figures) return;
    const actual = Number(String(actualCash).replace(/[,\s₦$£€]/g, ""));
    if (!Number.isFinite(actual) || actual < 0 || actualCash === "") { setError("Count the cash in the till and enter the actual closing balance."); return; }
    const actualKobo = kobo(actual); const variance = actualKobo - figures.expectedCashKobo;
    if (variance !== 0 && !notes.trim()) { setError("The till is " + money(Math.abs(variance), sym) + (variance < 0 ? " short" : " over") + ". Explain the variance in the notes before closing."); return; }
    setBusy(true);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, "posShifts", open.id), {
        status: "closed",
        closedAt: serverTimestamp(),
        salesCount: figures.salesCount,
        returnsCount: figures.returnsCount,
        grossSalesKobo: figures.grossSalesKobo,
        cashSalesKobo: figures.cashSalesKobo,
        otherSalesKobo: figures.otherSalesKobo,
        cashReturnsKobo: figures.cashReturnsKobo,
        totalReturnsKobo: figures.totalReturnsKobo,
        methodTotals: figures.methodTotals,
        expectedCashKobo: figures.expectedCashKobo,
        actualCashKobo: actualKobo,
        varianceKobo: variance,
        notes: notes.trim()
      });
      batch.delete(doc(db, "posOpenShifts", user.uid));
      await batch.commit();
      await recordAuditEvent({ user, claims, action: "pos_shift_closed", entityType: "posShift", entityId: open.id, summary: `Shift closed: expected ${money(figures.expectedCashKobo, sym)}, counted ${money(actualKobo, sym)}, returns ${money(figures.totalReturnsKobo, sym)}, variance ${money(variance, sym)}.` });
      setActualCash(""); setNotes(""); setMessage("Shift closed. The shift report is in the Z-report below."); await load();
    } catch (err) { setError(err.message || "The shift could not be closed."); } finally { setBusy(false); }
  }

  return <section className="pos-shifts customer-management" aria-labelledby="shift-title" data-testid="pos-shifts">
    <div className="customer-management-heading"><div><h3 id="shift-title">POS Shifts &amp; Z-Report</h3><p>Open a till with a cash float, close it with a counted balance, and review the end-of-day Z-report including POS returns. Closed shifts cannot be edited.</p></div><button type="button" onClick={load} disabled={loading}>{loading ? "Loading…" : "Refresh"}</button></div>
    {error && <p className="portal-error" role="alert">{error}</p>}
    {message && <p className="portal-success" role="status">{message}</p>}
    {canOperate && !open && <form className="portal-form" onSubmit={openShift} data-testid="shift-open-form"><h4>Open a shift</h4>
      <label>Opening cash in till ({sym})<input inputMode="decimal" value={openingCash} onChange={e => setOpeningCash(e.target.value)} /></label>
      <button type="submit" disabled={busy}>Open shift</button></form>}
    {open && figures && <form className="portal-form" onSubmit={closeShift} data-testid="shift-close-form"><h4>Current shift — {open.cashierName}</h4>
      <div className="finance-report-grid" data-testid="shift-live">
        <article><span>Opening cash</span><strong>{money(open.openingCashKobo, sym)}</strong></article>
        <article><span>Cash sales this shift</span><strong>{money(figures.cashSalesKobo, sym)}</strong></article>
        <article><span>Cash returns deducted</span><strong>{money(figures.cashReturnsKobo, sym)}</strong></article>
        <article><span>Expected closing cash</span><strong>{money(figures.expectedCashKobo, sym)}</strong></article>
        <article><span>Other payment methods</span><strong>{money(figures.otherSalesKobo, sym)}</strong></article>
        <article><span>Sales / Returns</span><strong>{figures.salesCount} / {figures.returnsCount}</strong></article>
        <article><span>Gross sales value</span><strong>{money(figures.grossSalesKobo, sym)}</strong></article></div>
      <label>Actual cash counted ({sym})<input inputMode="decimal" value={actualCash} onChange={e => setActualCash(e.target.value)} /></label>
      <label>Notes (required if the count differs)<input value={notes} onChange={e => setNotes(e.target.value)} /></label>
      <button type="submit" disabled={busy}>Close shift</button></form>}
    <h4>Daily Z-report</h4>
    <label>Date<input type="date" value={day} onChange={e => setDay(e.target.value)} /></label>
    <div className="z-report" data-testid="z-report"><strong>{z.reportNumber}</strong> · MR FOP FASHIONS · {z.day}
      {z.shiftCount ? <><div className="finance-report-grid">
        <article><span>Shifts closed</span><strong>{z.shiftCount}</strong></article>
        <article><span>Sales / Returns</span><strong>{z.salesCount} / {z.returnsCount}</strong></article>
        <article><span>Gross sales</span><strong>{money(z.grossSalesKobo, sym)}</strong></article>
        <article><span>POS Returns</span><strong>{money(z.totalReturnsKobo, sym)}</strong></article>
        <article><span>Opening cash</span><strong>{money(z.openingCashKobo, sym)}</strong></article>
        <article><span>Expected cash</span><strong>{money(z.expectedCashKobo, sym)}</strong></article>
        <article><span>Actual cash</span><strong>{money(z.actualCashKobo, sym)}</strong></article></div>
        <p data-testid="z-variance"><strong>Variance:</strong> {money(z.varianceKobo, sym)} {z.varianceKobo < 0 ? "(short)" : z.varianceKobo > 0 ? "(over)" : "(balanced)"}</p>
        <p>{POS_METHODS.map(m => `${m}: ${money(z.methodTotals[m], sym)}`).join(" · ")}</p>
        <ul>{z.shifts.map(s => <li key={s.id}>{s.cashierName}: {s.salesCount} sale(s), {s.returnsCount || 0} return(s), variance {money(s.varianceKobo, sym)}{s.notes ? " — " + s.notes : ""}</li>)}</ul>
        <button type="button" onClick={() => window.print()}>Print Z-report</button></> : <p className="staff-empty">No shifts were closed on this date.</p>}</div>
    <p className="portal-hint">Figures come from POS sales and POS returns recorded by the cashier during the shift. Custom-order payments and bespoke order refunds are managed in the Finance modules.</p>
  </section>;
}

