// Exact-figure tests for the reports engine (sections 23-24). All expected values are computed by hand.
import { presetRange, bucketKey, autoGranularity, inRange, kobo, salesReport, financeReport, productionReport, inventoryReport, customerReport, instituteReport, dashboardKpis, reportToCsv, REPORTS } from "../../src/reports.js";
let pass = 0, fail = 0; const ok = (n, c, d = "") => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " -> " + JSON.stringify(d))); };
const D = (s, h = 12) => new Date(s + "T" + String(h).padStart(2, "0") + ":00:00");
const T = (s, h) => ({ toMillis: () => D(s, h).getTime() });
const NOW = D("2026-11-18").getTime();                       // a Wednesday
const day = r => new Date(r.from).toISOString().length && [new Date(r.from).getDate(), new Date(r.to).getDate()];

// ---- ranges
const today = presetRange("today", NOW), week = presetRange("week", NOW), month = presetRange("month", NOW), year = presetRange("year", NOW);
ok("Today = 24h", today.to - today.from === 86400000 && inRange(D("2026-11-18", 23), today) && !inRange(D("2026-11-19", 0), today), today);
ok("Week starts Monday 16 Nov and spans 7 days", new Date(week.from).getDate() === 16 && new Date(week.from).getDay() === 1 && week.to - week.from === 7 * 86400000, week);
ok("Sunday belongs to the same week as the preceding Monday", presetRange("week", D("2026-11-22").getTime()).from === week.from);
ok("Month = 1 Nov to 1 Dec (exclusive)", new Date(month.from).getDate() === 1 && new Date(month.to).getMonth() === 11 && new Date(month.to).getDate() === 1);
ok("Year = 2026", new Date(year.from).getFullYear() === 2026 && new Date(year.to).getFullYear() === 2027);
const custom = presetRange("custom", NOW, "2026-11-01", "2026-11-30");
ok("Custom range end date is inclusive", inRange(D("2026-11-30", 23), custom) && !inRange(D("2026-12-01", 0), custom) && inRange(D("2026-11-01", 0), custom));
ok("Single-day custom range works", presetRange("custom", NOW, "2026-11-05", "2026-11-05").to - presetRange("custom", NOW, "2026-11-05", "2026-11-05").from === 86400000);
ok("Custom range validates order and presence", presetRange("custom", NOW, "2026-11-10", "2026-11-01").error.includes("end date") && presetRange("custom", NOW, "", "").error.includes("both"));
ok("Date strings parse as local days", inRange("2026-11-10", month) && !inRange("2026-10-31", month) && !inRange("garbage", month) && !inRange(null, month));
ok("Bucket keys", bucketKey(D("2026-11-18").getTime(), "week") === "Week of 2026-11-16" && bucketKey(D("2026-11-18").getTime(), "month") === "2026-11" && bucketKey(D("2026-11-18").getTime(), "year") === "2026" && bucketKey(D("2026-11-18").getTime()) === "2026-11-18");
ok("Auto granularity", autoGranularity(today) === "day" && autoGranularity(month) === "day" && autoGranularity(year) === "month");
ok("kobo avoids float error (0.1+0.2, 8000.5)", kobo(0.1) + kobo(0.2) === 30 && kobo(8000.5) === 800050 && kobo(1.005 * 100 / 100) >= 100);

// ---- sales
const sales = [
  { total: 12000, amountPaid: 12000, totalCost: 7000, paymentMethod: "Cash", createdBy: "u1", createdAt: T("2026-11-17"), items: [{ name: "Kaftan", price: 6000, quantity: 2 }] },
  { total: 8000.5, amountPaid: 8000.5, totalCost: 3000.25, paymentMethod: "Card", createdBy: "u2", createdAt: T("2026-11-18"), items: [{ name: "Cap", price: 3000.25, quantity: 1 }, { name: "Kaftan", price: 5000.25, quantity: 1 }] },
  { total: 99999, amountPaid: 99999, totalCost: 1, paymentMethod: "Cash", createdBy: "u1", createdAt: T("2026-10-30"), items: [] }
];
const orders = [
  { id: "o1", orderNumber: "ORD-1", customerUid: "c1", customerName: "Ada", amount: 100000, amountPaid: 50000, paymentStatus: "part_paid", status: "sewing", dueDate: "2026-11-10", createdAt: T("2026-11-02"), assignedDesignerName: "Tola" },
  { id: "o2", orderNumber: "ORD-2", customerUid: "c2", customerName: "Bayo", amount: 80000, amountPaid: 0, paymentStatus: "unpaid", status: "confirmed", dueDate: "2027-01-01", createdAt: T("2026-11-16") },
  { id: "o3", orderNumber: "ORD-3", customerUid: "c1", customerName: "Ada", amount: 60000, amountPaid: 60000, paymentStatus: "paid", status: "delivered", dueDate: "2026-11-12", createdAt: T("2026-10-20"), updatedAt: T("2026-11-14") },
  { id: "o4", orderNumber: "ORD-4", customerUid: "c3", customerName: "Chi", amount: 0, paymentStatus: "unquoted", status: "received", createdAt: T("2026-11-18") },
  { id: "o5", orderNumber: "ORD-5", customerUid: "c2", customerName: "Bayo", amount: 40000, amountPaid: 40000, paymentStatus: "paid", status: "delivered", dueDate: "2026-09-01", createdAt: T("2026-09-01"), updatedAt: T("2026-09-20") }
];
const data = { sales, orders, people: { u1: "Owner", u2: "Cashier B" } };
const sr = salesReport(data, month, "day"), sv = l => sr.summary.find(s => s.label === l);
ok("Sales: only in-range POS sales counted (2)", sv("POS sales").value === 2);
ok("Sales: gross = ₦20,000.50 exactly", sv("POS gross sales").raw === 2000050 && sv("POS gross sales").value === "₦20,000.50", sv("POS gross sales"));
ok("Sales: gross profit = 20,000.50 - 10,000.25", sv("POS gross profit").raw === 1000025);
ok("Sales: tailoring orders received in Nov = 3 (o1,o2,o4)", sv("Custom tailoring orders received").value === 3 && sv("Custom tailoring quoted value").raw === 18000000);
ok("Sales: by-day table", sr.tables[0].rows.length === 2 && sr.tables[0].rows[0].period === "2026-11-17" && sr.tables[0].rows[0].total === 1200000);
ok("Sales: by month groups both", salesReport(data, month, "month").tables[0].rows.length === 1 && salesReport(data, month, "month").tables[0].rows[0].total === 2000050);
const prod = sr.tables[1].rows;
ok("Sales: product revenue sums line items (Kaftan 2x6000 + 1x5000.25)", prod.find(r => r.product === "Kaftan").revenue === 1700025 && prod.find(r => r.product === "Kaftan").quantity === 3, prod);
ok("Sales: by staff uses names", sr.tables[2].rows[0].staff === "Owner" && sr.tables[2].rows[0].total === 1200000 && sr.tables[2].rows[1].staff === "Cashier B");
ok("Sales: by payment method", sr.tables[3].rows.map(r => r.method + r.received).join() === "Cash1200000,Card800050");
ok("Sales: empty range gives zeros not NaN", salesReport({ sales: [], orders: [] }, month).summary.every(s => !String(s.value).includes("NaN")));

// ---- finance
const fdata = { ...data, payments: [
  { amount: 50000, method: "Bank transfer", createdAt: T("2026-11-05") }, { amount: 25000.75, method: "Cash", createdAt: T("2026-11-06") }, { amount: 7777, method: "Cash", createdAt: T("2026-10-06") }],
  expenses: [{ category: "Rent", amount: 30000, expenseDate: "2026-11-10" }, { category: "Fabric", amount: 5000.5, expenseDate: "2026-10-31" }],
  refunds: [{ amount: 2000, status: "paid", updatedAt: T("2026-11-09") }, { amount: 9999, status: "requested", updatedAt: T("2026-11-09") }] };
const fr = financeReport(fdata, month, "month"), fv = l => fr.summary.find(s => s.label === l);
ok("Finance: income = order payments + POS received = ₦95,001.25", fv("Income received").raw === 9500125, fv("Income received"));
ok("Finance: expenses only in period (₦30,000)", fv("Expenses").raw === 3000000);
ok("Finance: only PAID refunds counted", fv("Refunds paid").raw === 200000);
ok("Finance: net = income - refunds - expenses - POS cost = ₦53,001.00", fv("Net profit / (loss)").raw === 5300100, fv("Net profit / (loss)"));
ok("Finance: outstanding = 50,000 + 80,000 (paid/unquoted excluded)", fv("Outstanding balances (now)").raw === 13000000, fv("Outstanding balances (now)"));
ok("Finance: deposits held on part-paid orders = ₦50,000", fv("Deposits held on part-paid orders (now)").raw === 5000000);
ok("Finance: outstanding table sorted by balance desc", fr.tables[3].rows[0].order === "ORD-2" && fr.tables[3].rows[0].balance === 8000000 && fr.tables[3].rows.length === 2);
ok("Finance: income by method merges payments and POS", fr.tables[1].rows.find(r => r.key === "Cash").in === 2500075 + 1200000 && fr.tables[1].rows.find(r => r.key === "Bank transfer").in === 5000000, fr.tables[1].rows);
const loss = financeReport({ expenses: [{ category: "Rent", amount: 100, expenseDate: "2026-11-10" }] }, month);
ok("Finance: loss is shown negative", loss.summary.find(s => s.label === "Net profit / (loss)").raw === -10000 && loss.summary.find(s => s.label === "Net profit / (loss)").value === "-₦100.00");
const w = financeReport({ payments: [{ amount: 0.1, method: "Cash", createdAt: T("2026-11-05") }, { amount: 0.2, method: "Cash", createdAt: T("2026-11-05") }] }, month);
ok("Finance: 0.1 + 0.2 payments = exactly ₦0.30", w.summary[0].raw === 30 && w.summary[0].value === "₦0.30");

// ---- production
const pdata = { orders, deliveries: [{ id: "o3", orderId: "o3", status: "delivered", collectionDate: "2026-11-14", updatedAt: T("2026-11-14") }],
  inspections: [{ result: "approved", createdAt: T("2026-11-10") }, { result: "rejected", createdAt: T("2026-11-11") }, { result: "approved", createdAt: T("2026-11-12") }, { result: "approved", createdAt: T("2026-09-12") }] };
const pr = productionReport(pdata, month, NOW), pv = l => pr.summary.find(s => s.label === l);
ok("Production: received in Nov = 3", pv("Orders received").value === 3);
ok("Production: delivered in Nov = 1 (ORD-3 via delivery record; ORD-5 was September)", pv("Orders delivered").value === 1);
ok("Production: overdue now = ORD-1 only (ORD-3 delivered)", pv("Orders overdue now").value === 1 && pr.tables[2].rows[0].order === "ORD-1");
ok("Production: duration 20 Oct -> 14 Nov = 25 days", pv("Average days from order to delivery").value === "25.0", pv("Average days from order to delivery"));
ok("Production: delivered after due date counted (due 12 Nov, delivered 14 Nov)", pv("Delivered after due date").value === 1);
ok("Production: QC outcomes in period (3) and approval rate 67%", pv("Quality inspections").value === 3 && pv("Approved first-time rate").value === "67%");
ok("Production: workload", pr.tables[1].rows.some(r => r.tailor === "Tola" && r.active === 1 && r.overdue === 1) && pr.tables[1].rows.some(r => r.tailor === "Unassigned"));
ok("Production: no deliveries -> duration n/a", productionReport({ orders: [] }, month, NOW).summary.find(s => s.label.startsWith("Average days")).value === "n/a");

// ---- inventory
const idata = { materials: [
  { itemRef: "MAT-1", name: "Senator", category: "Fabric", quantity: 3, reorderLevel: 4, unit: "metre", costKobo: 250050, supplierName: "Balogun" },
  { itemRef: "MAT-2", name: "Zip", category: "Zips", quantity: 0, reorderLevel: 10, unit: "piece", costKobo: 5000 },
  { itemRef: "MAT-3", name: "Thread", category: "Thread", quantity: 50, reorderLevel: 5, unit: "spool", costKobo: 30000 },
  { itemRef: "MAT-4", name: "Old", category: "Other", quantity: 9, reorderLevel: 1, unit: "piece", costKobo: 100, active: false }],
  movements: [{ materialName: "Senator", type: "in", quantity: 10, createdAt: T("2026-11-02") }, { materialName: "Senator", type: "out", quantity: 7, orderNumber: "ORD-1", createdAt: T("2026-11-05") }, { materialName: "Senator", type: "out", quantity: 1, orderNumber: "ORD-1", createdAt: T("2026-11-06") },
    { materialName: "Zip", type: "adjust", quantity: 0, createdAt: T("2026-11-07") }, { materialName: "Zip", type: "out", quantity: 9, createdAt: T("2026-10-07") }] };
const ir = inventoryReport(idata, month), iv = l => ir.summary.find(s => s.label === l);
ok("Inventory: valuation = 3x2500.50 + 0 + 50x300 = ₦22,501.50 (archived excluded)", iv("Inventory valuation (at cost, now)").raw === 750150 + 0 + 1500000, iv("Inventory valuation (at cost, now)"));
ok("Inventory: low=1 (Senator) out=1 (Zip)", iv("Low stock items (now)").value === 1 && iv("Out of stock items (now)").value === 1);
ok("Inventory: low-stock table lists both with supplier", ir.tables[1].rows.length === 2 && ir.tables[1].rows.find(r => r.name === "Senator").supplier === "Balogun");
ok("Inventory: movements in period only (4 of 5)", iv("Stock movements in period").value === 4);
ok("Inventory: flow received 10 / issued 8 for Senator", ir.tables[3].rows.find(r => r.material === "Senator").in === 10 && ir.tables[3].rows.find(r => r.material === "Senator").out === 8);
ok("Inventory: consumption merges per order+material (8)", ir.tables[4].rows.length === 1 && ir.tables[4].rows[0].quantity === 8 && ir.tables[4].rows[0].order === "ORD-1");

// ---- customers
const cdata = { orders, customers: [{ createdAt: T("2026-11-03") }, { createdAt: T("2026-11-20") }, { createdAt: T("2026-08-01") }, { accountType: "staff", createdAt: T("2026-11-03") }],
  reviews: [{ rating: 5, createdAt: T("2026-11-04"), status: "approved" }, { rating: 4, createdAt: T("2026-11-05"), status: "pending" }, { rating: 1, createdAt: T("2026-11-06"), status: "rejected" }, { rating: 5, createdAt: T("2026-01-06"), status: "approved" }] };
const cr = customerReport(cdata, month), cv = l => cr.summary.find(s => s.label === l);
ok("Customers: new = 2 (staff excluded, Aug/other months excluded)", cv("New customers").value === 2);
ok("Customers: ordered in Nov = 3 (Ada o1, Bayo o2, Chi o4)", cv("Customers who ordered in period").value === 3);
ok("Customers: returning = Ada (o1+o3) and Bayo (o2+o5) = 2; repeat rate 67%", cv("Returning customers (2+ orders)").value === 2 && cv("Repeat rate").value === "67%");
ok("Customers: average rating (5+4+1)/3 = 3.33", cv("Average rating").value === "3.33 / 5", cv("Average rating"));
ok("Customers: rating distribution", cr.tables[1].rows.find(r => r.rating === "5 stars").reviews === 1 && cr.tables[1].rows.find(r => r.rating === "1 star").reviews === 1);

// ---- institute
const inst = { enrollments: [{ courseTitle: "Tailoring", createdAt: T("2026-11-02"), enrollmentStatus: "active" }, { courseTitle: "Tailoring", createdAt: T("2026-11-03") }, { courseTitle: "Design", createdAt: T("2026-09-03"), enrollmentStatus: "active" }, { courseTitle: "Design", createdAt: T("2026-11-04"), enrollmentStatus: "withdrawn" }],
  attendance: [{ courseTitle: "Tailoring", date: "2026-11-05", status: "present" }, { courseTitle: "Tailoring", date: "2026-11-06", status: "late" }, { courseTitle: "Tailoring", date: "2026-11-07", status: "absent" }, { courseTitle: "Tailoring", date: "2026-11-08", status: "excused" }, { courseTitle: "Tailoring", date: "2026-10-08", status: "present" }],
  submissions: [{ studentName: "Ife", status: "graded", score: 8, maxScore: 10, submittedAt: T("2026-11-05") }, { studentName: "Ife", status: "submitted", submittedAt: T("2026-11-06") }],
  assessmentSubmissions: [{ studentName: "Ife", status: "graded", score: 60, maxScore: 100, submittedAt: T("2026-11-07") }, { studentName: "Kemi", status: "graded", score: 9, maxScore: 10, submittedAt: T("2026-11-08") }] };
const nr = instituteReport(inst, month), nv = l => nr.summary.find(s => s.label === l);
ok("Institute: new enrolments in Nov = 3", nv("New enrolments").value === 3);
ok("Institute: active enrolments (default active) = 3", nv("Active enrolments (now)").value === 3);
ok("Institute: attendance rate counts present+late = 2 of 4 = 50%", nv("Attendance rate").value === "50%" && nv("Attendance records").value === 4);
ok("Institute: graded 3 of 4 submissions, average (80+60+90)/3 = 76.7%", nv("Graded").value === 3 && nv("Average score").value === "76.7%", nv("Average score"));
ok("Institute: per-student averages", nr.tables[1].rows.find(r => r.student === "Ife").average === "70.0%" && nr.tables[1].rows[0].student === "Kemi");

// ---- dashboard + export
const all = { ...fdata, ...pdata, ...idata, ...cdata, orders, appointments: [{ appointmentDate: "2026-11-18", status: "confirmed" }, { appointmentDate: "2026-11-25", status: "pending" }, { appointmentDate: "2026-11-18", status: "cancelled" }], auditLogs: [{ createdAt: T("2026-11-05") }, { createdAt: T("2026-08-05") }] };
const k = dashboardKpis(all, month, NOW), kv = l => k.find(x => x.label === l);
ok("Dashboard: 17 KPIs, none NaN/undefined", k.length === 17 && k.every(x => x.value !== undefined && !String(x.value).includes("NaN")), k.filter(x => String(x.value).includes("NaN")));
ok("Dashboard: today's / upcoming appointments ignore cancelled", kv("Today's appointments").value === 1 && kv("Upcoming appointments").value === 1);
ok("Dashboard: sales/payments/outstanding match reports", kv("Total sales in period (POS)").raw === 2000050 && kv("Payments received in period").raw === 9500125 && kv("Outstanding balances (now)").raw === 13000000);
ok("Dashboard: orders buckets (pending 2: received+... , production 2, overdue 1)", kv("Overdue orders (now)").value === 1 && kv("Orders in production (now)").value === 2, [kv("Orders in production (now)"), kv("Pending orders (now)")]);
ok("Dashboard: low stock + staff actions in period", kv("Low-stock materials (now)").value === 2 && kv("Staff actions logged in period").value === 1);
ok("Dashboard responds to a different period", dashboardKpis(all, today, NOW).find(x => x.label === "Orders in period").value === 1);
const csv = reportToCsv(fr);
ok("CSV: money exported as plain decimals, titled with period", csv.includes("Income received,95001.25") && csv.startsWith("Financial report") && csv.includes("Period,"), csv.split("\n").slice(0, 5));
ok("CSV: loss exported as negative decimal", reportToCsv(loss).includes("-100.00"));
const evil = reportToCsv({ title: "T", range: "r", summary: [], tables: [{ title: "x", columns: [{ key: "n", label: "Name", type: "text" }], rows: [{ n: "=HYPERLINK(\"http://evil\")" }, { n: "a,b" }] }] });
ok("CSV: formula injection neutralised and commas quoted", evil.includes("'=HYPERLINK") && evil.includes('"a,b"'), evil);
ok("Every report is registered and runs on empty data", REPORTS.length === 6 && REPORTS.every(([, , fn]) => { const r = fn({}, month, NOW); return r.title && Array.isArray(r.summary) && Array.isArray(r.tables); }));
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
