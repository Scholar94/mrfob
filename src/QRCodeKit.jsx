import React, { useMemo, useRef } from "react";
import { makeQr, qrToSvg, qrToCanvas } from "./qrcode.js";

export const OFFICIAL_QR_TARGETS = [
  { id: "whatsapp", label: "WhatsApp enquiries", url: "https://wa.me/2348055472913", caption: "Scan to chat with MR FOP FASHIONS on WhatsApp" },
  { id: "website", label: "Official website", url: "https://scholar94.github.io/mrfob/", caption: "Scan to visit the MR FOP FASHIONS website" }
];

function downloadBlob(filename, blob) {
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href; link.download = filename;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[ch]));
}

function printSheet(targets) {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const cards = targets.map(t => `<section class="qr"><div class="code">${qrToSvg(makeQr(t.url), { scale: 6 })}</div><h2>${escapeHtml(t.label)}</h2><p>${escapeHtml(t.caption)}</p><small>${escapeHtml(t.url)}</small></section>`).join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>MR FOP FASHIONS QR codes</title><style>
    body{font-family:Arial,sans-serif;margin:24px;color:#111}h1{margin:0 0 4px;font-size:22px}header p{margin:0 0 18px;color:#555}
    .grid{display:flex;gap:28px;flex-wrap:wrap}.qr{border:2px solid #111;border-top:6px solid #f26a21;padding:16px;width:260px;text-align:center;break-inside:avoid}
    .code svg{width:220px;height:220px}h2{font-size:16px;margin:8px 0 4px}p{margin:0 0 6px;font-size:13px}small{word-break:break-all;color:#555;font-size:11px}
  </style></head><body><header><h1>MR FOP FASHIONS</h1><p>Official QR codes for flyers, receipts, business cards and packaging.</p></header><div class="grid">${cards}</div></body></html>`;
  frame.srcdoc = html;
  frame.onload = () => {
    try { frame.contentWindow.focus(); frame.contentWindow.print(); } finally { setTimeout(() => frame.remove(), 2000); }
  };
}

export default function QRCodeKit() {
  const canvasRef = useRef(null);
  const codes = useMemo(() => OFFICIAL_QR_TARGETS.map(target => {
    const qr = makeQr(target.url);
    return { ...target, qr, svg: qrToSvg(qr, { scale: 6 }) };
  }), []);

  function saveSvg(code) {
    downloadBlob(`mrfop-qr-${code.id}.svg`, new Blob([qrToSvg(code.qr, { scale: 10 })], { type: "image/svg+xml" }));
  }
  function savePng(code) {
    const canvas = canvasRef.current || document.createElement("canvas");
    qrToCanvas(code.qr, canvas, { scale: 12 });
    canvas.toBlob(blob => { if (blob) downloadBlob(`mrfop-qr-${code.id}.png`, blob); }, "image/png");
  }

  return <section className="qr-kit customer-management" aria-labelledby="qr-kit-title" data-testid="qr-kit">
    <div className="customer-management-heading"><div><h3 id="qr-kit-title">Official QR codes</h3><p>Print-ready codes for flyers, receipts, business cards, packaging and marketing material.</p></div>
      <button type="button" onClick={() => printSheet(codes)}>Print QR sheet</button></div>
    <div className="qr-kit-grid">
      {codes.map(code => <article className="qr-kit-card" key={code.id} data-testid={`qr-${code.id}`}>
        <div className="qr-kit-image" role="img" aria-label={`${code.label} QR code pointing to ${code.url}`} dangerouslySetInnerHTML={{ __html: code.svg }} />
        <h4>{code.label}</h4>
        <p>{code.caption}</p>
        <code className="qr-kit-url">{code.url}</code>
        <div className="qr-kit-actions">
          <button type="button" onClick={() => saveSvg(code)}>Download SVG</button>
          <button type="button" onClick={() => savePng(code)}>Download PNG</button>
        </div>
      </article>)}
    </div>
    <canvas ref={canvasRef} hidden />
    <p className="portal-hint">These codes are generated in your browser from the official addresses, use plain black on white for reliable scanning, and need no paid service. Test a printed copy with a phone camera before large print runs.</p>
  </section>;
}
