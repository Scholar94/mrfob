"""Catalogue tests on the REAL portal (section 4E): search/filter/sort/related for a customer; sizes/featured/barcode for an admin.
Run: python3 tests/browser/test_catalogue.py"""
import os, subprocess, sys, tempfile, http.server, threading, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = tempfile.mkdtemp()
subprocess.check_call(["node", ROOT + "/tests/harness/build.mjs", ROOT + "/tests/harness/entry-app.jsx", OUT + "/app.js"])
open(OUT + "/index.html", "w").write('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/mrfob/app.css"></head><body><div id="root"></div><script src="/mrfob/app.js"></script></body></html>')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a, **k): pass
    def translate_path(self, p):
        n = os.path.basename(p.split("?")[0]); return os.path.join(OUT, n) if n in ("app.js", "app.css") else os.path.join(OUT, "index.html")
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=OUT)); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start(); B = f"http://127.0.0.1:{port}/mrfob"
res = []
def check(n, c, d=""):
    res.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ((" -> " + str(d)) if (d and not c) else ""))
SEED = """() => {
 __fbAuthCtl.register('c1','ada@t.l','secret123',{displayName:'Ada'}); __fbAuthCtl.register('sa1','o@t.l','secret123',{displayName:'Owner'});
 __fb.seed('roles/sa1',{uid:'sa1',role:'superAdmin',email:'o@t.l'});
 const P=(id,o)=>__fb.seed('products/'+id,Object.assign({sku:id.toUpperCase(),costPrice:100,currency:'NGN',active:true,imageUrl:'',createdAt:new Date()},o));
 P('p1',{name:'Navy Senator',category:'Corporate',price:50000,stock:3,featured:true,availableColors:['Navy'],fabricOptions:['Wool'],availableSizes:['M','L'],description:'Classic'});
 P('p2',{name:'Ankara Gown',category:'Traditional',price:80000,stock:0,availableColors:['Red'],fabricOptions:['Ankara'],availableSizes:['S','M']});
 P('p3',{name:'White Agbada',category:'Traditional',price:120000,stock:2,featured:true,availableColors:['White'],fabricOptions:['Aso-oke'],availableSizes:['XL']});
 P('p4',{name:'Navy Blazer',category:'Corporate',price:55000,stock:4,availableColors:['Navy'],fabricOptions:['Wool'],availableSizes:['M']});
 P('p5',{name:'Archived Thing',category:'Corporate',price:1,stock:9,active:false}); }"""
def names(page): return [t.strip() for t in page.locator(".customer-product-card .inventory-product-info > strong").all_inner_texts()]
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(viewport={"width": 1280, "height": 1200}); errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(B + "/login"); page.wait_for_timeout(700); page.evaluate(SEED); page.evaluate("__fbAuthCtl.signInAs('c1')"); page.wait_for_timeout(2500)
    C = "[data-testid=catalogue-controls] "
    page.locator("[data-testid=catalogue-controls]").scroll_into_view_if_needed()
    n = names(page)
    check("Customer sees 4 active designs (archived hidden)", len(n) == 4 and not any("Archived" in x for x in n), n)
    check("Default sort: featured first", n[0].startswith("Navy Senator") and n[1].startswith("White Agbada"), n)
    check("Featured badge shown", page.locator(".product-badge").count() == 2)
    check("Sizes shown on card", "Sizes: M, L" in page.inner_text(".customer-product-card"))
    check("Result count announced", "4 designs found" in page.inner_text("[data-testid=catalogue-count]"))
    page.fill(C + "label:has-text('Search') input", "navy"); page.wait_for_timeout(150)
    check("Search 'navy' -> 2 designs", len(names(page)) == 2 and "2 designs" in page.inner_text("[data-testid=catalogue-count]"))
    page.click("[data-testid=catalogue-count] button"); page.wait_for_timeout(150); check("Clear filters restores all", len(names(page)) == 4)
    page.select_option(C + "label:has-text('Category') select", "Traditional"); page.wait_for_timeout(100)
    check("Category filter", len(names(page)) == 2)
    page.select_option(C + "label:has-text('Category') select", ""); page.fill(C + "label:has-text('Min price') input", "55000"); page.fill(C + "label:has-text('Max price') input", "100000"); page.wait_for_timeout(100)
    check("Price range 55,000-100,000 -> Blazer + Gown", sorted(x.replace("FEATURED", "") for x in names(page)) == ["Ankara Gown", "Navy Blazer"], names(page))
    page.click("[data-testid=catalogue-count] button"); page.select_option(C + "label:has-text('Sort by') select", "price-desc"); page.wait_for_timeout(100)
    check("Sort price high->low", names(page)[0].startswith("White Agbada") and names(page)[-1].startswith("Navy Senator"), names(page))
    page.select_option(C + "label:has-text('Size') select", "XL"); page.wait_for_timeout(100); check("Size XL -> 1 design", len(names(page)) == 1)
    page.click("[data-testid=catalogue-count] button"); page.check(C + "label:has-text('In stock only') input"); page.wait_for_timeout(100)
    check("In-stock only hides sold-out gown", len(names(page)) == 3 and not any("Ankara" in x for x in names(page)))
    page.fill(C + "label:has-text('Search') input", "zzzz"); page.wait_for_timeout(100)
    check("No-match message shown", "No designs match" in page.inner_text(".inventory-management") and "0 designs" in page.inner_text("[data-testid=catalogue-count]"))
    page.click("[data-testid=catalogue-count] button"); page.wait_for_timeout(100)
    page.locator(".customer-product-card", has_text="Navy Senator").locator("button:has-text('View full details')").click(); page.wait_for_timeout(250)
    check("Related designs in modal (Navy Blazer first)", page.locator("[data-testid=related-products] button").first.inner_text() == "Navy Blazer", page.locator("[data-testid=related-products]").all_inner_texts())
    page.locator("[data-testid=related-products] button", has_text="Navy Blazer").click(); page.wait_for_timeout(200)
    check("Clicking a related design opens it", "Navy Blazer" in page.inner_text("#product-detail-title"))
    check("Modal lists sizes", "Available sizes" in page.inner_text("#product-detail-dialog"))

    # ---- admin: create product with sizes/featured/barcode; duplicate barcode rejected ----
    page.goto(B + "/login"); page.wait_for_timeout(700); page.evaluate(SEED); page.evaluate("__fbAuthCtl.signInAs('sa1')"); page.wait_for_timeout(2500)
    def add(name, sku, barcode):
        F = "form:has(input[placeholder='e.g. Senator fabric set']) "   # scope: the Materials form has similar labels
        page.fill(F + "label:has-text('Product name') input", name); page.fill(F + "label:has-text('SKU') input", sku)
        page.fill(F + "label:has-text('Selling price') input", "25000"); page.fill(F + "label:has-text('Product cost price') input", "10000"); page.fill(F + "label:has-text('Opening stock') input", "5")
        page.fill(F + "label:has-text('Available sizes') input", "S, M, L"); page.fill(F + "label:has-text('Barcode') input", barcode)
        page.check(F + "label:has-text('Featured product') input"); page.click(F + "button:text-is('Add product')"); page.wait_for_timeout(500)
    page.locator("input[placeholder='e.g. Senator fabric set']").scroll_into_view_if_needed()
    add("Test Kaftan", "KAF-1", "6001234567890")
    prods = [x for x in page.evaluate("__fb.list('products')") if x.get("name") == "Test Kaftan"]
    check("Admin created product with sizes, featured and barcode", len(prods) == 1 and prods[0]["availableSizes"] == ["S", "M", "L"] and prods[0]["featured"] is True and prods[0]["barcode"] == "6001234567890", prods)
    add("Second Kaftan", "KAF-2", "6001234567890")
    check("Duplicate barcode rejected", "already uses this barcode" in page.inner_text("body") and len([x for x in page.evaluate("__fb.list('products')") if x.get("name") == "Second Kaftan"]) == 0)
    check("No page errors", not errors, errors[:3]); b.close()
srv.shutdown(); print(f"\n{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
