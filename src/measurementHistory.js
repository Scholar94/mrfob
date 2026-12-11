// Pure helpers for measurement revision history (master prompt section 7).
const META_KEYS = ["profileName", "garmentType", "notes"];
const same = (a, b) => (a ?? null) === (b ?? null);

/** Values as they stand now, for every measurement field (missing -> null). This is what gets stored as the "previous" state. */
export function snapshotValues(measurement, fieldKeys) {
  const snap = {};
  [...META_KEYS, ...fieldKeys].forEach(k => { snap[k] = measurement?.[k] ?? null; });
  return snap;
}
export const nextRevisionNumber = measurement => (Number.isInteger(measurement?.revision) ? measurement.revision : 0) + 1;

export function buildRevision({ measurement, fieldKeys, user, role, reason }) {
  return {
    revision: nextRevisionNumber(measurement),
    previous: snapshotValues(measurement, fieldKeys),
    changedByUid: user.uid,
    changedByName: String(user.displayName || user.email || "User").slice(0, 120),
    changedByRole: role,
    reason: String(reason || "").trim().slice(0, 500)
  };
}

export function describeChanges(before, after, fieldKeys) {
  return [...META_KEYS, ...fieldKeys].filter(k => !same(before?.[k], after?.[k])).map(k => ({ field: k, from: before?.[k] ?? null, to: after?.[k] ?? null }));
}

/** Newest-first timeline. Revision n stores the values BEFORE change n; the state after change n is revision n+1's "previous" (or the current document). */
export function buildTimeline(measurement, revisions, fieldKeys) {
  const sorted = [...revisions].sort((a, b) => a.revision - b.revision);
  return sorted.map((rev, i) => {
    const after = i + 1 < sorted.length ? sorted[i + 1].previous : snapshotValues(measurement, fieldKeys);
    return { ...rev, changes: describeChanges(rev.previous, after, fieldKeys) };
  }).reverse();
}

export function validateCorrection({ field, value, reason }, fieldKeys) {
  if (!fieldKeys.includes(field)) return "Choose the measurement to correct.";
  const n = Number(String(value).trim());
  if (String(value).trim() === "" || !Number.isFinite(n) || n <= 0 || n > 400) return "Enter a positive measurement in centimetres (up to 400).";
  if (!String(reason || "").trim()) return "Give a reason for the correction.";
  return "";
}
export const roundCm = value => Number(Number(value).toFixed(1));
