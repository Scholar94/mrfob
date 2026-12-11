"""Full-application smoke test: boots the real App in Chromium (in-memory Firebase), checks the public site,
signs in as Super Admin / customer and confirms the portal renders the expected modules without page errors.
Run:  python3 tests/browser/test_app_smoke.py
"""
import os, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = tempfile.mkdtemp()
subprocess.check_call(["node", os.path.join(ROOT, "tests/harness/build.mjs"), os.path.join(ROOT, "tests/harness/entry-app.jsx"), os.path.join(OUT, "app.js")])
open(os.path.join(OUT, "index.html"), "w").write('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/mrfob/app.css"></head><body><div id="root"></div><script src="/mrfob/app.js"></script></body></html>')
results = []
def check(name, cond, detail=""):
    results.append((name, bool(cond))); print(("PASS " if cond else "FAIL ") + name + ((" -> " + str(detail)) if (detail and not cond) else ""))

import http.server, threading, functools
class Handler(http.server.SimpleHTTPRequestHandler):
    """Serves the bundle under /mrfob/ (the production base path) with a single-page-app fallback."""
    def log_message(self, *a, **k): pass
    def translate_path(self, path):
        clean = path.split("?")[0].split("#")[0]
        name = os.path.basename(clean)
        if name in ("app.js", "app.css", "portal.png"): return os.path.join(OUT, name)
        return os.path.join(OUT, "index.html")
handler = functools.partial(Handler, directory=OUT)
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{port}/mrfob"

with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={"width": 1280, "height": 900}); page = ctx.new_page()
    errors = []; page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append("console:" + m.text) if m.type == "error" and "favicon" not in m.text and "Failed to load resource" not in m.text else None)
    page.goto(BASE + "/"); page.wait_for_timeout(1200)
    body = page.inner_text("body")
    check("Homepage renders company name", "MR FOP" in body.upper(), body[:120])
    check("Homepage has WhatsApp link", page.locator("a[href*='wa.me/2348055472913']").count() > 0)
    check("No page errors on homepage", not errors, errors[:3])

    # Navigate FIRST (a navigation resets the in-memory backend), then seed accounts/roles and sign in.
    page.goto(BASE + "/login"); page.wait_for_timeout(800)
    page.evaluate("""() => {
      __fbAuthCtl.register('sa1','owner@test.local','secret123',{displayName:'Owner'});
      __fbAuthCtl.register('c1','ada@test.local','secret123',{displayName:'Ada'});
      __fb.seed('roles/sa1',{uid:'sa1',email:'owner@test.local',role:'superAdmin'});
      __fb.seed('orders/o1',{orderNumber:'ORD-001',item:'Agbada',customerUid:'c1',customerName:'Ada',status:'quality_control',paymentStatus:'unquoted',createdAt:new Date()});
    }""")
    page.evaluate("__fbAuthCtl.signInAs('sa1')"); page.wait_for_timeout(2500)
    text = page.inner_text("body")
    check("Super Admin portal opens", "Quality Control" in text or "Order Management" in text, text[:200])
    check("Quality Control module visible to Super Admin", page.locator("[data-testid=quality-control]").count() == 1)
    check("QR code kit visible to Super Admin", page.locator("[data-testid=qr-kit]").count() == 1)
    check("Existing modules still render (Order Management)", "Order Management" in text)
    check("No page errors in portal", not errors, errors[:3])
    page.screenshot(path=os.path.join(OUT, "portal.png"), full_page=False)

    # customer must not see staff-only modules
    page.evaluate("__fbAuthCtl.signInAs('c1')"); page.wait_for_timeout(1200)
    text = page.inner_text("body")
    check("Customer does not see QC / QR modules", page.locator("[data-testid=quality-control]").count() == 0 and page.locator("[data-testid=qr-kit]").count() == 0)
    check("Customer portal renders", "My Orders" in text or "My Profile" in text, text[:160])
    check("No page errors for customer", not errors, errors[:3])
    browser.close()
srv.shutdown()
failed = [n for n, ok in results if not ok]
print(f"\n{len(results)-len(failed)}/{len(results)} passed"); sys.exit(1 if failed else 0)
