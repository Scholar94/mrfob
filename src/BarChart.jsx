import React from "react";

const COLOURS = ["#f26a21", "#171413", "#a55727", "#8a8582"];
const fmt = (v, type) => (type === "money" ? "₦" + (v / 100).toLocaleString("en-NG", { maximumFractionDigits: 0 }) : v.toLocaleString("en-NG"));
const nice = max => { if (max <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(max))), f = max / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };

/** Dependency-free, responsive SVG bar chart. The table beside it carries the exact figures, so the chart is a visual aid only. */
export default function BarChart({ title, rows, chart }) {
  const data = rows.slice(-24);                       // most recent 24 buckets keep labels legible
  if (!data.length) return null;
  const series = chart.series, W = 640, H = 220, L = 58, R = 8, T = 14, B = 46;
  const top = nice(Math.max(...data.flatMap(r => series.map(s => Number(r[s.key]) || 0))));
  const slot = (W - L - R) / data.length, bar = Math.max(3, Math.min(28, (slot - 6) / series.length));
  const y = v => T + (H - T - B) * (1 - v / top);
  const ticks = [0, 0.5, 1].map(f => top * f);
  const desc = data.map(r => `${r[chart.x]}: ` + series.map(s => `${s.name} ${fmt(Number(r[s.key]) || 0, s.type)}`).join(", ")).join("; ");
  return <figure className="bar-chart" data-testid="bar-chart">
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="chart-t chart-d" preserveAspectRatio="xMidYMid meet">
      <title id="chart-t">{title}</title><desc id="chart-d">{desc}</desc>
      {ticks.map(t => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#d0ccc8" strokeWidth="1" /><text x={L - 6} y={y(t) + 4} textAnchor="end" fontSize="10" fill="#5a5551">{fmt(t, series[0].type)}</text></g>)}
      {data.map((r, i) => <g key={i}>
        {series.map((s, j) => { const v = Number(r[s.key]) || 0, x = L + i * slot + (slot - bar * series.length) / 2 + j * bar; return <rect key={s.key} data-testid="bar" x={x} y={y(v)} width={bar - 1} height={Math.max(0, H - B - y(v))} fill={COLOURS[j % COLOURS.length]}><title>{`${r[chart.x]} — ${s.name}: ${fmt(v, s.type)}`}</title></rect>; })}
        {(data.length <= 12 || i % Math.ceil(data.length / 12) === 0) && <text x={L + i * slot + slot / 2} y={H - B + 14} textAnchor="end" fontSize="10" fill="#5a5551" transform={`rotate(-30 ${L + i * slot + slot / 2} ${H - B + 14})`}>{String(r[chart.x]).slice(0, 16)}</text>}
      </g>)}
    </svg>
    {series.length > 1 && <figcaption>{series.map((s, j) => <span key={s.key}><i style={{ background: COLOURS[j % COLOURS.length] }} />{s.name}</span>)}</figcaption>}
  </figure>;
}
