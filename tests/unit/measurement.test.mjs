import { snapshotValues, nextRevisionNumber, buildRevision, describeChanges, buildTimeline, validateCorrection, roundCm } from "../../src/measurementHistory.js";
let pass = 0, fail = 0; const ok = (n, c, d = "") => { c ? pass++ : fail++; console.log((c ? "PASS " : "FAIL ") + n + (c ? "" : " -> " + JSON.stringify(d))); };
const keys = ["chest", "waist", "hip"];
const m0 = { id: "m", profileName: "P", garmentType: "G", chest: 100, waist: 80, notes: "" };
ok("Snapshot includes meta + every field (missing -> null)", JSON.stringify(snapshotValues(m0, keys)) === JSON.stringify({ profileName: "P", garmentType: "G", notes: "", chest: 100, waist: 80, hip: null }));
ok("Revision numbering starts at 1, increments", nextRevisionNumber(m0) === 1 && nextRevisionNumber({ revision: 4 }) === 5 && nextRevisionNumber({ revision: "x" }) === 1);
const r1 = buildRevision({ measurement: m0, fieldKeys: keys, user: { uid: "u", displayName: "Ada" }, role: "customer", reason: "  typo  " });
ok("buildRevision stores previous values, actor, trimmed reason", r1.revision === 1 && r1.previous.chest === 100 && r1.changedByUid === "u" && r1.changedByRole === "customer" && r1.reason === "typo");
ok("Reason capped at 500, name capped at 120", buildRevision({ measurement: m0, fieldKeys: keys, user: { uid: "u", displayName: "x".repeat(300) }, role: "manager", reason: "y".repeat(900) }).reason.length === 500 && buildRevision({ measurement: m0, fieldKeys: keys, user: { uid: "u", displayName: "x".repeat(300) }, role: "manager", reason: "r" }).changedByName.length === 120);
ok("describeChanges ignores null vs undefined, finds real changes", describeChanges({ chest: 100, hip: null }, { chest: 102, hip: undefined }, keys).length === 1 && describeChanges({ chest: 100 }, { chest: 102 }, keys)[0].to === 102);
const m3 = { ...m0, chest: 105, waist: 82, revision: 3 };
const revs = [{ revision: 2, previous: { profileName: "P", garmentType: "G", notes: "", chest: 102, waist: 80, hip: null }, reason: "b", changedByName: "S", changedByRole: "tailor" },
  { revision: 1, previous: snapshotValues(m0, keys), reason: "a", changedByName: "Ada", changedByRole: "customer" },
  { revision: 3, previous: { profileName: "P", garmentType: "G", notes: "", chest: 105, waist: 80, hip: null }, reason: "c", changedByName: "Boss", changedByRole: "superAdmin" }];
const tl = buildTimeline(m3, revs, keys);
ok("Timeline is newest first", tl.map(t => t.revision).join() === "3,2,1");
ok("Revision 1 changed chest 100 -> 102", tl[2].changes.length === 1 && tl[2].changes[0].field === "chest" && tl[2].changes[0].from === 100 && tl[2].changes[0].to === 102, tl[2]);
ok("Revision 2 changed chest 102 -> 105", tl[1].changes[0].from === 102 && tl[1].changes[0].to === 105);
ok("Latest revision compares against the live document (waist 80 -> 82)", tl[0].changes.length === 1 && tl[0].changes[0].field === "waist" && tl[0].changes[0].to === 82, tl[0]);
ok("Empty history -> empty timeline", buildTimeline(m0, [], keys).length === 0);
ok("Correction validation", validateCorrection({ field: "x", value: "1", reason: "r" }, keys).includes("Choose") && validateCorrection({ field: "chest", value: "", reason: "r" }, keys).includes("positive") && validateCorrection({ field: "chest", value: "-3", reason: "r" }, keys).includes("positive") && validateCorrection({ field: "chest", value: "401", reason: "r" }, keys).includes("positive") && validateCorrection({ field: "chest", value: "50", reason: "  " }, keys).includes("reason") && validateCorrection({ field: "chest", value: "50.5", reason: "r" }, keys) === "");
ok("Rounded to 1 decimal like the original form", roundCm("82.26") === 82.3 && roundCm(82) === 82);
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
