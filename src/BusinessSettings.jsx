import React, { useEffect, useState } from "react";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase.js";
import { recordAuditEvent } from "./auditLog.js";
import { PRODUCTION_STAGES } from "./orderStages.js";
import {
  DEFAULT_STAFF_ROLE_META,
  diffStageLabels,
  normalizeConfig,
  parseLines,
  validateConfig
} from "./businessConfig.js";
import { setCachedBusinessConfig } from "./useBusinessConfig.js";

const BASE = Object.fromEntries(PRODUCTION_STAGES.map(([k, l]) => [k, l]));

export default function BusinessSettings({ user, claims }) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [f, setF] = useState({
    appointmentTypes: "",
    expenseCategories: "",
    productCategories: "",
    clothingCategories: "",
    paymentMethods: "",
    customMeasurementFields: "",
    serviceOfferings: [],
    posDiscountLimits: { superAdmin: 100, manager: 25, sales: 15, finance: 15 },
    staffRoleMeta: DEFAULT_STAFF_ROLE_META,
    notificationPreferences: {
      orderUpdates: true,
      appointmentReminders: true,
      paymentUpdates: true,
      instituteUpdates: true,
      crmFollowUps: true,
      defaultSenderName: "MR FOP FASHIONS"
    },
    businessRules: {
      currencyCode: "NGN",
      currencySymbol: "₦",
      taxLabel: "VAT",
      taxRatePercent: 0,
      defaultDepositPercent: 50,
      appointmentCancelNoticeHours: 24,
      lowStockThreshold: 5
    },
    termsText: "",
    privacyText: "",
    stages: {}
  });

  function fill(config) {
    setF({
      appointmentTypes: config.appointmentTypes.join("\n"),
      expenseCategories: config.expenseCategories.join("\n"),
      productCategories: config.productCategories.join("\n"),
      clothingCategories: config.clothingCategories.join("\n"),
      paymentMethods: config.paymentMethods.join("\n"),
      customMeasurementFields: config.customMeasurementFields.join("\n"),
      serviceOfferings: config.serviceOfferings.map(item => ({ ...item })),
      posDiscountLimits: { ...config.posDiscountLimits },
      staffRoleMeta: JSON.parse(JSON.stringify(config.staffRoleMeta)),
      notificationPreferences: { ...config.notificationPreferences },
      businessRules: { ...config.businessRules },
      termsText: config.termsText,
      privacyText: config.privacyText,
      stages: Object.fromEntries(PRODUCTION_STAGES.map(([k]) => [k, config.stageLabels[k] || BASE[k]]))
    });
  }

  useEffect(() => {
    if (!db) { fill(normalizeConfig(null)); setLoading(false); return; }
    getDoc(doc(db, "publicSettings", "businessConfig"))
      .then(s => fill(normalizeConfig(s.exists() ? s.data() : null)))
      .catch(() => fill(normalizeConfig(null)))
      .finally(() => setLoading(false));
  }, []);

  async function save(e) {
    e.preventDefault();
    if (!db) { setError("Firebase is not configured."); return; }
    setError("");
    setMessage("");
    const config = {
      appointmentTypes: parseLines(f.appointmentTypes),
      expenseCategories: parseLines(f.expenseCategories),
      productCategories: parseLines(f.productCategories),
      clothingCategories: parseLines(f.clothingCategories),
      paymentMethods: parseLines(f.paymentMethods),
      customMeasurementFields: parseLines(f.customMeasurementFields),
      serviceOfferings: f.serviceOfferings.map((item, idx) => ({
        id: String(item.id || `service-${idx + 1}`).trim(),
        title: String(item.title || "").trim(),
        description: String(item.description || "").trim(),
        ctaLabel: String(item.ctaLabel || "Explore").trim(),
        target: String(item.target || "#contact").trim()
      })),
      posDiscountLimits: {
        superAdmin: Number(f.posDiscountLimits.superAdmin ?? 100),
        manager: Number(f.posDiscountLimits.manager ?? 25),
        sales: Number(f.posDiscountLimits.sales ?? 15),
        finance: Number(f.posDiscountLimits.finance ?? 15)
      },
      staffRoleMeta: f.staffRoleMeta,
      notificationPreferences: f.notificationPreferences,
      businessRules: {
        currencyCode: String(f.businessRules.currencyCode || "NGN").trim().toUpperCase(),
        currencySymbol: String(f.businessRules.currencySymbol || "₦").trim(),
        taxLabel: String(f.businessRules.taxLabel || "VAT").trim(),
        taxRatePercent: Number(f.businessRules.taxRatePercent || 0),
        defaultDepositPercent: Number(f.businessRules.defaultDepositPercent || 50),
        appointmentCancelNoticeHours: Number(f.businessRules.appointmentCancelNoticeHours || 24),
        lowStockThreshold: Number(f.businessRules.lowStockThreshold || 5)
      },
      stageLabels: diffStageLabels(f.stages),
      termsText: f.termsText.trim(),
      privacyText: f.privacyText.trim()
    };
    const problem = validateConfig(config);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    try {
      await setDoc(doc(db, "publicSettings", "businessConfig"), {
        ...config,
        updatedAt: serverTimestamp(),
        updatedBy: user.uid
      });
      setCachedBusinessConfig(normalizeConfig(config));
      await recordAuditEvent({
        user,
        claims,
        action: "business_config_updated",
        entityType: "settings",
        entityId: "businessConfig",
        summary: `Updated categories, ${config.serviceOfferings.length} website services, ${config.paymentMethods.length} payment methods, ${config.customMeasurementFields.length} custom measurement fields, tax ${config.businessRules.taxRatePercent}%, and POS limits.`
      });
      setMessage("Settings saved. Open forms and public sections pick up changes immediately.");
    } catch (err) {
      setError(err.message || "The settings could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    fill(normalizeConfig(null));
    setMessage("Defaults restored in the form — press Save settings to apply.");
    setError("");
  }

  function updateService(index, key, value) {
    setF(prev => ({
      ...prev,
      serviceOfferings: prev.serviceOfferings.map((item, i) => (i === index ? { ...item, [key]: value } : item))
    }));
  }

  function addService() {
    if (f.serviceOfferings.length >= 12) return;
    setF(prev => ({
      ...prev,
      serviceOfferings: [
        ...prev.serviceOfferings,
        { id: `service-${Date.now()}`, title: "", description: "", ctaLabel: "Enquire now", target: "#contact" }
      ]
    }));
  }

  function removeService(index) {
    if (f.serviceOfferings.length <= 1) return;
    setF(prev => ({
      ...prev,
      serviceOfferings: prev.serviceOfferings.filter((_, i) => i !== index)
    }));
  }

  return <section className="business-settings customer-management" aria-labelledby="cfg-title" data-testid="business-settings">
    <div className="customer-management-heading">
      <div>
        <h3 id="cfg-title">Business Settings & Configuration</h3>
        <p>Configure clothing categories, services, payment methods, currency & tax rules, custom measurement fields, POS limits, notifications, stage names, and legal notices without code releases.</p>
      </div>
    </div>
    {error && <p className="portal-error" role="alert">{error}</p>}
    {message && <p className="portal-success" role="status">{message}</p>}
    {loading ? <p>Loading settings…</p> : <form className="portal-form" onSubmit={save}>
      <div className="settings-two-col">
        <label>Appointment types (1–12, one per line)<textarea rows={5} value={f.appointmentTypes} onChange={e => setF({ ...f, appointmentTypes: e.target.value })} /></label>
        <label>Clothing & collection categories (1–20, one per line)<textarea rows={5} value={f.clothingCategories} onChange={e => setF({ ...f, clothingCategories: e.target.value })} /></label>
        <label>Product & inventory categories (1–30, one per line)<textarea rows={5} value={f.productCategories} onChange={e => setF({ ...f, productCategories: e.target.value })} /></label>
        <label>Expense categories (1–20, one per line)<textarea rows={5} value={f.expenseCategories} onChange={e => setF({ ...f, expenseCategories: e.target.value })} /></label>
        <label>Approved payment methods (1–10, one per line)<textarea rows={4} value={f.paymentMethods} onChange={e => setF({ ...f, paymentMethods: e.target.value })} /></label>
        <label>Custom measurement fields (0–12, e.g. Agbada length, Corset cup)<textarea rows={4} placeholder="Agbada length&#10;Corset cup&#10;Cap circumference" value={f.customMeasurementFields} onChange={e => setF({ ...f, customMeasurementFields: e.target.value })} /></label>
      </div>

      <fieldset className="stage-labels">
        <legend>Currency, Tax & Business Rules</legend>
        <label>Currency code<input maxLength={6} value={f.businessRules.currencyCode} onChange={e => setF({ ...f, businessRules: { ...f.businessRules, currencyCode: e.target.value } })} /></label>
        <label>Currency symbol<input maxLength={4} value={f.businessRules.currencySymbol} onChange={e => setF({ ...f, businessRules: { ...f.businessRules, currencySymbol: e.target.value } })} /></label>
        <label>Tax label (e.g. VAT)<input maxLength={20} value={f.businessRules.taxLabel} onChange={e => setF({ ...f, businessRules: { ...f.businessRules, taxLabel: e.target.value } })} /></label>
        <label>Tax rate (%)<input type="number" min={0} max={50} step="0.1" value={f.businessRules.taxRatePercent} onChange={e => setF({ ...f, businessRules: { ...f.businessRules, taxRatePercent: e.target.value } })} /></label>
        <label>Default deposit (%)<input type="number" min={0} max={100} value={f.businessRules.defaultDepositPercent} onChange={e => setF({ ...f, businessRules: { ...f.businessRules, defaultDepositPercent: e.target.value } })} /></label>
        <label>Appointment notice window (hours)<input type="number" min={0} max={336} value={f.businessRules.appointmentCancelNoticeHours} onChange={e => setF({ ...f, businessRules: { ...f.businessRules, appointmentCancelNoticeHours: e.target.value } })} /></label>
        <label>Low stock warning threshold<input type="number" min={0} max={1000} value={f.businessRules.lowStockThreshold} onChange={e => setF({ ...f, businessRules: { ...f.businessRules, lowStockThreshold: e.target.value } })} /></label>
      </fieldset>

      <fieldset className="stage-labels">
        <legend>POS Discount Limits (maximum % discount per role)</legend>
        {["superAdmin", "manager", "sales", "finance"].map(roleKey => (
          <label key={roleKey}>
            {roleKey} max discount (%)
            <input
              type="number"
              min={0}
              max={100}
              value={f.posDiscountLimits[roleKey] ?? 0}
              onChange={e => setF({ ...f, posDiscountLimits: { ...f.posDiscountLimits, [roleKey]: e.target.value } })}
            />
          </label>
        ))}
      </fieldset>

      <fieldset className="stage-labels">
        <legend>Staff Role Display Titles & Responsibility Notes</legend>
        {Object.keys(DEFAULT_STAFF_ROLE_META).map(roleKey => (
          <label key={roleKey}>
            {roleKey} title
            <input
              maxLength={40}
              value={f.staffRoleMeta?.[roleKey]?.label || ""}
              onChange={e => setF({
                ...f,
                staffRoleMeta: {
                  ...f.staffRoleMeta,
                  [roleKey]: { ...(f.staffRoleMeta[roleKey] || {}), label: e.target.value }
                }
              })}
            />
          </label>
        ))}
      </fieldset>

      <fieldset className="stage-labels">
        <legend>Public Website Services (displayed on Homepage & /services)</legend>
        {f.serviceOfferings.map((service, index) => (
          <div key={service.id || index} className="settings-service-row">
            <label>Service {index + 1} title<input maxLength={60} value={service.title} onChange={e => updateService(index, "title", e.target.value)} /></label>
            <label>CTA label<input maxLength={32} value={service.ctaLabel} onChange={e => updateService(index, "ctaLabel", e.target.value)} /></label>
            <label>Target (#section or /route)<input maxLength={120} value={service.target} onChange={e => updateService(index, "target", e.target.value)} /></label>
            <label style={{ gridColumn: "1 / -1" }}>Description<input maxLength={260} value={service.description} onChange={e => updateService(index, "description", e.target.value)} /></label>
            {f.serviceOfferings.length > 1 && <button type="button" className="portal-submit secondary" onClick={() => removeService(index)}>Remove service {index + 1}</button>}
          </div>
        ))}
        {f.serviceOfferings.length < 12 && <button type="button" className="portal-submit secondary" onClick={addService}>+ Add service offering</button>}
      </fieldset>

      <fieldset className="stage-labels">
        <legend>Notification & Reminder Preferences</legend>
        <label className="portal-check"><input type="checkbox" checked={f.notificationPreferences.orderUpdates} onChange={e => setF({ ...f, notificationPreferences: { ...f.notificationPreferences, orderUpdates: e.target.checked } })} /> Send portal order update notices</label>
        <label className="portal-check"><input type="checkbox" checked={f.notificationPreferences.appointmentReminders} onChange={e => setF({ ...f, notificationPreferences: { ...f.notificationPreferences, appointmentReminders: e.target.checked } })} /> Enable appointment reminder notices</label>
        <label className="portal-check"><input type="checkbox" checked={f.notificationPreferences.paymentUpdates} onChange={e => setF({ ...f, notificationPreferences: { ...f.notificationPreferences, paymentUpdates: e.target.checked } })} /> Send payment verification notices</label>
        <label className="portal-check"><input type="checkbox" checked={f.notificationPreferences.instituteUpdates} onChange={e => setF({ ...f, notificationPreferences: { ...f.notificationPreferences, instituteUpdates: e.target.checked } })} /> Enable Institute notices</label>
        <label className="portal-check"><input type="checkbox" checked={f.notificationPreferences.crmFollowUps} onChange={e => setF({ ...f, notificationPreferences: { ...f.notificationPreferences, crmFollowUps: e.target.checked } })} /> Enable CRM follow-up reminders</label>
      </fieldset>

      <fieldset className="stage-labels">
        <legend>Order stage names (shown to staff and customers; stage logic is unchanged)</legend>
        {PRODUCTION_STAGES.map(([k]) => <label key={k}>{BASE[k]}<input maxLength={60} value={f.stages[k] ?? ""} onChange={e => setF({ ...f, stages: { ...f.stages, [k]: e.target.value } })} /></label>)}
      </fieldset>
      <label>Terms of service (optional; replaces the built-in text. Blank line between paragraphs, "# " starts a heading)<textarea rows={6} value={f.termsText} onChange={e => setF({ ...f, termsText: e.target.value })} /></label>
      <label>Privacy notice (optional; same format)<textarea rows={6} value={f.privacyText} onChange={e => setF({ ...f, privacyText: e.target.value })} /></label>
      <div className="portal-actions">
        <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save settings"}</button>
        <button type="button" onClick={reset}>Restore defaults</button>
      </div>
    </form>}
  </section>;
}

