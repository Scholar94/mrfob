import useBusinessConfig from "./useBusinessConfig.js";
import { policyBlocks } from "./businessConfig.js";
import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight, Menu, X, Scissors, Sparkles, GraduationCap, Ruler,
  ShieldCheck, Heart, Phone, MessageCircle, CheckCircle2, Play, UserRound
} from "lucide-react";

import PortalErrorBoundary from "./PortalErrorBoundary.jsx";
import CertificateVerification from "./CertificateVerification.jsx";
import { PublicWebsiteMedia, PublicWebsiteMusic } from "./WebsiteMedia.jsx";
import FabricCatalogue from "./FabricCatalogue.jsx";
import NewsletterSignup from "./NewsletterSignup.jsx";
import PublicRoutePage from "./PublicRoutePage.jsx";
import WelcomeExperience from "./WelcomeExperience.jsx";
import StyleRecommendations from "./StyleRecommendations.jsx";
import ContactEnquiryForm from "./ContactEnquiryForm.jsx";
import { getBasePath, withBase } from "./baseUrl.js";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { db, firebaseReady } from "./firebase.js";

const Portal = lazy(() => import("./Portal.jsx"));

const collections = [
  { name: "Bespoke Menswear", tag: "Precision in every stitch", type: "MEN", image: "https://images.unsplash.com/photo-1593032465175-481ac7f401a0?auto=format&fit=crop&w=1000&q=85" },
  { name: "Women's Elegance", tag: "Designed around you", type: "WOMEN", image: "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1000&q=85" },
  { name: "Bridal & Occasion", tag: "For your unforgettable moments", type: "BRIDAL", image: "https://images.unsplash.com/photo-1594552072238-b8a33785b7a7?auto=format&fit=crop&w=1000&q=85" },
  { name: "African Heritage", tag: "Tradition, tailored beautifully", type: "TRADITIONAL", image: "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=1000&q=85" },
  { name: "Corporate & Industrial", tag: "Professional uniforms and group production", type: "CORPORATE", image: "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=1000&q=85" }
];

const collectionCategories = [
  { slug: "men", title: "Men's collection", intro: "Tailored options across formal, traditional and everyday dressing.", items: ["3-piece suits", "2-piece suits", "Waistcoats", "Designer shirts", "Premium trousers", "Senator wears", "Agbada", "Native attire", "Traditional caps", "Corporate clothing", "Casual wear"] },
  { slug: "women", title: "Women's collection", intro: "A considered range for professional dressing, celebrations and everyday style.", items: ["Corporate suits", "Gowns", "Evening dresses", "Bridal dresses", "Wedding reception dresses", "Skirt and blouse", "Native outfits", "Corporate dresses", "Casual dresses", "Special occasion outfits"] },
  { slug: "bridal", title: "Bridal & special occasions", intro: "Discuss coordinated looks and occasion-specific garments with the fashion team.", items: ["Bridal dresses", "Wedding reception dresses", "Wedding party clothing", "Special occasion outfits", "Customized clothing"] },
  { slug: "traditional", title: "Traditional Nigerian fashion", intro: "Traditional silhouettes and cultural outfits made with considered finishing and fit.", items: ["Agbada", "Senator wears", "Native attire", "Traditional caps", "Traditional wedding outfits", "Coordinated family attire"] },
  { slug: "corporate", title: "Corporate and institutional wear", intro: "Professional clothing and coordinated production for teams, schools and organisations.", items: ["Corporate uniforms", "School uniforms", "Corporate suits", "Industrial tailoring", "Church and ministry outfits", "Bulk institutional garments"] }
];
const services = [
  { icon: Scissors, title: "Bespoke Clothing Design", copy: "Made-to-measure pieces shaped around your style, occasion and personality." },
  { icon: Sparkles, title: "Industrial Tailoring", copy: "Professional garment production for institutions, businesses and groups." },
  { icon: GraduationCap, title: "Fashion Institute", copy: "Practical fashion education for people ready to build a skill and a future." }
];

const ROUTE_DESCRIPTIONS = {
  "/": "Bespoke fashion, bridal wear, industrial tailoring and practical fashion training in Ijebu Ode, Ogun State, Nigeria.",
  "/about": "Learn about MR FOP FASHIONS, our craftsmanship, bespoke clothing, industrial tailoring and practical fashion education in Ijebu Ode.",
  "/services": "Explore bespoke tailoring, custom clothing, ready-to-wear fashion, corporate outfits, alterations and fashion training.",
  "/gallery": "Browse completed bespoke outfits, traditional fashion, corporate wear, wedding creations and behind-the-scenes work.",
  "/collections": "Explore bespoke menswear, women's fashion, bridal and occasion wear, African heritage and corporate tailoring.",
  "/collections/men": "Explore bespoke menswear and made-to-measure clothing from MR FOP FASHIONS in Ijebu Ode, Nigeria.",
  "/collections/women": "Discover women's bespoke fashion, elegant outfits and occasion wear tailored around your style.",
  "/collections/bridal": "Discuss bridal and special occasion outfits with the MR FOP FASHIONS design team.",
  "/collections/traditional": "Explore African heritage clothing and traditional styles crafted with care by MR FOP FASHIONS.",
  "/collections/corporate": "Professional uniforms, corporate garments and group production from MR FOP FASHIONS.",
  "/fabric-gallery": "Explore fabric colours and textures for bespoke garments. Final availability and pricing are confirmed by our team.",
  "/catalogue": "Browse the MR FOP FASHIONS catalogue: ready-to-wear and signature designs with sizes, colours, fabrics and prices. Enquire on WhatsApp.",
  "/fashion-institute": "Learn practical fashion design, tailoring and garment construction at the MR FOP Fashion Institute.",
  "/courses": "Explore practical fashion design, pattern drafting, garment construction, tailoring and entrepreneurship courses.",
  "/admissions": "Learn about the MR FOP Fashion Institute application and admissions process.",
  "/contact": "Contact or visit MR FOP FASHIONS in Ijebu Ode, Ogun State, Nigeria.",
  "/faq": "Find answers about bespoke orders, measurements, appointments, payments and fashion training."
};

function setRouteMetadata(title, description, path, noIndex = false) {
  document.title = title;
  const setContent = (selector, value) => {
    const element = document.querySelector(selector);
    if (element) element.setAttribute("content", value);
  };
  setContent('meta[name="description"]', description);
  setContent('meta[name="robots"]', noIndex ? "noindex,nofollow" : "index,follow,max-image-preview:large");
  setContent('meta[property="og:title"]', title);
  setContent('meta[property="og:description"]', description);
  setContent('meta[name="twitter:title"]', title);
  setContent('meta[name="twitter:description"]', description);
  const basePath = import.meta.env.BASE_URL.endsWith("/") ? import.meta.env.BASE_URL.slice(0, -1) : import.meta.env.BASE_URL;
  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical) canonical.href = new URL(basePath + (path === "/" ? "/" : path), window.location.origin).href;
  setContent('meta[property="og:url"]', window.location.href);
}

export default function App() {
  const [menu, setMenu] = useState(false);
  const [standalonePage, setStandalonePage] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installMessage, setInstallMessage] = useState("");
  const [musicNotice, setMusicNotice] = useState(false);
  useEffect(() => {
    try {
      if (window.localStorage.getItem("mrfop-music-panel") === "show" && window.sessionStorage.getItem("mrfop-welcome-seen") === "1") setMusicNotice(true);
    } catch {}
  }, []);
  const [portalOpen, setPortalOpen] = useState(false);
  const [initialPortalMode, setInitialPortalMode] = useState("login");
  const [initialPortalSection, setInitialPortalSection] = useState("");
  const businessConfig = useBusinessConfig();
  const [policyOpen, setPolicyOpen] = useState("");
  const [publicReviews, setPublicReviews] = useState([]);
  const [publicFaqs, setPublicFaqs] = useState([]);
  const [companyProfile, setCompanyProfile] = useState({});
  const companyName = companyProfile.companyName || "MR FOP FASHIONS COMPANY NIGERIA LIMITED";
  const companyPhone = companyProfile.phone || "+234 805 547 2913";
  const companyEmail = companyProfile.email || "mrfopvi@gmail.com";
  const companyAddress = companyProfile.address || "Bonojo Road, Eka Junction, via Blooms Pharmacy Store, Ijebu Ode, Ogun State, Nigeria";
  const companyHours = companyProfile.openingHours || "Monday – Saturday · 9:00 AM – 6:00 PM (WAT)";
  const companyMission = companyProfile.mission || "To make customers feel brand new and happy always through excellent and professional services.";
  const companyVision = companyProfile.vision || "To be recognized as a leading service delivery company providing maximum customer satisfaction.";
  const companyScope = companyProfile.businessScope || "Clothing designing and industrial tailoring, alongside the MR FOP FASHIONS Fashion Institute and professional fashion training.";
  const companyWhatsappDigits = String(companyProfile.whatsapp || "+234 805 547 2913").replace(/\D/g, "");
  const whatsappLink = message => "https://wa.me/" + companyWhatsappDigits + "?text=" + encodeURIComponent(message);
  const companyWa = whatsappLink("Hello MR FOP FASHIONS, I would like to make an enquiry.");
  const dialogRef = useRef(null);
  const returnFocusRef = useRef(null);
  useEffect(() => {
    const basePath = getBasePath();
    const routeFromFallback = new URLSearchParams(window.location.search).get("__route");
    const rawPath = routeFromFallback || (basePath && window.location.pathname.startsWith(basePath) ? (window.location.pathname.slice(basePath.length) || "/") : (window.location.pathname || "/"));
    const path = rawPath.length > 1 && rawPath.endsWith("/") ? rawPath.slice(0, -1) : rawPath;
    if (routeFromFallback) window.history.replaceState({}, "", withBase(path.startsWith("/") ? path : "/" + path));
    const publicRoutes = {
      "/": ["home", "MR FOP FASHIONS | Premium Bespoke Fashion"],
      "/about": ["about", "About MR FOP FASHIONS"],
      "/services": ["services", "Our Services | MR FOP FASHIONS"],
      "/gallery": ["gallery", "Fashion Gallery | MR FOP FASHIONS"],
      "/collections": ["collections", "Fashion Collections | MR FOP FASHIONS"],
      "/collections/men": ["collection-men", "Men's Fashion | MR FOP FASHIONS"],
      "/collections/women": ["collection-women", "Women's Fashion | MR FOP FASHIONS"],
      "/collections/bridal": ["collection-bridal", "Bridal Fashion | MR FOP FASHIONS"],
      "/collections/traditional": ["collection-traditional", "Traditional Fashion | MR FOP FASHIONS"],
      "/collections/corporate": ["collection-corporate", "Corporate and Industrial Tailoring | MR FOP FASHIONS"],
      "/fabric-gallery": ["fabric-gallery", "Fabric Gallery | MR FOP FASHIONS"],
      "/catalogue": ["catalogue", "Product Catalogue | MR FOP FASHIONS"],
      "/fashion-institute": ["institute", "Fashion Institute | MR FOP FASHIONS"],
      "/courses": ["courses", "Fashion Courses | MR FOP FASHIONS"],
      "/admissions": ["admissions", "Fashion Institute Admissions | MR FOP FASHIONS"],
      "/contact": ["contact", "Contact MR FOP FASHIONS"],
      "/faq": ["faq", "Frequently Asked Questions | MR FOP FASHIONS"]
    };
    if (path === "/privacy" || path === "/terms") {
      setPortalOpen(false);
      setPolicyOpen(path === "/privacy" ? "privacy" : "terms");
      setRouteMetadata(path === "/privacy" ? "Privacy Notice | MR FOP FASHIONS" : "Terms of Service | MR FOP FASHIONS", path === "/privacy" ? "Read the MR FOP FASHIONS privacy notice and learn how account and customer information is handled." : "Read the terms governing use of the MR FOP FASHIONS website and account services.", path);
      return;
    }
    if (path === "/register" || path === "/login" || path.startsWith("/customer/") || path.startsWith("/student/") || path.startsWith("/admin/")) {
      setPolicyOpen("");
      setInitialPortalMode(path === "/register" ? "register" : "login");
      setInitialPortalSection(path.startsWith("/customer/") || path.startsWith("/student/") || path.startsWith("/admin/") ? path.slice(1).replaceAll("/", "-") : "");
      setPortalOpen(true);
      setRouteMetadata(path === "/register" ? "Create Account | MR FOP FASHIONS" : path === "/login" ? "Sign In | MR FOP FASHIONS" : "Account Portal | MR FOP FASHIONS", "Secure customer and staff account access for MR FOP FASHIONS.", path, true);
      return;
    }
    const route = publicRoutes[path];
    if (route) {
      setPortalOpen(false);
      setPolicyOpen("");
      setStandalonePage(route[0] === "home" ? "" : path);
      setRouteMetadata(route[1], ROUTE_DESCRIPTIONS[path] || "Discover MR FOP FASHIONS bespoke clothing, tailoring and fashion education.", path);
      if (route[0] === "home") window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    setStandalonePage("");
    setNotFound(true);
    setRouteMetadata("Page Not Found | MR FOP FASHIONS", "The requested page could not be found on the MR FOP FASHIONS website.", path, true);
    window.requestAnimationFrame(() => document.getElementById("home")?.scrollIntoView({ behavior: "auto" }));
  }, []);
  useEffect(() => {
    if (!firebaseReady || !db) return;
    let active = true;
    getDocs(query(collection(db, "publicFAQs"), where("active", "==", true)))
      .then(snapshot => {
        if (active) setPublicFaqs(snapshot.docs.map(row => ({ id: row.id, ...row.data() })).sort((a,b) => Number(a.order || 0) - Number(b.order || 0)));
      })
      .catch(() => { if (active) setPublicFaqs([]); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!firebaseReady || !db) return;
    let active = true;
    getDoc(doc(db, "publicSettings", "siteProfile"))
      .then(snapshot => { if (active && snapshot.exists()) setCompanyProfile(snapshot.data()); })
      .catch(() => {});
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!firebaseReady || !db) return;
    let active = true;
    getDocs(query(collection(db, "reviews"), where("status", "==", "approved")))
      .then(snapshot => {
        if (!active) return;
        const rows = snapshot.docs.map(item => ({ id: item.id, ...item.data() }))
          .filter(item => Number.isInteger(item.rating) && item.rating >= 1 && item.rating <= 5 && typeof item.comment === "string")
          .sort((a,b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
          .slice(0, 6);
        setPublicReviews(rows);
      })
      .catch(() => { if (active) setPublicReviews([]); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const handler = e => { e.preventDefault(); setInstallPrompt(e); };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);
  useEffect(() => {
    if (!policyOpen && !musicNotice) return;
    returnFocusRef.current = document.activeElement;
    const dialog = dialogRef.current;
    const focusable = () => dialog?.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])') || [];
    focusable()[0]?.focus();
    function handleDialogKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        setPolicyOpen("");
        setMusicNotice(false);
        return;
      }
      if (event.key !== "Tab") return;
      const items = Array.from(focusable());
      if (!items.length) { event.preventDefault(); dialog?.focus(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog?.contains(document.activeElement))) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog?.contains(document.activeElement))) {
        event.preventDefault(); first.focus();
      }
    }
    document.addEventListener("keydown", handleDialogKeyDown);
    return () => {
      document.removeEventListener("keydown", handleDialogKeyDown);
      if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus();
    };
  }, [policyOpen, musicNotice]);
  async function install() {
    if (!installPrompt) {
      setInstallMessage("To install MR FOP FASHIONS, open your browser menu and choose Install app or Add to Home screen. The exact wording depends on your browser.");
      return;
    }
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      setInstallMessage(choice?.outcome === "accepted" ? "The installation prompt was accepted. Follow your browser instructions to finish." : "Installation was not completed. You can try again from your browser menu.");
    } catch (error) {
      setInstallMessage("The installation prompt is unavailable right now. Please use your browser menu to install or add this site to your home screen.");
    } finally {
      setInstallPrompt(null);
    }
  }
  function handleIndustrialEnquiry(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const message = [
      "Hello MR FOP FASHIONS, I would like to discuss an institutional or group tailoring project.",
      "",
      "Contact person: " + data.get("contactName"),
      "Organisation/group: " + data.get("organisation"),
      "Project type: " + data.get("projectType"),
      "Estimated quantity: " + data.get("quantity"),
      "Project location: " + data.get("projectLocation"),
      "Preferred timeline: " + (data.get("timeline") || "To be discussed"),
      "Project details: " + data.get("projectDetails"),
      "",
      "Please guide me on the next steps, quotation requirements and consultation."
    ].join("\n");
    window.open(whatsappLink(message), "_blank", "noopener,noreferrer");
    form.reset();
  }
  const close = () => setMenu(false);
  const closePortal = () => {
    setPortalOpen(false);
    const homeHref = withBase("/");
    if (window.location.pathname !== homeHref) {
      window.history.replaceState({}, "", homeHref);
      document.title = "MR FOP FASHIONS | Premium Bespoke Fashion";
    }
  };
  const openPortalCheckout = () => {
    setStandalonePage("");
    setInitialPortalMode("login");
    setInitialPortalSection("customer-new-order");
    setPortalOpen(true);
  };
  if (standalonePage) return <PublicRoutePage path={standalonePage} collections={collections} companyProfile={companyProfile} publicFaqs={publicFaqs} businessConfig={businessConfig} onOpenPortalCheckout={openPortalCheckout}/>;
  if (notFound) return <main style={{minHeight:"100svh",display:"grid",placeItems:"center",padding:"32px",background:"#f7f3ec",color:"#1e1b19",textAlign:"center"}}><div style={{maxWidth:"560px"}}><p style={{letterSpacing:"3px",fontSize:"11px",fontWeight:700}}>MR FOP FASHIONS</p><p style={{fontSize:"clamp(72px,15vw,130px)",lineHeight:1,margin:"12px 0",fontFamily:"Georgia,serif"}}>404</p><h1 style={{fontFamily:"Georgia,serif",fontSize:"clamp(28px,5vw,42px)",fontWeight:500}}>This page could not be found.</h1><p style={{lineHeight:1.8,color:"#76636a"}}>The address may be incorrect, or the page may have moved. You can return to the homepage and continue exploring our services.</p><a href={withBase("/")} style={{display:"inline-block",marginTop:"18px",padding:"14px 24px",background:"#35302c",color:"#ffffff",textDecoration:"none",letterSpacing:"1px",fontSize:"12px"}}>RETURN TO HOMEPAGE</a></div></main>;

  return <div className="site-shell">
    {(window.location.pathname === import.meta.env.BASE_URL || window.location.pathname === import.meta.env.BASE_URL.replace(/\/$/, "")) && <WelcomeExperience/>}
    <div className="announcement"><span>CRAFTED WITH PURPOSE SINCE 2010</span><span>IJEBU ODE, OGUN STATE · NIGERIA</span></div>
    <header className="header">
      <a className="brand" href="#home" aria-label="MR FOP FASHIONS home"><img className="brand-image" src={withBase("/mr-fop-website-logo.webp")} alt="MR FOP FASHIONS COMPANY" /></a>
      <button className="mobile-menu" type="button" onClick={() => setMenu(!menu)} aria-label={menu ? "Close navigation" : "Open navigation"} aria-expanded={menu} aria-controls="primary-navigation">{menu ? <X/> : <Menu/>}</button>
      <nav id="primary-navigation" className={menu ? "nav nav-open" : "nav"}>
        <a href="#collections" onClick={close}>Collections</a><a href={withBase("/catalogue")} onClick={close}>Catalogue</a><a href="#fabric-gallery" onClick={close}>Fabrics</a><a href="#style-recommendations" onClick={close}>Style finder</a><a href="#services" onClick={close}>What We Do</a><a href="#why-us" onClick={close}>Why MR FOP</a><a href="#how-to-order" onClick={close}>How to Order</a>
        <a href="#institute" onClick={close}>Fashion Institute</a><a href="#about" onClick={close}>About</a><a href="#story" onClick={close}>Our Story</a>
        <a href="#contact" onClick={close}>Contact</a>
        <button className="account-cta" onClick={() => {setPortalOpen(true);close();}}><UserRound size={15}/> My Account</button>
        <a className="nav-cta" href={companyWa} target="_blank" rel="noreferrer">Book a Consultation <ArrowUpRight size={15}/></a>
      </nav>
    </header>
    <a className="skip-link" href="#main-content">Skip to main content</a>
    <main id="main-content" tabIndex="-1">
      <section className="hero" id="home">
        <div className="hero-photo"/><div className="hero-shade"/>
        <div className="hero-content"><p className="eyebrow light"><i/> THE ART OF PERSONAL STYLE</p>
          <h1>Wear your<br/><em>confidence.</em></h1>
          <p className="hero-lede">Distinctive fashion. Thoughtful craftsmanship. A fit that feels like it was made for you — because it was.</p>
          <div className="hero-actions"><a className="button button-gold" href="#collections">Explore our collections <ArrowUpRight size={17}/></a><a className="text-link" href="#story">Discover our story →</a></div>
        </div>
        <div className="hero-caption"><span>01 / 04</span><span>THE MR FOP SIGNATURE</span></div>
        <div className="hero-seal"><span>EST.</span><b>2010</b><small>IJEBU ODE</small></div>
      </section>
      <section className="welcome section-pad" id="story">
        <div className="welcome-label"><span className="eyebrow">A HOUSE BUILT ON CRAFT</span><i/></div>
        <div><h2>Welcome to a world where <em>every detail matters.</em></h2>
          <p className="intro">MR FOP FASHIONS COMPANY NIGERIA LIMITED is a fashion design and industrial tailoring company established in 2010. We bring creativity, precision and professional service together to help every client feel brand new.</p>
          <div className="welcome-bottom"><p>From bespoke menswear and women's elegance to bridal creations, traditional attire and professional training, we make style personal.</p><a className="round-link" href="#services" aria-label="Explore services"><ArrowUpRight/></a></div>
        </div>
      </section>
      <section className="about-company section-pad" id="about">
        <div className="about-company-heading"><p className="eyebrow"><i/> OUR COMPANY · RC 1089546</p><h2>Built on service.<br/><em>Driven by excellence.</em></h2><p>{companyProfile.companyHistory || `Established in 2010, ${companyName} brings clothing design, industrial tailoring and professional fashion training together under one company.`}</p></div>
        <div className="about-company-details">
          <article><span>OUR MISSION</span><p>{companyMission}</p></article>
          <article><span>OUR VISION</span><p>{companyVision}</p></article>
          <article><span>WHAT WE DO</span><p>{companyScope}</p></article>
          <article><span>CORE VALUES & PHILOSOPHY</span><p>{companyProfile.coreValues || "Craftsmanship, Integrity, Personal Fit & Customer Happiness."} {companyProfile.brandPhilosophy || ""}</p></article>
          <article><span>EXPERTISE & TRAINING</span><p>{companyProfile.fashionExpertise || "Bespoke menswear, women's elegance, bridal couture, Nigerian heritage attire, and corporate production."} {companyProfile.trainingOverview || ""}</p></article>
          {companyProfile.leadershipInfo && <article><span>LEADERSHIP & HERITAGE</span><p>{companyProfile.leadershipInfo}</p></article>}
        </div>
      </section>
      <section className="collections section-pad" id="collections">
        <div className="section-heading"><div><p className="eyebrow"><i/> MADE FOR YOUR MOMENTS</p><h2>Find your <em>signature.</em></h2></div><p>Explore expressions of style, made with care and finished with intention.</p></div>
        <div className="collection-grid">{collections.map(item => <a className="collection-card" href={companyWa} target="_blank" rel="noreferrer" key={item.name}>
          <img src={item.image} alt={item.name} loading="lazy"/><div className="collection-overlay"/><span className="collection-type">{item.type}</span>
          <div className="collection-info"><div><h3>{item.name}</h3><p>{item.tag}</p></div><span className="collection-arrow"><ArrowUpRight/></span></div>
        </a>)}</div>
      </section>

      <section className="collection-categories section-pad" id="collection-categories">
        <div className="section-heading"><div><p className="eyebrow"><i/> EXPLORE THE DETAILS</p><h2>Collections with <em>character.</em></h2></div><p>Choose a category to start a conversation with our team. Specific styles, fabrics, availability, pricing and timelines are confirmed during consultation.</p></div>
        <div className="category-grid">{collectionCategories.map(group => <article className="category-panel" id={"collection-" + group.slug} key={group.title}>
          <div className="category-panel-heading"><span>MR FOP · COLLECTIONS</span><h3>{group.title}</h3><p>{group.intro}</p></div>
          <ul>{group.items.map(item => <li key={item}><a href={whatsappLink("Hello MR FOP FASHIONS, I would like to enquire about " + item + ". Please guide me on the available options.")} target="_blank" rel="noreferrer">{item}<ArrowUpRight size={14}/></a></li>)}</ul>
        </article>)}</div>
        <p className="category-disclaimer">This is a service and style category guide, not a live inventory or a confirmation that every design is currently available.</p>
      </section>
      <StyleRecommendations createWhatsAppLink={whatsappLink} />
      <PublicWebsiteMedia />
      <FabricCatalogue />
      <section className="quote-band"><div className="quote-mark">“</div><p>Our mission is simple: to make every customer feel <em>brand new and happy</em> through excellence and professional service.</p><span>THE MR FOP PROMISE</span></section>
      <section className="services section-pad" id="services">
        <div className="section-heading"><div><p className="eyebrow"><i/> OUR EXPERTISE</p><h2>Craft. Create. <em>Become.</em></h2></div><p>Bespoke craftsmanship, ready-to-wear, group production and practical fashion education.</p></div>
        <div className="service-grid">{(businessConfig.serviceOfferings?.length ? businessConfig.serviceOfferings : services.map((s, idx) => ({ id: String(idx), title: s.title, description: s.copy, ctaLabel: "Discover more", target: idx === 2 ? "#institute" : "" }))).map((item, i) => {
          const icons = [Scissors, Sparkles, Ruler, ShieldCheck, Heart, GraduationCap];
          const Icon = icons[i % icons.length];
          const rawTarget = String(item.target || "").trim();
          const href = rawTarget ? (rawTarget.startsWith("/") ? withBase(rawTarget) : rawTarget) : companyWa;
          const external = !rawTarget || rawTarget.startsWith("http");
          return <article className="service-card" key={item.id || item.title}><span className="service-number">{String(i + 1).padStart(2, "0")}</span><div className="service-icon"><Icon size={25}/></div><h3>{item.title}</h3><p>{item.description}</p><a href={href} target={external ? "_blank" : undefined} rel={external ? "noreferrer" : undefined} className="service-link">{item.ctaLabel || "Discover more"} <ArrowUpRight size={16}/></a></article>;
        })}</div>
      </section>
      <section className="why-us section-pad" id="why-us">
        <div className="section-heading"><div><p className="eyebrow"><i/> THE DIFFERENCE IS IN THE DETAIL</p><h2>Why choose <em>MR FOP?</em></h2></div><p>A fashion partner for personal style, coordinated production and professional learning.</p></div>
        <div className="why-us-grid">
          <article><span>01</span><div><h3>Established experience</h3><p>Building our fashion and tailoring practice since 2010, with a mission centred on professional service and customer satisfaction.</p></div></article>
          <article><span>02</span><div><h3>Personal and group solutions</h3><p>From individual bespoke garments to uniforms and coordinated group projects, discuss the scope with one fashion team.</p></div></article>
          <article><span>03</span><div><h3>Consultation before commitment</h3><p>We review garment details, measurements, quantities and preferences before confirming the quotation and proposed schedule.</p></div></article>
          <article><span>04</span><div><h3>Learning alongside practice</h3><p>Our Fashion Institute provides a pathway to enquire about online learning and onsite practical fashion training.</p></div></article>
          <article><span>05</span><div><h3>A guided customer journey</h3><p>Customers can use the account portal to submit requests, keep measurement profiles and follow available order and appointment updates.</p></div></article>
          <article><span>06</span><div><h3>Direct communication</h3><p>Speak with the team about your needs, ask questions and clarify the next steps before a project is accepted.</p></div></article>
        </div>
        <div className="why-us-action"><p>Have a garment, group order or training goal in mind?</p><a className="button button-gold" href={companyWa} target="_blank" rel="noreferrer">Talk to our team <ArrowUpRight size={17}/></a></div>
      </section>
      <section className="institute" id="institute"><div className="institute-photo"><img src="https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=1200&q=85" alt="Fashion design and creative training" loading="lazy"/></div>
        <div className="institute-content"><img className="institute-brand-logo" src={withBase("/mr-fop-fashion-institute-logo.webp")} alt="MR FOP Fashion Institute" /><p className="eyebrow light"><i/> LEARN A SKILL. BUILD A FUTURE.</p><h2>Turn your passion<br/>into <em>your profession.</em></h2>
          <p>Our Fashion Institute is the learning arm of MR FOP FASHIONS. Whether you are starting from the beginning or developing your craft, take the next step with practical fashion training.</p>
          <div className="training-points" id="courses"><span><CheckCircle2/> Online learning pathway</span><span><CheckCircle2/> Onsite practical training</span><span><CheckCircle2/> Guided professional development</span></div>
          <div className="institute-actions" id="admissions"><a href={companyWa} target="_blank" rel="noreferrer" className="button button-gold">Ask about training <ArrowUpRight size={17}/></a><button type="button" className="button institute-account-button" onClick={() => setPortalOpen(true)}><UserRound size={16}/> Open learner account</button></div>
        </div>
      </section>
      <section className="industrial section-pad" id="industrial">
        <div className="section-heading"><div><p className="eyebrow"><i/> MADE FOR TEAMS AND ORGANISATIONS</p><h2>Industrial & <em>corporate tailoring.</em></h2></div><p>Professional clothing solutions for organisations, teams and coordinated groups. Share your requirements with our team for a tailored discussion.</p></div>
        <div className="industrial-grid">
          <article><span>01</span><h3>Corporate uniforms</h3><p>Coordinated workwear shaped around your organisation's identity, staff roles and practical needs.</p><a href={whatsappLink("Hello MR FOP FASHIONS, I would like to enquire about corporate uniforms for our organisation.")} target="_blank" rel="noreferrer">Discuss corporate uniforms <ArrowUpRight size={15}/></a></article>
          <article><span>02</span><h3>School uniforms</h3><p>Enquire about schoolwear requirements, garment specifications, sizing arrangements and coordinated orders.</p><a href={whatsappLink("Hello MR FOP FASHIONS, I would like to discuss school uniform production.")} target="_blank" rel="noreferrer">Discuss school uniforms <ArrowUpRight size={15}/></a></article>
          <article><span>03</span><h3>Institutional clothing</h3><p>Uniform and clothing enquiries for institutions, associations and organised teams, subject to project review.</p><a href={whatsappLink("Hello MR FOP FASHIONS, I would like to enquire about institutional clothing.")} target="_blank" rel="noreferrer">Discuss institutional orders <ArrowUpRight size={15}/></a></article>
          <article><span>04</span><h3>Wedding party clothing</h3><p>Coordinate clothing enquiries for wedding parties and groups, with styles and quantities discussed together.</p><a href={whatsappLink("Hello MR FOP FASHIONS, I would like to enquire about wedding party clothing.")} target="_blank" rel="noreferrer">Plan wedding party outfits <ArrowUpRight size={15}/></a></article>
          <article><span>05</span><h3>Customized group orders</h3><p>Discuss matching or individually customized garments, group measurements, fabric choices and project details.</p><a href={whatsappLink("Hello MR FOP FASHIONS, I would like to discuss customized clothing for a group.")} target="_blank" rel="noreferrer">Discuss a group order <ArrowUpRight size={15}/></a></article>
          <article><span>06</span><h3>Production coordination</h3><p>Review specifications, quantities, fitting arrangements and proposed timelines before any project is accepted.</p><a href={whatsappLink("Hello MR FOP FASHIONS, I would like to discuss production coordination for a tailoring project.")} target="_blank" rel="noreferrer">Plan your production <ArrowUpRight size={15}/></a></article>
        </div>
        <div className="industrial-enquiry">
          <div className="industrial-enquiry-intro"><p className="eyebrow"><i/> START A PROJECT DISCUSSION</p><h3>Tell us what your team <em>needs.</em></h3><p>Share the initial details below. Your message will open in WhatsApp for you to review and send. This form does not submit or store information on this website.</p></div>
          <form className="industrial-enquiry-form" onSubmit={handleIndustrialEnquiry}>
            <label>Contact person's name<input name="contactName" autoComplete="name" required maxLength="100" placeholder="Your full name"/></label>
            <label>Organisation or group<input name="organisation" required maxLength="120" placeholder="School, company, association or group"/></label>
            <label>Project type<select name="projectType" required defaultValue=""><option value="" disabled>Select a project type</option><option>Corporate uniforms</option><option>School uniforms</option><option>Institutional clothing</option><option>Wedding-party clothing</option><option>Customized group orders</option><option>Other tailoring project</option></select></label>
            <label>Estimated quantity<input name="quantity" required maxLength="60" placeholder="e.g. 25 sets or to be confirmed"/></label>
            <label>Project location<input name="projectLocation" required maxLength="120" placeholder="Town / State"/></label>
            <label>Preferred timeline<input name="timeline" maxLength="100" placeholder="When would you like to discuss or start?"/></label>
            <label className="industrial-enquiry-wide">Project details<textarea name="projectDetails" required minLength="10" maxLength="1200" rows="4" placeholder="Describe garment types, sizes, fabrics, branding or any other requirements."/></label>
            <div className="industrial-enquiry-submit"><p>Review and send the prepared enquiry in WhatsApp. Pricing and timelines are confirmed only after company review.</p><button className="button button-gold" type="submit">Prepare WhatsApp enquiry <ArrowUpRight size={17}/></button></div>
          </form>
        </div>
        <p className="industrial-note">Every institutional or group project is subject to a requirements review and written confirmation of scope, pricing and schedule. Enquiry does not constitute order acceptance.</p>
      </section>
      <section className="how-to-order section-pad" id="how-to-order">
        <div className="section-heading"><div><p className="eyebrow"><i/> YOUR JOURNEY WITH MR FOP</p><h2>From first idea to <em>final fitting.</em></h2></div><p>A simple, guided process helps us understand what you need before a garment or project is confirmed.</p></div>
        <div className="order-steps">
          <article><span>01</span><h3>Tell us your idea</h3><p>Choose a collection or describe the garment, occasion, quantity and style you have in mind.</p></article>
          <article><span>02</span><h3>Discuss details</h3><p>Our team can discuss fabric, colour, measurements, reference designs and whether an in-person fitting is needed.</p></article>
          <article><span>03</span><h3>Review your quotation</h3><p>For a custom request, we review the requirements and provide a quotation for your approval. A request is not a confirmed price or completion date.</p></article>
          <article><span>04</span><h3>Confirm and create</h3><p>After the agreed details and payment arrangements are confirmed, the order can move into production.</p></article>
          <article><span>05</span><h3>Fitting and collection</h3><p>We coordinate any required fitting, agreed adjustments and collection or delivery arrangements with you.</p></article>
        </div>
        <div className="order-steps-action"><p>Ready to discuss a bespoke or group order?</p><a className="button button-gold" href={companyWa} target="_blank" rel="noreferrer">Discuss your order <ArrowUpRight size={17}/></a></div>
      </section>
      {publicReviews.length > 0 && <section className="testimonials section-pad" id="customer-stories">
        <div className="section-heading"><div><p className="eyebrow"><i/> CUSTOMER EXPERIENCES</p><h2>Words from our <em>customers.</em></h2></div><p>Reviews are shared only after a completed order and administrative moderation.</p></div>
        <div className="testimonial-grid">{publicReviews.map(review=><article className="testimonial-card" key={review.id}>
          <div className="testimonial-rating" aria-label={review.rating + " out of 5 stars"}>{"★".repeat(review.rating)}{"☆".repeat(5-review.rating)}</div>
          <blockquote>{review.comment}</blockquote>
          <p className="testimonial-author">{String(review.customerName || "Verified customer").trim().split(/\s+/)[0]} <span>· Verified order</span></p>
        </article>)}</div>
      </section>}
      <section className="faq section-pad" id="faq">
        <div className="section-heading"><div><p className="eyebrow"><i/> GOOD TO KNOW</p><h2>Frequently asked <em>questions.</em></h2></div><p>Helpful information before you place a request or visit the fashion house.</p></div>
        {publicFaqs.length ? <div className="faq-list">{publicFaqs.map(item => <details key={item.id}><summary>{item.question}</summary><p>{item.answer}</p></details>)}</div> : <div className="faq-list">
<details><summary>How do I place a bespoke clothing order?</summary><p>Open My Account to submit a custom order request, or contact the team on WhatsApp. Share the garment type, fabric and colour preferences, quantity, measurement arrangement and your preferred date. The team will review the request and provide a quotation where applicable.</p></details>
          <details><summary>Is the price or completion date confirmed when I submit a request?</summary><p>No. A submitted request is an enquiry for review. The price, production schedule and collection or delivery arrangements must be discussed and confirmed by the company before the order is treated as confirmed.</p></details>
          <details><summary>Can I book an appointment for measurements or fitting?</summary><p>Yes. Use My Account to request an appointment and select your preferred date and time. Your appointment remains pending until the company confirms it or proposes an alternative.</p></details>
          <details><summary>Do I need to visit the fashion house?</summary><p>It depends on the garment and the measurement information available. Some requests may require an in-person measurement or fitting. The team will advise you during the order discussion.</p></details>
          <details><summary>Do you handle uniforms and group orders?</summary><p>Yes. You can enquire about corporate uniforms, coordinated group clothing and bulk tailoring. Project specifications, quantities, pricing and proposed timelines are reviewed before acceptance.</p></details>
          <details><summary>How can I enquire about fashion training?</summary><p>Contact the team through WhatsApp or submit a Fashion Institute enquiry from your customer account. Course availability, mode, fees and admission details should be confirmed directly with the institute.</p></details>
          <details><summary>How do I make a payment for an order?</summary><p>Where bank-transfer instructions are provided in your signed-in account, follow the current details shown there and submit a payment declaration for review. A declaration is not proof that funds have been received; the company must verify the transfer before it is recorded as paid.</p></details>
          <details><summary>Can I follow the progress of my order?</summary><p>Sign in to My Account to review the order information and any production updates made available by the company. If you need clarification about a stage or an agreed date, contact the team directly.</p></details>
          <details><summary>Can you arrange delivery or collection?</summary><p>Collection or delivery preferences can be discussed when you submit an order request. The company will confirm the available arrangement, any applicable charge and the expected timing with you before the order is finalised.</p></details>
          <details><summary>When can a learner access Fashion Institute lessons?</summary><p>Lesson access depends on the learner's account, course enrolment and the Institute's admission and payment confirmation process. Contact the Institute if your approved course or learning materials are not visible in your account.</p></details>
        </div>}
      </section>
      <section className="promise section-pad"><div><p className="eyebrow"><i/> WHY MR FOP</p><h2>Good style is seen.<br/><em>Great fit is felt.</em></h2></div>
        <div className="promise-items"><article><ShieldCheck/><h3>Professional Craft</h3><p>Careful workmanship and attention to the details that make a difference.</p></article><article><Ruler/><h3>Personal Fit</h3><p>Thoughtful measurement and design choices built around the individual.</p></article><article><Heart/><h3>Customer Happiness</h3><p>Service shaped around listening, trust and lasting relationships.</p></article></div>
      </section>
      <section className="contact section-pad" id="contact"><div><p className="eyebrow light"><i/> YOUR NEXT LOOK STARTS HERE</p><h2>Let's create<br/><em>something remarkable.</em></h2></div>
        <div className="contact-side"><p>Tell us what you have in mind. Our team will be happy to guide you through styles, measurements, appointments and training enquiries.</p><a className="button button-gold" href={companyWa} target="_blank" rel="noreferrer">Start a conversation <ArrowUpRight size={17}/></a><a className="contact-detail" href={"tel:" + companyPhone.replace(/[^+0-9]/g,"")}><Phone size={15}/> {companyPhone}</a><a className="contact-detail" href={"mailto:" + companyEmail}><MessageCircle size={15}/> {companyEmail}</a><div className="contact-detail contact-address"><span>VISIT US</span><p>{companyAddress}</p></div><div className="contact-detail contact-address"><span>OPENING HOURS</span><p>{companyHours}</p></div></div>
        <div className="contact-enquiry-wrap"><ContactEnquiryForm whatsappLink={whatsappLink} /></div>
      </section>
    </main>
    <section className="location section-pad" id="location">
      <div className="section-heading"><div><p className="eyebrow"><i/> FIND THE FASHION HOUSE</p><h2>Visit us in <em>Ijebu Ode.</em></h2></div><p>We welcome enquiries and scheduled visits. Please contact the team before travelling to confirm appointment availability.</p></div>
      <div className="location-grid">
        <div className="location-map"><iframe title="MR FOP FASHIONS location on Google Maps" src="https://www.google.com/maps?q=Bonojo%20Road%2C%20Eka%20Junction%2C%20via%20Blooms%20Pharmacy%20Store%2C%20Ijebu%20Ode%2C%20Ogun%20State%2C%20Nigeria&output=embed" loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen/></div>
        <div className="location-details"><p className="eyebrow"><i/> OUR STUDIO</p><h3>{companyName}</h3><p>{companyAddress}</p><div><strong>Opening hours</strong><span>{companyHours}</span></div><div><strong>Telephone</strong><span>{companyPhone}</span></div><a className="button button-gold" href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(companyAddress)} target="_blank" rel="noreferrer">Get directions <ArrowUpRight size={17}/></a></div>
      </div>
    </section>
    <CertificateVerification />
    <NewsletterSignup />
    <footer className="footer"><div className="footer-main"><a className="brand brand-footer" href="#home" aria-label="MR FOP FASHIONS home"><img className="brand-image brand-image-footer" src={withBase("/mr-fop-website-logo.webp")} alt="MR FOP FASHIONS COMPANY" /></a><p>Distinctive fashion and professional training.<br/>Making you feel brand new since 2010.</p><a className="footer-wa" href={companyWa} target="_blank" rel="noreferrer"><MessageCircle/> WhatsApp</a></div>
      <div className="footer-bottom"><span>© {new Date().getFullYear()} MR FOP FASHIONS COMPANY NIGERIA LIMITED</span><span>RC 1089546 · IJEBU ODE, OGUN STATE</span><div className="footer-legal"><button onClick={() => setPolicyOpen("privacy")}>Privacy notice</button><button onClick={() => setPolicyOpen("terms")}>Terms of service</button><a href="#home">BACK TO TOP ↑</a></div></div>
    </footer>
    <button className="music-toggle" type="button" onClick={() => setMusicNotice(true)} aria-haspopup="dialog" aria-expanded={musicNotice}> <Play size={14}/> ENABLE MUSIC</button>
    <button className="install-button" type="button" onClick={install}>Install app <ArrowUpRight size={16}/></button>
    {installMessage && <p className="install-feedback" role="status" aria-live="polite">{installMessage}</p> }
    <a className="whatsapp-float" href={companyWa} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp"><MessageCircle size={25}/></a>

    {policyOpen && <div className="modal-backdrop policy-backdrop" onClick={() => setPolicyOpen("")}><section ref={dialogRef} className="policy-modal" role="dialog" aria-modal="true" aria-labelledby="policy-title" onClick={e => e.stopPropagation()}>
      <button className="policy-close" onClick={() => setPolicyOpen("")} aria-label="Close policy">×</button>
      <p className="eyebrow"><i/> MR FOP FASHIONS COMPANY NIGERIA LIMITED</p>
      <h2 id="policy-title">{policyOpen === "privacy" ? "Privacy notice" : "Terms of service"}</h2>
      {!(policyOpen === "privacy" ? businessConfig.privacyText : businessConfig.termsText) && <p className="policy-updated">Last reviewed: 13 November 2026 · Please contact us if you need clarification.</p>}
      {(policyOpen === "privacy" ? businessConfig.privacyText : businessConfig.termsText) ? <div data-testid="custom-policy">{policyBlocks(policyOpen === "privacy" ? businessConfig.privacyText : businessConfig.termsText).map((b, i) => b.type === "h" ? <h3 key={i}>{b.text}</h3> : <p key={i}>{b.text}</p>)}</div> : policyOpen === "privacy" ? <>
        <h3>1. Information we may collect</h3>
        <p>When you use our customer or Fashion Institute portal, we may process the details you provide, such as your name, email address, telephone number, delivery/contact address, order requests, garment measurements, appointment requests, course applications, learning activity, support messages and payment declarations. Staff records and business transaction records may also be processed for administration.</p>
        <h3>2. Why we use information</h3>
        <p>We use information to respond to enquiries, prepare and manage clothing orders, review measurements, arrange appointments, administer training, verify payments, provide customer support, maintain business records and protect the platform. A request submitted online is not automatically an accepted order or confirmed appointment.</p>
        <h3>3. Measurements and account security</h3>
        <p>Garment measurements can be personal and should be accurate and relevant to the service requested. Keep your sign-in credentials private and sign out on shared devices. Do not submit another person's information unless you are authorised to do so. Access to portal records is intended to be restricted by account ownership and staff permissions.</p>
        <h3>4. Service providers and external links</h3>
        <p>The portal uses Firebase services for account authentication and cloud data storage. Our public site may link to or embed Google Maps and open WhatsApp. Those services are operated by their respective providers and their own privacy terms apply when you use them. We do not claim that information sent directly to those external services is stored only by MR FOP FASHIONS.</p>
        <h3>5. Payments</h3>
        <p>Bank-transfer declarations are reviewed by authorised staff. Do not send card PINs, passwords or one-time passcodes. Payment information shown in the portal reflects records entered or verified by the company; it is not a connection to your bank account.</p>
        <h3>6. Access, correction and data requests</h3>
        <p>You can download a JSON copy of the customer information currently made available through your signed-in portal. That export is not a complete company backup and may not include external files, private staff notes or internal records. To request correction, discuss a privacy concern or ask about deletion, contact us using the details below. Some business, payment or legal records may need to be retained where applicable.</p>
        <h3>7. Contact</h3>
        <p>MR FOP FASHIONS COMPANY NIGERIA LIMITED · Bonojo Road, Eka Junction, via Blooms Pharmacy Store, Ijebu Ode, Ogun State, Nigeria · +234 805 547 2913 · mrfopvi@gmail.com.</p>
        <p className="policy-note">This notice describes the current platform at a practical level. It is not a statement that every privacy compliance, retention, consent or deletion process has been independently audited.</p>
      </> : <>
        <h3>1. Enquiries and order acceptance</h3>
        <p>Website and portal submissions are requests for discussion. A clothing order becomes confirmed only after the company has reviewed and agreed the garment specification, quotation, payment arrangement and production schedule. Prices and availability are not guaranteed by an enquiry alone.</p>
        <h3>2. Measurements and garment specifications</h3>
        <p>Customers should provide careful, current measurements and clear design instructions. The company may request an in-person measurement or fitting where needed. Online measurement entries are customer-supplied information and are not automatically professionally verified.</p>
        <h3>3. Quotations, payments and records</h3>
        <p>Review the itemised quotation and agreed scope before approving. A transfer declaration remains pending until the company verifies receipt. Only payments recorded as verified by the company should be treated as credited in the portal. Any deposit, balance, refund or cancellation arrangement should be agreed with the company in writing before payment.</p>
        <h3>4. Production, fitting and collection</h3>
        <p>Production stages and expected dates are provided as operational updates. A displayed target date is not an unconditional guarantee. Fitting, alterations, collection and delivery arrangements should be confirmed with the company.</p>
        <h3>5. Fashion Institute</h3>
        <p>Course information, intake dates, fees, admission and access conditions are subject to the published course details and confirmation by the Institute. Paid access is tied to the enrolled learner's account. Learners must not share credentials, redistribute protected learning materials or submit work on behalf of another person.</p>
        <h3>6. Acceptable use</h3>
        <p>Use accurate information, respect other users and staff, and do not attempt to access another person's account, records or learning materials, interfere with the service, or upload unlawful or harmful content.</p>
        <h3>7. Changes and contact</h3>
        <p>We may update these terms as the service changes. Material order, payment or training arrangements should be confirmed directly with the company. Contact MR FOP FASHIONS COMPANY NIGERIA LIMITED at +234 805 547 2913 or mrfopvi@gmail.com, or visit Bonojo Road, Eka Junction, Ijebu Ode, Ogun State, Nigeria.</p>
        <p className="policy-note">These are operational website terms, not a substitute for a separately negotiated order, course agreement or professional legal advice. No unconfirmed refund or cancellation policy is created by this page.</p>
      </>}
    </section></div>}
    {musicNotice && <div className="modal-backdrop" onClick={() => setMusicNotice(false)}><section ref={dialogRef} className="music-modal" role="dialog" aria-modal="true" aria-labelledby="brand-music-title" onClick={e => e.stopPropagation()}><button type="button" onClick={() => setMusicNotice(false)} aria-label="Close brand music notice">×</button><h3 id="brand-music-title">MR FOP Brand Music</h3><p>Play the official MR FOP FASHIONS theme song using the player below. Playback starts only when you press play.</p><PublicWebsiteMusic/></section></div>}
    {portalOpen && <PortalErrorBoundary onClose={closePortal}><Suspense fallback={<div className="portal-loading" role="status">Loading your secure account workspace…</div>}><Portal onClose={closePortal} initialMode={initialPortalMode} initialSection={initialPortalSection}/></Suspense></PortalErrorBoundary>}
  </div>;
}