// Pure production helpers shared by the dashboard and the reports (no React).
import { PRODUCTION_BUCKETS } from "./orderStages.js";

export function localToday(now = new Date()) {
  return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
}
export function isOverdue(order, today = localToday()) {
  return !!order.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(order.dueDate) && order.dueDate < today && order.status !== "delivered";
}
export function productionSummary(orders, today = localToday()) {
  const buckets = Object.fromEntries(PRODUCTION_BUCKETS.map(([key]) => [key, []]));
  const workload = new Map();
  const overdue = [];
  orders.forEach(order => {
    const found = PRODUCTION_BUCKETS.find(([, , stages]) => stages.includes(order.status || "received")) || PRODUCTION_BUCKETS[0];
    buckets[found[0]].push(order);
    if (isOverdue(order, today)) overdue.push(order);
    if (found[0] !== "done" && found[0] !== "pending") {
      const key = order.assignedDesignerUid || "unassigned";
      const row = workload.get(key) || { uid: key, name: order.assignedDesignerName || (key === "unassigned" ? "Unassigned" : key), active: 0, overdue: 0 };
      row.active += 1; if (isOverdue(order, today)) row.overdue += 1; workload.set(key, row);
    }
  });
  overdue.sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)));
  return { buckets, overdue, workload: [...workload.values()].sort((a, b) => b.active - a.active) };
}

