// Business configuration (master prompt sections 4C, 6, 7, 10, 14, 18, 21, 33): values the owner can change without a code release.
// Stored in publicSettings/businessConfig (publicly readable, Super Admin writable). Every setting here has a consumer in the app.
import { PRODUCTION_STAGES } from "./orderStages.js";

export const DEFAULT_SERVICE_OFFERINGS = Object.freeze([
  { id: "bespoke-tailoring", title: "Bespoke tailoring", description: "Made-to-measure garments shaped around your exact measurements, style preferences, and occasion.", ctaLabel: "Explore bespoke", target: "#collections" },
  { id: "custom-production", title: "Custom clothing production", description: "Individual custom pieces guided from consultation through pattern drafting, cutting, sewing, and finishing.", ctaLabel: "How to order", target: "#how-to-order" },
  { id: "ready-to-wear", title: "Ready-to-wear fashion", description: "Signature MR FOP FASHIONS garments available for direct browsing, sizing selection, or minor tailoring fit.", ctaLabel: "Browse catalogue", target: "/catalogue" },
  { id: "corporate-institutional", title: "Corporate & institutional outfits", description: "Coordinated uniforms, corporate suits, school uniforms, and bulk tailoring for teams and organisations.", ctaLabel: "Industrial enquiry", target: "#industrial" },
  { id: "traditional-contemporary", title: "Traditional & contemporary outfits", description: "Agbada, Senator wears, native attire, traditional caps, and modern Nigerian heritage silhouettes.", ctaLabel: "View traditional", target: "#collection-traditional" },
  { id: "fashion-consultation", title: "Fashion consultation", description: "Personal style, silhouette, colour, and fabric guidance with our experienced creative team.", ctaLabel: "Style finder", target: "#style-recommendations" },
  { id: "alterations-adjustments", title: "Clothing alterations & adjustments", description: "Careful resizing, restyling, hemming, and fit refinements to make garments feel brand new.", ctaLabel: "Book fitting", target: "#contact" },
  { id: "fashion-training", title: "Fashion training & vocational development", description: "Online and onsite practical fashion education at the MR FOP Fashion Institute.", ctaLabel: "Visit Institute", target: "#institute" }
]);

export const DEFAULT_STAFF_ROLE_META = Object.freeze({
  manager: { label: "Manager", permissionsNote: "Operations, orders, CRM, POS, staff & delivery oversight" },
  sales: { label: "Sales Rep", permissionsNote: "Enquiries, quotations, orders, POS & customer follow-ups" },
  designer: { label: "Fashion Designer / Tailor", permissionsNote: "Design specs, measurements & production task execution" },
  finance: { label: "Finance / Accountant", permissionsNote: "Payment verification, invoices, POS, expenses & refunds" },
  institute: { label: "Institute Staff", permissionsNote: "Admissions, intakes, classes, learners & certificates" },
  instructor: { label: "Instructor", permissionsNote: "Assigned courses, lessons, attendance & grading" }
});

export const DEFAULT_CONFIG = Object.freeze({
  appointmentTypes: ["Fashion consultation", "Measurement session", "Design discussion", "Fitting", "Final collection", "Corporate enquiry"],
  expenseCategories: ["Operations", "Rent", "Utilities", "Transport", "Marketing", "Staff wages", "Materials and supplies", "Maintenance", "Taxes and fees", "Other"],
  productCategories: ["Custom clothing", "Ready-to-wear", "Fabrics", "Accessories", "Footwear", "Other"],
  clothingCategories: ["Men's Fashion", "Women's Fashion", "Bridal & Occasion", "Traditional Nigerian Attire", "Corporate & Institutional Wear", "Casual Wear", "Ready-to-Wear"],
  paymentMethods: ["Cash", "Bank transfer", "POS", "Card", "Other"],
  customMeasurementFields: [],
  serviceOfferings: DEFAULT_SERVICE_OFFERINGS,
  posDiscountLimits: { superAdmin: 100, manager: 25, sales: 15, finance: 15 },
  staffRoleMeta: DEFAULT_STAFF_ROLE_META,
  notificationPreferences: {
    orderUpdates: true,
    appointmentReminders: true,
    paymentUpdates: true,
    instituteUpdates: true,
    crmFollowUps: true,
    defaultSenderName: "MR FOP FASHIONS"
  },
  businessRules: {
    currencyCode: "NGN",
    currencySymbol: "₦",
    taxLabel: "VAT",
    taxRatePercent: 0,
    defaultDepositPercent: 50,
    appointmentCancelNoticeHours: 24,
    lowStockThreshold: 5
  },
  stageLabels: {},
  termsText: "",
  privacyText: ""
});

export const LIMITS = {
  appointmentTypes: [1, 12],
  expenseCategories: [1, 20],
  productCategories: [1, 30],
  clothingCategories: [1, 20],
  paymentMethods: [1, 10],
  customMeasurementFields: [0, 12],
  serviceOfferings: [1, 12],
  itemLength: 40,
  stageLabelLength: 60,
  policyLength: 12000
};

const cleanList = v => (Array.isArray(v) ? v.map(x => String(x ?? "").trim()).filter(Boolean) : []);
export const parseLines = text => { const seen = new Set(); return String(text || "").split(/\r?\n/).map(s => s.trim()).filter(s => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase())); };

function normalizeServices(rawList) {
  if (!Array.isArray(rawList) || !rawList.length) return DEFAULT_SERVICE_OFFERINGS.map(item => ({ ...item }));
  const cleaned = rawList
    .map((item, idx) => {
      if (!item || typeof item !== "object") return null;
      const title = String(item.title || "").trim().slice(0, 60);
      const description = String(item.description || "").trim().slice(0, 260);
      if (!title || !description) return null;
      return {
        id: String(item.id || `service-${idx + 1}`).trim().slice(0, 40),
        title,
        description,
        ctaLabel: String(item.ctaLabel || "Learn more").trim().slice(0, 32) || "Learn more",
        target: String(item.target || "#contact").trim().slice(0, 120) || "#contact"
      };
    })
    .filter(Boolean)
    .slice(0, LIMITS.serviceOfferings[1]);
  return cleaned.length ? cleaned : DEFAULT_SERVICE_OFFERINGS.map(item => ({ ...item }));
}

function normalizePosDiscountLimits(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const clampPct = (v, fallback) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, Math.min(100, Math.round(n)));
  };
  return {
    superAdmin: clampPct(src.superAdmin, DEFAULT_CONFIG.posDiscountLimits.superAdmin),
    manager: clampPct(src.manager, DEFAULT_CONFIG.posDiscountLimits.manager),
    sales: clampPct(src.sales, DEFAULT_CONFIG.posDiscountLimits.sales),
    finance: clampPct(src.finance, DEFAULT_CONFIG.posDiscountLimits.finance)
  };
}

function normalizeStaffRoleMeta(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const out = {};
  Object.entries(DEFAULT_STAFF_ROLE_META).forEach(([role, defaults]) => {
    const entry = src[role] && typeof src[role] === "object" ? src[role] : {};
    out[role] = {
      label: String(entry.label || defaults.label).trim().slice(0, 40) || defaults.label,
      permissionsNote: String(entry.permissionsNote || defaults.permissionsNote).trim().slice(0, 140) || defaults.permissionsNote
    };
  });
  return out;
}

function normalizeNotifications(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  return {
    orderUpdates: src.orderUpdates !== false,
    appointmentReminders: src.appointmentReminders !== false,
    paymentUpdates: src.paymentUpdates !== false,
    instituteUpdates: src.instituteUpdates !== false,
    crmFollowUps: src.crmFollowUps !== false,
    defaultSenderName: String(src.defaultSenderName || DEFAULT_CONFIG.notificationPreferences.defaultSenderName).trim().slice(0, 50) || DEFAULT_CONFIG.notificationPreferences.defaultSenderName
  };
}

function normalizeBusinessRules(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const taxRatePercent = Number.isFinite(Number(src.taxRatePercent)) ? Math.max(0, Math.min(50, Number(src.taxRatePercent))) : 0;
  const defaultDepositPercent = Number.isFinite(Number(src.defaultDepositPercent)) ? Math.max(0, Math.min(100, Math.round(Number(src.defaultDepositPercent)))) : 50;
  const appointmentCancelNoticeHours = Number.isFinite(Number(src.appointmentCancelNoticeHours)) ? Math.max(0, Math.min(336, Math.round(Number(src.appointmentCancelNoticeHours)))) : 24;
  const lowStockThreshold = Number.isFinite(Number(src.lowStockThreshold)) ? Math.max(0, Math.min(1000, Math.round(Number(src.lowStockThreshold)))) : 5;
  return {
    currencyCode: String(src.currencyCode || "NGN").trim().toUpperCase().slice(0, 6) || "NGN",
    currencySymbol: String(src.currencySymbol || "₦").trim().slice(0, 4) || "₦",
    taxLabel: String(src.taxLabel || "VAT").trim().slice(0, 20) || "VAT",
    taxRatePercent,
    defaultDepositPercent,
    appointmentCancelNoticeHours,
    lowStockThreshold
  };
}

/** Turns whatever is stored (or nothing) into a complete, safe config. Missing/invalid parts fall back to defaults. */
export function normalizeConfig(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const pick = (key) => {
    const list = cleanList(r[key]);
    const min = LIMITS[key] ? LIMITS[key][0] : 1;
    if (key === "customMeasurementFields") return list.slice(0, LIMITS.customMeasurementFields[1]);
    return list.length >= min ? list : [...DEFAULT_CONFIG[key]];
  };
  const stageKeys = new Set(PRODUCTION_STAGES.map(([k]) => k));
  const stageLabels = {};
  if (r.stageLabels && typeof r.stageLabels === "object") Object.entries(r.stageLabels).forEach(([k, v]) => { const t = String(v ?? "").trim(); if (stageKeys.has(k) && t) stageLabels[k] = t.slice(0, LIMITS.stageLabelLength); });
  return {
    appointmentTypes: pick("appointmentTypes"),
    expenseCategories: pick("expenseCategories"),
    productCategories: pick("productCategories"),
    clothingCategories: pick("clothingCategories"),
    paymentMethods: pick("paymentMethods"),
    customMeasurementFields: pick("customMeasurementFields"),
    serviceOfferings: normalizeServices(r.serviceOfferings),
    posDiscountLimits: normalizePosDiscountLimits(r.posDiscountLimits),
    staffRoleMeta: normalizeStaffRoleMeta(r.staffRoleMeta),
    notificationPreferences: normalizeNotifications(r.notificationPreferences),
    businessRules: normalizeBusinessRules(r.businessRules),
    stageLabels,
    termsText: String(r.termsText || ""),
    privacyText: String(r.privacyText || "")
  };
}

export function validateConfig(c) {
  const requiredListChecks = [
    ["appointmentTypes", "Appointment types", true],
    ["expenseCategories", "Expense categories", true],
    ["productCategories", "Product categories", true],
    ["clothingCategories", "Clothing categories", false],
    ["paymentMethods", "Payment methods", false],
    ["customMeasurementFields", "Custom measurement fields", false]
  ];
  for (const [key, label, required] of requiredListChecks) {
    if (!required && c[key] === undefined) continue;
    const list = c[key] || [];
    const [min, max] = LIMITS[key];
    if (list.length < min) return `${label}: add at least ${min}.`;
    if (list.length > max) return `${label}: no more than ${max} allowed.`;
    if (list.some(x => x.length < 2 || x.length > LIMITS.itemLength)) return `${label}: each entry must be 2–${LIMITS.itemLength} characters.`;
    if (new Set(list.map(x => x.toLowerCase())).size !== list.length) return `${label}: entries must be unique.`;
    if (list.some(x => /[<>]/.test(x))) return `${label}: remove the characters < and >.`;
  }
  if (c.serviceOfferings !== undefined) {
    if (!Array.isArray(c.serviceOfferings) || c.serviceOfferings.length < LIMITS.serviceOfferings[0] || c.serviceOfferings.length > LIMITS.serviceOfferings[1]) {
      return `Services: keep between ${LIMITS.serviceOfferings[0]} and ${LIMITS.serviceOfferings[1]} entries.`;
    }
    for (const item of c.serviceOfferings) {
      if (!item || !String(item.title || "").trim() || !String(item.description || "").trim()) return "Services: each service requires both a title and description.";
      if (/[<>]/.test(String(item.title) + String(item.description))) return "Services: remove the characters < and >.";
    }
  }
  if (c.posDiscountLimits !== undefined) {
    for (const role of ["superAdmin", "manager", "sales", "finance"]) {
      const val = Number(c.posDiscountLimits?.[role]);
      if (!Number.isFinite(val) || val < 0 || val > 100) return `POS discount limit for ${role} must be between 0% and 100%.`;
    }
  }
  if (c.businessRules !== undefined) {
    const br = c.businessRules || {};
    if (!String(br.currencySymbol || "").trim()) return "Currency symbol is required.";
    if (Number(br.taxRatePercent) < 0 || Number(br.taxRatePercent) > 50) return "Tax rate must be between 0% and 50%.";
    if (Number(br.defaultDepositPercent) < 0 || Number(br.defaultDepositPercent) > 100) return "Default deposit percentage must be between 0% and 100%.";
  }
  const stageKeys = new Set(PRODUCTION_STAGES.map(([k]) => k));
  for (const [k, v] of Object.entries(c.stageLabels || {})) { if (!stageKeys.has(k)) return "Unknown order stage: " + k; if (v.length > LIMITS.stageLabelLength) return `Stage names are limited to ${LIMITS.stageLabelLength} characters.`; if (/[<>]/.test(v)) return "Stage names cannot contain < or >."; }
  if (c.termsText.length > LIMITS.policyLength || c.privacyText.length > LIMITS.policyLength) return `Policy texts are limited to ${LIMITS.policyLength} characters.`;
  return "";
}

/** Only labels that differ from the built-in ones are stored. */
export function diffStageLabels(edited) {
  const out = {}; PRODUCTION_STAGES.forEach(([k, base]) => { const t = String(edited[k] ?? "").trim(); if (t && t !== base) out[k] = t; }); return out;
}

/** Splits free policy text into paragraphs / headings for rendering (a line starting with "# " is a heading). */
export function policyBlocks(text) {
  return String(text || "").split(/\n{2,}/).map(b => b.trim()).filter(Boolean).map(b => (b.startsWith("# ") ? { type: "h", text: b.slice(2).trim() } : { type: "p", text: b }));
}

