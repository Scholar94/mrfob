import React, { useMemo } from "react";

import { PRODUCTION_BUCKETS } from "./orderStages.js";
export { PRODUCTION_BUCKETS };

import { localToday, isOverdue, productionSummary } from "./productionLogic.js";
export { localToday, isOverdue, productionSummary };

export default function ProductionDashboard({ orders = [] }) {
  const summary = useMemo(() => productionSummary(orders), [orders]);
  return <section className="production-dashboard customer-management" aria-labelledby="prod-title" data-testid="production-dashboard">
    <div className="customer-management-heading"><div><h3 id="prod-title">Production Dashboard</h3><p>Live view of every order by workshop stage, overdue work and tailor workload.</p></div></div>
    <div className="finance-report-grid">
      {PRODUCTION_BUCKETS.map(([key, label]) => <article key={key} data-testid={`bucket-${key}`}><span>{label}</span><strong>{summary.buckets[key].length}</strong></article>)}
      <article data-testid="bucket-overdue"><span>Overdue orders</span><strong>{summary.overdue.length}</strong></article>
    </div>
    <h4>Overdue orders</h4>
    {summary.overdue.length ? <div className="audit-log-list" data-testid="overdue-list">{summary.overdue.map(o => <article className="audit-log-item" key={o.id}>
      <div className="audit-log-item-heading"><strong>{o.orderNumber || o.id} · {o.item || "Order"}</strong><span>Due {o.dueDate}</span></div>
      <small>{o.customerName || "Customer"} · {String(o.status || "received").replaceAll("_", " ")} · {o.assignedDesignerName || "Unassigned"}</small></article>)}</div> : <p className="staff-empty">No overdue orders.</p>}
    <h4>Tailor workload (orders in production, fitting, inspection or ready)</h4>
    {summary.workload.length ? <table className="workload-table" data-testid="workload"><thead><tr><th>Tailor / designer</th><th>Active orders</th><th>Overdue</th></tr></thead><tbody>
      {summary.workload.map(r => <tr key={r.uid}><td>{r.name}</td><td>{r.active}</td><td>{r.overdue}</td></tr>)}</tbody></table> : <p className="staff-empty">No active production work.</p>}
    <p className="portal-hint">Overdue means the expected delivery date has passed and the order is not yet delivered. Dates are compared using this device's local date.</p>
  </section>;
}
