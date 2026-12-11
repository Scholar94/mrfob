// Single source of truth for the order workflow (master prompt section 6).
// firestore.rules enumerates the same keys; tests/unit/stages.test.mjs fails if the two ever drift apart.
//
// Mapping to the 17 stages in the prompt:
//  1 submitted / 2 received            -> received
//  3 design consultation               -> designer_review
//  4 measurement confirmation          -> awaiting_measurements, measurements_completed
//  5 quotation prepared / 6 approval   -> awaiting_quotation_approval
//  7 deposit / payment confirmation    -> awaiting_deposit, confirmed
//  8 fabric preparation, 9 cutting, 10 sewing -> fabric_preparation, cutting, sewing (+ finishing)
//  11 fitting, 12 adjustments          -> ready_for_fitting, alterations
//  13 quality inspection, 14 final approval -> quality_control, final_approval
//  15 ready for collection / dispatch  -> completed ("Production completed"), ready_for_collection, dispatched
//  16 delivered                        -> delivered
//  17 completed                        -> a delivered order is closed; "completed" here marks production completion.
export const PRODUCTION_STAGES = [
  ["received", "Order received"],
  ["designer_review", "Design consultation"],
  ["awaiting_measurements", "Awaiting measurements"],
  ["measurements_completed", "Measurements confirmed"],
  ["awaiting_quotation_approval", "Quotation prepared / awaiting customer approval"],
  ["awaiting_deposit", "Awaiting deposit / payment confirmation"],
  ["confirmed", "Order confirmed"],
  ["fabric_preparation", "Fabric preparation"],
  ["cutting", "Cutting"],
  ["sewing", "Sewing"],
  ["finishing", "Finishing"],
  ["ready_for_fitting", "Fitting"],
  ["alterations", "Adjustments"],
  ["quality_control", "Quality inspection"],
  ["final_approval", "Final approval"],
  ["completed", "Production completed"],
  ["ready_for_collection", "Ready for collection"],
  ["dispatched", "Dispatched"],
  ["delivered", "Delivered"]
];

// Statuses that may only be reached after an approved quality inspection (also enforced in firestore.rules).
export const QC_GATED_STATUSES = ["final_approval", "completed", "ready_for_collection", "dispatched", "delivered"];

// Production dashboard buckets (section 11). Every stage belongs to exactly one bucket.
export const PRODUCTION_BUCKETS = [
  ["pending", "Pre-production (quotation / deposit)", ["received", "designer_review", "awaiting_measurements", "measurements_completed", "awaiting_quotation_approval", "awaiting_deposit"]],
  ["awaiting", "Awaiting production", ["confirmed", "fabric_preparation"]],
  ["producing", "Currently in production", ["cutting", "sewing", "finishing"]],
  ["fitting", "Awaiting fitting / adjustments", ["ready_for_fitting", "alterations"]],
  ["inspection", "Awaiting inspection / final approval", ["quality_control", "final_approval"]],
  ["ready", "Ready for delivery", ["completed", "ready_for_collection", "dispatched"]],
  ["done", "Delivered", ["delivered"]]
];
export const stageLabel = key => PRODUCTION_STAGES.find(([k]) => k === key)?.[1] || String(key || "Order received").replaceAll("_", " ");

// Owner-configurable display names (section 33). Keys never change; only the label shown to staff and customers does.
const BASE_LABELS = Object.fromEntries(PRODUCTION_STAGES.map(([k, l]) => [k, l]));
export function applyStageLabels(overrides = {}) {
  PRODUCTION_STAGES.forEach(entry => { const t = overrides && typeof overrides[entry[0]] === "string" ? overrides[entry[0]].trim() : ""; entry[1] = t ? t.slice(0, 60) : BASE_LABELS[entry[0]]; });
}
