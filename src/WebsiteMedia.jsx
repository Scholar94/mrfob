import React, { useEffect, useMemo, useState } from "react";
import { addDoc, collection, deleteDoc, doc, getDocs, query, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { db } from "./firebase.js";
import { setCompanyDriveFilePublic, uploadFileToGoogleDrive } from "./googleDrive.js";
import { recordAuditEvent } from "./auditLog.js";

const MAX_IMAGE = 20 * 1024 * 1024;
const MAX_VIDEO = 20 * 1024 * 1024;
const MAX_AUDIO = 20 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/webm", "video/quicktime", "audio/mpeg", "audio/mp4", "audio/wav", "audio/ogg"];

export const GALLERY_CATEGORIES = [
  "Completed outfits",
  "Traditional fashion",
  "Corporate fashion",
  "Casual wear",
  "Wedding outfits",
  "Special occasion clothing",
  "Ready-to-wear collections",
  "Behind-the-scenes production",
  "Fashion exhibitions",
  "Collections",
  "Fashion shows",
  "Promotional videos",
  "Training",
  "Company news",
  "Gallery",
  "Company theme song"
];

function MediaCard({ item }) {
  const video = item.mediaType === "video";
  const audio = item.mediaType === "audio";
  const [imgFailed, setImgFailed] = useState(false);
  return <article className="site-media-card">
    {audio ? (
      <iframe className="site-media-audio" src={item.drivePreviewUrl} title={item.title + " audio player"} allow="autoplay" loading="lazy"/>
    ) : video ? (
      <iframe src={item.drivePreviewUrl} title={item.title} allow="autoplay; encrypted-media" allowFullScreen loading="lazy"/>
    ) : item.previewUrl && !imgFailed ? (
      <img src={item.previewUrl} alt={item.title} loading="lazy" referrerPolicy="no-referrer" onError={() => setImgFailed(true)}/>
    ) : (
      <div className="public-product-noimage" aria-hidden="true">MR FOP</div>
    )}
    <div><h3>{item.title}</h3>{item.description && <p>{item.description}</p>}<small>{item.category}</small></div>
  </article>;
}

export function PublicWebsiteMedia({ standalone = false }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState("All");
  useEffect(() => {
    if (!db) { setLoading(false); return; }
    let active = true;
    getDocs(query(collection(db, "siteMedia"), where("published", "==", true), where("visibility", "==", "public")))
      .then(snapshot => { if (active) setItems(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).filter(item => item.mediaType !== "audio").sort((a,b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))); })
      .catch(() => { if (active) setItems([]); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  const categories = useMemo(() => ["All", ...new Set(items.map(i => i.category).filter(Boolean))], [items]);
  const visible = useMemo(() => activeCategory === "All" ? items : items.filter(i => i.category === activeCategory), [items, activeCategory]);
  if (loading) return standalone ? <p className="staff-empty">Loading fashion gallery…</p> : null;
  if (!items.length) return standalone ? <p className="staff-empty">Gallery items published by the MR FOP FASHIONS team will appear here.</p> : null;
  return <section className={standalone ? "site-media-section" : "site-media-section section-pad"} id="latest-from-mrfop">
    <div className="section-heading"><div><p className="eyebrow">FASHION GALLERY · THE LATEST FROM MR FOP</p><h2>Made to be <em>seen.</em></h2></div><p>Explore completed outfits, traditional, corporate and wedding looks, exhibitions and behind-the-scenes craft.</p></div>
    {categories.length > 2 && (
      <div className="gallery-filter-bar" role="tablist" aria-label="Filter fashion gallery by category">
        {categories.map(cat => (
          <button key={cat} type="button" role="tab" aria-selected={activeCategory === cat} className={activeCategory === cat ? "active" : ""} onClick={() => setActiveCategory(cat)}>
            {cat}
          </button>
        ))}
      </div>
    )}
    <div className="site-media-grid">{visible.map(item => <MediaCard key={item.id} item={item}/>)}</div>
  </section>;
}

export function PublicWebsiteMusic() {
  const [track, setTrack] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rememberPreference, setRememberPreference] = useState(() => {
    try { return window.localStorage.getItem("mrfop-music-panel") === "show"; } catch { return false; }
  });
  useEffect(() => {
    if (!db) { setLoading(false); return; }
    let active = true;
    getDocs(query(collection(db, "siteMedia"), where("published", "==", true), where("visibility", "==", "public")))
      .then(snapshot => {
        const item = snapshot.docs.map(d => ({ id:d.id, ...d.data() })).filter(item => item.category === "Company theme song" && item.mediaType === "audio").sort((a,b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))[0] || null;
        if (active) setTrack(item);
      })
      .catch(() => { if (active) setTrack(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  if (!db) return null;
  if (loading) return <p>Checking for the official company theme song…</p>;
  if (!track) return <p>The official theme song has not been uploaded and published yet. An administrator can add it under Public Website Media → Company theme song.</p>;
  return <div className="site-public-music">
    <strong>{track.title}</strong>
    {track.description && <p>{track.description}</p>}
    <iframe className="site-media-audio" src={track.drivePreviewUrl} title={track.title + " audio player"} allow="autoplay" loading="lazy"/>
    <small>Use the player controls to start, pause, mute or adjust the volume. Playback never starts automatically.</small>
    <label className="music-preference"><input type="checkbox" checked={rememberPreference} onChange={event => {
      const checked = event.target.checked;
      setRememberPreference(checked);
      try {
        if (checked) window.localStorage.setItem("mrfop-music-panel", "show");
        else window.localStorage.removeItem("mrfop-music-panel");
      } catch {}
    }}/> <span>Remember to show the music player on my next visit. I will still press Play to start audio.</span></label>
  </div>;
}

export default function WebsiteMediaManager({ user, claims }) {
  const [items, setItems] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Completed outfits");
  const [file, setFile] = useState(null);
  const [editingId, setEditingId] = useState("");
  const [editDraft, setEditDraft] = useState({ title: "", description: "", category: "Completed outfits" });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  async function refresh() {
    if (!db) { setItems([]); return; }
    const snapshot = await getDocs(collection(db, "siteMedia"));
    setItems(snapshot.docs.map(item => ({ id: item.id, ...item.data() })).sort((a,b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)));
  }
  useEffect(() => { refresh().catch(err => setError(err.message)); }, []);
  async function upload(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!file) { setError("Choose an image, video or audio file first."); return; }
    const video = file.type.startsWith("video/");
    const audio = file.type.startsWith("audio/");
    if (!TYPES.includes(file.type)) { setError("Use JPG, PNG, WebP, MP4, WebM, MOV, MP3, M4A, WAV or OGG."); return; }
    const limit = audio ? MAX_AUDIO : video ? MAX_VIDEO : MAX_IMAGE;
    if (file.size > limit) { setError(audio ? "Audio files must be 20 MB or smaller." : video ? "Videos must be 20 MB or smaller." : "Images must be 20 MB or smaller."); return; }
    if (audio && category !== "Company theme song") { setError("Choose the Company theme song category for audio uploads."); return; }
    if (!audio && category === "Company theme song") { setError("The Company theme song category accepts audio files only."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const uploaded = await uploadFileToGoogleDrive(file, { folder: audio ? "Company Theme Song" : "Website Media", uploadedBy: user.uid, idToken: await user.getIdToken(), visibility: "private" });
      const created = await addDoc(collection(db, "siteMedia"), {
        title: title.trim(), description: description.trim(), category, mediaType: audio ? "audio" : video ? "video" : "image",
        fileName: uploaded.name, contentType: uploaded.mimeType, size: uploaded.size, driveFileId: uploaded.fileId,
        driveUrl: uploaded.webViewLink, previewUrl: uploaded.previewUrl, drivePreviewUrl: uploaded.drivePreviewUrl,
        visibility: "public", published: false, uploadedByUid: user.uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      await recordAuditEvent({ user, claims, action: "website_media_uploaded", entityType: "siteMedia", entityId: created.id, summary: `Uploaded gallery item "${title.trim()}" under ${category}.` });
      setTitle(""); setDescription(""); setFile(null); formElement.reset();
      setNotice("Upload saved as a draft. Publish it when you are ready for public viewing.");
      await refresh();
    } catch (err) { setError(err.message || "The media could not be uploaded."); }
    finally { setBusy(false); }
  }
  function startEdit(item) {
    setEditingId(item.id);
    setEditDraft({ title: item.title || "", description: item.description || "", category: item.category || "Completed outfits" });
    setError(""); setNotice("");
  }
  async function saveEdit(event, item) {
    event.preventDefault();
    if (!editDraft.title.trim()) { setError("Enter a title for this gallery item."); return; }
    if (item.mediaType === "audio" && editDraft.category !== "Company theme song") { setError("Audio theme songs must remain under Company theme song."); return; }
    if (item.mediaType !== "audio" && editDraft.category === "Company theme song") { setError("Only audio files can use Company theme song."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      await updateDoc(doc(db, "siteMedia", item.id), {
        title: editDraft.title.trim().slice(0, 100),
        description: editDraft.description.trim().slice(0, 500),
        category: editDraft.category,
        updatedAt: serverTimestamp()
      });
      await recordAuditEvent({ user, claims, action: "website_media_updated", entityType: "siteMedia", entityId: item.id, summary: `Updated gallery item "${editDraft.title.trim()}" (${editDraft.category}).` });
      setEditingId("");
      setNotice("Gallery item updated.");
      await refresh();
    } catch (err) { setError(err.message || "Could not update gallery item."); }
    finally { setBusy(false); }
  }
  async function publish(item) {
    setBusy(true); setError(""); setNotice("");
    try {
      await setCompanyDriveFilePublic(item.driveFileId, !item.published, user);
      await updateDoc(doc(db, "siteMedia", item.id), { published: !item.published, updatedAt: serverTimestamp() });
      await refresh();
      setNotice(item.published ? "Media unpublished. Public Drive access has been revoked." : "Media published and available to all website visitors.");
    } catch (err) { setError(err.message || "Could not change publishing status."); }
    finally { setBusy(false); }
  }
  async function remove(item) {
    if (!window.confirm("Remove this website media item? This also revokes public Drive access.")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await setCompanyDriveFilePublic(item.driveFileId, false, user);
      await deleteDoc(doc(db, "siteMedia", item.id));
      await refresh(); setNotice("Media removed from the website and public access revoked. The Drive file remains in the admin folder.");
    } catch (err) { setError(err.message || "Could not remove media."); }
    finally { setBusy(false); }
  }
  return <section className="website-media-manager">
    <div className="customer-management-heading"><div><h3>Public Website &amp; Fashion Gallery Media</h3><p>Admin-only uploads to Google Drive. Visitors can view published items without an account or email.</p></div><button type="button" onClick={() => refresh().catch(err => setError(err.message))}>Refresh</button></div>
    <form className="portal-form" onSubmit={upload}>
      <h4>Upload gallery image, video or company audio</h4>
      <label>Title<input required maxLength="100" value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Royal Agbada bespoke ensemble"/></label>
      <label>Description<textarea maxLength="500" value={description} onChange={e => setDescription(e.target.value)} placeholder="A short public description"/></label>
      <label>Category<select value={category} onChange={e => setCategory(e.target.value)}>{GALLERY_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>Image, video or audio<input required type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime,audio/mpeg,audio/mp4,audio/wav,audio/ogg" onChange={e => setFile(e.target.files?.[0] || null)}/></label>
      <small>Images: up to 20 MB. Videos: up to 20 MB. Audio: up to 20 MB (MP3, M4A, WAV or OGG). New uploads are private drafts until published.</small>
      <button className="portal-submit" disabled={busy}>{busy ? "Uploading…" : "Upload draft to Google Drive"}</button>
    </form>
    {error && <p role="alert" className="portal-error">{error}</p>}{notice && <p role="status" className="portal-success">{notice}</p>}
    <div className="website-media-admin-list">{items.map(item => <article key={item.id}>
      {editingId === item.id ? (
        <form className="portal-form" onSubmit={e => saveEdit(e, item)}>
          <label>Title<input required maxLength="100" value={editDraft.title} onChange={e => setEditDraft({ ...editDraft, title: e.target.value })} /></label>
          <label>Description<textarea maxLength="500" value={editDraft.description} onChange={e => setEditDraft({ ...editDraft, description: e.target.value })} /></label>
          <label>Category<select value={editDraft.category} onChange={e => setEditDraft({ ...editDraft, category: e.target.value })}>{GALLERY_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
          <div className="finance-record-actions"><button type="submit" disabled={busy}>Save changes</button><button type="button" onClick={() => setEditingId("")}>Cancel</button></div>
        </form>
      ) : (
        <>
          <div><strong>{item.title}</strong><p>{item.category} · {item.mediaType} · {item.published ? "Published publicly" : "Private draft"}</p><small>{item.fileName}</small></div>
          <div className="finance-record-actions"><button type="button" disabled={busy} onClick={() => startEdit(item)}>Edit</button><button type="button" disabled={busy} onClick={() => publish(item)}>{item.published ? "Unpublish" : "Publish"}</button><button type="button" disabled={busy} onClick={() => remove(item)}>Remove</button></div>
        </>
      )}
    </article>)}</div>
  </section>;
}
