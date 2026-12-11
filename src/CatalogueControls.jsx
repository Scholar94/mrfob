import React from "react";
import { DEFAULT_CATALOGUE_FILTERS, SORT_OPTIONS, categoriesOf, sizesOf } from "./catalogue.js";

export default function CatalogueControls({ products, filters, onChange, resultCount, availableLabel = "In stock only" }) {
  const set = patch => onChange({ ...filters, ...patch });
  const categories = categoriesOf(products), sizes = sizesOf(products);
  const dirty = JSON.stringify(filters) !== JSON.stringify(DEFAULT_CATALOGUE_FILTERS);
  return <form className="catalogue-controls" role="search" aria-label="Filter the product catalogue" data-testid="catalogue-controls" onSubmit={e => e.preventDefault()}>
    <label>Search<input type="search" value={filters.search} onChange={e => set({ search: e.target.value })} placeholder="Name, fabric, colour…" /></label>
    <label>Category<select value={filters.category} onChange={e => set({ category: e.target.value })}><option value="">All categories</option>{categories.map(c => <option key={c}>{c}</option>)}</select></label>
    {sizes.length > 0 && <label>Size<select value={filters.size} onChange={e => set({ size: e.target.value })}><option value="">Any size</option>{sizes.map(s => <option key={s}>{s}</option>)}</select></label>}
    <label>Min price (₦)<input type="number" min="0" inputMode="numeric" value={filters.minPrice} onChange={e => set({ minPrice: e.target.value })} /></label>
    <label>Max price (₦)<input type="number" min="0" inputMode="numeric" value={filters.maxPrice} onChange={e => set({ maxPrice: e.target.value })} /></label>
    <label>Sort by<select value={filters.sort} onChange={e => set({ sort: e.target.value })}>{SORT_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
    <label className="catalogue-check"><input type="checkbox" checked={filters.inStockOnly} onChange={e => set({ inStockOnly: e.target.checked })} /> {availableLabel}</label>
    <label className="catalogue-check"><input type="checkbox" checked={filters.featuredOnly} onChange={e => set({ featuredOnly: e.target.checked })} /> Featured only</label>
    <p className="catalogue-count" role="status" aria-live="polite" data-testid="catalogue-count">{resultCount} design{resultCount === 1 ? "" : "s"} found{dirty && <> · <button type="button" onClick={() => onChange(DEFAULT_CATALOGUE_FILTERS)}>Clear filters</button></>}</p>
  </form>;
}
