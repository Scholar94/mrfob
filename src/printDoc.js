import { withBase } from "./baseUrl.js";
import { stageLabel } from "./orderStages.js";

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function money(amount, symbol = "₦") {
  return symbol + Number(amount || 0).toLocaleString("en-NG");
}

export function printHtmlDocument(title, htmlBody) {
  if (typeof document === "undefined") return false;
  const fullHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 32px; font-family: Georgia, "Times New Roman", serif; color: #1f1b18; background: #fff; }
    .doc-shell { max-width: 780px; margin: 0 auto; border: 1px solid #d9d0c3; padding: 28px; }
    .doc-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 20px; border-bottom: 2px solid #c98a35; padding-bottom: 16px; margin-bottom: 20px; }
    .doc-brand { display: flex; align-items: center; gap: 14px; }
    .doc-brand img { width: 58px; height: 58px; object-fit: contain; border-radius: 6px; border: 1px solid #e6ded3; padding: 4px; background: #fff; }
    .doc-brand h1 { margin: 0; font-size: 18px; letter-spacing: 0.04em; color: #161412; }
    .doc-brand p { margin: 3px 0 0; font-family: Arial, sans-serif; font-size: 11px; color: #6b635a; line-height: 1.5; }
    .doc-badge { text-align: right; font-family: Arial, sans-serif; }
    .doc-badge strong { display: block; font-size: 16px; letter-spacing: 0.08em; color: #b57322; text-transform: uppercase; }
    .doc-badge span { display: block; font-size: 11px; color: #665e56; margin-top: 4px; }
    .meta-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 24px; margin-bottom: 18px; font-family: Arial, sans-serif; font-size: 12px; }
    .meta-box { background: #fbf8f3; border: 1px solid #ebe3d6; padding: 10px 12px; border-radius: 4px; }
    .meta-box strong { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #7a7066; margin-bottom: 4px; }
    table { width: 100%; border-collapse: collapse; margin: 14px 0; font-family: Arial, sans-serif; font-size: 12px; }
    th, td { border-bottom: 1px solid #e7dfd4; padding: 8px 6px; text-align: left; vertical-align: top; }
    th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #6b635a; background: #f8f4ed; }
    td.num, th.num { text-align: right; white-space: nowrap; }
    .totals { width: 290px; margin-left: auto; font-family: Arial, sans-serif; font-size: 12px; border-top: 2px solid #231e19; padding-top: 8px; }
    .totals div { display: flex; justify-content: space-between; padding: 3px 0; }
    .totals .grand { font-weight: 700; font-size: 14px; border-top: 1px solid #d9d0c3; margin-top: 6px; padding-top: 6px; color: #161412; }
    .notes-box { margin-top: 16px; padding: 12px; border: 1px dashed #d3c6b5; background: #fdfbf7; font-family: Arial, sans-serif; font-size: 12px; line-height: 1.5; }
    .doc-footer { margin-top: 24px; padding-top: 12px; border-top: 1px solid #e7dfd4; font-family: Arial, sans-serif; font-size: 11px; color: #6e665e; display: flex; justify-content: space-between; gap: 12px; }
    @media print { body { padding: 0; } .doc-shell { border: none; } }
  </style>
</head>
<body>${htmlBody}</body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1000);
  };

  try {
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) throw new Error("Print frame unavailable");
    doc.open();
    doc.write(fullHtml);
    doc.close();
    const triggerPrint = () => {
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } finally {
        cleanup();
      }
    };
    window.setTimeout(triggerPrint, 250);
    return true;
  } catch {
    cleanup();
    return false;
  }
}

function headerBlock(docType, docNumber, dateLabel, companyProfile = {}) {
  const logoSrc = new URL(withBase("/mr-fop-website-logo.webp"), window.location.origin).href;
  const name = companyProfile.companyName || "MR FOP FASHIONS COMPANY NIGERIA LIMITED";
  const address = companyProfile.address || "Bonojo Road, Eka Junction, via Blooms Pharmacy Store, Ijebu Ode, Ogun State, Nigeria";
  const phone = companyProfile.phone || "+234 805 547 2913";
  const email = companyProfile.email || "mrfopvi@gmail.com";
  return `<header class="doc-header">
    <div class="doc-brand">
      <img src="${escapeHtml(logoSrc)}" alt="MR FOP FASHIONS" />
      <div>
        <h1>${escapeHtml(name)}</h1>
        <p>${escapeHtml(address)}<br/>Tel: ${escapeHtml(phone)} · Email: ${escapeHtml(email)} · RC 1089546</p>
      </div>
    </div>
    <div class="doc-badge">
      <strong>${escapeHtml(docType)}</strong>
      <span>Ref: ${escapeHtml(docNumber)}</span>
      <span>Date: ${escapeHtml(dateLabel)}</span>
    </div>
  </header>`;
}

export function printQuotationDocument(order, { currencySymbol = "₦", taxLabel = "VAT", companyProfile = {} } = {}) {
  const quote = order.quote || {};
  const rawItems = Array.isArray(quote.items) && quote.items.length
    ? quote.items
    : (Array.isArray(order.quotationItems) && order.quotationItems.length ? order.quotationItems.filter(x => Number(x.amount || 0) > 0) : []);
  const lines = rawItems.length
    ? rawItems
    : [
        { label: "Fabric & materials", amount: Number(quote.fabricCost || 0) },
        { label: "Tailoring / making charge", amount: Number(quote.tailoringCost || 0) },
        { label: "Special styling / embroidery", amount: Number(quote.stylingCost || 0) },
        { label: "Delivery fee", amount: Number(quote.deliveryFee || 0) }
      ].filter(x => x.amount > 0);
  const subtotal = lines.reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const discount = Number(quote.discount ?? order.quoteDiscount ?? 0);
  const tax = Number(quote.taxAmount ?? order.quoteTaxAmount ?? 0);
  const total = Number(quote.total || order.quotedAmount || order.amount || Math.max(0, subtotal - discount + tax));
  const finalLines = lines.length ? lines : [{ label: order.garmentType || order.item || "Bespoke order", amount: total }];
  const depositRequired = Number(quote.depositRequired ?? order.depositRequired ?? 0);
  const paymentDeadline = quote.paymentDeadline || order.paymentDeadline || "";
  const termsNote = quote.termsNote || order.termsNote || "";
  const notes = quote.notes || order.quotationNote || "";
  const sentRaw = quote.sentAt || order.quotationSentAt;
  const dateText = sentRaw?.toDate ? sentRaw.toDate().toLocaleDateString("en-NG") : (sentRaw instanceof Date ? sentRaw.toLocaleDateString("en-NG") : new Date().toLocaleDateString("en-NG"));

  const body = `<section class="doc-shell">
    ${headerBlock("QUOTATION", order.orderNumber || order.id, dateText, companyProfile)}
    <div class="meta-grid">
      <div class="meta-box">
        <strong>Prepared for</strong>
        <div>${escapeHtml(order.customerName || "Customer")}</div>
        <div>${escapeHtml(order.customerEmail || "")}</div>
        <div>${escapeHtml(order.customerPhone || "")}</div>
      </div>
      <div class="meta-box">
        <strong>Order Summary</strong>
        <div>Garment: ${escapeHtml(order.garmentType || order.item || "Bespoke order")}</div>
        <div>Status: ${escapeHtml(quote.status || order.quotationStatus || order.status || "Quoted")}</div>
        ${paymentDeadline ? `<div>Payment deadline: ${escapeHtml(paymentDeadline)}</div>` : ""}
      </div>
    </div>
    <table>
      <thead><tr><th>Description</th><th class="num">Amount (${escapeHtml(currencySymbol)})</th></tr></thead>
      <tbody>
        ${finalLines.map(item => `<tr><td>${escapeHtml(item.label || item.name || "Item")}</td><td class="num">${escapeHtml(money(item.amount, currencySymbol))}</td></tr>`).join("")}
      </tbody>
    </table>
    <div class="totals">
      <div><span>Subtotal</span><span>${escapeHtml(money(subtotal || total, currencySymbol))}</span></div>
      ${discount > 0 ? `<div><span>Approved discount</span><span>− ${escapeHtml(money(discount, currencySymbol))}</span></div>` : ""}
      ${tax > 0 ? `<div><span>${escapeHtml(taxLabel)}</span><span>${escapeHtml(money(tax, currencySymbol))}</span></div>` : ""}
      <div class="grand"><span>Total Quotation</span><span>${escapeHtml(money(total, currencySymbol))}</span></div>
      ${depositRequired > 0 ? `<div><span>Minimum Deposit Required</span><span>${escapeHtml(money(depositRequired, currencySymbol))}</span></div>` : ""}
    </div>
    ${(notes || termsNote) ? `<div class="notes-box"><strong>Notes & Terms:</strong><br/>${escapeHtml(notes)}${termsNote ? `<br/>${escapeHtml(termsNote)}` : ""}</div>` : ""}
    <footer class="doc-footer">
      <span>Prepared by ${escapeHtml(companyProfile.companyName || "MR FOP FASHIONS COMPANY NIGERIA LIMITED")}</span>
      <span>Valid subject to fabric & schedule confirmation</span>
    </footer>
  </section>`;

  return printHtmlDocument(`Quotation - ${order.orderNumber || order.id}`, body);
}

export function printOrderInvoiceDocument(order, payments = [], refunds = [], { currencySymbol = "₦", taxLabel = "VAT", companyProfile = {} } = {}) {
  const quote = order.quote || {};
  const ledgerPaid = payments
    .filter(p => p.orderId === order.id && (!p.status || p.status === "verified"))
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const paid = typeof order.amountPaid === "number" ? order.amountPaid : ledgerPaid;
  const refunded = refunds
    .filter(r => r.orderId === order.id && r.status === "paid")
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const discount = Number(quote.discount ?? order.quoteDiscount ?? 0);
  const tax = Number(quote.taxAmount ?? order.quoteTaxAmount ?? 0);
  const total = Number(order.quotedAmount || quote.total || order.amount || 0);
  const balance = Math.max(0, total - Math.max(0, paid - refunded));
  const rawLines = Array.isArray(quote.items) && quote.items.length
    ? quote.items
    : (Array.isArray(order.quotationItems) && order.quotationItems.length ? order.quotationItems.filter(x => Number(x.amount || 0) > 0) : []);
  const lines = rawLines.length
    ? rawLines
    : [{ label: order.garmentType || order.item || "Bespoke / Retail Order", amount: total }];
  const invoiceDate = new Date().toLocaleDateString("en-NG");
  const noteText = order.notes || order.quotationNote || order.termsNote || "";

  const body = `<section class="doc-shell">
    ${headerBlock("OFFICIAL INVOICE", `INV-${order.orderNumber || order.id}`, invoiceDate, companyProfile)}
    <div class="meta-grid">
      <div class="meta-box">
        <strong>Billed To</strong>
        <div>${escapeHtml(order.customerName || "Customer")}</div>
        <div>${escapeHtml(order.customerEmail || "")}</div>
        <div>${escapeHtml(order.customerPhone || "")}</div>
        ${order.deliveryAddress ? `<div>${escapeHtml(order.deliveryAddress)}</div>` : ""}
      </div>
      <div class="meta-box">
        <strong>Order Details</strong>
        <div>Order ref: ${escapeHtml(order.orderNumber || order.id)}</div>
        <div>Stage: ${escapeHtml(stageLabel(order.stage || order.status || "received"))}</div>
        <div>Payment status: ${escapeHtml(String(order.paymentStatus || (balance === 0 && total > 0 ? "Paid in full" : "Pending / Partial")).replaceAll("_", " "))}</div>
        ${order.dueDate ? `<div>Target date: ${escapeHtml(order.dueDate)}</div>` : ""}
      </div>
    </div>
    <table>
      <thead><tr><th>Item / Service</th><th class="num">Amount (${escapeHtml(currencySymbol)})</th></tr></thead>
      <tbody>
        ${lines.map(item => `<tr><td>${escapeHtml(item.label || item.name || "Item")}</td><td class="num">${escapeHtml(money(item.amount, currencySymbol))}</td></tr>`).join("")}
      </tbody>
    </table>
    <div class="totals">
      ${discount > 0 ? `<div><span>Discount</span><span>− ${escapeHtml(money(discount, currencySymbol))}</span></div>` : ""}
      ${tax > 0 ? `<div><span>${escapeHtml(taxLabel)}</span><span>${escapeHtml(money(tax, currencySymbol))}</span></div>` : ""}
      <div><span>Quoted Total</span><span>${escapeHtml(money(total, currencySymbol))}</span></div>
      <div><span>Verified Paid</span><span>${escapeHtml(money(paid, currencySymbol))}</span></div>
      ${refunded > 0 ? `<div><span>Refunded</span><span>− ${escapeHtml(money(refunded, currencySymbol))}</span></div>` : ""}
      <div class="grand"><span>Balance Due</span><span>${escapeHtml(money(balance, currencySymbol))}</span></div>
    </div>
    ${noteText ? `<div class="notes-box"><strong>Order Notes & Terms:</strong><br/>${escapeHtml(noteText)}</div>` : ""}
    <footer class="doc-footer">
      <span>Thank you for choosing MR FOP FASHIONS</span>
      <span>Official payment receipts require verified funds</span>
    </footer>
  </section>`;

  return printHtmlDocument(`Invoice - ${order.orderNumber || order.id}`, body);
}

export function printPosReceiptDocument(sale, { currencySymbol = "₦", taxLabel = "VAT", companyProfile = {} } = {}) {
  const s = sale || {};
  const dateText = s.createdAt?.toDate ? s.createdAt.toDate().toLocaleString("en-NG") : new Date().toLocaleString("en-NG");
  const items = Array.isArray(s.items) ? s.items : [];
  const subtotal = Number(s.subtotal ?? s.total ?? 0);
  const discountAmount = Number(s.discountAmount || 0);
  const taxAmount = Number(s.taxAmount || 0);
  const total = Number(s.total || 0);
  const amountPaid = Number(s.amountPaid || 0);
  const balance = Number(s.balance ?? Math.max(0, total - amountPaid));

  const body = `<section class="doc-shell">
    ${headerBlock("SALES RECEIPT", s.receiptNumber || s.id || "POS", dateText, companyProfile)}
    <div class="meta-grid">
      <div class="meta-box">
        <strong>Customer</strong>
        <div>${escapeHtml(s.customerName || "Walk-in customer")}</div>
      </div>
      <div class="meta-box">
        <strong>Payment Details</strong>
        <div>Method: ${escapeHtml(s.paymentMethod || "Cash")}</div>
        <div>Status: ${escapeHtml(String(s.paymentStatus || "unpaid").replaceAll("_", " ").toUpperCase())}</div>
      </div>
    </div>
    <table>
      <thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Unit (${escapeHtml(currencySymbol)})</th><th class="num">Total (${escapeHtml(currencySymbol)})</th></tr></thead>
      <tbody>
        ${items.map(item => `<tr><td>${escapeHtml(item.name || "Item")}${item.sku ? `<br/><small>SKU: ${escapeHtml(item.sku)}</small>` : ""}</td><td class="num">${escapeHtml(String(item.quantity || 1))}</td><td class="num">${escapeHtml(money(item.unitPrice || 0, currencySymbol))}</td><td class="num">${escapeHtml(money(item.lineTotal ?? Number(item.quantity || 1) * Number(item.unitPrice || 0), currencySymbol))}</td></tr>`).join("")}
      </tbody>
    </table>
    <div class="totals">
      <div><span>Subtotal</span><span>${escapeHtml(money(subtotal, currencySymbol))}</span></div>
      ${discountAmount > 0 ? `<div><span>Discount${s.discountPercent ? ` (${escapeHtml(String(s.discountPercent))}%)` : ""}</span><span>− ${escapeHtml(money(discountAmount, currencySymbol))}</span></div>` : ""}
      ${taxAmount > 0 ? `<div><span>${escapeHtml(taxLabel)}${s.taxRatePercent ? ` (${escapeHtml(String(s.taxRatePercent))}%)` : ""}</span><span>${escapeHtml(money(taxAmount, currencySymbol))}</span></div>` : ""}
      <div class="grand"><span>Total</span><span>${escapeHtml(money(total, currencySymbol))}</span></div>
      <div><span>Amount Paid</span><span>${escapeHtml(money(amountPaid, currencySymbol))}</span></div>
      <div><span>Balance</span><span>${escapeHtml(money(balance, currencySymbol))}</span></div>
    </div>
    <footer class="doc-footer">
      <span>Thank you for shopping at MR FOP FASHIONS</span>
      <span>Please keep this receipt for returns or exchanges</span>
    </footer>
  </section>`;

  return printHtmlDocument(`Receipt - ${s.receiptNumber || s.id || "POS"}`, body);
}

export function printMeasurementSheetDocument(measurement, { customerName = "", fieldKeys = [], revisions = [], companyProfile = {} } = {}) {
  const m = measurement || {};
  const standardRows = fieldKeys
    .filter(k => m[k] !== null && m[k] !== undefined && m[k] !== "")
    .map(k => ({
      label: k.replace(/([A-Z])/g, " $1").replace(/^./, c => c.toUpperCase()),
      value: `${m[k]} cm`
    }));
  const customEntries = m.customFields && typeof m.customFields === "object"
    ? Object.entries(m.customFields).filter(([, val]) => val !== null && val !== undefined && String(val).trim() !== "")
      .map(([k, val]) => ({ label: k, value: `${val}` }))
    : [];
  const allRows = [...standardRows, ...customEntries];
  const createdText = m.createdAt?.toDate ? m.createdAt.toDate().toLocaleDateString("en-NG") : new Date().toLocaleDateString("en-NG");

  const body = `<section class="doc-shell">
    ${headerBlock("MEASUREMENT SHEET", m.id || "PROFILE", createdText, companyProfile)}
    <div class="meta-grid">
      <div class="meta-box">
        <strong>Customer</strong>
        <div>${escapeHtml(customerName || m.customerName || m.customerEmail || "Customer")}</div>
        ${m.customerEmail ? `<div>${escapeHtml(m.customerEmail)}</div>` : ""}
      </div>
      <div class="meta-box">
        <strong>Profile Details</strong>
        <div>Garment profile: ${escapeHtml(m.label || m.garmentType || "Standard")}</div>
        <div>Taken by: ${escapeHtml(m.takenByRole || m.enteredBy || "Recorded in portal")}</div>
        <div>Revisions recorded: ${escapeHtml(String(Number(m.revision || 0)))}</div>
      </div>
    </div>
    <table>
      <thead><tr><th>Measurement Point</th><th class="num">Value</th></tr></thead>
      <tbody>
        ${allRows.length
          ? allRows.map(r => `<tr><td>${escapeHtml(r.label)}</td><td class="num">${escapeHtml(r.value)}</td></tr>`).join("")
          : `<tr><td colspan="2">No numeric measurement values recorded.</td></tr>`}
      </tbody>
    </table>
    ${m.notes ? `<div class="notes-box"><strong>Fit & Style Notes:</strong><br/>${escapeHtml(m.notes)}</div>` : ""}
    ${revisions.length ? `<div class="notes-box"><strong>Revision History (${revisions.length}):</strong><br/>${revisions.map(rev => `Rev ${escapeHtml(rev.revision)} (${escapeHtml(rev.changedByName || "")}): ${escapeHtml(rev.reason || "Updated")}`).join("<br/>")}</div>` : ""}
    <footer class="doc-footer">
      <span>MR FOP FASHIONS · Tailoring Atelier Copy</span>
      <span>Verify measurements before final cutting</span>
    </footer>
  </section>`;

  return printHtmlDocument(`Measurement Sheet - ${customerName || m.label || m.id || "Customer"}`, body);
}
