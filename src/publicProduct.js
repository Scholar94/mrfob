// Public catalogue projection (master prompt sections 4E and 15).
// Product records hold private business data (cost price, stock level, SKU, barcode, who created them). The signed-out website must
// never see those, so what visitors read is a separate `publicProducts/{id}` document built ONLY from this allow-list. It is written in
// the same batch as the product, and firestore.rules checks that it matches the product it came from.
export const AVAILABILITY = [["available", "Available"], ["made_to_order", "Made to order"], ["sold_out", "Sold out"]];
export const AVAILABILITY_LABEL = Object.fromEntries(AVAILABILITY);

/** The ONLY fields a visitor can ever receive. Adding a private field here would be a data leak: the unit test pins this list. */
export const PUBLIC_FIELDS = ["name", "category", "description", "price", "currency", "imageUrl", "galleryImages", "availableColors", "fabricOptions", "customizationOptions", "availableSizes", "featured", "availability", "updatedAt"];

const str = (v, max) => String(v ?? "").trim().slice(0, max);
const list = (v, max = 12, len = 80) => (Array.isArray(v) ? v.map(x => str(x, len)).filter(Boolean).slice(0, max) : []);
// Only complete https URLs are public. Never truncate: a cut-off URL would be broken and would no longer match the product it came from.
const https = v => (typeof v === "string" && /^https:\/\//i.test(v.trim()) && v.trim().length <= 600 ? v.trim() : "");

/** A product appears publicly only when the owner has published it and it is not archived. */
export const isPublic = product => !!product && product.published === true && product.active !== false;

/** Builds the public document from a product. `updatedAt` is passed in so callers can use a server timestamp. */
export function toPublicProduct(product, updatedAt) {
  const availability = AVAILABILITY_LABEL[product.availability] ? product.availability : "available";
  const price = Number(product.price);
  return {
    name: str(product.name, 160), category: str(product.category, 80), description: str(product.description, 1500),
    price: Number.isFinite(price) && price >= 0 ? price : 0, currency: "NGN",
    imageUrl: https(product.imageUrl), galleryImages: (Array.isArray(product.galleryImages) ? product.galleryImages : []).map(https).filter(Boolean).slice(0, 8),
    availableColors: list(product.availableColors), fabricOptions: list(product.fabricOptions), customizationOptions: list(product.customizationOptions), availableSizes: list(product.availableSizes),
    featured: product.featured === true, availability, updatedAt
  };
}

/** Plans the writes needed to bring every projection in line with the products (used by the "Sync public catalogue" button). */
export function planCatalogueSync(products, existingPublicIds = []) {
  const existing = new Set(existingPublicIds), writes = [];
  products.forEach(p => {
    if (isPublic(p)) writes.push({ op: "set", id: p.id });
    else if (existing.has(p.id)) writes.push({ op: "delete", id: p.id });
  });
  const known = new Set(products.map(p => p.id));
  existingPublicIds.filter(id => !known.has(id)).forEach(id => writes.push({ op: "delete", id }));   // orphans: product was removed
  return writes;
}

/** Schema.org ItemList for search engines. Output is plain JSON; `<` is escaped so product text can never close the script tag. */
export function catalogueJsonLd(products, origin = "https://scholar94.github.io/mrfob") {
  const availabilityUrl = { available: "https://schema.org/InStock", made_to_order: "https://schema.org/PreOrder", sold_out: "https://schema.org/OutOfStock" };
  const doc = {
    "@context": "https://schema.org", "@type": "ItemList", name: "MR FOP FASHIONS catalogue", url: origin + "/catalogue",
    itemListElement: products.slice(0, 50).map((p, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "Product", name: p.name, category: p.category, description: p.description || undefined, image: p.imageUrl || undefined,
      offers: p.price > 0 ? { "@type": "Offer", price: String(p.price), priceCurrency: "NGN", availability: availabilityUrl[p.availability] || availabilityUrl.available } : undefined } }))
  };
  return JSON.stringify(doc).replace(/</g, "\\u003c");
}
