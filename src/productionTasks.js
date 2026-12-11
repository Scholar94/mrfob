// Pure logic for production task allocation (master prompt section 11).
export const TASK_STEPS = ["Fabric preparation", "Cutting", "Sewing", "Embroidery / beading", "Finishing", "Fitting", "Alterations", "Pressing & packing", "Other"];
export const TASK_STATUSES = [["todo", "To do"], ["in_progress", "In progress"], ["blocked", "Blocked"], ["done", "Done"]];
// Allowed moves. "done" is final; a blocked task must be resumed before it can be finished.
export const TASK_FLOW = { todo: ["in_progress", "blocked"], in_progress: ["done", "blocked", "todo"], blocked: ["in_progress", "todo"], done: [] };
export const canMove = (from, to) => (TASK_FLOW[from] || []).includes(to);
export const todayIso = (d = new Date()) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
export const isTaskOverdue = (task, today = todayIso()) => task.status !== "done" && /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate || "") && task.dueDate < today;

export function validateTask(f, today = todayIso()) {
  if (!f.orderId) return "Select the order this task belongs to.";
  if (!TASK_STEPS.includes(f.step)) return "Choose the production step.";
  if (!f.assigneeUid) return "Assign the task to a tailor.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.dueDate || "") || Number.isNaN(Date.parse(f.dueDate))) return "Set a valid deadline.";
  if (f.dueDate < today) return "The deadline cannot be in the past.";
  if (String(f.notes || "").length > 500) return "Notes are limited to 500 characters.";
  return "";
}

export function workloadByAssignee(tasks, today = todayIso()) {
  const m = new Map();
  tasks.forEach(t => {
    const r = m.get(t.assigneeUid) || { uid: t.assigneeUid, name: t.assigneeName || t.assigneeUid, open: 0, inProgress: 0, blocked: 0, done: 0, overdue: 0 };
    if (t.status === "done") r.done += 1; else { r.open += 1; if (t.status === "in_progress") r.inProgress += 1; if (t.status === "blocked") r.blocked += 1; if (isTaskOverdue(t, today)) r.overdue += 1; }
    m.set(t.assigneeUid, r);
  });
  return [...m.values()].sort((a, b) => b.open - a.open || a.name.localeCompare(b.name));
}

/** Orders where every task is done (useful signal for managers that an order's steps are finished). */
export function ordersWithAllTasksDone(tasks) {
  const by = new Map(); tasks.forEach(t => { const r = by.get(t.orderId) || { total: 0, done: 0 }; r.total += 1; if (t.status === "done") r.done += 1; by.set(t.orderId, r); });
  return [...by.entries()].filter(([, r]) => r.total > 0 && r.total === r.done).map(([id]) => id);
}
