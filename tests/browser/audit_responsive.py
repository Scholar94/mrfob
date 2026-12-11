"""Responsive + accessibility audit on the REAL app (sections 31 and 34).
Checks every screen at phone/tablet/desktop widths for horizontal overflow, unlabelled form controls and images without alt.
Run: python3 tests/browser/audit_responsive.py   (exit code 1 if any issue is found)"""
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
SEED = """() => { const now = Date.now(); __fbAuthCtl.register('c1','ada@t.l','secret123',{displayName:'Ada'}); __fbAuthCtl.register('sa1','o@t.l','secret123',{displayName:'Owner'});
 __fb.seed('roles/sa1',{uid:'sa1',role:'superAdmin',email:'o@t.l'});
 __fb.seed('orders/o1',{orderNumber:'ORD-1',item:'Agbada with a very long description of embroidery and fabric',customerUid:'c1',customerName:'Adaeze Chukwuemeka-Johnson',customerEmail:'adaeze.chukwuemeka.johnson@example-long-domain.com',status:'quality_control',paymentStatus:'part_paid',amount:100000,amountPaid:50000,dueDate:'2020-01-01',assignedDesignerUid:'t1',assignedDesignerName:'Tola',createdAt:new Date(now)});
 __fb.seed('products/p1',{name:'Navy Senator Suit',sku:'S1',category:'Ready-to-wear',price:50000,costPrice:100,stock:3,currency:'NGN',active:true,featured:true,imageUrl:'',availableColors:['Navy'],fabricOptions:['Wool'],availableSizes:['M','L'],createdAt:new Date(now)});
 __fb.seed('materials/m1',{itemRef:'MAT-1',name:'Black senator',category:'Fabric',quantity:3,reorderLevel:4,unit:'metre',costKobo:250050,supplierName:'Balogun Textiles Limited',location:'Shelf A2',active:true,createdAt:new Date(now)});
 __fb.seed('measurements/m1',{customerUid:'c1',customerName:'Ada',profileName:'My measurements',garmentType:'General body profile',chest:100,waist:80,notes:'',createdAt:new Date(now),updatedAt:new Date(now)}); }"""
PUBSEED = """() => { const P = (id, o) => __fb.seed('publicProducts/' + id, Object.assign({category:'Ready-to-wear',description:'A long description that should wrap neatly inside the card without overflowing the layout on narrow phones.',price:50000,currency:'NGN',imageUrl:'',galleryImages:[],availableColors:['Navy','Black'],fabricOptions:['Wool'],customizationOptions:[],availableSizes:['S','M','L','XL'],featured:false,availability:'available'}, o));
  P('a',{name:'Navy Senator Suit With A Rather Long Product Name',featured:true}); P('b',{name:'Ankara Gown',availability:'sold_out',price:0}); P('c',{name:'White Agbada',availability:'made_to_order'}); P('d',{name:'Navy Blazer'}); }"""
_BASE = dict(category="Ready-to-wear", description="A long description that should wrap neatly inside the card without overflowing the layout on narrow phones.", price=50000, currency="NGN", imageUrl="", galleryImages=[], availableColors=["Navy", "Black"], fabricOptions=["Wool"], customizationOptions=[], availableSizes=["S", "M", "L", "XL"], featured=False, availability="available")
_PRODUCTS = {"a": dict(name="Navy Senator Suit With A Rather Long Product Name", featured=True), "b": dict(name="Ankara Gown", availability="sold_out", price=0), "c": dict(name="White Agbada", availability="made_to_order"), "d": dict(name="Navy Blazer")}
PUB_INIT = "globalThis.__fbStore = { docs: new Map(%s), listeners: new Set(), seq: 0, guard: null, log: [], denied: new Set() };" % json.dumps([[f"publicProducts/{k}", {**_BASE, **o}] for k, o in _PRODUCTS.items()])
VIEWS = [("Android 360", 360, 740), ("iPhone 390", 390, 844), ("Tablet 768", 768, 1024), ("Laptop 1280", 1280, 800), ("Desktop 1920", 1920, 1080)]
JS = """() => { const vw = document.documentElement.clientWidth, out = {over: [], noname: [], noalt: []};
  const vis = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const clipped = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden') return true; } return false; };
  document.querySelectorAll('body *').forEach(el => { if (!vis(el)) return; const r = el.getBoundingClientRect();
    if (r.right > vw + 1 && !clipped(el) && getComputedStyle(el).position !== 'fixed') out.over.push((el.tagName + '.' + String(el.className).split(' ')[0] + ' w=' + Math.round(r.right)).slice(0, 70)); });
  document.querySelectorAll('input,select,textarea').forEach(el => { if (el.type === 'hidden' || !vis(el)) return;
    const name = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || (el.labels && el.labels.length) || el.getAttribute('title');
    if (!name) out.noname.push((el.tagName + '[' + (el.type || '') + '] ph=' + (el.placeholder || '')).slice(0, 60)); });
  document.querySelectorAll('img').forEach(el => { if (vis(el) && !el.hasAttribute('alt')) out.noalt.push((el.getAttribute('src') || '').slice(0, 50)); });
  out.scrollW = document.documentElement.scrollWidth; out.vw = vw; return out; }"""
issues = {}
def scan(page, label, vlabel):
    r = page.evaluate(JS); bad = []
    if r["scrollW"] > r["vw"] + 1: bad.append(f"page scrolls sideways ({r['scrollW']}px > {r['vw']}px)")
    uniq = lambda l: sorted(set(l))[:6]
    if r["over"]: bad.append("overflowing: " + "; ".join(uniq(r["over"])))
    if r["noname"]: bad.append(f"{len(r['noname'])} unlabelled controls: " + "; ".join(uniq(r["noname"])))
    if r["noalt"]: bad.append(f"{len(r['noalt'])} images without alt: " + "; ".join(uniq(r["noalt"])))
    issues[(label, vlabel)] = bad
    print(("OK   " if not bad else "ISSUE") + f" {label:<22}{vlabel:<14}" + ("" if not bad else " | ".join(bad)))
errors = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for vlabel, w, h in VIEWS:
        ctx = b.new_context(viewport={"width": w, "height": h}, is_mobile=w < 700, has_touch=w < 700); ctx.add_init_script(PUB_INIT); page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(B + "/"); page.wait_for_timeout(1300); scan(page, "Public home", vlabel)
        for path, name in [("/courses", "Institute courses"), ("/contact", "Contact"), ("/terms", "Terms")]:
            page.goto(B + path); page.wait_for_timeout(900); scan(page, name, vlabel)
        page.goto(B + "/catalogue"); page.wait_for_selector("[data-testid=public-product]", timeout=8000); page.wait_for_timeout(500); scan(page, "Public catalogue", vlabel)
        page.goto(B + "/login"); page.wait_for_timeout(600); page.evaluate(SEED); scan(page, "Login", vlabel)
        page.evaluate("__fbAuthCtl.signInAs('c1')"); page.wait_for_timeout(2300); scan(page, "Customer portal", vlabel)
        page.goto(B + "/login"); page.wait_for_timeout(600); page.evaluate(SEED); page.evaluate("__fbAuthCtl.signInAs('sa1')"); page.wait_for_timeout(2600); scan(page, "Super Admin portal", vlabel)
        ctx.close()
    b.close()
srv.shutdown()
total = sum(1 for v in issues.values() if v)
print(f"\n{len(issues) - total}/{len(issues)} screen/width combinations clean; page errors: {len(errors)}")
sys.exit(1 if total or errors else 0)
