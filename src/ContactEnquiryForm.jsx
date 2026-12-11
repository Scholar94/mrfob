import React, { useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { Send, MessageCircle } from "lucide-react";
import { db, firebaseReady } from "./firebase.js";

const INITIAL = {
  enquiryType: "general",
  name: "",
  email: "",
  phone: "",
  organisation: "",
  subject: "",
  message: ""
};

export default function ContactEnquiryForm({ whatsapp }) {
  const [form, setForm] = useState(INITIAL);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submittedRef, setSubmittedRef] = useState("");

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmittedRef("");
    const name = form.name.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();
    const subject = form.subject.trim();
    const message = form.message.trim();
    const organisation = form.organisation.trim();

    if (name.length < 2) { setError("Enter your full name."); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError("Enter a valid email address."); return; }
    if (phone && !/^[+0-9\s()-]{7,30}$/.test(phone)) { setError("Enter a valid phone number."); return; }
    if (form.enquiryType === "business" && organisation.length < 2) { setError("Enter your organisation or business name."); return; }
    if (subject.length < 3) { setError("Enter a subject or enquiry topic."); return; }
    if (message.length < 10) { setError("Enter at least 10 characters describing your enquiry."); return; }

    setBusy(true);
    try {
      const reference = "ENQ-" + Date.now().toString().slice(-8);
      if (firebaseReady && db) {
        await addDoc(collection(db, "contactEnquiries"), {
          reference,
          enquiryType: form.enquiryType,
          name: name.slice(0, 120),
          email: email.slice(0, 160),
          phone: phone.slice(0, 40),
          organisation: organisation.slice(0, 160),
          subject: subject.slice(0, 160),
          message: message.slice(0, 2000),
          status: "new",
          createdAt: serverTimestamp()
        });
        setSubmittedRef(reference);
        setForm({ ...INITIAL, enquiryType: form.enquiryType });
      } else {
        throw new Error("Online enquiry storage is not connected right now. Use WhatsApp below so our team receives your message directly.");
      }
    } catch (err) {
      setError(err.message || "Could not submit your enquiry online. You can send it directly via WhatsApp below.");
    } finally {
      setBusy(false);
    }
  }

  const waUrl = whatsapp
    ? whatsapp([
        `Hello MR FOP FASHIONS (${form.enquiryType === "business" ? "Business Enquiry" : "Contact Enquiry"}):`,
        form.name ? `Name: ${form.name}` : "",
        form.organisation ? `Organisation: ${form.organisation}` : "",
        form.subject ? `Subject: ${form.subject}` : "",
        form.message ? `Details: ${form.message}` : ""
      ].filter(Boolean).join("\n"))
    : "https://wa.me/2348055472913";

  return (
    <section className="contact-enquiry-card" aria-labelledby="contact-enquiry-title" data-testid="contact-enquiry-form">
      <div className="contact-enquiry-tabs" role="tablist" aria-label="Enquiry type">
        <button
          type="button"
          role="tab"
          aria-selected={form.enquiryType === "general"}
          className={form.enquiryType === "general" ? "active" : ""}
          onClick={() => { setForm(f => ({ ...f, enquiryType: "general" })); setError(""); }}
        >
          General Contact Form
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={form.enquiryType === "business"}
          className={form.enquiryType === "business" ? "active" : ""}
          onClick={() => { setForm(f => ({ ...f, enquiryType: "business" })); setError(""); }}
        >
          Business &amp; Bulk Enquiry
        </button>
      </div>

      <h3 id="contact-enquiry-title">
        {form.enquiryType === "business" ? "Business, corporate & institutional enquiry" : "Send us a message"}
      </h3>
      <p className="contact-enquiry-lede">
        {form.enquiryType === "business"
          ? "Request a discussion for corporate uniforms, institutional tailoring, bridal parties or bulk garment production."
          : "Ask about bespoke designs, measurements, appointments, ready-to-wear orders or Fashion Institute admissions."}
      </p>

      <form className="contact-enquiry-form" onSubmit={submit}>
        <label>
          Full name
          <input required maxLength={120} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Your full name" />
        </label>
        <label>
          Email address
          <input type="email" required maxLength={160} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" />
        </label>
        <label>
          Telephone / WhatsApp
          <input type="tel" maxLength={40} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="+234 805 000 0000" />
        </label>
        {form.enquiryType === "business" && (
          <label>
            Organisation / company
            <input required maxLength={160} value={form.organisation} onChange={e => setForm({ ...form, organisation: e.target.value })} placeholder="Company, school or organisation name" />
          </label>
        )}
        <label className="contact-enquiry-wide">
          Subject
          <input required maxLength={160} value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} placeholder={form.enquiryType === "business" ? "e.g. Corporate uniforms for 40 staff" : "e.g. Custom Senator outfit enquiry"} />
        </label>
        <label className="contact-enquiry-wide">
          Enquiry details
          <textarea required rows={4} minLength={10} maxLength={2000} value={form.message} onChange={e => setForm({ ...form, message: e.target.value })} placeholder="Share your preferred garments, quantities, dates or questions." />
        </label>
        <div className="contact-enquiry-actions">
          <button type="submit" className="button button-gold" disabled={busy}>
            <Send size={15} /> {busy ? "Sending…" : "Submit enquiry"}
          </button>
          <a className="contact-enquiry-wa" href={waUrl} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={15} /> Send via WhatsApp instead
          </a>
        </div>
      </form>

      {error && <p className="portal-error" role="alert">{error}</p>}
      {submittedRef && (
        <p className="portal-success" role="status">
          Thank you. Your enquiry ({submittedRef}) has been received by MR FOP FASHIONS. Our team will respond shortly.
        </p>
      )}
    </section>
  );
}
