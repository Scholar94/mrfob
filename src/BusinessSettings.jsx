import React, { useEffect, useState } from "react";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase.js";
import { recordAuditEvent } from "./auditLog.js";
import { PRODUCTION_STAGES } from "./orderStages.js";
import { diffStageLabels, normalizeConfig, parseLines, validateConfig } from "./businessConfig.js";
import { setCachedBusinessConfig } from "./useBusinessConfig.js";

const BASE = Object.fromEntries(PRODUCTION_STAGES.map(([k, l]) => [k, l]));

export default function BusinessSettings({ user, claims }) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [f, setF] = useState({ appointmentTypes: "", expenseCategories: "", productCategories: "", termsText: "", privacyText: "", stages: {} });

  function fill(config) {
    setF({ appointmentTypes: config.appointmentTypes.join("\n"), expenseCategories: config.expenseCategories.join("\n"), productCategories: config.productCategories.join("\n"), termsText: config.termsText, privacyText: config.privacyText,
      stages: Object.fromEntries(PRODUCTION_STAGES.map(([k]) => [k, config.stageLabels[k] || BASE[k]])) });
  }
  useEffect(() => {
    getDoc(doc(db, "publicSettings", "businessConfig")).then(s => fill(normalizeConfig(s.exists() ? s.data() : null))).catch(() => fill(normalizeConfig(null))).finally(() => setLoading(false));
  }, []);

  async function save(e) {
    e.preventDefault(); setError(""); setMessage("");
    const config = { appointmentTypes: parseLines(f.appointmentTypes), expenseCategories: parseLines(f.expenseCategories), productCategories: parseLines(f.productCategories), stageLabels: diffStageLabels(f.stages), termsText: f.termsText.trim(), privacyText: f.privacyText.trim() };
    const problem = validateConfig(config); if (problem) { setError(problem); return; }
    setBusy(true);
    try {
      await setDoc(doc(db, "publicSettings", "businessConfig"), { ...config, updatedAt: serverTimestamp(), updatedBy: user.uid });
      setCachedBusinessConfig(normalizeConfig(config));
      await recordAuditEvent({ user, claims, action: "business_config_updated", entityType: "settings", entityId: "businessConfig", summary: `Appointment types ${config.appointmentTypes.length}, expense categories ${config.expenseCategories.length}, product categories ${config.productCategories.length}, renamed stages ${Object.keys(config.stageLabels).length}.` });
      setMessage("Settings saved. Open forms pick up the changes the next time they load.");
    } catch (err) { setError(err.message || "The settings could not be saved."); } finally { setBusy(false); }
  }
  function reset() { fill(normalizeConfig(null)); setMessage("Defaults restored in the form — press Save to apply."); setError(""); }

  return <section className="business-settings customer-management" aria-labelledby="cfg-title" data-testid="business-settings">
    <div className="customer-management-heading"><div><h3 id="cfg-title">Business Settings</h3><p>Change option lists, workflow names and legal text without a code release. Enter one item per line.</p></div></div>
    {error && <p className="portal-error" role="alert">{error}</p>}{message && <p className="portal-success" role="status">{message}</p>}
    {loading ? <p>Loading settings…</p> : <form className="portal-form" onSubmit={save}>
      <label>Appointment types (1–12)<textarea rows={6} value={f.appointmentTypes} onChange={e => setF({ ...f, appointmentTypes: e.target.value })} /></label>
      <label>Expense categories (1–20)<textarea rows={6} value={f.expenseCategories} onChange={e => setF({ ...f, expenseCategories: e.target.value })} /></label>
      <label>Product categories (1–30)<textarea rows={6} value={f.productCategories} onChange={e => setF({ ...f, productCategories: e.target.value })} /></label>
      <fieldset className="stage-labels"><legend>Order stage names (shown to staff and customers; stage logic is unchanged)</legend>
        {PRODUCTION_STAGES.map(([k]) => <label key={k}>{BASE[k]}<input maxLength={60} value={f.stages[k] ?? ""} onChange={e => setF({ ...f, stages: { ...f.stages, [k]: e.target.value } })} /></label>)}</fieldset>
      <label>Terms of service (optional; replaces the built-in text. Blank line between paragraphs, "# " starts a heading)<textarea rows={8} value={f.termsText} onChange={e => setF({ ...f, termsText: e.target.value })} /></label>
      <label>Privacy notice (optional; same format)<textarea rows={8} value={f.privacyText} onChange={e => setF({ ...f, privacyText: e.target.value })} /></label>
      <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save settings"}</button> <button type="button" onClick={reset}>Restore defaults</button>
    </form>}
  </section>;
}
