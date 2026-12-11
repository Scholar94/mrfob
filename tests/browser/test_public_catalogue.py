"""Public (signed-out) catalogue + admin publishing on the REAL app (sections 4E, 15). Run: python3 tests/browser/test_public_catalogue.py"""
import os, subprocess, sys, tempfile, http.server, threading, functools, json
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

PUB = {
 "p1": {"name": "Navy Senator Suit", "category": "Ready-to-wear", "description": "A classic two-piece.", "price": 50000, "currency": "NGN", "imageUrl": "", "galleryImages": [], "availableColors": ["Navy"], "fabricOptions": ["Wool"], "customizationOptions": [], "availableSizes": ["M", "L"], "featured": True, "availability": "available"},
 "p2": {"name": "Ankara Gown", "category": "Traditional", "description": "", "price": 80000, "currency": "NGN", "imageUrl": "", "galleryImages": [], "availableColors": ["Red"], "fabricOptions": ["Ankara"], "customizationOptions": [], "availableSizes": ["S", "M"], "featured": False, "availability": "sold_out"},
 "p3": {"name": "White Agbada", "category": "Traditional", "description": "", "price": 0, "currency": "NGN", "imageUrl": "", "galleryImages": [], "availableColors": ["White"], "fabricOptions": ["Aso-oke"], "customizationOptions": [], "availableSizes": ["XL"], "featured": True, "availability": "made_to_order"},
 "p4": {"name": "Navy Blazer", "category": "Ready-to-wear", "description": "", "price": 55000, "currency": "NGN", "imageUrl": "", "galleryImages": [], "availableColors": ["Navy"], "fabricOptions": ["Wool"], "customizationOptions": [], "availableSizes": ["M"], "featured": False, "availability": "available"},
 "p5": {"name": "<img src=x onerror=window.__pwned=1>", "category": "Other", "description": "</script><script>window.__pwned=2</script>", "price": 1000, "currency": "NGN", "imageUrl": "", "galleryImages": [], "availableColors": [], "fabricOptions": [], "customizationOptions": [], "availableSizes": [], "featured": False, "availability": "available"}}
PRIVATE = {"products/p1": {"name": "Navy Senator Suit", "sku": "SEN-001-SECRET", "costPrice": 21357, "stock": 77, "barcode": "9990001112223", "active": True, "published": True}}
init = """
  globalThis.__opened = []; window.open = (...a) => { globalThis.__opened.push(a); return null; };
  globalThis.__fbStore = { docs: new Map(%s), listeners: new Set(), seq: 0, guard: null, log: [], denied: new Set(['products']) };
""" % json.dumps([[f"publicProducts/{k}", v] for k, v in PUB.items()] + [[k, v] for k, v in PRIVATE.items()])
cards = lambda pg: [t.strip() for t in pg.locator("[data-testid=public-product] h3").all_inner_texts()]

with sync_playwright() as p:
    b = p.chromium.launch(); errors = []
    ctx = b.new_context(viewport={"width": 1280, "height": 1400}); ctx.add_init_script(init)
    page = ctx.new_page(); page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(B + "/catalogue"); page.wait_for_selector("[data-testid=public-catalogue]"); page.wait_for_selector("[data-testid=public-product]"); page.wait_for_timeout(300)
    check("Signed-out visitor sees the catalogue (5 designs, no sign-in)", len(cards(page)) == 5 and page.locator("[data-testid=public-catalogue]").count() == 1, cards(page))
    check("Page title for search engines", page.title() == "Product Catalogue | MR FOP FASHIONS", page.title())
    body = page.content()
    check("PRIVACY: cost price, stock level, SKU and barcode never appear on the page", not any(x in body for x in ["21357", "SEN-001-SECRET", "9990001112223", "costPrice"]) and "77" not in page.inner_text("[data-testid=public-catalogue]").replace("₦", ""), "")
    check("The page works while the private products collection is unreadable (it never reads it)", page.locator("[data-testid=catalogue-error]").count() == 0)
    t = page.inner_text("[data-testid=public-catalogue]")
    check("Prices formatted in naira; zero price shows 'Price on request'", "₦50,000" in t and "₦80,000" in t and "Price on request" in t)
    check("Availability labels: Available / Made to order / Sold out", "Made to order" in t and "Sold out" in t and "Available" in t)
    check("Featured badge on featured designs", page.locator("[data-testid=public-product] .product-badge").count() == 2)
    check("Hostile product text is shown as text and executes nothing", "<img src=x onerror=window.__pwned=1>" in t and page.evaluate("window.__pwned") is None and page.locator("[data-testid=public-product] h3 img").count() == 0)
    ld = page.evaluate("document.getElementById('catalogue-jsonld')?.textContent")
    data = json.loads(ld) if ld else {}
    check("Structured data (ItemList) present, valid JSON, one item per design", data.get("@type") == "ItemList" and len(data.get("itemListElement", [])) == 5, str(ld)[:120])
    check("Structured data cannot be broken by hostile text", "</script>" not in (ld or "") and "<script>" not in (ld or ""))
    check("No images without alt text", page.evaluate("[...document.querySelectorAll('[data-testid=public-catalogue] img')].every(i => i.hasAttribute('alt'))"))

    C = "[data-testid=catalogue-controls] "
    page.fill(C + "label:has-text('Search') input", "navy"); check("Search 'navy' -> 2", len(cards(page)) == 2 and "2 designs" in page.inner_text("[data-testid=catalogue-count]"))
    page.click("[data-testid=catalogue-count] button"); page.select_option(C + "label:has-text('Category') select", "Traditional"); check("Category filter", len(cards(page)) == 2)
    page.click("[data-testid=catalogue-count] button"); page.fill(C + "label:has-text('Min price') input", "55000"); page.fill(C + "label:has-text('Max price') input", "90000")
    check("Price range 55,000–90,000 -> Gown + Blazer", sorted(c.replace("FEATURED", "") for c in cards(page)) == ["Ankara Gown", "Navy Blazer"], cards(page))
    page.click("[data-testid=catalogue-count] button"); page.select_option(C + "label:has-text('Sort by') select", "price-desc"); check("Sort price high -> low", cards(page)[0].startswith("Ankara Gown"), cards(page))
    page.click("[data-testid=catalogue-count] button"); page.select_option(C + "label:has-text('Size') select", "XL"); check("Size filter XL -> White Agbada", len(cards(page)) == 1 and "White Agbada" in cards(page)[0])
    page.click("[data-testid=catalogue-count] button"); page.check(C + "label:has-text('Hide sold-out') input")
    check("'Hide sold-out designs' keeps available + made-to-order, hides sold out (public records have no stock field)", len(cards(page)) == 4 and not any("Ankara" in c for c in cards(page)), cards(page))
    page.click("[data-testid=catalogue-count] button"); page.fill(C + "label:has-text('Search') input", "zzzz"); check("No-match message", "No designs match" in page.inner_text("[data-testid=public-catalogue]"))
    page.click("[data-testid=catalogue-count] button")

    page.locator("[data-testid=public-product]", has_text="Navy Senator Suit").locator("button:has-text('View details')").click(); page.wait_for_timeout(250)
    dlg = page.inner_text("#product-detail-dialog")
    check("Detail modal: shows availability text (not a stock count) and sizes", "Currently available" in dlg and "Available sizes" in dlg and "in stock" not in dlg.lower(), dlg[:200])
    check("Related designs offered (Navy Blazer first)", page.locator("[data-testid=related-products] button").first.inner_text() == "Navy Blazer")
    page.locator("[data-testid=related-products] button", has_text="Navy Blazer").click(); page.wait_for_timeout(200)
    check("Related design opens in place", "Navy Blazer" in page.inner_text("#product-detail-title"))
    page.keyboard.press("Escape"); page.wait_for_timeout(150)
    page.locator("[data-testid=public-product]", has_text="Ankara Gown").locator("button:has-text('View details')").click(); page.wait_for_timeout(200)
    check("Sold-out design explains the alternative", "sold out" in page.inner_text("#product-detail-dialog").lower())
    page.keyboard.press("Escape")
    page.locator("[data-testid=public-product]", has_text="Navy Senator Suit").locator("button:has-text('Enquire on WhatsApp')").click(); page.wait_for_timeout(150)
    opened = page.evaluate("globalThis.__opened")
    check("WhatsApp enquiry opens wa.me/2348055472913 with the product named", opened and opened[0][0].startswith("https://wa.me/2348055472913?text=") and "Navy%20Senator%20Suit" in opened[0][0] and "noopener" in opened[0][2], opened)
    check("Catalogue link is in the site navigation", page.locator("nav a[href='/mrfob/catalogue'], .standalone-nav a[href='/mrfob/catalogue'], a[href='/mrfob/catalogue']").count() >= 1)

    check("No page errors (public)", not errors, errors[:3])

    # empty + error states with their own contexts
    for label, extra, expect in [("empty", "docs: new Map()", "catalogue-empty"), ("error", "docs: new Map(), denied: new Set(['publicProducts'])", "catalogue-error")]:
        c2 = b.new_context(viewport={"width": 1000, "height": 900}); c2.add_init_script("globalThis.__fbStore = { listeners: new Set(), seq: 0, guard: null, log: [], %s };" % (extra if "denied" in extra else extra + ", denied: new Set()"))
        pg = c2.new_page(); pg.on("pageerror", lambda e: errors.append(str(e))); pg.goto(B + "/catalogue"); pg.wait_for_selector(f"[data-testid={expect}]", timeout=6000)
        txt = pg.inner_text(f"[data-testid={expect}]")
        check(f"{label.capitalize()} state is friendly and offers WhatsApp", "wa.me/2348055472913" in pg.inner_html(f"[data-testid={expect}]") and (("being updated" in txt) if label == "empty" else ("could not be loaded" in txt and "Try again" in txt)), txt)
        if label == "error":
            pg.evaluate("__fb.denyReads([])"); pg.click("button:has-text('Try again')"); pg.wait_for_timeout(400)
            check("Retry recovers (shows the empty catalogue state once data can be read)", pg.locator("[data-testid=catalogue-empty]").count() == 1)
        c2.close()

    # ---------------- admin publishing on the real portal ----------------
    SEED = """() => { __fbAuthCtl.register('sa1','o@t.l','secret123',{displayName:'Owner'}); __fb.seed('roles/sa1',{uid:'sa1',role:'superAdmin',email:'o@t.l'}); }"""
    actx = b.new_context(viewport={"width": 1280, "height": 1700}); ap = actx.new_page(); ap.on("pageerror", lambda e: errors.append(str(e)))
    ap.goto(B + "/login"); ap.wait_for_timeout(700); ap.evaluate(SEED); ap.evaluate("__fbAuthCtl.signInAs('sa1')"); ap.wait_for_timeout(2500)
    F = "form:has(input[placeholder='e.g. Senator fabric set']) "
    pubs = lambda: {x["id"]: x for x in ap.evaluate("__fb.list('publicProducts')")}
    def fill(name, sku, publish, availability="available", price="25000"):
        ap.fill(F + "label:has-text('Product name') input", name); ap.fill(F + "label:has-text('SKU') input", sku); ap.fill(F + "label:has-text('Selling price') input", price)
        ap.fill(F + "label:has-text('Product cost price') input", "10000"); ap.fill(F + "label:has-text('Opening stock') input", "5"); ap.fill(F + "label:has-text('Barcode') input", "BC-" + sku)
        ap.select_option(F + "label:has-text('Availability') select", availability)
        cb = ap.locator(F + "label:has-text('Publish to the public') input"); (cb.check() if publish else cb.uncheck())
    ap.locator("input[placeholder='e.g. Senator fabric set']").scroll_into_view_if_needed()
    fill("Public Kaftan", "KAF-P", True, "made_to_order"); ap.click(F + "button:text-is('Add product')"); ap.wait_for_timeout(600)
    prods = {x["id"]: x for x in ap.evaluate("__fb.list('products')")}; pid = next(i for i, x in prods.items() if x["name"] == "Public Kaftan")
    check("Publishing creates the public record in the same save", pid in pubs() and pubs()[pid]["name"] == "Public Kaftan" and pubs()[pid]["availability"] == "made_to_order", pubs())
    pr = pubs()[pid]
    check("PRIVACY: public record carries no cost, stock, SKU, barcode, creator", not any(k in pr for k in ["costPrice", "stock", "sku", "barcode", "createdBy", "active", "published"]) and "BC-KAF-P" not in json.dumps(pr) and "10000" not in json.dumps({k: v for k, v in pr.items() if k != "price"}), list(pr))
    fill("Private Draft", "DRAFT-1", False); ap.click(F + "button:text-is('Add product')"); ap.wait_for_timeout(600)
    check("Unpublished product gets no public record", "Private Draft" not in [x["name"] for x in pubs().values()] and len(pubs()) == 1)
    # image handling: HTTPS images are published unchanged; the admin form refuses insecure ones outright
    def add_with_image(name, sku, url):
        fill(name, sku, True); ap.fill(F + "label:has-text('Product image URL') input", url); ap.click(F + "button:text-is('Add product')"); ap.wait_for_timeout(600)
        found = [x["id"] for x in ap.evaluate("__fb.list('products')") if x["name"] == name]; return found[0] if found else None
    sid = add_with_image("Secure Photo Kaftan", "IMG-S", "https://img.example/secure.jpg")
    check("HTTPS image URL is published unchanged", sid and pubs()[sid]["imageUrl"] == "https://img.example/secure.jpg")
    iid = add_with_image("Insecure Photo Kaftan", "IMG-I", "http://img.example/insecure.jpg")
    check("An insecure (http) image is refused by the form, so no product or public record is created", iid is None and "must use HTTPS" in ap.inner_text("body") and "Insecure Photo Kaftan" not in [x["name"] for x in pubs().values()])
    ap.fill(F + "label:has-text('Product image URL') input", ""); ap.fill(F + "label:has-text('Product name') input", ""); ap.fill(F + "label:has-text('SKU') input", "")
    # edit price -> projection follows
    ap.locator(".inventory-product-card, .inventory-item, article", has_text="Public Kaftan").locator("button:has-text('Edit product')").first.click(); ap.wait_for_timeout(250)
    ap.fill(F + "label:has-text('Selling price') input", "27500"); ap.click(F + "button:text-is('Save product changes')"); ap.wait_for_timeout(600)
    check("Editing the price updates the public record", pubs()[pid]["price"] == 27500 and ap.evaluate("__fb.read('products/%s')" % pid)["price"] == 27500)
    # unpublish via edit
    ap.locator("article", has_text="Public Kaftan").locator("button:has-text('Edit product')").first.click(); ap.wait_for_timeout(250)
    ap.locator(F + "label:has-text('Publish to the public') input").uncheck(); ap.click(F + "button:text-is('Save product changes')"); ap.wait_for_timeout(600)
    check("Unpublishing removes the public record but keeps the product", pid not in pubs() and ap.evaluate("__fb.read('products/%s')" % pid) is not None)
    ap.locator("article", has_text="Public Kaftan").locator("button:has-text('Edit product')").first.click(); ap.wait_for_timeout(250)
    ap.locator(F + "label:has-text('Publish to the public') input").check(); ap.click(F + "button:text-is('Save product changes')"); ap.wait_for_timeout(600)
    check("Re-publishing restores it", pid in pubs())
    # archive / restore
    ap.locator("article", has_text="Public Kaftan").locator("button:has-text('Archive product')").click(); ap.wait_for_timeout(600)
    check("Archiving hides it from the public site and marks the product inactive", pid not in pubs() and ap.evaluate("__fb.read('products/%s')" % pid)["active"] is False and ap.locator(".product-badge.archived").count() >= 1)
    ap.locator("article", has_text="Public Kaftan").locator("button:has-text('Restore product')").click(); ap.wait_for_timeout(600)
    check("Restoring a published product returns it to the public site", pid in pubs() and ap.evaluate("__fb.read('products/%s')" % pid)["active"] is True)
    # sync: repair drift (published product without projection, plus an orphan)
    ap.evaluate("""() => { __fb.seed('products/drift1',{name:'Drifted',sku:'D1',category:'Fabrics',price:9000,costPrice:1,stock:2,currency:'NGN',imageUrl:'',galleryImages:[],availableColors:[],fabricOptions:[],customizationOptions:[],availableSizes:[],featured:false,availability:'available',published:true,active:true,createdBy:'sa1'});
      __fb.seed('publicProducts/orphan1',{name:'Orphan',category:'Other',price:1,currency:'NGN',availability:'available',featured:false}); }""")
    ap.click("button:has-text('Refresh inventory')"); ap.wait_for_timeout(500)
    ap.click("button:has-text('Sync public catalogue')"); ap.wait_for_timeout(800)
    check("Sync creates the missing record and removes the orphan", "drift1" in pubs() and "orphan1" not in pubs() and pid in pubs(), list(pubs()))
    check("Sync result is reported", "Public catalogue synchronised" in ap.inner_text("body"))
    acts = [a["action"] for a in ap.evaluate("__fb.list('auditLogs')")]
    check("Archive, restore and sync are audited", "product_archived" in acts and "product_restored" in acts and "public_catalogue_synced" in acts, acts)
    check("No page errors (admin)", not errors, errors[:3]); b.close()
srv.shutdown(); print(f"\n{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
