import React, { useEffect, useMemo, useState } from "react";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { db } from "./firebase.js";
import BarChart from "./BarChart.jsx";
import { PRESETS, REPORTS, dashboardKpis, naira, presetRange, reportToCsv } from "./reports.js";
import useBusinessConfig from "./useBusinessConfig.js";

// name -> [collection, orderBy field, cap]. Capped, newest-first reads keep Firestore usage predictable on the free tier.
export const DATASETS = {
  orders: ["orders", "createdAt", 1000], sales: ["sales", "createdAt", 1000], expenses: ["expenses", "createdAt", 1000], payments: ["payments", "createdAt", 1000],
  refunds: ["refunds", "createdAt", 500], reviews: ["reviews", "createdAt", 500], customers: ["users", "createdAt", 1000], appointments: ["appointments", "createdAt", 800],
  materials: ["materials", "name", 500], movements: ["materialMovements", "createdAt", 1000], inspections: ["qualityInspections", "createdAt", 500], deliveries: ["deliveries", "updatedAt", 500],
  productionTasks: ["productionTasks", "updatedAt", 800],
  enrollments: ["instituteEnrollments", "createdAt", 1000], attendance: ["instituteAttendance", "date", 1500], submissions: ["instituteSubmissions", "createdAt", 800],
  assessmentSubmissions: ["instituteAssessmentSubmissions", "createdAt", 800], auditLogs: ["auditLogs", "createdAt", 500]
};
const escapeHtml = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]));
export const formatCell = (v, type, symbol = "₦") => (type === "money" ? symbol + naira(v) : type === "number" ? Number(v).toLocaleString("en-NG") : v ?? "");

export function reportToHtml(report) {
  const tables = report.tables.map(t => `<h3>${escapeHtml(t.title)}</h3><table><thead><tr>${t.columns.map(c => `<th>${escapeHtml(c.label)}</th>`).join("")}</tr></thead><tbody>${t.rows.map(r => `<tr>${t.columns.map(c => `<td>${escapeHtml(formatCell(r[c.key], c.type))}</td>`).join("")}</tr>`).join("") || `<tr><td colspan="${t.columns.length}">No data for this period.</td></tr>`}</tbody></table>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(report.title)}</title><style>body{font-family:Arial,sans-serif;margin:24px;color:#111}h1{margin:0}h2{margin:4px 0 14px;color:#555;font-size:14px;font-weight:400}h3{margin:18px 0 6px;font-size:14px;border-bottom:2px solid #f26a21;padding-bottom:3px}table{border-collapse:collapse;width:100%;font-size:12px}th,td{border:1px solid #ccc;padding:5px 7px;text-align:left}th{background:#eee}.cards{display:flex;flex-wrap:wrap;gap:8px}.cards div{border:1px solid #ccc;padding:8px 10px;min-width:150px}.cards b{display:block;font-size:16px}</style></head><body><h1>MR FOP FASHIONS — ${escapeHtml(report.title)}</h1><h2>${escapeHtml(report.range)}</h2><div class="cards">${report.summary.map(s => `<div>${escapeHtml(s.label)}<b>${escapeHtml(s.value)}</b></div>`).join("")}</div>${tables}${report.notes.map(n => `<p><small>${escapeHtml(n)}</small></p>`).join("")}</body></html>`;
}

function download(name, text, type) {
  const href = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a"); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(href), 1000);
}
function printHtml(html) {
  const frame = document.createElement("iframe"); frame.setAttribute("aria-hidden", "true"); frame.setAttribute("data-testid", "report-print-frame");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0"; document.body.appendChild(frame); frame.srcdoc = html;
  frame.onload = () => { try { frame.contentWindow.focus(); frame.contentWindow.print(); } finally { setTimeout(() => frame.remove(), 4000); } };
}

export default function BusinessReports({ user }) {
  const businessConfig = useBusinessConfig();
  const sym = businessConfig?.businessRules?.currencySymbol || "₦";
  const [data, setData] = useState(null);
  const [status, setStatus] = useState({ denied: [], truncated: [], failed: [] });
  const [loading, setLoading] = useState(false);
  const [loadedAt, setLoadedAt] = useState(null);
  const [preset, setPreset] = useState("month");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [tab, setTab] = useState("dashboard");
  const range = useMemo(() => presetRange(preset, Date.now(), customFrom, customTo), [preset, customFrom, customTo]);

  async function load() {
    if (!db || !user?.uid) { setLoading(false); return; }
    setLoading(true);
    const out = {}, denied = [], truncated = [], failed = [];
    await Promise.all(Object.entries(DATASETS).map(async ([key, [name, field, cap]]) => {
      try {
        const snap = await getDocs(query(collection(db, name), orderBy(field, field === "name" ? "asc" : "desc"), limit(cap)));
        out[key] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        if (snap.docs.length >= cap) truncated.push(`${key} (latest ${cap})`);
      } catch (err) { out[key] = []; (/permission|insufficient/i.test(err.code + " " + err.message) ? denied : failed).push(key); }
    }));
    out.people = { [user.uid]: user.displayName || user.email || "You" };
    setData(out); setStatus({ denied, truncated, failed }); setLoadedAt(new Date()); setLoading(false);
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, []);

  const report = useMemo(() => {
    if (!data || range.error || tab === "dashboard") return null;
    const entry = REPORTS.find(([id]) => id === tab); return entry ? entry[2](data, range) : null;
  }, [data, range, tab]);
  const kpis = useMemo(() => (data && !range.error ? dashboardKpis(data, range) : []), [data, range]);
  const stamp = new Date().toISOString().slice(0, 10);

  return <section className="business-reports customer-management" aria-labelledby="rep-title" data-testid="business-reports">
    <div className="customer-management-heading"><div><h3 id="rep-title">Business Dashboard &amp; Reports</h3><p>Live figures from your Firestore records for the chosen period. Money is calculated in whole kobo.</p></div>
      <button type="button" onClick={load} disabled={loading}>{loading ? "Loading…" : "Refresh data"}</button></div>
    <div className="report-period" role="group" aria-label="Reporting period">
      {PRESETS.map(([id, label]) => <button type="button" key={id} className={preset === id ? "active" : ""} aria-pressed={preset === id} onClick={() => setPreset(id)}>{label}</button>)}
      {preset === "custom" && <span className="report-custom"><label>From<input type="date" value={customFrom} onChange={e => setCustomFrom(e.target.value)} /></label><label>To<input type="date" value={customTo} onChange={e => setCustomTo(e.target.value)} /></label></span>}
    </div>
    <p className="portal-hint" data-testid="report-range">Period: <strong>{range.label}</strong>{loadedAt && <> · data loaded {loadedAt.toLocaleTimeString("en-NG")}</>}</p>
    {range.error && <p className="portal-error" role="alert">{range.error}</p>}
    {status.denied.length > 0 && <p className="portal-hint" data-testid="report-denied">Not available for your role (excluded from totals): {status.denied.join(", ")}.</p>}
    {status.failed.length > 0 && <p className="portal-error" role="alert">Could not load: {status.failed.join(", ")}. Totals that depend on them are incomplete.</p>}
    {status.truncated.length > 0 && <p className="portal-hint" data-testid="report-truncated">Large data sets were limited to the most recent records: {status.truncated.join(", ")}. Older records are not included.</p>}
    <div className="report-tabs" role="tablist" aria-label="Report">
      {[["dashboard", "Dashboard"], ...REPORTS.map(([id, label]) => [id, label])].map(([id, label]) => <button type="button" role="tab" key={id} aria-selected={tab === id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}>{label}</button>)}
    </div>
    {!data ? <p className="staff-empty">Loading data…</p> : range.error ? null : tab === "dashboard" ? <div className="finance-report-grid" data-testid="kpi-grid">{kpis.map(k => <article key={k.label}><span>{k.label}</span><strong>{k.value}</strong></article>)}</div>
      : report && <div data-testid="report-view">
        <div className="finance-expense-heading"><h4>{report.title}</h4><div><button type="button" onClick={() => download(`mrfop-${tab}-report-${stamp}.csv`, reportToCsv(report), "text/csv;charset=utf-8")}>Export CSV</button> <button type="button" onClick={() => printHtml(reportToHtml(report))}>Print / Save as PDF</button></div></div>
        <div className="finance-report-grid">{report.summary.map(s => <article key={s.label}><span>{s.label}</span><strong>{s.value}</strong></article>)}</div>
        {report.tables.map(t => <div className="report-table-wrap" key={t.title}><h5>{t.title}</h5>{t.chart && <BarChart title={t.title} rows={t.rows} chart={t.chart} />}<div className="report-scroll"><table className="workload-table"><thead><tr>{t.columns.map(c => <th key={c.key}>{c.label}</th>)}</tr></thead>
          <tbody>{t.rows.length ? t.rows.map((r, i) => <tr key={i}>{t.columns.map(c => <td key={c.key}>{formatCell(r[c.key], c.type, sym)}</td>)}</tr>) : <tr><td colSpan={t.columns.length}>No data for this period.</td></tr>}</tbody></table></div></div>)}
        {report.notes.map(n => <p className="portal-hint" key={n}>{n}</p>)}</div>}
  </section>;
}
