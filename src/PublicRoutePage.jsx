import React from "react";
import { ArrowUpRight, GraduationCap, MapPin, MessageCircle, Phone, Mail, Clock, Scissors } from "lucide-react";
import FabricCatalogue from "./FabricCatalogue.jsx";
import PublicCatalogue from "./PublicCatalogue.jsx";
import NewsletterSignup from "./NewsletterSignup.jsx";
import ContactEnquiryForm from "./ContactEnquiryForm.jsx";
import { PublicWebsiteMedia } from "./WebsiteMedia.jsx";
import { withBase } from "./baseUrl.js";
import { DEFAULT_SERVICE_OFFERINGS } from "./businessConfig.js";

const fallbackFaqs = [
  ["How do I place a bespoke order?", "Contact our team or create a customer account, submit your garment request and reference details, then review the quotation before confirming."],
  ["Can I book a measurement appointment?", "Yes. Create an account and use the appointment section to request a date and time. The team will confirm availability."],
  ["Do you offer fashion training?", "Yes. The MR FOP Fashion Institute offers practical training enquiries and course applications. Contact the team for current intake details."],
  ["How do I pay for an order?", "The team will provide the approved payment instructions with your quotation. Submit a transfer declaration in your account; staff must verify the payment before it is marked as paid."],
  ["Where is the studio located?", "Our studio is in Ijebu Ode, Ogun State, Nigeria. Use the contact page for directions and opening hours."]
];

const courseList = [
  ["Fashion Design Fundamentals", "Design principles, style development, sketching and creative presentation."],
  ["Pattern Drafting and Garment Construction", "Practical pattern development, cutting, sewing and finishing techniques."],
  ["Professional Tailoring", "Measurement, fitting, garment assembly, alterations and quality control."],
  ["Fashion Entrepreneurship", "Customer service, costing, production planning and building a fashion business."]
];

export default function PublicRoutePage({
  path,
  collections = [],
  companyProfile = {},
  publicFaqs = [],
  businessConfig = {},
  onOpenPortalCheckout
}) {
  const companyName = companyProfile.companyName || "MR FOP FASHIONS COMPANY NIGERIA LIMITED";
  const phone = companyProfile.phone || "+234 805 547 2913";
  const email = companyProfile.email || "mrfopvi@gmail.com";
  const address = companyProfile.address || "Bonojo Road, Eka Junction, via Blooms Pharmacy Store, Ijebu Ode, Ogun State, Nigeria";
  const hours = companyProfile.openingHours || "Monday – Saturday · 9:00 AM – 6:00 PM (WAT)";
  const waNumber = String(companyProfile.whatsapp || phone).replace(/\D/g, "").replace(/^0/, "234");
  const whatsapp = "https://wa.me/" + waNumber;
  const selectedCollection = collections.find(item => path === "/collections/" + String(item.type || "").toLowerCase());
  const servicesList = Array.isArray(businessConfig.serviceOfferings) && businessConfig.serviceOfferings.length
    ? businessConfig.serviceOfferings
    : DEFAULT_SERVICE_OFFERINGS;
  const currencySymbol = businessConfig?.businessRules?.currencySymbol || "₦";
  const titleMap = {
    "/about": "About MR FOP FASHIONS",
    "/services": "Our Fashion & Tailoring Services",
    "/gallery": "Fashion Gallery",
    "/collections": "Explore our collections",
    "/collections/men": "Bespoke menswear",
    "/collections/women": "Women's elegance",
    "/collections/bridal": "Bridal and occasion wear",
    "/collections/traditional": "African heritage",
    "/collections/corporate": "Corporate and industrial tailoring",
    "/fabric-gallery": "Fabric gallery",
    "/catalogue": "Catalogue",
    "/fashion-institute": "MR FOP Fashion Institute",
    "/courses": "Courses and practical training",
    "/admissions": "Admissions",
    "/contact": "Visit or contact our studio",
    "/faq": "Frequently asked questions"
  };
  const title = titleMap[path] || "MR FOP FASHIONS";
  const faqs = publicFaqs.length ? publicFaqs.map(item => [item.question || item.title, item.answer || item.response]).filter(row => row[0] && row[1]) : fallbackFaqs;

  const resolveServiceTarget = (target) => {
    const t = String(target || "#contact").trim();
    if (t.startsWith("/")) return withBase(t);
    if (t.startsWith("#")) return withBase("/") + t;
    return t;
  };

  function collectionCards(items) {
    return <div className="standalone-collection-grid">{items.map(item => <article className="standalone-collection-card" key={item.type}>
      <img src={item.image} alt={item.name} loading="lazy" />
      <div><span>{item.type}</span><h3>{item.name}</h3><p>{item.tag}</p><a href={withBase("/collections/" + item.type.toLowerCase())}>Explore collection <ArrowUpRight size={15} /></a></div>
    </article>)}</div>;
  }

  return <div className="standalone-site">
    <div className="standalone-topline">CRAFTED WITH PURPOSE SINCE 2010 <span>IJEBU ODE, OGUN STATE · NIGERIA</span></div>
    <header className="standalone-header">
      <a className="standalone-brand" href={withBase("/")}><img src={withBase("/mr-fop-website-logo.webp")} alt="MR FOP FASHIONS" /></a>
      <nav aria-label="Page navigation">
        <a href={withBase("/")}>Home</a>
        <a href={withBase("/collections")}>Collections</a>
        <a href={withBase("/catalogue")}>Catalogue</a>
        <a href={withBase("/gallery")}>Gallery</a>
        <a href={withBase("/services")}>Services</a>
        <a href={withBase("/fabric-gallery")}>Fabrics</a>
        <a href={withBase("/courses")}>Courses</a>
        <a href={withBase("/about")}>About</a>
        <a href={withBase("/contact")}>Contact</a>
      </nav>
      <div className="standalone-actions"><a href={withBase("/login")}>Sign in</a><a className="standalone-primary" href={withBase("/register")}>Create account</a></div>
    </header>
    <main className="standalone-main">
      <div className="standalone-breadcrumb"><a href={withBase("/")}>Home</a><span>/</span><span>{title}</span></div>
      <section className="standalone-hero">
        <p className="eyebrow"><i /> MR FOP FASHIONS COMPANY NIGERIA LIMITED</p>
        <h1>{title}</h1>
        <p>{path === "/catalogue" ? "Ready-to-wear and signature designs, crafted with care in Ijebu Ode." : "Distinctive fashion. Thoughtful craftsmanship. Professional practical training."}</p>
        <div><a className="button button-gold" href={whatsapp} target="_blank" rel="noreferrer">Speak with our team <MessageCircle size={16} /></a><a className="standalone-text-link" href={withBase("/")}>Return to homepage</a></div>
      </section>

      {path === "/about" && <section className="standalone-content two-column">
        <div>
          <p className="eyebrow">OUR STORY & HERITAGE</p>
          <h2>Confidence, carefully crafted since 2010.</h2>
          <p>{companyProfile.companyHistory || "Founded in 2010 in Ijebu Ode, Ogun State, MR FOP FASHIONS COMPANY NIGERIA LIMITED (RC 1089546) brings together bespoke clothing design, industrial tailoring and practical fashion education under one house."}</p>
          <p>{companyProfile.brandPhilosophy || "We believe every well-made garment should reflect the person wearing it and the purpose for which it was created — blending thoughtful consultation, precision fitting and disciplined craftsmanship."}</p>
          {companyProfile.fashionExpertise && <p><strong>Craft & Expertise:</strong> {companyProfile.fashionExpertise}</p>}
          {companyProfile.leadershipInfo && <p><strong>Leadership:</strong> {companyProfile.leadershipInfo}</p>}
          {companyProfile.trainingOverview && <p><strong>Fashion Training Overview:</strong> {companyProfile.trainingOverview}</p>}
        </div>
        <aside>
          <h3>Our company</h3>
          <p><strong>Mission</strong><br />{companyProfile.mission || "To make customers feel brand new and happy always through excellent and professional services."}</p>
          <p><strong>Vision</strong><br />{companyProfile.vision || "To be recognized as a leading service delivery company providing maximum customer satisfaction."}</p>
          <p><strong>Core values</strong><br />{companyProfile.coreValues || "Craftsmanship, Integrity, Personal Fit, Professional Service, Continuous Learning."}</p>
          <p><strong>Established</strong><br />2010 · Ijebu Ode, Ogun State · RC 1089546</p>
        </aside>
      </section>}

      {path === "/services" && <section className="standalone-content">
        <p className="eyebrow">OUR SERVICES</p>
        <h2>Bespoke craftsmanship, group production and fashion training.</h2>
        <div className="standalone-course-grid">
          {servicesList.map((service, index) => (
            <article key={service.id || service.title}>
              <Scissors />
              <span>0{index + 1}</span>
              <h3>{service.title}</h3>
              <p>{service.description}</p>
              <a href={resolveServiceTarget(service.target)}>{service.ctaLabel || "Explore"} <ArrowUpRight size={14} /></a>
            </article>
          ))}
        </div>
      </section>}

      {path === "/gallery" && <section className="standalone-content">
        <PublicWebsiteMedia />
      </section>}

      {path === "/collections" && <section className="standalone-content"><p className="eyebrow">MADE FOR YOUR MOMENTS</p><h2>Find the collection that fits your occasion.</h2>{collectionCards(collections)}</section>}
      {selectedCollection && <section className="standalone-content two-column">
        <img className="standalone-feature-image" src={selectedCollection.image} alt={selectedCollection.name} />
        <div><p className="eyebrow">{selectedCollection.type} COLLECTION</p><h2>{selectedCollection.name}</h2><p>{selectedCollection.tag}. Work with our team to discuss your preferred style, fabric, fit and finishing details.</p><ul><li>Personal consultation</li><li>Garment and fabric guidance</li><li>Measurement and fitting arrangements</li><li>Quotation before production begins</li></ul><a className="button button-gold" href={whatsapp} target="_blank" rel="noreferrer">Discuss a design <ArrowUpRight size={16} /></a></div>
      </section>}

      {path === "/catalogue" && <section className="standalone-content">
        <p className="eyebrow">READY-TO-WEAR · SIGNATURE DESIGNS</p>
        <PublicCatalogue
          whatsapp={text => whatsapp + "?text=" + encodeURIComponent(text)}
          currencySymbol={currencySymbol}
          onOpenPortalCheckout={() => {
            if (onOpenPortalCheckout) onOpenPortalCheckout();
            else window.location.href = withBase("/customer/new-order");
          }}
        />
      </section>}

      {path === "/fabric-gallery" && <section className="standalone-content"><p className="eyebrow">TEXTURE · COLOUR · CHARACTER</p><h2>Explore available fabric selections.</h2><p>Availability and final pricing are confirmed by our team when your design is discussed.</p><FabricCatalogue /></section>}

      {path === "/fashion-institute" && <section className="standalone-content two-column">
        <div><p className="eyebrow">LEARN A PRACTICAL SKILL</p><h2>Build your fashion skills with guided practice.</h2><p>{companyProfile.trainingOverview || "The MR FOP Fashion Institute is designed around practical learning, guided instruction and the development of useful garment-making skills. Course schedules, intake capacity and fees are confirmed by the Institute team."}</p><a className="button button-gold" href={withBase("/admissions")}>Explore admissions <ArrowUpRight size={16} /></a></div>
        <aside><GraduationCap size={38} /><h3>Practical learning pathway</h3><p>Learn foundational concepts, practise techniques, complete guided tasks and receive feedback from assigned instructors.</p></aside>
      </section>}

      {path === "/courses" && <section className="standalone-content"><p className="eyebrow">COURSE AREAS</p><h2>Practical training pathways.</h2><div className="standalone-course-grid">{courseList.map(([name, description]) => <article key={name}><Scissors /><h3>{name}</h3><p>{description}</p></article>)}</div><p className="standalone-note">Course availability, duration, schedule and fees are confirmed by the Institute before an application is admitted.</p><a className="button button-gold" href={withBase("/admissions")}>Apply for admission <ArrowUpRight size={16} /></a></section>}

      {path === "/admissions" && <section className="standalone-content two-column">
        <div><p className="eyebrow">START YOUR APPLICATION</p><h2>Admission process</h2><ol><li>Review the available course areas.</li><li>Create a customer account or sign in.</li><li>Submit your course and intake enquiry.</li><li>Wait for the Institute team to review capacity and admission status.</li><li>Follow the official payment instructions and wait for payment verification before lesson access is granted.</li></ol><a className="button button-gold" href={withBase("/register")}>Create an account <ArrowUpRight size={16} /></a></div>
        <aside><GraduationCap size={38} /><h3>Need guidance?</h3><p>Contact the Institute team to confirm the current intake, course details and application requirements before making payment.</p><a href={whatsapp} target="_blank" rel="noreferrer">Ask on WhatsApp <ArrowUpRight size={15} /></a></aside>
      </section>}

      {path === "/contact" && <section className="standalone-content">
        <div className="standalone-contact-grid">
          <article><MapPin /><h3>Visit the studio</h3><p>{address}</p><a href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(address)} target="_blank" rel="noreferrer">Get directions <ArrowUpRight size={15} /></a></article>
          <article><Phone /><h3>Telephone</h3><p>{phone}</p><a href={"tel:" + phone.replace(/[^+0-9]/g, "")}>Call our team</a></article>
          <article><Mail /><h3>Email</h3><p>{email}</p><a href={"mailto:" + email}>Send an email</a></article>
          <article><Clock /><h3>Opening hours</h3><p>{hours}</p></article>
        </div>
        <div style={{ marginTop: "28px" }}>
          <ContactEnquiryForm whatsappLink={text => whatsapp + "?text=" + encodeURIComponent(text)} />
        </div>
      </section>}

      {path === "/faq" && <section className="standalone-content"><p className="eyebrow">HELP AND GUIDANCE</p><h2>Answers to common questions.</h2><div className="standalone-faq-list">{faqs.map(([question, answer], index) => <details key={question || index}><summary>{question}</summary><p>{answer}</p></details>)}</div></section>}
    </main>
    <a className="standalone-whatsapp-float" href={whatsapp} target="_blank" rel="noreferrer" aria-label="Contact MR FOP FASHIONS on WhatsApp"><MessageCircle size={22} /></a>
    <footer className="standalone-footer"><div><strong>{companyName}</strong><p>{address}</p></div><div><a href={withBase("/privacy")}>Privacy</a><a href={withBase("/terms")}>Terms</a><a href={withBase("/contact")}>Contact</a></div></footer>
    <NewsletterSignup />
  </div>;
}

