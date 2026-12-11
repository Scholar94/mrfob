// Pure catalogue helpers (master prompt section 4E): search, filters, sorting and related products.
export const DEFAULT_CATALOGUE_FILTERS = { search: "", category: "", size: "", minPrice: "", maxPrice: "", inStockOnly: false, featuredOnly: false, sort: "featured" };
export const SORT_OPTIONS = [["featured", "Featured first"], ["newest", "Newest"], ["price-asc", "Price: low to high"], ["price-desc", "Price: high to low"], ["name", "Name A–Z"]];

const text = v => String(v ?? "").toLowerCase();
const list = v => (Array.isArray(v) ? v : []);
const num = v => (v === "" || v === null || v === undefined ? NaN : Number(v));
// Signed-in products carry a stock count; public products carry an owner-set availability instead (never a stock count).
export const isAvailable = p => (p.availability ? p.availability !== "sold_out" : Number(p.stock || 0) > 0);
const created = p => (p.createdAt?.toMillis ? p.createdAt.toMillis() : 0);

export function filterProducts(products, f = DEFAULT_CATALOGUE_FILTERS) {
  const q = text(f.search).trim();
  const min = num(f.minPrice), max = num(f.maxPrice);
  return products.filter(p => {
    if (p.active === false) return false;
    if (q) {
      const hay = [p.name, p.sku, p.category, p.description, ...list(p.availableColors), ...list(p.fabricOptions), ...list(p.availableSizes)].map(text).join(" ");
      if (!q.split(/\s+/).every(word => hay.includes(word))) return false;
    }
    if (f.category && p.category !== f.category) return false;
    if (f.size && !list(p.availableSizes).map(text).includes(text(f.size))) return false;
    const price = Number(p.price || 0);
    if (!Number.isNaN(min) && price < min) return false;
    if (!Number.isNaN(max) && price > max) return false;
    if (f.inStockOnly && !isAvailable(p)) return false;
    if (f.featuredOnly && !p.featured) return false;
    return true;
  });
}

export function sortProducts(products, sort = "featured") {
  const byName = (a, b) => text(a.name).localeCompare(text(b.name));
  const copy = [...products];
  switch (sort) {
    case "price-asc": return copy.sort((a, b) => Number(a.price || 0) - Number(b.price || 0) || byName(a, b));
    case "price-desc": return copy.sort((a, b) => Number(b.price || 0) - Number(a.price || 0) || byName(a, b));
    case "newest": return copy.sort((a, b) => created(b) - created(a) || byName(a, b));
    case "name": return copy.sort(byName);
    default: return copy.sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || byName(a, b));
  }
}

export function relatedProducts(product, all, max = 4) {
  if (!product) return [];
  const price = Number(product.price || 0);
  return all.filter(p => p.id !== product.id && p.active !== false).map(p => {
    let score = 0;
    if (p.category && p.category === product.category) score += 3;
    const sharedFabric = list(p.fabricOptions).filter(x => list(product.fabricOptions).map(text).includes(text(x))).length;
    const sharedColour = list(p.availableColors).filter(x => list(product.availableColors).map(text).includes(text(x))).length;
    score += Math.min(sharedFabric, 2) + Math.min(sharedColour, 2);
    if (price > 0 && Math.abs(Number(p.price || 0) - price) <= price * 0.3) score += 1;
    return { p, score };
  }).filter(x => x.score > 0).sort((a, b) => b.score - a.score || text(a.p.name).localeCompare(text(b.p.name))).slice(0, max).map(x => x.p);
}

export const categoriesOf = products => [...new Set(products.filter(p => p.active !== false).map(p => p.category).filter(Boolean))].sort();
export const sizesOf = products => [...new Set(products.filter(p => p.active !== false).flatMap(p => list(p.availableSizes)))].sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true }));

// POS: resolve a scanned/typed code to an active product (barcode first, then SKU). Scanners type the code then press Enter.
export function findProductByCode(products, raw) {
  const code = String(raw ?? "").trim();
  if (!code) return null;
  const active = products.filter(p => p.active !== false);
  return active.find(p => p.barcode && String(p.barcode).trim() === code)
    || active.find(p => p.sku && String(p.sku).trim().toLowerCase() === code.toLowerCase()) || null;
}
