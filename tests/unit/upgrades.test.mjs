import assert from "node:assert/strict";
import { DEFAULT_CONFIG, normalizeConfig, validateConfig } from "../../src/businessConfig.js";
import { addItemToCart, updateCartItemQty, removeCartItem, cartSummary, cartToWhatsAppMessage } from "../../src/shoppingCart.js";
import { shiftFigures, zReport } from "../../src/posShiftLogic.js";
import { buildCustomerDirectory, CRM_SEGMENTS } from "../../src/crmLogic.js";
import { productionReport, presetRange } from "../../src/reports.js";
import { getBasePath, withBase } from "../../src/baseUrl.js";
import * as printDoc from "../../src/printDoc.js";

let pass = 0, fail = 0;
const ok = (name, cond, detail = "") => {
  cond ? pass++ : fail++;
  console.log((cond ? "PASS " : "FAIL ") + name + (cond ? "" : " -> " + JSON.stringify(detail)));
};

// 1. Expanded businessConfig normalization & validation
const cfg = normalizeConfig({
  clothingCategories: ["Bridal", "Senator"],
  paymentMethods: ["Cash", "POS"],
  customMeasurementFields: ["Agbada length", "Cap circumference"],
  posDiscountLimits: { superAdmin: 100, manager: 30, sales: 15, finance: 10 },
  businessRules: { currencyCode: "NGN", currencySymbol: "₦", taxLabel: "VAT", taxRatePercent: 7.5, defaultDepositPercent: 60, appointmentCancelNoticeHours: 48, lowStockThreshold: 8 }
});
ok("Config normalizes expanded arrays and rules", cfg.clothingCategories.join() === "Bridal,Senator" && cfg.paymentMethods.join() === "Cash,POS" && cfg.customMeasurementFields.length === 2 && cfg.businessRules.taxRatePercent === 7.5 && cfg.businessRules.lowStockThreshold === 8, cfg);
ok("Config defaults stay immutable and valid", validateConfig(normalizeConfig(null)) === "");
ok("Config rejects oversized discount limit or invalid tax", validateConfig({ ...DEFAULT_CONFIG, posDiscountLimits: { ...DEFAULT_CONFIG.posDiscountLimits, sales: 150 } }).includes("0") && validateConfig({ ...DEFAULT_CONFIG, businessRules: { ...DEFAULT_CONFIG.businessRules, taxRatePercent: 80 } }).includes("Tax rate"));

// 2. Shopping cart pure helpers
let cart = [];
cart = addItemToCart(cart, { id: "p1", name: "Royal Senator", category: "Traditional", price: 65000 }, { size: "L", colour: "Navy", quantity: 2 });
cart = addItemToCart(cart, { id: "p1", name: "Royal Senator", category: "Traditional", price: 65000 }, { size: "L", colour: "Navy", quantity: 1 });
cart = addItemToCart(cart, { id: "p1", name: "Royal Senator", category: "Traditional", price: 65000 }, { size: "XL", colour: "Black", quantity: 1 });
cart = addItemToCart(cart, { id: "p2", name: "Bespoke Bridal", category: "Bridal", price: 0 }, { quantity: 1 });
ok("Cart merges matching variants and separates different size/colour", cart.length === 3 && cart[0].quantity === 3 && cart[1].quantity === 1, cart);
cart = updateCartItemQty(cart, cart[1].key, 4);
ok("Cart quantity updates accurately", cart[1].quantity === 4);
const sum1 = cartSummary(cart);
ok("Cart summary calculates Naira total and flags price-on-request items", sum1.totalCount === 8 && sum1.subtotalNaira === 455000 && sum1.hasUnpriced === true, sum1);
const wa = cartToWhatsAppMessage(cart, "₦");
ok("Cart WhatsApp message lists items and estimated total", wa.includes("Royal Senator") && wa.includes("455,000"));
cart = removeCartItem(cart, cart[1].key);
ok("Cart remove deletes selected line", cart.length === 2);

// 3. POS shift returns & Z-report deduction
const t0 = new Date("2026-12-10T09:00:00Z");
const tSale = new Date("2026-12-10T11:00:00Z");
const tReturn = new Date("2026-12-10T13:00:00Z");
const tClose = new Date("2026-12-10T18:00:00Z");
const shiftFig = shiftFigures(
  { openedAtMs: t0.getTime(), openingCashKobo: 1000000, cashierUid: "sales-1" },
  [
    { createdBy: "sales-1", createdAt: tSale, total: 50000, amountPaid: 50000, paymentMethod: "Cash" },
    { createdBy: "sales-1", createdAt: tSale, total: 30000, amountPaid: 30000, paymentMethod: "POS" }
  ],
  tClose.getTime(),
  [
    { cashierUid: "sales-1", createdAt: tReturn, refundAmount: 15000, refundMethod: "Cash" },
    { cashierUid: "other-cashier", createdAt: tReturn, refundAmount: 99999, refundMethod: "Cash" }
  ]
);
ok("Shift figures deduct only cashier's own cash returns from expected cash", shiftFig.salesCount === 2 && shiftFig.returnsCount === 1 && shiftFig.cashSalesKobo === 5000000 && shiftFig.cashReturnsKobo === 1500000 && shiftFig.expectedCashKobo === 4500000, shiftFig);
const z = zReport([{
  status: "closed", closedAt: tClose, salesCount: shiftFig.salesCount, returnsCount: shiftFig.returnsCount,
  grossSalesKobo: shiftFig.grossSalesKobo, totalReturnsKobo: shiftFig.totalReturnsKobo, cashReturnsKobo: shiftFig.cashReturnsKobo,
  methodTotals: shiftFig.methodTotals, openingCashKobo: 1000000, expectedCashKobo: shiftFig.expectedCashKobo,
  actualCashKobo: 4500000, varianceKobo: 0
}], `${tClose.getFullYear()}-${String(tClose.getMonth() + 1).padStart(2, "0")}-${String(tClose.getDate()).padStart(2, "0")}`);
ok("Z-report computes net sales after returns", z.grossSalesKobo === 8000000 && z.totalReturnsKobo === 1500000 && z.netSalesKobo === 6500000, z);

// 4. Production report includes 5th task-history table with ProductionTasks schema
const nowMs = new Date("2026-12-10T12:00:00").getTime();
const prRange = presetRange("month", nowMs);
const pr = productionReport({
  orders: [],
  productionTasks: [{ orderNumber: "MFF-102", step: "Cutting", assigneeName: "Tailor B", status: "in_progress", dueDate: "2026-12-15", createdAt: new Date("2026-12-09T12:00:00") }]
}, prRange, nowMs);
ok("Production report includes task history table with step and assignee", pr.tables.length === 5 && pr.tables[4].rows.length === 1 && pr.tables[4].rows[0].step === "Cutting" && pr.tables[4].rows[0].tailor === "Tailor B", pr.tables[4]);

// 5. CRM customer segmentation & open follow-up linking
const dir = buildCustomerDirectory(
  [
    { uid: "c1", displayName: "Ada", accountType: "customer" },
    { uid: "c2", displayName: "Bola", accountType: "customer" },
    { uid: "c3", displayName: "Chidi", accountType: "customer", crmSegment: "VIP", crmPreferences: "Linen" },
    { uid: "s1", displayName: "Staff User", accountType: "staff" }
  ],
  [
    { customerUid: "c2", amountPaid: 600000 },
    { customerUid: "c1", amountPaid: 20000 },
    { customerUid: "c1", amountPaid: 30000 }
  ],
  [],
  [
    { customerUid: "c3", status: "scheduled", dueDate: "2026-12-20" },
    { customerUid: "c3", status: "completed", dueDate: "2026-12-01" }
  ]
);
ok("CRM excludes non-customers, assigns auto/override segments, counts open follow-ups",
  CRM_SEGMENTS.includes("VIP")
  && dir.length === 3
  && dir.find(x => x.uid === "c1").segment === "Repeat Customer"
  && dir.find(x => x.uid === "c2").segment === "High Value"
  && dir.find(x => x.uid === "c3").segment === "VIP"
  && dir.find(x => x.uid === "c3").openFollowUps.length === 1,
  dir
);

// 6. Base URL & printDoc API exports
ok("Base path helper resolves root safely", typeof getBasePath() === "string" && withBase("contact").startsWith("/"));
ok("printDoc exports all 5 print helpers",
  typeof printDoc.printQuotationDocument === "function"
  && typeof printDoc.printOrderInvoiceDocument === "function"
  && typeof printDoc.printPosReceiptDocument === "function"
  && typeof printDoc.printMeasurementSheetDocument === "function"
  && typeof printDoc.printHtmlDocument === "function"
);

assert.equal(fail, 0, `${fail} assertion(s) failed`);
console.log(`\n${pass}/${pass + fail} passed`);
