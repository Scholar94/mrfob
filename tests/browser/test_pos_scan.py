"""POS barcode scanning on the REAL portal (section 14). Run: python3 tests/browser/test_pos_scan.py"""
import os, subprocess, sys, tempfile, http.server, threading, functools
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = tempfile.mkdtemp()
subprocess.check_call(["node", ROOT + "/tests/harness/build.mjs", ROOT + "/tests/harness/entry-app.jsx", OUT + "/app.js"])
open(OUT + "/index.html", "w").write('<!doctype html><html lang="en"><head><meta charset="utf-8"><link rel="stylesheet" href="/mrfob/app.css"></head><body><div id="root"></div><script src="/mrfob/app.js"></script></body></html>')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a, **k): pass
    def translate_path(self, p):
        n = os.path.basename(p.split("?")[0]); return os.path.join(OUT, n) if n in ("app.js", "app.css") else os.path.join(OUT, "index.html")
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=OUT)); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start(); B = f"http://127.0.0.1:{port}/mrfob"
res = []
def check(n, c, d=""):
    res.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ((" -> " + str(d)) if (d and not c) else ""))
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(viewport={"width": 1280, "height": 1400}); errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(B + "/login"); page.wait_for_timeout(700)
    page.evaluate("""() => { __fbAuthCtl.register('sa1','o@t.l','secret123',{displayName:'Owner'}); __fb.seed('roles/sa1',{uid:'sa1',role:'superAdmin',email:'o@t.l'});
      const P=(id,o)=>__fb.seed('products/'+id,Object.assign({costPrice:100,currency:'NGN',active:true,imageUrl:'',createdAt:new Date()},o));
      P('p1',{name:'Kaftan',sku:'KAF-1',barcode:'6001234567890',price:25000,stock:3,category:'Ready-to-wear'}); P('p2',{name:'Cap',sku:'CAP-1',price:3000,stock:1,category:'Accessories'});
      P('p3',{name:'Sold Out Tie',sku:'TIE-1',barcode:'111',price:2000,stock:0,category:'Accessories'}); }""")
    page.evaluate("__fbAuthCtl.signInAs('sa1')"); page.wait_for_timeout(2500)
    S = "[data-testid=pos-scan] input"; page.locator(S).scroll_into_view_if_needed()
    rows = lambda: page.locator(".pos-cart-row").all_inner_texts()
    err = lambda: (page.locator("[role=alert]").first.inner_text() if page.locator("[role=alert]").count() else "")
    page.fill(S, "6001234567890"); page.press(S, "Enter"); page.wait_for_timeout(150)
    check("Scan + Enter adds the product to the cart", len(rows()) == 1 and "Kaftan" in rows()[0], rows())
    check("Scan field clears and stays ready", page.input_value(S) == "")
    page.fill(S, "6001234567890"); page.press(S, "Enter"); page.wait_for_timeout(150)
    check("Second scan increments quantity (no duplicate row)", len(rows()) == 1 and "2" in rows()[0], rows())
    page.fill(S, "cap-1"); page.press(S, "Enter"); page.wait_for_timeout(150)
    check("SKU fallback adds a product without a barcode", len(rows()) == 2)
    page.fill(S, "CAP-1"); page.press(S, "Enter"); page.wait_for_timeout(150)
    check("Cannot scan beyond available stock", "exceeds the available stock" in err() and len(rows()) == 2, err())
    page.fill(S, "000000"); page.press(S, "Enter"); page.wait_for_timeout(150)
    check("Unknown code shows a clear error", "No active product matches" in err(), err())
    page.fill(S, "111"); page.press(S, "Enter"); page.wait_for_timeout(150)
    check("Out-of-stock product refused", "out of stock" in err(), err())
    check("Enter in scan field does not submit the sale", page.evaluate("__fb.list('sales')").__len__() == 0)
    total = 2 * 25000 + 3000
    page.fill("form.pos-form label:has-text('Amount received') input", str(total)); page.click("button:has-text('Complete sale')"); page.wait_for_timeout(700)
    sales = page.evaluate("__fb.list('sales')")
    check("Sale completed for the scanned items", len(sales) == 1 and sales[0]["total"] == total, sales)
    stock = {x["id"]: x["stock"] for x in page.evaluate("__fb.list('products')")}
    check("Stock deducted: Kaftan 3->1, Cap 1->0", stock["p1"] == 1 and stock["p2"] == 0, stock)
    check("No page errors", not errors, errors[:3]); b.close()
srv.shutdown(); print(f"\n{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
