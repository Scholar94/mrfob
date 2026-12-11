import React, { useEffect, useMemo, useState } from "react";
import { collection, doc, getDocs, limit, query, serverTimestamp, writeBatch } from "firebase/firestore";
import { db } from "./firebase.js";
import { recordAuditEvent } from "./auditLog.js";
import { uploadFileToGoogleDrive } from "./googleDrive.js";
import useBusinessConfig from "./useBusinessConfig.js";

export const DEPARTMENTS = ["Production", "Sales", "Management", "Finance", "Institute", "Administration"];
export const EMPLOYMENT_STATUSES = ["Active", "On leave", "Suspended", "Terminated"];
const ROLE_LABEL = { manager: "Manager", sales: "Sales Representative", tailor: "Tailor", designer: "Fashion Designer / Tailor", institute: "Institute Administrator", instructor: "Instructor", finance: "Finance Officer" };

export function nextStaffId(profiles) {
  const highest = profiles.reduce((max, p) => Math.max(max, Number(String(p.staffId || "").replace(/\D/g, "")) || 0), 0);
  return "STF-" + String(highest + 1).padStart(4, "0");
}
export function validateStaffForm(f) {
  if (!f.fullName.trim()) return "Enter the staff member's full name.";
  if (f.phone.trim() && !/^[+\d][\d\s-]{6,19}$/.test(f.phone.trim())) return "Enter a valid phone number.";
  if (!DEPARTMENTS.includes(f.department)) return "Choose a department.";
  if (!EMPLOYMENT_STATUSES.includes(f.employmentStatus)) return "Choose an employment status.";
  if (f.startDate && !/^\d{4}-\d{2}-\d{2}$/.test(f.startDate)) return "Enter the start date as a valid date.";
  if (f.photoUrl && !/^https:\/\//i.test(f.photoUrl.trim())) return "Profile photo URL must start with https://.";
  return "";
}
const blank = { fullName: "", phone: "", department: "Production", employmentStatus: "Active", startDate: "", notes: "", photoUrl: "", photoDriveFileId: "" };

export default function StaffRecords({ user, claims }) {
  const businessConfig = useBusinessConfig();
  const [staff, setStaff] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState("");
  const [form, setForm] = useState(blank);
  const [search, setSearch] = useState("");
  const canEdit = !!claims.superAdmin;

  async function load() {
    if (!db) { setLoading(false); return; }
    setLoading(true); setError("");
    try {
      const [r, p] = await Promise.all([getDocs(query(collection(db, "roles"), limit(300))), getDocs(query(collection(db, "staffProfiles"), limit(300)))]);
      setStaff(r.docs.map(d => ({ uid: d.id, ...d.data() })).filter(x => x.role && x.role !== "customer" && x.role !== "superAdmin"));
      setProfiles(p.docs.map(d => ({ uid: d.id, ...d.data() })));
    } catch (err) { setError(err.message || "Could not load staff records."); } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  const rows = useMemo(() => staff.map(s => ({ ...s, profile: profiles.find(p => p.uid === s.uid) }))
    .filter(r => [r.email, r.profile?.fullName, r.profile?.staffId, r.profile?.department, r.role].some(v => String(v || "").toLowerCase().includes(search.trim().toLowerCase()))), [staff, profiles, search]);

  function startEdit(row) {
    setEditing(row.uid); setMessage(""); setError("");
    setForm(row.profile ? {
      fullName: row.profile.fullName || "",
      phone: row.profile.phone || "",
      department: row.profile.department || "Production",
      employmentStatus: row.profile.employmentStatus || "Active",
      startDate: row.profile.startDate || "",
      notes: row.profile.notes || "",
      photoUrl: row.profile.photoUrl || "",
      photoDriveFileId: row.profile.photoDriveFileId || ""
    } : { ...blank, fullName: row.displayName || "" });
  }

  async function handlePhotoUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError("");
    setMessage("");
    try {
      const uploaded = await uploadFileToGoogleDrive(file, "staff_profile");
      setForm(prev => ({
        ...prev,
        photoUrl: uploaded.previewUrl || uploaded.viewUrl || uploaded.url || "",
        photoDriveFileId: uploaded.fileId || ""
      }));
      setMessage("Staff profile photo uploaded. Save staff record to keep changes.");
    } catch (err) {
      setError(err.message || "Could not upload profile photo. You can paste an HTTPS link instead.");
    } finally {
      setUploadingPhoto(false);
      event.target.value = "";
    }
  }

  async function save(e) {
    e.preventDefault(); setError(""); setMessage("");
    const row = staff.find(s => s.uid === editing); if (!row) return;
    const problem = validateStaffForm(form); if (problem) { setError(problem); return; }
    setBusy(true);
    try {
      const batch = writeBatch(db); const existing = profiles.find(p => p.uid === editing);
      const common = {
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        department: form.department,
        employmentStatus: form.employmentStatus,
        startDate: form.startDate,
        notes: form.notes.trim(),
        photoUrl: form.photoUrl.trim(),
        photoDriveFileId: form.photoDriveFileId.trim(),
        role: row.role,
        email: row.email || "",
        updatedAt: serverTimestamp()
      };
      if (existing) batch.update(doc(db, "staffProfiles", editing), common);
      else {
        const staffId = nextStaffId(profiles);
        batch.set(doc(db, "staffIdClaims", staffId), { uid: editing, createdAt: serverTimestamp() });
        batch.set(doc(db, "staffProfiles", editing), { ...common, staffId, createdAt: serverTimestamp(), createdBy: user.uid });
      }
      await batch.commit();
      await recordAuditEvent({ user, claims, action: existing ? "staff_profile_updated" : "staff_profile_created", entityType: "staffProfile", entityId: editing, summary: `${form.fullName.trim()} — ${form.department}, ${form.employmentStatus}.` });
      setMessage("Staff record saved."); setEditing(""); setForm(blank); await load();
    } catch (err) { setError(err.message || "The staff record could not be saved."); } finally { setBusy(false); }
  }

  const roleTitle = role => businessConfig?.staffRoleMeta?.[role]?.label || ROLE_LABEL[role] || role;

  return <section className="staff-records customer-management" aria-labelledby="hr-title" data-testid="staff-records">
    <div className="customer-management-heading"><div><h3 id="hr-title">Staff Records</h3><p>Staff ID, profile photo, department, contact details and employment status for every staff account. Permissions are controlled by the account's role.</p></div><button type="button" onClick={load} disabled={loading}>{loading ? "Loading…" : "Refresh"}</button></div>
    {error && <p className="portal-error" role="alert">{error}</p>}{message && <p className="portal-success" role="status">{message}</p>}
    <input type="search" placeholder="Search name, staff ID, department or role" value={search} onChange={e => setSearch(e.target.value)} aria-label="Search staff" />
    {editing && canEdit && <form className="portal-form" onSubmit={save} data-testid="staff-form"><h4>{profiles.some(p => p.uid === editing) ? "Edit staff record" : "Create staff record"}</h4>
      <label>Full name<input required value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} /></label>
      <label>Phone<input value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></label>
      <label>Department<select value={form.department} onChange={e => setForm({ ...form, department: e.target.value })}>{DEPARTMENTS.map(d => <option key={d}>{d}</option>)}</select></label>
      <label>Employment status<select value={form.employmentStatus} onChange={e => setForm({ ...form, employmentStatus: e.target.value })}>{EMPLOYMENT_STATUSES.map(d => <option key={d}>{d}</option>)}</select></label>
      <label>Start date<input type="date" value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })} /></label>
      <label>Profile photograph (optional upload)<input type="file" accept="image/*" disabled={uploadingPhoto} onChange={handlePhotoUpload} /></label>
      <label>Profile photo HTTPS URL<input type="url" value={form.photoUrl} onChange={e => setForm({ ...form, photoUrl: e.target.value })} placeholder="https://..." /></label>
      {form.photoUrl && <div className="staff-avatar-preview"><img src={form.photoUrl} alt="Staff portrait preview" referrerPolicy="no-referrer" /></div>}
      <label>Notes<input value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></label>
      <button type="submit" disabled={busy || uploadingPhoto}>{busy ? "Saving…" : uploadingPhoto ? "Uploading photo…" : "Save staff record"}</button> <button type="button" onClick={() => { setEditing(""); setForm(blank); }}>Cancel</button></form>}
    {loading ? <p>Loading staff…</p> : rows.length ? <div className="finance-expense-list" data-testid="staff-list">{rows.map(r => <article className="finance-expense-card staff-card-row" key={r.uid}>
      <div className="staff-card-identity">
        {r.profile?.photoUrl ? <img className="staff-avatar" src={r.profile.photoUrl} alt={r.profile?.fullName || r.email} referrerPolicy="no-referrer" /> : <span className="staff-avatar-fallback">{String(r.profile?.fullName || r.email || "S").slice(0, 1).toUpperCase()}</span>}
        <div><strong>{r.profile?.fullName || r.email || r.uid}</strong><span>{r.profile?.staffId || "No staff ID yet"} · {roleTitle(r.role)}</span></div>
      </div>
      <p>{r.profile ? `${r.profile.department} · ${r.profile.employmentStatus}${r.profile.phone ? " · " + r.profile.phone : ""}${r.profile.startDate ? " · since " + r.profile.startDate : ""}` : "HR record not created."}</p>
      {canEdit && <button type="button" onClick={() => startEdit(r)}>{r.profile ? "Edit" : "Create record"}</button>}
    </article>)}</div> : <p className="staff-empty">No staff accounts found.</p>}
    <p className="portal-hint">An employment status of Suspended or Terminated is a record-keeping label. To block access, change or remove the person's role in Staff Management.</p>
  </section>;
}

