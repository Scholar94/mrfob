export const POS_METHODS = ["Cash", "Bank transfer", "POS", "Card", "Other"];
const kobo = naira => Math.round(Number(naira || 0) * 100);
export const money = (k, symbol = "₦") => symbol + (Number(k || 0) / 100).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const millis = t => (t?.toMillis ? t.toMillis() : (t instanceof Date ? t.getTime() : 0));
const localDay = ms => { const d = new Date(ms); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

// Pure figures for one shift: sales and POS returns/refunds made by the cashier since the shift opened.
export function shiftFigures({ openedAtMs, openingCashKobo, cashierUid }, sales, closedAtMs = Date.now(), returns = []) {
  const mine = (sales || []).filter(s => s.createdBy === cashierUid && millis(s.createdAt) >= openedAtMs && millis(s.createdAt) <= closedAtMs);
  const myReturns = (returns || []).filter(r => r.cashierUid === cashierUid && millis(r.createdAt) >= openedAtMs && millis(r.createdAt) <= closedAtMs);
  const methodTotals = Object.fromEntries(POS_METHODS.map(m => [m, 0]));
  let gross = 0;
  mine.forEach(s => { gross += kobo(s.total); const m = POS_METHODS.includes(s.paymentMethod) ? s.paymentMethod : "Other"; methodTotals[m] += kobo(s.amountPaid); });
  let cashReturnsKobo = 0;
  let otherReturnsKobo = 0;
  myReturns.forEach(r => {
    const amt = kobo(r.refundAmount);
    if ((r.refundMethod || "Cash") === "Cash") cashReturnsKobo += amt;
    else otherReturnsKobo += amt;
  });
  const totalReturnsKobo = cashReturnsKobo + otherReturnsKobo;
  const cashSalesKobo = methodTotals.Cash;
  const otherSalesKobo = Object.entries(methodTotals).filter(([m]) => m !== "Cash").reduce((n, [, v]) => n + v, 0);
  const netCashSalesKobo = cashSalesKobo - cashReturnsKobo;
  return {
    salesCount: mine.length,
    returnsCount: myReturns.length,
    grossSalesKobo: gross,
    cashSalesKobo,
    otherSalesKobo,
    cashReturnsKobo,
    otherReturnsKobo,
    totalReturnsKobo,
    netCashSalesKobo,
    methodTotals,
    expectedCashKobo: openingCashKobo + netCashSalesKobo
  };
}

export function zReport(shifts, day) {
  const closed = (shifts || []).filter(s => s.status === "closed" && localDay(millis(s.closedAt)) === day);
  const sum = key => closed.reduce((n, s) => n + Number(s[key] || 0), 0);
  const methodTotals = Object.fromEntries(POS_METHODS.map(m => [m, closed.reduce((n, s) => n + Number(s.methodTotals?.[m] || 0), 0)]));
  const grossSalesKobo = sum("grossSalesKobo");
  const totalReturnsKobo = sum("totalReturnsKobo");
  return {
    reportNumber: "Z-" + day.replaceAll("-", ""),
    day,
    shiftCount: closed.length,
    salesCount: sum("salesCount"),
    returnsCount: sum("returnsCount"),
    grossSalesKobo,
    totalReturnsKobo,
    cashReturnsKobo: sum("cashReturnsKobo"),
    netSalesKobo: Math.max(0, grossSalesKobo - totalReturnsKobo),
    methodTotals,
    openingCashKobo: sum("openingCashKobo"),
    expectedCashKobo: sum("expectedCashKobo"),
    actualCashKobo: sum("actualCashKobo"),
    varianceKobo: sum("varianceKobo"),
    shifts: closed
  };
}
