#!/usr/bin/env node
// Generates docs/ROLES-AND-PERMISSIONS.md and docs/FIRESTORE-STRUCTURE.md directly from firestore.rules,
// so the documentation cannot drift from what the database actually enforces. Run: node scripts/generate-rules-docs.mjs
import fs from "fs";
const rules = fs.readFileSync(new URL("../firestore.rules", import.meta.url), "utf8").replace(/\/\/[^\n]*/g, "");

// ---- split into match blocks (top-level collection blocks and nested ones) -------------------------------------------
function blockEnd(text, openIdx) { let d = 0; for (let i = openIdx; i < text.length; i++) { if (text[i] === "{") d++; else if (text[i] === "}") { d--; if (d === 0) return i; } } return text.length; }
const blocks = [];
const re = /match\s+\/([A-Za-z0-9_]+)\/\{([A-Za-z0-9_]+)\}\s*\{/g;
let m;
while ((m = re.exec(rules))) {
  const open = rules.indexOf("{", m.index + m[0].length - 1), end = blockEnd(rules, open);
  blocks.push({ name: m[1], body: rules.slice(open + 1, end), start: m.index, nested: false });
}
// mark nested blocks (inside another block) so they can be reported as sub-collections
blocks.forEach(b => { b.nested = blocks.some(o => o !== b && o.start < b.start && b.start < o.start + o.body.length + 20); });

const ROLE_LABEL = { superAdmin: "Super Admin", manager: "Manager", sales: "Sales", tailor: "Tailor", finance: "Finance Officer", institute: "Institute Admin", instructor: "Instructor" };
function who(cond) {
  const out = new Set();
  if (/isSuperAdmin\(\)/.test(cond)) out.add("Super Admin");
  if (/isStockManager\(\)/.test(cond)) { out.add("Super Admin"); out.add("Manager"); }
  if (/isFinanceOfficer\(\)/.test(cond)) out.add("Finance Officer");
  if (/isInstituteStaff\(\)|isInstituteAdmin\(\)/.test(cond)) out.add("Institute Admin");
  for (const mm of cond.matchAll(/hasStaffRole\(\[([^\]]*)\]\)/g)) mm[1].split(",").map(x => x.trim().replace(/'/g, "")).filter(Boolean).forEach(r => out.add(ROLE_LABEL[r] || r));
  if (/(Uid|uid|userId)\s*==\s*request\.auth\.uid|request\.auth\.uid\s*==\s*[A-Za-z]*(Uid|uid|Id)\b/.test(cond)) out.add("Owner (the person the record belongs to)");
  if (!out.size && /signedIn\(\)/.test(cond)) out.add("Any signed-in user");
  if (!out.size && /\btrue\b/.test(cond)) out.add("Public");
  if (!out.size && /settingId in|publicRead|resource\.data\.active/.test(cond)) out.add("Public (restricted records)");
  return [...out];
}
function summarise(body) {
  const ops = { read: new Set(), create: new Set(), update: new Set(), delete: new Set() };
  for (const am of body.matchAll(/allow\s+([a-z, ]+?)\s*:\s*if\s+([^;]*);/g)) {
    const kinds = am[1].split(",").map(x => x.trim());
    const people = who(am[2]);
    kinds.forEach(k => { const targets = k === "read" ? ["read"] : k === "write" ? ["create", "update", "delete"] : [k]; targets.forEach(t => { if (ops[t]) { if (/^false$/.test(am[2].trim())) ops[t].add("— (denied to all)"); else people.forEach(p => ops[t].add(p)); } }); });
    if (kinds.includes("get") || kinds.includes("list")) people.forEach(p => ops.read.add(p));
  }
  Object.keys(ops).forEach(k => { if (ops[k].size > 1) ops[k].delete("— (denied to all)"); });
  return Object.fromEntries(Object.entries(ops).map(([k, v]) => [k, [...v].join("; ") || "—"]));
}
function createKeys(body) {
  const mm = body.match(/allow\s+create[^:]*:[^;]*?keys\(\)\.hasOnly\(\[([^\]]*)\]/s); if (!mm) return [];
  return mm[1].split(",").map(x => x.trim().replace(/'/g, "")).filter(Boolean);
}

const rows = blocks.filter(b => !b.nested).map(b => ({ name: b.name, ...summarise(b.body), keys: createKeys(b.body), subs: blocks.filter(s => s.nested && s.start > b.start && s.start < b.start + b.body.length).map(s => s.name) }));
rows.sort((a, b) => a.name.localeCompare(b.name));
const stamp = "_Generated from `firestore.rules` by `scripts/generate-rules-docs.mjs` — do not edit by hand; re-run the script after changing the rules._";

const perm = `# Roles and permissions

${stamp}

**How to read this.** Each row lists the roles that the rule for that collection *mentions* for each operation. Conditions combine (for example "owner **and** the record is still pending"), so treat this as the map of who can ever act on a collection and read \`firestore.rules\` for the exact conditions. Anything not listed is denied by the final catch-all rule. Permissions are enforced by Firestore Security Rules, not by hiding buttons.

## Roles

| Role | Purpose |
|---|---|
| Super Administrator | Whole-platform administration, security, finance oversight, staff permissions |
| Manager | Operations: orders, production, inventory, quality, deliveries, reports |
| Sales Representative | Enquiries, orders, quotations, appointments |
| Tailor | Assigned production orders and tasks, fittings, measurements needed for jobs |
| Finance Officer | Payments, expenses, refunds, financial reports |
| Institute Administrator | Students, admissions, courses, instructors, academic records |
| Instructor | Assigned courses, materials, assignments, attendance, grading |
| Customer / Student | Their own records only |

## Collection permissions

| Collection | Read | Create | Update | Delete |
|---|---|---|---|---|
${rows.map(r => `| \`${r.name}\` | ${r.read} | ${r.create} | ${r.update} | ${r.delete} |`).join("\n")}
`;
const structure = `# Firestore data structure

${stamp}

Top-level collections, the fields accepted when a document is created (the rules reject unknown fields), and any sub-collections. Money in older modules is stored as whole naira; newer modules (materials, POS shifts) store integer **kobo**. Timestamps are server timestamps.

| Collection | Fields accepted on create | Sub-collections |
|---|---|---|
${rows.map(r => `| \`${r.name}\` | ${r.keys.length ? r.keys.map(k => "`" + k + "`").join(", ") : "_varies by case — see rules_"} | ${r.subs.length ? r.subs.map(s => "`" + s + "`").join(", ") : "—"} |`).join("\n")}

## Indexes
No composite indexes are required: every query used by the application filters on at most one field and orders on at most one (single-field indexes are automatic). Reports read bounded, newest-first slices (\`orderBy\` + \`limit\`) so they stay inside the free-tier read quota.
`;
fs.writeFileSync(new URL("../docs/ROLES-AND-PERMISSIONS.md", import.meta.url), perm);
fs.writeFileSync(new URL("../docs/FIRESTORE-STRUCTURE.md", import.meta.url), structure);
console.log(`Documented ${rows.length} collections.`);
