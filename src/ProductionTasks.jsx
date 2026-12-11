import React, { useEffect, useMemo, useState } from "react";
import { collection, doc, getDocs, limit, orderBy, query, serverTimestamp, where, writeBatch } from "firebase/firestore";
import { db } from "./firebase.js";
import { recordAuditEvent } from "./auditLog.js";
import { TASK_FLOW, TASK_STATUSES, TASK_STEPS, canMove, isTaskOverdue, validateTask, workloadByAssignee } from "./productionTasks.js";

const LABEL = Object.fromEntries(TASK_STATUSES);
const blank = { orderId: "", step: "Cutting", assigneeUid: "", dueDate: "", notes: "" };

export default function ProductionTasks({ user, claims, orders = [] }) {
  const manager = !!(claims.superAdmin || claims.staffRole === "manager");
  const [tasks, setTasks] = useState([]);
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState(blank);
  const [statusFilter, setStatusFilter] = useState("");

  async function load() {
    if (!db || !user?.uid) { setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const base = collection(db, "productionTasks");
      const q = manager ? query(base, orderBy("createdAt", "desc"), limit(300)) : query(base, where("assigneeUid", "==", user.uid), limit(200));
      const snap = await getDocs(q);
      setTasks(snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate))));
      if (manager) {
        let list = [];
        try { const r = await getDocs(query(collection(db, "roles"), limit(300))); list = r.docs.map(d => ({ uid: d.id, ...d.data() })).filter(x => x.role === "tailor").map(x => ({ uid: x.uid, name: x.displayName || x.email || x.uid })); } catch { /* manager cannot list roles: fall back to designers already on orders */ }
        const fromOrders = orders.filter(o => o.assignedDesignerUid).map(o => ({ uid: o.assignedDesignerUid, name: o.assignedDesignerName || o.assignedDesignerUid }));
        const seen = new Set(); setPeople([...list, ...fromOrders].filter(p => !seen.has(p.uid) && seen.add(p.uid)));
      }
    } catch (err) { setError(err.message || "Could not load production tasks."); } finally { setLoading(false); }
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user?.uid]);

  const visible = useMemo(() => tasks.filter(t => !statusFilter || t.status === statusFilter), [tasks, statusFilter]);
  const load_ = useMemo(() => workloadByAssignee(tasks), [tasks]);

  async function create(e) {
    e.preventDefault(); setError(""); setMessage("");
    const problem = validateTask(form); if (problem) { setError(problem); return; }
    const order = orders.find(o => o.id === form.orderId), person = people.find(p => p.uid === form.assigneeUid);
    if (!order || !person) { setError("The order or tailor could not be found."); return; }
    setBusy(true);
    try {
      const ref = doc(collection(db, "productionTasks")); const batch = writeBatch(db);
      batch.set(ref, { orderId: order.id, orderNumber: String(order.orderNumber || order.id), step: form.step, assigneeUid: person.uid, assigneeName: person.name, dueDate: form.dueDate, notes: form.notes.trim(), status: "todo", createdBy: user.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      await batch.commit();
      await recordAuditEvent({ user, claims, action: "production_task_created", entityType: "order", entityId: order.id, summary: `${form.step} assigned to ${person.name}, due ${form.dueDate}.` });
      setForm(blank); setMessage("Task assigned."); await load();
    } catch (err) { setError(err.message || "The task could not be created."); } finally { setBusy(false); }
  }

  async function move(task, status) {
    setError(""); setMessage("");
    if (!canMove(task.status, status)) { setError("A task cannot move from " + LABEL[task.status] + " to " + LABEL[status] + "."); return; }
    setBusy(true);
    try {
      const changes = { status, updatedAt: serverTimestamp() };
      if (status === "in_progress" && !task.startedAt) changes.startedAt = serverTimestamp();
      if (status === "done") changes.completedAt = serverTimestamp();
      const batch = writeBatch(db); batch.update(doc(db, "productionTasks", task.id), changes); await batch.commit();
      await recordAuditEvent({ user, claims, action: "production_task_" + status, entityType: "order", entityId: task.orderId, summary: `${task.step} for ${task.orderNumber}: ${LABEL[task.status]} → ${LABEL[status]}.` });
      await load();
    } catch (err) { setError(err.message || "The task could not be updated."); } finally { setBusy(false); }
  }

  return <section className="production-tasks customer-management" aria-labelledby="tasks-title" data-testid="production-tasks">
    <div className="customer-management-heading"><div><h3 id="tasks-title">{manager ? "Production Tasks" : "My Production Tasks"}</h3><p>{manager ? "Assign each production step to a tailor with a deadline, and track progress." : "Tasks assigned to you. Start a task when you begin and mark it done when finished."}</p></div><button type="button" onClick={load} disabled={loading}>{loading ? "Loading…" : "Refresh"}</button></div>
    {error && <p className="portal-error" role="alert">{error}</p>}{message && <p className="portal-success" role="status">{message}</p>}
    {manager && <form className="portal-form" onSubmit={create} data-testid="task-form"><h4>Assign a task</h4>
      <label>Order<select value={form.orderId} onChange={e => setForm({ ...form, orderId: e.target.value })}><option value="">Select an order</option>{orders.filter(o => o.status !== "delivered").map(o => <option key={o.id} value={o.id}>{o.orderNumber || o.id} — {o.item || "Order"}</option>)}</select></label>
      <label>Production step<select value={form.step} onChange={e => setForm({ ...form, step: e.target.value })}>{TASK_STEPS.map(s => <option key={s}>{s}</option>)}</select></label>
      <label>Assign to<select value={form.assigneeUid} onChange={e => setForm({ ...form, assigneeUid: e.target.value })}><option value="">Select a tailor</option>{people.map(p => <option key={p.uid} value={p.uid}>{p.name}</option>)}</select></label>
      <label>Deadline<input type="date" value={form.dueDate} onChange={e => setForm({ ...form, dueDate: e.target.value })} /></label>
      <label>Instructions<input maxLength={500} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></label>
      <button type="submit" disabled={busy}>{busy ? "Saving…" : "Assign task"}</button></form>}
    {manager && load_.length > 0 && <table className="workload-table" data-testid="task-workload"><thead><tr><th>Tailor</th><th>Open</th><th>In progress</th><th>Blocked</th><th>Overdue</th><th>Done</th></tr></thead><tbody>{load_.map(r => <tr key={r.uid}><td>{r.name}</td><td>{r.open}</td><td>{r.inProgress}</td><td>{r.blocked}</td><td>{r.overdue}</td><td>{r.done}</td></tr>)}</tbody></table>}
    <label>Show<select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} aria-label="Filter tasks by status"><option value="">All tasks</option>{TASK_STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
    {loading ? <p>Loading tasks…</p> : visible.length ? <div className="audit-log-list" data-testid="task-list">{visible.map(t => <article className={"audit-log-item" + (isTaskOverdue(t) ? " task-overdue" : "")} key={t.id}>
      <div className="audit-log-item-heading"><strong>{t.orderNumber} · {t.step}</strong><span>{LABEL[t.status]}{isTaskOverdue(t) ? " · OVERDUE" : ""}</span></div>
      <p>{manager ? t.assigneeName + " · " : ""}Due {t.dueDate}{t.notes ? " · " + t.notes : ""}</p>
      <div>{(TASK_FLOW[t.status] || []).map(next => <button type="button" key={next} disabled={busy} onClick={() => move(t, next)}>{{ in_progress: t.status === "blocked" ? "Resume" : "Start", done: "Mark done", blocked: "Mark blocked", todo: "Return to to-do" }[next]}</button>)}</div></article>)}</div> : <p className="staff-empty">No tasks to show.</p>}
  </section>;
}
