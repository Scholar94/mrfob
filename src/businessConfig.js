// Business configuration (master prompt section 33): values the owner can change without a code release.
// Stored in publicSettings/businessConfig (publicly readable, Super Admin writable). Every setting here has a consumer in the app.
import { PRODUCTION_STAGES } from "./orderStages.js";

export const DEFAULT_CONFIG = Object.freeze({
  appointmentTypes: ["Fashion consultation", "Measurement session", "Design discussion", "Fitting", "Final collection", "Corporate enquiry"],
  expenseCategories: ["Operations", "Rent", "Utilities", "Transport", "Marketing", "Staff wages", "Materials and supplies", "Maintenance", "Taxes and fees", "Other"],
  productCategories: ["Custom clothing", "Ready-to-wear", "Fabrics", "Accessories", "Footwear", "Other"],
  stageLabels: {},
  termsText: "",
  privacyText: ""
});
export const LIMITS = { appointmentTypes: [1, 12], expenseCategories: [1, 20], productCategories: [1, 30], itemLength: 40, stageLabelLength: 60, policyLength: 12000 };

const cleanList = v => (Array.isArray(v) ? v.map(x => String(x ?? "").trim()).filter(Boolean) : []);
export const parseLines = text => { const seen = new Set(); return String(text || "").split(/\r?\n/).map(s => s.trim()).filter(s => s && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase())); };

/** Turns whatever is stored (or nothing) into a complete, safe config. Missing/invalid parts fall back to defaults. */
export function normalizeConfig(raw) {
  const r = raw && typeof raw === "object" ? raw : {};
  const pick = (key) => { const list = cleanList(r[key]); return list.length >= LIMITS[key][0] ? list : [...DEFAULT_CONFIG[key]]; };
  const stageKeys = new Set(PRODUCTION_STAGES.map(([k]) => k));
  const stageLabels = {};
  if (r.stageLabels && typeof r.stageLabels === "object") Object.entries(r.stageLabels).forEach(([k, v]) => { const t = String(v ?? "").trim(); if (stageKeys.has(k) && t) stageLabels[k] = t.slice(0, LIMITS.stageLabelLength); });
  return { appointmentTypes: pick("appointmentTypes"), expenseCategories: pick("expenseCategories"), productCategories: pick("productCategories"), stageLabels, termsText: String(r.termsText || ""), privacyText: String(r.privacyText || "") };
}

export function validateConfig(c) {
  for (const [key, label] of [["appointmentTypes", "Appointment types"], ["expenseCategories", "Expense categories"], ["productCategories", "Product categories"]]) {
    const list = c[key], [min, max] = LIMITS[key];
    if (list.length < min) return `${label}: add at least ${min}.`;
    if (list.length > max) return `${label}: no more than ${max} allowed.`;
    if (list.some(x => x.length < 2 || x.length > LIMITS.itemLength)) return `${label}: each entry must be 2–${LIMITS.itemLength} characters.`;
    if (new Set(list.map(x => x.toLowerCase())).size !== list.length) return `${label}: entries must be unique.`;
    if (list.some(x => /[<>]/.test(x))) return `${label}: remove the characters < and >.`;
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
