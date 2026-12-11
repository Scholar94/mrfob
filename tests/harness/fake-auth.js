// In-memory stand-in for firebase/auth for the offline test harness.
const state = globalThis.__fbAuth || (globalThis.__fbAuth = { users: new Map(), current: null, listeners: new Set(), seq: 0, mails: [] });
const authObj = { get currentUser() { return state.current; } };
const emit = () => state.listeners.forEach(fn => setTimeout(() => fn(state.current), 0));
const publicUser = rec => rec && ({ uid: rec.uid, email: rec.email, displayName: rec.displayName || null, emailVerified: !!rec.emailVerified, getIdToken: async () => "token-" + rec.uid, __rec: rec });
function fail(code, message) { return Object.assign(new Error(message || code), { code }); }
export const getAuth = () => authObj;
export function onAuthStateChanged(auth, fn) { state.listeners.add(fn); setTimeout(() => fn(state.current), 0); return () => state.listeners.delete(fn); }
export async function createUserWithEmailAndPassword(auth, email, password) {
  const key = String(email).toLowerCase();
  if ([...state.users.values()].some(u => u.email === key)) throw fail("auth/email-already-in-use");
  if (String(password).length < 6) throw fail("auth/weak-password");
  const rec = { uid: "u" + (++state.seq), email: key, password, displayName: null, emailVerified: false };
  state.users.set(rec.uid, rec); state.current = publicUser(rec); emit(); return { user: state.current };
}
export async function signInWithEmailAndPassword(auth, email, password) {
  const rec = [...state.users.values()].find(u => u.email === String(email).toLowerCase());
  if (!rec || rec.password !== password) throw fail("auth/invalid-credential");
  state.current = publicUser(rec); emit(); return { user: state.current };
}
export async function signOut() { state.current = null; emit(); }
export async function updateProfile(user, p) { const rec = state.users.get(user.uid); Object.assign(rec, p); state.current = publicUser(rec); }
export async function sendEmailVerification(user) { state.mails.push({ type: "verify", to: user.email }); }
export async function sendPasswordResetEmail(auth, email) { state.mails.push({ type: "reset", to: email }); }
export async function reload(user) { const rec = state.users.get(user.uid); state.current = publicUser(rec); }
export const EmailAuthProvider = { credential: (email, password) => ({ email, password }) };
export async function reauthenticateWithCredential(user, cred) { const rec = state.users.get(user.uid); if (rec.password !== cred.password) throw fail("auth/wrong-password"); }
export async function updatePassword(user, pw) { state.users.get(user.uid).password = pw; }
globalThis.__fbAuthCtl = {
  state,
  register(uid, email, password, extra = {}) { state.users.set(uid, { uid, email, password, displayName: extra.displayName || null, emailVerified: extra.emailVerified !== false }); },
  async signInAs(uid) { state.current = publicUser(state.users.get(uid)); emit(); await new Promise(r => setTimeout(r, 30)); },
  verify(uid) { state.users.get(uid).emailVerified = true; }
};
