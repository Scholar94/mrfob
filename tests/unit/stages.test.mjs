// Drift guard: the app's stage list, QC gate and production buckets must match firestore.rules exactly.
import fs from "fs";
import { PRODUCTION_STAGES, QC_GATED_STATUSES, PRODUCTION_BUCKETS } from "../../src/orderStages.js";
let pass = 0, fail = 0; const ok = (n, c, d = "") => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " -> " + JSON.stringify(d))); };
const rules = fs.readFileSync(new URL("../../firestore.rules", import.meta.url), "utf8");
const listOf = text => [...text.matchAll(/'([a-z_]+)'/g)].map(m => m[1]);
const keys = PRODUCTION_STAGES.map(([k]) => k);
const toStatus = rules.match(/toStatus in \[([^\]]*)\]/);
ok("Rules enumerate progress-update statuses", !!toStatus);
const ruleKeys = listOf(toStatus[1]);
ok("Rules' toStatus list equals the app's stage keys (as a set)", ruleKeys.length === keys.length && keys.every(k => ruleKeys.includes(k)), { missingInRules: keys.filter(k => !ruleKeys.includes(k)), extraInRules: ruleKeys.filter(k => !keys.includes(k)) });
const gated = [...rules.matchAll(/status in \[((?:'[a-z_]+',?\s*)+)\]/g)].map(m => listOf(m[1])).filter(l => l.includes("delivered") && l.includes("final_approval"));
ok("Rules contain the QC gate in both update and create clauses", gated.length >= 2, gated.length);
ok("Every QC gate list in rules equals QC_GATED_STATUSES", gated.every(l => l.length === QC_GATED_STATUSES.length && QC_GATED_STATUSES.every(k => l.includes(k))), gated);
ok("All gated statuses are real stages", QC_GATED_STATUSES.every(k => keys.includes(k)));
ok("Stage keys are unique", new Set(keys).size === keys.length);
const idx = k => keys.indexOf(k);
ok("Workflow order: fitting -> adjustments -> inspection -> final approval -> production completed -> ready -> delivered",
  ["ready_for_fitting", "alterations", "quality_control", "final_approval", "completed", "ready_for_collection", "dispatched", "delivered"].every((k, i, a) => i === 0 || idx(a[i - 1]) < idx(k)));
ok("No gated status precedes quality inspection", QC_GATED_STATUSES.every(k => idx(k) > idx("quality_control")));
const bucketed = PRODUCTION_BUCKETS.flatMap(([, , s]) => s);
ok("Every stage is in exactly one production bucket", bucketed.length === keys.length && new Set(bucketed).size === keys.length && keys.every(k => bucketed.includes(k)), { bucketed });
ok("Spec has 'Final approval' stage with a label", PRODUCTION_STAGES.some(([k, l]) => k === "final_approval" && /final approval/i.test(l)));
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
