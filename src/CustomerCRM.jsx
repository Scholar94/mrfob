import React, { useEffect, useMemo, useState } from "react";
import { addDoc, collection, doc, getDocs, limit, orderBy, query, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "./firebase.js";
import { recordAuditEvent } from "./auditLog.js";
import { CRM_SEGMENTS, FOLLOWUP_CHANNELS, buildCustomerDirectory } from "./crmLogic.js";

export { CRM_SEGMENTS, FOLLOWUP_CHANNELS, buildCustomerDirectory };

export default function CustomerCRM({
  user,
  claims,
  customers = [],
  orders = [],
  currencySymbol = "₦",
  clothingCategories = []
}) {
  const [followUps, setFollowUps] = useState([]);
  const [segmentFilter, setSegmentFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [selectedUid, setSelectedUid] = useState("");
  const [segmentDraft, setSegmentDraft] = useState("");
  const [preferencesDraft, setPreferencesDraft] = useState("");
  const [followForm, setFollowForm] = useState({ dueDate: "", channel: "WhatsApp", subject: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadFollowUps() {
    if (!db) { setFollowUps([]); return; }
    setError("");
    try {
      const snap = await getDocs(query(collection(db, "customerFollowUps"), orderBy("dueDate", "asc"), limit(200)));
      setFollowUps(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
      setError(err.message || "Could not load follow-up reminders.");
    }
  }

  useEffect(() => {
    loadFollowUps();
  }, []);

  const directory = useMemo(() => buildCustomerDirectory(customers, orders, [], followUps), [customers, orders, followUps]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return directory.filter(c => {
      if (segmentFilter !== "ALL" && c.segment !== segmentFilter) return false;
      if (!q) return true;
      return [c.displayName, c.email, c.phone, c.segment, c.preferences].some(v => String(v || "").toLowerCase().includes(q));
    });
  }, [directory, segmentFilter, search]);

  const selectedCustomer = useMemo(() => directory.find(c => c.uid === selectedUid) || null, [directory, selectedUid]);

  function selectCustomer(c) {
    setSelectedUid(c.uid);
    setSegmentDraft(c.segment || "New");
    setPreferencesDraft(c.preferences || "");
    setError("");
    setMessage("");
  }

  async function saveProfileCrm(e) {
    e.preventDefault();
    if (!selectedCustomer) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await updateDoc(doc(db, "users", selectedCustomer.uid), {
        crmSegment: segmentDraft,
        crmPreferences: preferencesDraft.trim(),
        updatedAt: serverTimestamp()
      });
      await recordAuditEvent({
        user,
        claims,
        action: "customer_crm_updated",
        entityType: "customer",
        entityId: selectedCustomer.uid,
        summary: `Segment set to ${segmentDraft} for ${selectedCustomer.displayName || selectedCustomer.email || selectedCustomer.uid}.`
      });
      setMessage("Customer segment & style preferences updated. Refresh directory to see synced card.");
    } catch (err) {
      setError(err.message || "Could not update customer CRM tag.");
    } finally {
      setBusy(false);
    }
  }

  async function scheduleFollowUp(e) {
    e.preventDefault();
    if (!selectedCustomer) return;
    if (!followForm.dueDate || !followForm.subject.trim()) {
      setError("Choose a follow-up date and enter a brief topic.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const ref = await addDoc(collection(db, "customerFollowUps"), {
        customerUid: selectedCustomer.uid,
        customerName: selectedCustomer.displayName || selectedCustomer.email || "Customer",
        customerPhone: selectedCustomer.phone || "",
        dueDate: followForm.dueDate,
        channel: followForm.channel,
        subject: followForm.subject.trim(),
        notes: followForm.notes.trim(),
        status: "scheduled",
        assignedToUid: user.uid,
        assignedToName: String(user.displayName || user.email || "Staff").slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await recordAuditEvent({
        user,
        claims,
        action: "crm_followup_scheduled",
        entityType: "customerFollowUp",
        entityId: ref.id,
        summary: `Scheduled ${followForm.channel} follow-up on ${followForm.dueDate} for ${selectedCustomer.displayName || selectedCustomer.uid}.`
      });
      setFollowForm({ dueDate: "", channel: "WhatsApp", subject: "", notes: "" });
      setMessage("Follow-up reminder scheduled.");
      await loadFollowUps();
    } catch (err) {
      setError(err.message || "Could not schedule follow-up.");
    } finally {
      setBusy(false);
    }
  }

  async function setFollowStatus(item, status) {
    setBusy(true);
    setError("");
    try {
      await updateDoc(doc(db, "customerFollowUps", item.id), {
        status,
        completedAt: status === "completed" ? serverTimestamp() : null,
        updatedAt: serverTimestamp()
      });
      await loadFollowUps();
    } catch (err) {
      setError(err.message || "Could not update follow-up status.");
    } finally {
      setBusy(false);
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const dueOrOverdue = followUps.filter(f => f.status === "scheduled" && f.dueDate <= today).length;

  return <section className="crm-panel customer-management" aria-labelledby="crm-title" data-testid="customer-crm">
    <div className="customer-management-heading">
      <div>
        <h3 id="crm-title">Customer Segmentation &amp; Follow-Up Reminders</h3>
        <p>Group customers into segments (VIP, Repeat, Bridal, Corporate, Dormant), record style preferences, and schedule sales follow-ups.</p>
      </div>
      <button type="button" onClick={loadFollowUps}>Refresh reminders</button>
    </div>

    <div className="crm-summary-strip">
      <span><strong>{directory.length}</strong> customers</span>
      <span><strong>{directory.filter(c => c.segment === "VIP" || c.segment === "High Value").length}</strong> VIP / High Value</span>
      <span><strong>{followUps.filter(f => f.status === "scheduled").length}</strong> scheduled follow-ups</span>
      <span><strong>{dueOrOverdue}</strong> due / overdue today</span>
    </div>

    {error && <p className="portal-error" role="alert">{error}</p>}
    {message && <p className="portal-success" role="status">{message}</p>}

    <div className="crm-toolbar">
      <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Filter by customer name, phone, preference..." aria-label="Filter CRM customers" />
      <select value={segmentFilter} onChange={e => setSegmentFilter(e.target.value)} aria-label="Filter by customer segment">
        <option value="ALL">All segments</option>
        {CRM_SEGMENTS.map(seg => <option key={seg} value={seg}>{seg}</option>)}
      </select>
    </div>

    <div className="crm-grid">
      <div className="crm-customer-list">
        {filtered.length ? filtered.slice(0, 40).map(c => {
          const waDigits = String(c.phone || "").replace(/\D/g, "").replace(/^0/, "234");
          return <article key={c.uid} className={`crm-customer-card ${selectedUid === c.uid ? "selected" : ""}`}>
            <div className="crm-card-top">
              <div>
                <strong>{c.displayName || c.email || "Customer"}</strong>
                <span className="crm-segment-tag">{c.segment}</span>
              </div>
              <button type="button" className="portal-submit secondary" onClick={() => selectCustomer(c)}>Manage</button>
            </div>
            <p>{c.orderCount} order(s) · {currencySymbol}{Number(c.totalSpent || 0).toLocaleString("en-NG")}{c.openFollowUps.length ? ` · ${c.openFollowUps.length} open reminder(s)` : ""}</p>
            {c.preferences && <small>Preferences: {c.preferences}</small>}
            {waDigits && <div className="crm-card-links"><a href={`https://wa.me/${waDigits}?text=${encodeURIComponent(`Hello ${c.displayName || ""}, following up from MR FOP FASHIONS.`)}`} target="_blank" rel="noreferrer">WhatsApp follow-up</a></div>}
          </article>;
        }) : <p className="staff-empty">No matching customers in this segment.</p>}
      </div>

      <div className="crm-detail-column">
        {selectedCustomer ? <>
          <form className="portal-form" onSubmit={saveProfileCrm}>
            <h4>{selectedCustomer.displayName || selectedCustomer.email} — Segment &amp; Preferences</h4>
            <label>Customer segment
              <select value={segmentDraft} onChange={e => setSegmentDraft(e.target.value)}>
                {CRM_SEGMENTS.map(seg => <option key={seg} value={seg}>{seg}</option>)}
              </select>
            </label>
            <label>Preferred style / categories ({clothingCategories.slice(0, 4).join(", ") || "e.g. Senator, Bridal, Fabrics"})
              <input value={preferencesDraft} maxLength={240} onChange={e => setPreferencesDraft(e.target.value)} placeholder="e.g. Bespoke Senator wears, Navy blue cashmere" />
            </label>
            <button type="submit" disabled={busy}>Save segment &amp; preferences</button>
          </form>

          <form className="portal-form" onSubmit={scheduleFollowUp} style={{ marginTop: "14px" }}>
            <h4>Schedule Follow-Up Reminder</h4>
            <label>Follow-up date<input type="date" required value={followForm.dueDate} onChange={e => setFollowForm({ ...followForm, dueDate: e.target.value })} /></label>
            <label>Channel
              <select value={followForm.channel} onChange={e => setFollowForm({ ...followForm, channel: e.target.value })}>
                {FOLLOWUP_CHANNELS.map(ch => <option key={ch} value={ch}>{ch}</option>)}
              </select>
            </label>
            <label>Subject / goal<input required maxLength={120} value={followForm.subject} onChange={e => setFollowForm({ ...followForm, subject: e.target.value })} placeholder="Fitting check-in, new collection alert, balance reminder" /></label>
            <label>Notes<input maxLength={300} value={followForm.notes} onChange={e => setFollowForm({ ...followForm, notes: e.target.value })} /></label>
            <button type="submit" disabled={busy}>Schedule reminder</button>
          </form>
        </> : <p className="staff-empty">Select a customer on the left to edit their segment, style preferences, or schedule a follow-up reminder.</p>}

        <div className="crm-followup-list">
          <h4>Follow-Up Queue ({followUps.length})</h4>
          {followUps.length ? followUps.map(f => <article key={f.id} className="audit-log-item">
            <div className="audit-log-item-heading">
              <strong>{f.customerName} · {f.dueDate}</strong>
              <span>{f.status} · {f.channel}</span>
            </div>
            <p>{f.subject}{f.notes ? " — " + f.notes : ""}</p>
            {f.status === "scheduled" && <div className="portal-actions">
              <button type="button" disabled={busy} onClick={() => setFollowStatus(f, "completed")}>Mark done</button>
              <button type="button" className="portal-submit secondary" disabled={busy} onClick={() => setFollowStatus(f, "cancelled")}>Cancel</button>
            </div>}
          </article>) : <p className="staff-empty">No follow-up reminders scheduled yet.</p>}
        </div>
      </div>
    </div>
  </section>;
}
