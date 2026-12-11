// Reports engine (master prompt sections 23 and 24). Pure functions: given data already loaded from Firestore and a
// date range, return a plain report model { title, summary[], tables[], notes[] }. Nothing here touches the network,
// so every figure is unit-tested. Money is computed in integer kobo to avoid floating-point drift (section 10).
import { isOverdue, localToday } from "./productionLogic.js";
import { stageLabel } from "./orderStages.js";

const NAIRA = "\u20a6"; // escaped on purpose: never depend on file encoding
export const kobo = n => Math.round(Number(n || 0) * 100);
export const naira = k => (Number(k || 0) / 100).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const ms = v => {
  if (v === null || v === undefined || v === "") return NaN;
  if (typeof v === "number") return v;
  if (v instanceof Date) return v.getTime();
  if (typeof v.toMillis === "function") return v.toMillis();
  if (typeof v === "string") { const t = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + "T00:00:00").getTime() : Date.parse(v); return t; }
  return NaN;
};

// ---------------------------------------------------------------- date ranges
export const PRESETS = [["today", "Today"], ["week", "This week"], ["month", "This month"], ["year", "This year"], ["custom", "Custom range"]];
const startOfDay = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d; };
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");

/** Returns { from, to, label, error } where from is inclusive and to is exclusive (milliseconds, local time). */
export function presetRange(preset, nowMs = Date.now(), customFrom = "", customTo = "") {
  const today = startOfDay(nowMs);
  let from, to, label;
  if (preset === "today") { from = today; to = new Date(today); to.setDate(to.getDate() + 1); label = "Today (" + iso(today) + ")"; }
  else if (preset === "week") { from = new Date(today); from.setDate(from.getDate() - ((from.getDay() + 6) % 7)); to = new Date(from); to.setDate(to.getDate() + 7); label = "Week of " + iso(from); }
  else if (preset === "month") { from = new Date(today.getFullYear(), today.getMonth(), 1); to = new Date(today.getFullYear(), today.getMonth() + 1, 1); label = from.toLocaleString("en-GB", { month: "long", year: "numeric" }); }
  else if (preset === "year") { from = new Date(today.getFullYear(), 0, 1); to = new Date(today.getFullYear() + 1, 0, 1); label = String(today.getFullYear()); }
  else if (preset === "custom") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(customFrom) || !/^\d{4}-\d{2}-\d{2}$/.test(customTo)) return { from: NaN, to: NaN, label: "Custom range", error: "Choose both a start and an end date." };
    from = new Date(customFrom + "T00:00:00"); to = new Date(customTo + "T00:00:00"); to.setDate(to.getDate() + 1);
    if (to <= from) return { from: NaN, to: NaN, label: "Custom range", error: "The end date must not be before the start date." };
    label = customFrom + " to " + customTo;
  } else return { from: NaN, to: NaN, label: "", error: "Unknown period." };
  return { from: from.getTime(), to: to.getTime(), label, error: "" };
}
export const inRange = (value, range) => { const t = ms(value); return Number.isFinite(t) && t >= range.from && t < range.to; };

export function bucketKey(t, granularity = "day") {
  const d = new Date(t);
  if (granularity === "year") return String(d.getFullYear());
  if (granularity === "month") return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  if (granularity === "week") { const w = new Date(d.getFullYear(), d.getMonth(), d.getDate()); w.setDate(w.getDate() - ((w.getDay() + 6) % 7)); return "Week of " + iso(w); }
  return iso(d);
}
/** Suggests a sensible grouping for a range: days for short ranges, months for long ones. */
export function autoGranularity(range) { const days = (range.to - range.from) / 86400000; return days <= 31 ? "day" : days <= 120 ? "week" : days <= 800 ? "month" : "year"; }

const sum = (list, fn) => list.reduce((n, x) => n + fn(x), 0);
const count = (list, keyFn) => { const m = new Map(); list.forEach(x => { const k = keyFn(x); m.set(k, (m.get(k) || 0) + 1); }); return m; };
const money = k => NAIRA + naira(k);
const col = (key, label, type = "text") => ({ key, label, type });

// ---------------------------------------------------------------- sales (section 24: sales reports)
export function salesReport(data, range, granularity = autoGranularity(range)) {
  const sales = (data.sales || []).filter(s => inRange(s.createdAt, range));
  const orders = (data.orders || []).filter(o => inRange(o.createdAt, range));
  const gross = sum(sales, s => kobo(s.total)), paid = sum(sales, s => kobo(s.amountPaid)), cogs = sum(sales, s => kobo(s.totalCost));
  const periods = new Map(), products = new Map(), staff = new Map(), methods = new Map();
  sales.forEach(s => {
    const key = bucketKey(ms(s.createdAt), granularity), p = periods.get(key) || { period: key, sales: 0, total: 0 };
    p.sales += 1; p.total += kobo(s.total); periods.set(key, p);
    const m = methods.get(s.paymentMethod || "Other") || { method: s.paymentMethod || "Other", sales: 0, received: 0 }; m.sales += 1; m.received += kobo(s.amountPaid); methods.set(s.paymentMethod || "Other", m);
    const who = (data.people && data.people[s.createdBy]) || s.createdBy || "Unknown", st = staff.get(who) || { staff: who, sales: 0, total: 0 }; st.sales += 1; st.total += kobo(s.total); staff.set(who, st);
    (s.items || []).forEach(it => { const k = it.name || it.sku || "Item", pr = products.get(k) || { product: k, quantity: 0, revenue: 0 }; pr.quantity += Number(it.quantity || 0); pr.revenue += Math.round(Number(it.price || 0) * Number(it.quantity || 0) * 100); products.set(k, pr); });
  });
  const tailoringValue = sum(orders, o => kobo(o.amount));
  return {
    title: "Sales report", range: range.label,
    summary: [
      { label: "POS sales", value: sales.length }, { label: "POS gross sales", value: money(gross), raw: gross }, { label: "POS amount received", value: money(paid), raw: paid },
      { label: "POS gross profit", value: money(gross - cogs), raw: gross - cogs }, { label: "Custom tailoring orders received", value: orders.length }, { label: "Custom tailoring quoted value", value: money(tailoringValue), raw: tailoringValue }
    ],
    tables: [
      { title: "POS sales by " + granularity, chart: { x: "period", series: [{ key: "total", name: "Gross sales", type: "money" }] }, columns: [col("period", "Period"), col("sales", "Sales", "number"), col("total", "Gross sales", "money")], rows: [...periods.values()].sort((a, b) => a.period.localeCompare(b.period)) },
      { title: "Product sales", columns: [col("product", "Product"), col("quantity", "Units sold", "number"), col("revenue", "Revenue", "money")], rows: [...products.values()].sort((a, b) => b.revenue - a.revenue) },
      { title: "Sales by staff member", columns: [col("staff", "Staff"), col("sales", "Sales", "number"), col("total", "Gross sales", "money")], rows: [...staff.values()].sort((a, b) => b.total - a.total) },
      { title: "Sales by payment method", columns: [col("method", "Method"), col("sales", "Sales", "number"), col("received", "Received", "money")], rows: [...methods.values()].sort((a, b) => b.received - a.received) }
    ],
    notes: ["Custom tailoring value is the quoted amount of orders received in the period; money actually received is in the Financial report."]
  };
}

// ---------------------------------------------------------------- finance
const DONE_PAYMENT = ["unpaid", "part_paid"];
export function financeReport(data, range, granularity = autoGranularity(range)) {
  const payments = (data.payments || []).filter(p => inRange(p.createdAt, range));
  const sales = (data.sales || []).filter(s => inRange(s.createdAt, range));
  const expenses = (data.expenses || []).filter(e => inRange(e.expenseDate || e.createdAt, range));
  const refunds = (data.refunds || []).filter(r => r.status === "paid" && inRange(r.updatedAt || r.createdAt, range));
  const orderIncome = sum(payments, p => kobo(p.amount)), posIncome = sum(sales, s => kobo(s.amountPaid));
  const income = orderIncome + posIncome, spent = sum(expenses, e => kobo(e.amount)), refunded = sum(refunds, r => kobo(r.amount)), cogs = sum(sales, s => kobo(s.totalCost));
  const live = (data.orders || []).filter(o => kobo(o.amount) > 0 && DONE_PAYMENT.includes(o.paymentStatus));
  const outstanding = sum(live, o => Math.max(0, kobo(o.amount) - kobo(o.amountPaid)));
  const deposits = sum(live.filter(o => kobo(o.amountPaid) > 0), o => kobo(o.amountPaid));
  const methods = new Map(), cats = new Map(), series = new Map();
  const bump = (m, k, field, v) => { const r = m.get(k) || { key: k, in: 0, out: 0 }; r[field] += v; m.set(k, r); };
  payments.forEach(p => { bump(methods, p.method || "Other", "in", kobo(p.amount)); bump(series, bucketKey(ms(p.createdAt), granularity), "in", kobo(p.amount)); });
  sales.forEach(s => { bump(methods, s.paymentMethod || "Other", "in", kobo(s.amountPaid)); bump(series, bucketKey(ms(s.createdAt), granularity), "in", kobo(s.amountPaid)); });
  expenses.forEach(e => { bump(cats, e.category || "Other", "out", kobo(e.amount)); bump(series, bucketKey(ms(e.expenseDate || e.createdAt), granularity), "out", kobo(e.amount)); });
  const net = income - refunded - spent - cogs;
  return {
    title: "Financial report", range: range.label,
    summary: [
      { label: "Income received", value: money(income), raw: income }, { label: "— customer order payments", value: money(orderIncome), raw: orderIncome }, { label: "— POS sales received", value: money(posIncome), raw: posIncome },
      { label: "Expenses", value: money(spent), raw: spent }, { label: "Refunds paid", value: money(refunded), raw: refunded }, { label: "POS cost of goods", value: money(cogs), raw: cogs },
      { label: "Net profit / (loss)", value: (net < 0 ? "-" : "") + money(Math.abs(net)), raw: net },
      { label: "Outstanding balances (now)", value: money(outstanding), raw: outstanding }, { label: "Deposits held on part-paid orders (now)", value: money(deposits), raw: deposits }
    ],
    tables: [
      { title: "Income and expenses by " + granularity, chart: { x: "key", series: [{ key: "in", name: "Income", type: "money" }, { key: "out", name: "Expenses", type: "money" }] }, columns: [col("key", "Period"), col("in", "Income", "money"), col("out", "Expenses", "money")], rows: [...series.values()].sort((a, b) => a.key.localeCompare(b.key)) },
      { title: "Income by payment method", chart: { x: "key", series: [{ key: "in", name: "Received", type: "money" }] }, columns: [col("key", "Method"), col("in", "Received", "money")], rows: [...methods.values()].sort((a, b) => b.in - a.in) },
      { title: "Expenses by category", columns: [col("key", "Category"), col("out", "Spent", "money")], rows: [...cats.values()].sort((a, b) => b.out - a.out) },
      { title: "Orders with outstanding balance", columns: [col("order", "Order"), col("customer", "Customer"), col("amount", "Order value", "money"), col("paid", "Paid", "money"), col("balance", "Balance", "money")],
        rows: live.map(o => ({ order: o.orderNumber || o.id, customer: o.customerName || "", amount: kobo(o.amount), paid: kobo(o.amountPaid), balance: Math.max(0, kobo(o.amount) - kobo(o.amountPaid)) })).filter(r => r.balance > 0).sort((a, b) => b.balance - a.balance) }
    ],
    notes: ["Net profit = income received − refunds paid − expenses − POS cost of goods. Materials used on custom orders are included only if recorded as expenses, so profit is shown only to the extent cost data exists.",
      "Outstanding balances and deposits are a snapshot of orders as they stand now (quoted, unpaid or part-paid), not limited to the period."]
  };
}

// ---------------------------------------------------------------- production
export function productionReport(data, range, nowMs = Date.now()) {
  const today = localToday(new Date(nowMs));
  const orders = data.orders || [];
  const received = orders.filter(o => inRange(o.createdAt, range));
  const deliveries = (data.deliveries || []).filter(d => d.status === "delivered");
  const deliveredByOrder = new Map(deliveries.map(d => [d.orderId || d.id, d]));
  const finished = orders.filter(o => o.status === "delivered").map(o => {
    const rec = deliveredByOrder.get(o.id), doneMs = rec ? ms(rec.collectionDate || rec.updatedAt) : ms(o.updatedAt);
    return { order: o, doneMs, precise: !!rec };
  }).filter(x => Number.isFinite(x.doneMs) && x.doneMs >= range.from && x.doneMs < range.to);
  // whole calendar days between the order date and the delivery date (time of day is irrelevant, and DST-safe via rounding)
  const durations = finished.filter(x => x.precise).map(x => Math.round((startOfDay(x.doneMs).getTime() - startOfDay(ms(x.order.createdAt)).getTime()) / 86400000)).filter(d => Number.isFinite(d) && d >= 0);
  const avgDays = durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : NaN;
  const overdue = orders.filter(o => isOverdue(o, today));
  const delayedLate = finished.filter(x => x.order.dueDate && x.doneMs >= ms(x.order.dueDate) + 86400000).length;
  const load = new Map();
  orders.filter(o => !["delivered", "received"].includes(o.status)).forEach(o => { const k = o.assignedDesignerName || "Unassigned", r = load.get(k) || { tailor: k, active: 0, overdue: 0 }; r.active += 1; if (isOverdue(o, today)) r.overdue += 1; load.set(k, r); });
  const inspections = (data.inspections || []).filter(i => inRange(i.createdAt, range));
  const results = count(inspections, i => i.result);
  const byStage = count(orders.filter(o => o.status !== "delivered"), o => o.status || "received");
  const taskHistoryRows = (data.productionTasks || [])
    .filter(t => inRange(t.updatedAt || t.createdAt, range) || !t.createdAt)
    .slice(0, 100)
    .map(t => ({
      order: t.orderNumber || t.orderId || "",
      step: t.step || (t.stage ? stageLabel(t.stage) : (t.title || "Task")),
      tailor: t.assigneeName || t.assignedToName || "Unassigned",
      status: t.status || "todo",
      due: t.dueDate || ""
    }));
  return {
    title: "Production report", range: range.label,
    summary: [
      { label: "Orders received", value: received.length }, { label: "Orders delivered", value: finished.length },
      { label: "Orders overdue now", value: overdue.length }, { label: "Delivered after due date", value: delayedLate },
      { label: "Average days from order to delivery", value: Number.isNaN(avgDays) ? "n/a" : avgDays.toFixed(1), raw: Number.isNaN(avgDays) ? "" : Number(avgDays.toFixed(1)) },
      { label: "Quality inspections", value: inspections.length }, { label: "Approved first-time rate", value: inspections.length ? Math.round(100 * (results.get("approved") || 0) / inspections.length) + "%" : "n/a" }
    ],
    tables: [
      { title: "Active orders by stage", chart: { x: "stage", series: [{ key: "orders", name: "Orders", type: "number" }] }, columns: [col("stage", "Stage"), col("orders", "Orders", "number")], rows: [...byStage.entries()].map(([k, v]) => ({ stage: stageLabel(k), orders: v })).sort((a, b) => b.orders - a.orders) },
      { title: "Tailor workload (active orders)", columns: [col("tailor", "Tailor / designer"), col("active", "Active orders", "number"), col("overdue", "Overdue", "number")], rows: [...load.values()].sort((a, b) => b.active - a.active) },
      { title: "Overdue orders", columns: [col("order", "Order"), col("customer", "Customer"), col("due", "Due date"), col("stage", "Stage")], rows: overdue.sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate))).map(o => ({ order: o.orderNumber || o.id, customer: o.customerName || "", due: o.dueDate, stage: stageLabel(o.status) })) },
      { title: "Quality inspection outcomes", columns: [col("result", "Result"), col("count", "Inspections", "number")], rows: ["approved", "requires_adjustment", "rejected"].map(r => ({ result: r.replace("_", " "), count: results.get(r) || 0 })) },
      { title: "Production-step and task history", columns: [col("order", "Order"), col("step", "Production step / task"), col("tailor", "Assigned tailor"), col("status", "Status"), col("due", "Due date")], rows: taskHistoryRows }
    ],
    notes: ["Duration and delivery dates use delivery records. Orders delivered before delivery records existed are counted using their last-update date and excluded from the duration average."]
  };
}

// ---------------------------------------------------------------- inventory
export function inventoryReport(data, range) {
  const materials = data.materials || [], moves = (data.movements || []).filter(m => inRange(m.createdAt, range));
  const active = materials.filter(m => m.active !== false);
  const status = m => (Number(m.quantity) <= 0 ? "Out of stock" : Number(m.quantity) <= Number(m.reorderLevel || 0) ? "Low stock" : "In stock");
  const value = m => Math.round(Number(m.quantity || 0) * Number(m.costKobo || 0));
  const byCat = new Map(); active.forEach(m => byCat.set(m.category || "Other", (byCat.get(m.category || "Other") || 0) + value(m)));
  const flow = new Map(), usage = new Map();
  moves.forEach(m => {
    const r = flow.get(m.materialName) || { material: m.materialName, in: 0, out: 0, adjustments: 0, transfers: 0 };
    if (m.type === "in") r.in += Number(m.quantity || 0); else if (m.type === "out") r.out += Number(m.quantity || 0); else if (m.type === "adjust") r.adjustments += 1; else if (m.type === "transfer") r.transfers += 1;
    flow.set(m.materialName, r);
    if (m.type === "out" && m.orderNumber) { const k = m.orderNumber + "|" + m.materialName, u = usage.get(k) || { order: m.orderNumber, material: m.materialName, quantity: 0 }; u.quantity += Number(m.quantity || 0); usage.set(k, u); }
  });
  const total = sum(active, value);
  return {
    title: "Inventory report", range: range.label,
    summary: [{ label: "Active materials", value: active.length }, { label: "Inventory valuation (at cost, now)", value: money(total), raw: total },
      { label: "Low stock items (now)", value: active.filter(m => status(m) === "Low stock").length }, { label: "Out of stock items (now)", value: active.filter(m => status(m) === "Out of stock").length }, { label: "Stock movements in period", value: moves.length }],
    tables: [
      { title: "Current stock", columns: [col("ref", "Ref"), col("name", "Material"), col("category", "Category"), col("quantity", "Quantity", "number"), col("unit", "Unit"), col("status", "Status"), col("value", "Value", "money")],
        rows: active.map(m => ({ ref: m.itemRef, name: m.name, category: m.category, quantity: Number(m.quantity), unit: m.unit, status: status(m), value: value(m) })).sort((a, b) => a.name.localeCompare(b.name)) },
      { title: "Low-stock and out-of-stock", columns: [col("name", "Material"), col("quantity", "Quantity", "number"), col("reorder", "Reorder level", "number"), col("supplier", "Supplier")], rows: active.filter(m => status(m) !== "In stock").map(m => ({ name: m.name, quantity: Number(m.quantity), reorder: Number(m.reorderLevel || 0), supplier: m.supplierName || "" })) },
      { title: "Valuation by category", columns: [col("category", "Category"), col("value", "Value", "money")], rows: [...byCat.entries()].map(([category, v]) => ({ category, value: v })).sort((a, b) => b.value - a.value) },
      { title: "Stock movements in period", columns: [col("material", "Material"), col("in", "Received", "number"), col("out", "Issued", "number"), col("adjustments", "Adjustments", "number"), col("transfers", "Transfers", "number")], rows: [...flow.values()].sort((a, b) => b.out - a.out) },
      { title: "Material consumption by order", columns: [col("order", "Order"), col("material", "Material"), col("quantity", "Quantity used", "number")], rows: [...usage.values()].sort((a, b) => a.order.localeCompare(b.order)) }
    ], notes: []
  };
}

// ---------------------------------------------------------------- customers
export function customerReport(data, range) {
  const customers = (data.customers || []).filter(u => !u.accountType || u.accountType === "customer");
  const fresh = customers.filter(u => inRange(u.createdAt, range));
  const orders = data.orders || [], perCustomer = new Map();
  orders.forEach(o => { if (!o.customerUid) return; const r = perCustomer.get(o.customerUid) || { uid: o.customerUid, name: o.customerName || "", orders: 0, inRange: 0 }; r.orders += 1; if (inRange(o.createdAt, range)) r.inRange += 1; perCustomer.set(o.customerUid, r); });
  const active = [...perCustomer.values()].filter(r => r.inRange > 0);
  const returning = active.filter(r => r.orders >= 2);
  const reviews = (data.reviews || []).filter(r => inRange(r.createdAt, range));
  const rated = reviews.filter(r => Number(r.rating) >= 1);
  const avg = rated.length ? sum(rated, r => Number(r.rating)) / rated.length : NaN;
  const dist = [5, 4, 3, 2, 1].map(n => ({ rating: n + " star" + (n === 1 ? "" : "s"), reviews: rated.filter(r => Number(r.rating) === n).length }));
  return {
    title: "Customer report", range: range.label,
    summary: [{ label: "New customers", value: fresh.length }, { label: "Customers who ordered in period", value: active.length }, { label: "Returning customers (2+ orders)", value: returning.length },
      { label: "Repeat rate", value: active.length ? Math.round(100 * returning.length / active.length) + "%" : "n/a" }, { label: "Reviews in period", value: reviews.length }, { label: "Average rating", value: Number.isNaN(avg) ? "n/a" : avg.toFixed(2) + " / 5" }],
    tables: [
      { title: "Order frequency (customers who ordered in the period)", columns: [col("name", "Customer"), col("inRange", "Orders in period", "number"), col("orders", "Orders all time", "number")], rows: active.sort((a, b) => b.orders - a.orders || b.inRange - a.inRange).slice(0, 50) },
      { title: "Rating distribution", columns: [col("rating", "Rating"), col("reviews", "Reviews", "number")], rows: dist },
      { title: "Review status", columns: [col("status", "Status"), col("count", "Reviews", "number")], rows: [...count(reviews, r => r.status || "pending").entries()].map(([status, c]) => ({ status, count: c })) }
    ], notes: ["Customer figures cover orders loaded for reporting (most recent 1000). Returning means 2 or more orders in total."]
  };
}

// ---------------------------------------------------------------- institute
export function instituteReport(data, range) {
  const enr = data.enrollments || [], inPeriod = enr.filter(e => inRange(e.createdAt, range));
  const activeEnr = enr.filter(e => (e.enrollmentStatus || "active") === "active");
  const att = (data.attendance || []).filter(a => inRange(a.date, range));
  const present = att.filter(a => ["present", "late"].includes(a.status)).length;
  const subs = (data.submissions || []).filter(s => inRange(s.submittedAt || s.createdAt, range)), asses = (data.assessmentSubmissions || []).filter(s => inRange(s.submittedAt || s.createdAt, range));
  const graded = [...subs, ...asses].filter(s => s.status === "graded" && Number(s.maxScore) > 0 && Number.isFinite(Number(s.score)));
  const pct = s => 100 * Number(s.score) / Number(s.maxScore);
  const avg = graded.length ? sum(graded, pct) / graded.length : NaN;
  const perStudent = new Map(); graded.forEach(s => { const k = s.studentName || s.studentUid, r = perStudent.get(k) || { student: k, graded: 0, total: 0 }; r.graded += 1; r.total += pct(s); perStudent.set(k, r); });
  const byCourse = new Map();
  const course = t => { const r = byCourse.get(t) || { course: t, enrolled: 0, active: 0, attendance: 0, present: 0 }; byCourse.set(t, r); return r; };
  inPeriod.forEach(e => { course(e.courseTitle || e.courseId || "Course").enrolled += 1; });
  activeEnr.forEach(e => { course(e.courseTitle || e.courseId || "Course").active += 1; });
  att.forEach(a => { const r = course(a.courseTitle || a.courseId || "Course"); r.attendance += 1; if (["present", "late"].includes(a.status)) r.present += 1; });
  return {
    title: "Institute report", range: range.label,
    summary: [{ label: "New enrolments", value: inPeriod.length }, { label: "Active enrolments (now)", value: activeEnr.length }, { label: "Attendance records", value: att.length },
      { label: "Attendance rate", value: att.length ? Math.round(100 * present / att.length) + "%" : "n/a" }, { label: "Assignment & assessment submissions", value: subs.length + asses.length },
      { label: "Graded", value: graded.length }, { label: "Average score", value: Number.isNaN(avg) ? "n/a" : avg.toFixed(1) + "%" }],
    tables: [
      { title: "Course participation", columns: [col("course", "Course"), col("enrolled", "New enrolments", "number"), col("active", "Active students", "number"), col("rate", "Attendance rate")],
        rows: [...byCourse.values()].map(r => ({ course: r.course, enrolled: r.enrolled, active: r.active, rate: r.attendance ? Math.round(100 * r.present / r.attendance) + "%" : "n/a" })).sort((a, b) => b.active - a.active) },
      { title: "Student performance (graded work in period)", columns: [col("student", "Student"), col("graded", "Graded items", "number"), col("average", "Average score")],
        rows: [...perStudent.values()].map(r => ({ student: r.student, graded: r.graded, average: (r.total / r.graded).toFixed(1) + "%" })).sort((a, b) => parseFloat(b.average) - parseFloat(a.average)) }
    ], notes: ["Attendance rate counts present and late as attended. Scores combine graded assignments and assessments."]
  };
}

// ---------------------------------------------------------------- dashboard KPIs (section 23)
export function dashboardKpis(data, range, nowMs = Date.now()) {
  const today = localToday(new Date(nowMs)), orders = data.orders || [];
  const fin = financeReport(data, range), raw = label => fin.summary.find(s => s.label === label)?.raw || 0;
  const appts = (data.appointments || []).filter(a => a.status !== "cancelled");
  const material = (data.materials || []).filter(m => m.active !== false);
  const logs = (data.auditLogs || []).filter(l => inRange(l.createdAt, range));
  const inst = instituteReport(data, range);
  const doneStages = ["completed", "ready_for_collection", "dispatched", "delivered"];
  const inProduction = ["fabric_preparation", "cutting", "sewing", "finishing", "ready_for_fitting", "alterations", "quality_control", "final_approval"];
  return [
    { label: "Registered customers (total)", value: (data.customers || []).filter(u => !u.accountType || u.accountType === "customer").length },
    { label: "New customers in period", value: (data.customers || []).filter(u => (!u.accountType || u.accountType === "customer") && inRange(u.createdAt, range)).length },
    { label: "Orders in period", value: orders.filter(o => inRange(o.createdAt, range)).length },
    { label: "Pending orders (now)", value: orders.filter(o => !doneStages.includes(o.status) && !inProduction.includes(o.status) && o.status !== "confirmed").length },
    { label: "Orders in production (now)", value: orders.filter(o => inProduction.includes(o.status) || o.status === "confirmed").length },
    { label: "Completed orders in period", value: orders.filter(o => doneStages.includes(o.status) && inRange(o.updatedAt || o.createdAt, range)).length },
    { label: "Overdue orders (now)", value: orders.filter(o => isOverdue(o, today)).length },
    { label: "Today's appointments", value: appts.filter(a => a.appointmentDate === today).length },
    { label: "Upcoming appointments", value: appts.filter(a => a.appointmentDate > today).length },
    { label: "Total sales in period (POS)", value: money(salesReport(data, range).summary[1].raw), raw: salesReport(data, range).summary[1].raw },
    { label: "Payments received in period", value: money(raw("Income received")), raw: raw("Income received") },
    { label: "Outstanding balances (now)", value: money(raw("Outstanding balances (now)")), raw: raw("Outstanding balances (now)") },
    { label: "Business expenses in period", value: money(raw("Expenses")), raw: raw("Expenses") },
    { label: "Low-stock materials (now)", value: material.filter(m => Number(m.quantity) <= Number(m.reorderLevel || 0)).length },
    { label: "Staff actions logged in period", value: logs.length },
    { label: "New institute enrolments", value: inst.summary[0].value },
    { label: "Average student score", value: inst.summary[6].value }
  ];
}

export const REPORTS = [["sales", "Sales", salesReport], ["finance", "Financial", financeReport], ["production", "Production", productionReport], ["inventory", "Inventory", inventoryReport], ["customers", "Customers", customerReport], ["institute", "Institute", instituteReport]];

// ---------------------------------------------------------------- export
const cell = (v, type) => (type === "money" ? (Number(v || 0) / 100).toFixed(2) : v ?? "");
export function reportToCsv(report) {
  const esc = x => { const t = String(x ?? ""); const safe = /^[=+\-@\t\r]/.test(t) ? "'" + t : t; return /[",\n]/.test(safe) ? '"' + safe.replaceAll('"', '""') + '"' : safe; };
  const lines = [[report.title], ["Period", report.range], []];
  report.summary.forEach(s => lines.push([s.label, typeof s.raw === "number" && String(s.value).replace("-", "").charAt(0) === NAIRA ? (s.raw / 100).toFixed(2) : s.value]));
  report.tables.forEach(t => { lines.push([], [t.title], t.columns.map(c => c.label)); t.rows.forEach(r => lines.push(t.columns.map(c => cell(r[c.key], c.type)))); });
  return lines.map(l => l.map(esc).join(",")).join("\n");
}
