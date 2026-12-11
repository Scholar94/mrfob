// In-memory stand-in for firebase/firestore, used ONLY by the offline browser test harness.
// It mirrors the subset of the SDK this application uses. Security rules are NOT simulated here;
// they are covered by scripts/verify-firestore-rules.mjs (Firebase Emulator, run in CI).
const store = globalThis.__fbStore || (globalThis.__fbStore = { docs: new Map(), listeners: new Set(), seq: 0, guard: null, log: [] });

export class Timestamp {
  constructor(ms) { this._ms = ms; }
  static now() { return new Timestamp(Date.now()); }
  static fromDate(d) { return new Timestamp(d.getTime()); }
  static fromMillis(ms) { return new Timestamp(ms); }
  toMillis() { return this._ms; }
  toDate() { return new Date(this._ms); }
  get seconds() { return Math.floor(this._ms / 1000); }
}
const SERVER_TS = { __serverTimestamp: true };
export const serverTimestamp = () => SERVER_TS;
export const getFirestore = () => ({ __db: true });

function clone(v) {
  if (v instanceof Timestamp) return new Timestamp(v._ms);
  if (Array.isArray(v)) return v.map(clone);
  if (v && typeof v === "object") { const o = {}; for (const k of Object.keys(v)) o[k] = clone(v[k]); return o; }
  return v;
}
function resolve(v) {
  if (v === SERVER_TS) return Timestamp.now();
  if (v instanceof Timestamp) return v;
  if (v instanceof Date) return Timestamp.fromDate(v); // real Firestore stores Dates as Timestamps
  if (Array.isArray(v)) return v.map(resolve);
  if (v && typeof v === "object") { const o = {}; for (const k of Object.keys(v)) { if (v[k] !== undefined) o[k] = resolve(v[k]); } return o; }
  return v;
}
const newId = () => "id" + (++store.seq).toString(36) + Math.random().toString(36).slice(2, 7);

export function collection(parent, ...segs) {
  const base = parent && parent.__doc ? parent.path : "";
  const path = [base, ...segs].filter(Boolean).join("/");
  return { __collection: true, path, id: path.split("/").pop() };
}
export const collectionGroup = (db, id) => ({ __collection: true, __group: id, path: id, id });
export function doc(parent, ...segs) {
  if (parent && parent.__collection && segs.length === 0) { const path = parent.path + "/" + newId(); return { __doc: true, path, id: path.split("/").pop() }; }
  const base = parent && (parent.__collection || parent.__doc) ? parent.path : "";
  const path = [base, ...segs].filter(Boolean).join("/");
  return { __doc: true, path, id: path.split("/").pop() };
}

const snapOf = (path, data) => ({ id: path.split("/").pop(), ref: { __doc: true, path, id: path.split("/").pop() }, exists: () => data !== undefined, data: () => (data === undefined ? undefined : clone(data)) });
const parentPath = p => p.split("/").slice(0, -1).join("/");

function guard(op, path, before, after) { if (store.guard) store.guard(op, path, before, after); }
function notify() { store.listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); }

function getVal(obj, field) { return String(field).split(".").reduce((o, k) => (o == null ? undefined : o[k]), obj); }
const cmpKey = v => (v instanceof Timestamp ? v._ms : v);
function compare(a, b) { a = cmpKey(a); b = cmpKey(b); if (a === b) return 0; if (a === undefined) return -1; if (b === undefined) return 1; return a < b ? -1 : 1; }

export const where = (field, op, value) => ({ t: "where", field, op, value });
export const orderBy = (field, dir = "asc") => ({ t: "order", field, dir });
export const limit = n => ({ t: "limit", n });
export const startAfter = (...v) => ({ t: "after", v });
export const query = (ref, ...cs) => ({ __query: true, ref, cs });

function runQuery(q) {
  const ref = q.__query ? q.ref : q; const cs = q.__query ? q.cs : [];
  if (store.denied && store.denied.has(ref.path)) throw Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" });
  let rows = [];
  for (const [path, data] of store.docs) {
    const parts = path.split("/");
    const coll = parts.slice(0, -1).join("/");
    if (ref.__group ? parts[parts.length - 2] === ref.__group : coll === ref.path) rows.push({ path, data });
  }
  for (const c of cs.filter(x => x.t === "where")) {
    rows = rows.filter(({ data }) => {
      const v = getVal(data, c.field);
      switch (c.op) {
        case "==": return compare(v, c.value) === 0 && v !== undefined;
        case "!=": return compare(v, c.value) !== 0;
        case "<": return v !== undefined && compare(v, c.value) < 0;
        case "<=": return v !== undefined && compare(v, c.value) <= 0;
        case ">": return v !== undefined && compare(v, c.value) > 0;
        case ">=": return v !== undefined && compare(v, c.value) >= 0;
        case "in": return c.value.some(x => compare(v, x) === 0);
        case "not-in": return !c.value.some(x => compare(v, x) === 0);
        case "array-contains": return Array.isArray(v) && v.some(x => compare(x, c.value) === 0);
        case "array-contains-any": return Array.isArray(v) && v.some(x => c.value.some(y => compare(x, y) === 0));
        default: throw new Error("fake-firestore: unsupported operator " + c.op);
      }
    });
  }
  const orders = cs.filter(x => x.t === "order");
  rows.sort((a, b) => { for (const o of orders) { const r = compare(getVal(a.data, o.field), getVal(b.data, o.field)); if (r) return o.dir === "desc" ? -r : r; } return a.path < b.path ? -1 : 1; });
  const after = cs.find(x => x.t === "after");
  if (after && orders.length) {
    const first = after.v[0]; const target = first && first.data ? getVal(first.data(), orders[0].field) : first;
    rows = rows.filter(r => { const c = compare(getVal(r.data, orders[0].field), target); return orders[0].dir === "desc" ? c < 0 : c > 0; });
  }
  const lim = cs.find(x => x.t === "limit"); if (lim) rows = rows.slice(0, lim.n);
  const docs = rows.map(r => snapOf(r.path, r.data));
  return { docs, size: docs.length, empty: docs.length === 0, forEach: fn => docs.forEach(fn) };
}

export async function getDocs(q) { return runQuery(q); }
export async function getDoc(ref) { return snapOf(ref.path, store.docs.get(ref.path)); }
export function onSnapshot(q, next, err) {
  const fire = () => { try { next(q.__doc ? snapOf(q.path, store.docs.get(q.path)) : runQuery(q)); } catch (e) { err && err(e); } };
  store.listeners.add(fire); setTimeout(fire, 0);
  return () => store.listeners.delete(fire);
}
function applyUpdate(before, changes) {
  const out = clone(before);
  for (const [k, v] of Object.entries(changes)) {
    const parts = k.split("."); let o = out;
    for (let i = 0; i < parts.length - 1; i++) { o[parts[i]] = o[parts[i]] && typeof o[parts[i]] === "object" ? o[parts[i]] : {}; o = o[parts[i]]; }
    o[parts[parts.length - 1]] = resolve(v);
  }
  return out;
}
function write(op, path, data, opts) {
  const before = store.docs.get(path);
  if (op === "delete") { guard("delete", path, before, undefined); store.docs.delete(path); return; }
  if (op === "update") { if (before === undefined) throw Object.assign(new Error("No document to update: " + path), { code: "not-found" }); const after = applyUpdate(before, data); guard("update", path, before, after); store.docs.set(path, after); return; }
  const after = opts && opts.merge && before ? applyUpdate(before, data) : resolve(data);
  guard(before === undefined ? "create" : "update", path, before, after); store.docs.set(path, after);
}
export async function setDoc(ref, data, opts) { write("set", ref.path, data, opts); notify(); }
export async function updateDoc(ref, data) { write("update", ref.path, data); notify(); }
export async function deleteDoc(ref) { write("delete", ref.path); notify(); }
export async function addDoc(coll, data) { const ref = doc(coll); write("set", ref.path, data); notify(); return ref; }

export function writeBatch() {
  const ops = [];
  const api = {
    set: (ref, data, opts) => { ops.push(["set", ref.path, data, opts]); return api; },
    update: (ref, data) => { ops.push(["update", ref.path, data]); return api; },
    delete: ref => { ops.push(["delete", ref.path]); return api; },
    commit: async () => {
      const snapshot = new Map(store.docs);
      try { ops.forEach(([op, path, data, opts]) => write(op, path, data, opts)); }
      catch (e) { store.docs.clear(); snapshot.forEach((v, k) => store.docs.set(k, v)); throw e; }
      notify();
    }
  };
  return api;
}
export async function runTransaction(db, fn) {
  const snapshot = new Map(store.docs); const pending = [];
  const tx = {
    get: async ref => snapOf(ref.path, store.docs.get(ref.path)),
    set: (ref, data, opts) => { pending.push(["set", ref.path, data, opts]); return tx; },
    update: (ref, data) => { pending.push(["update", ref.path, data]); return tx; },
    delete: ref => { pending.push(["delete", ref.path]); return tx; }
  };
  try { const result = await fn(tx); pending.forEach(([op, p, d, o]) => write(op, p, d, o)); notify(); return result; }
  catch (e) { store.docs.clear(); snapshot.forEach((v, k) => store.docs.set(k, v)); throw e; }
}

// Test controls
globalThis.__fb = Object.assign(globalThis.__fb || {}, {
  store,
  seed(path, data) { store.docs.set(path, resolve(data)); notify(); },
  read(path) { const d = store.docs.get(path); return d === undefined ? undefined : clone(d); },
  list(collPath) { return [...store.docs.keys()].filter(p => parentPath(p) === collPath).map(p => ({ id: p.split("/").pop(), ...clone(store.docs.get(p)) })); },
  setGuard(fn) { store.guard = fn; },
  denyReads(list) { store.denied = new Set(list); }
});
