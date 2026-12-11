import React, { useEffect, useMemo, useState } from "react";
import { collection, getDocs, limit, query } from "firebase/firestore";
import { db } from "./firebase.js";
import CatalogueControls from "./CatalogueControls.jsx";
import ProductDetailModal from "./ProductDetailModal.jsx";
import { DEFAULT_CATALOGUE_FILTERS, filterProducts, relatedProducts, sortProducts } from "./catalogue.js";
import { AVAILABILITY_LABEL, catalogueJsonLd } from "./publicProduct.js";

const naira = n => "₦" + Number(n).toLocaleString("en-NG", { maximumFractionDigits: 0 });

/** The signed-out product catalogue. Reads ONLY the sanitised publicProducts collection — never products. */
export default function PublicCatalogue({ whatsapp }) {
  const [items, setItems] = useState([]);
  const [state, setState] = useState("loading");            // loading | ready | error
  const [filters, setFilters] = useState(DEFAULT_CATALOGUE_FILTERS);
  const [selected, setSelected] = useState(null);

  async function load() {
    setState("loading");
    try {
      if (!db) throw new Error("not-configured");
      const snap = await getDocs(query(collection(db, "publicProducts"), limit(300)));
      setItems(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setState("ready");
    } catch { setState("error"); }
  }
  useEffect(() => { load(); }, []);

  const visible = useMemo(() => sortProducts(filterProducts(items, filters), filters.sort), [items, filters]);

  // Structured data for search engines (items only; plain JSON with < escaped).
  useEffect(() => {
    if (state !== "ready" || !items.length) return undefined;
    const tag = document.createElement("script"); tag.type = "application/ld+json"; tag.id = "catalogue-jsonld"; tag.textContent = catalogueJsonLd(sortProducts(items, "featured"));
    document.head.appendChild(tag); return () => tag.remove();
  }, [state, items]);

  const enquire = product => window.open(whatsapp(`Hello MR FOP FASHIONS, I am interested in "${product.name}"${product.price > 0 ? " (" + naira(product.price) + ")" : ""}. Please share more details.`), "_blank", "noopener,noreferrer");

  return <section className="public-catalogue" aria-labelledby="catalogue-title" data-testid="public-catalogue">
    <h2 id="catalogue-title">Our Catalogue</h2>
    <p className="catalogue-intro">Ready-to-wear and signature designs from MR FOP FASHIONS. Prices are guides; custom tailoring is quoted after a consultation and measurements.</p>
    {state === "loading" && <p role="status" className="staff-empty">Loading the catalogue…</p>}
    {state === "error" && <div role="alert" className="staff-empty" data-testid="catalogue-error"><p>The catalogue could not be loaded right now.</p><button type="button" onClick={load}>Try again</button> <a href={whatsapp("Hello MR FOP FASHIONS, I would like to see your catalogue.")} target="_blank" rel="noopener noreferrer">Ask us on WhatsApp</a></div>}
    {state === "ready" && items.length === 0 && <div className="staff-empty" data-testid="catalogue-empty"><p>Our catalogue is being updated. In the meantime, tell us what you have in mind.</p><a href={whatsapp("Hello MR FOP FASHIONS, I would like to see your latest designs.")} target="_blank" rel="noopener noreferrer">Chat with us on WhatsApp</a></div>}
    {state === "ready" && items.length > 0 && <>
      <CatalogueControls products={items} filters={filters} onChange={setFilters} resultCount={visible.length} availableLabel="Hide sold-out designs" />
      {visible.length === 0 ? <p className="staff-empty" role="status">No designs match your filters. Try clearing some filters.</p> :
        <ul className="public-catalogue-grid">{visible.map(p => <li key={p.id} className="public-product-card" data-testid="public-product">
          {p.imageUrl ? <img src={p.imageUrl} alt={`${p.name} — ${p.category}`} loading="lazy" decoding="async" width="400" height="500" /> : <div className="public-product-noimage" aria-hidden="true">MR FOP</div>}
          <div className="public-product-body">
            <h3>{p.name}{p.featured && <span className="product-badge">FEATURED</span>}</h3>
            <p className="public-product-meta">{p.category} · <span className={"availability " + p.availability}>{AVAILABILITY_LABEL[p.availability] || "Available"}</span></p>
            <p className="public-product-price">{p.price > 0 ? naira(p.price) : "Price on request"}</p>
            {p.availableSizes?.length > 0 && <p className="public-product-meta">Sizes: {p.availableSizes.join(", ")}</p>}
            <div className="public-product-actions"><button type="button" onClick={() => setSelected(p)}>View details</button><button type="button" onClick={() => enquire(p)}>Enquire on WhatsApp</button></div>
          </div></li>)}</ul>}
    </>}
    {selected && <ProductDetailModal product={selected} onClose={() => setSelected(null)} onRequest={enquire} related={relatedProducts(selected, items)} onSelectRelated={setSelected} />}
  </section>;
}
