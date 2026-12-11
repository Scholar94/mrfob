"""Business settings end-to-end on the REAL app (section 33). Run: python3 tests/browser/test_settings.py"""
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
SEED = """() => { __fbAuthCtl.register('c1','ada@t.l','secret123',{displayName:'Ada'}); __fbAuthCtl.register('sa1','o@t.l','secret123',{displayName:'Owner'});
  __fb.seed('roles/sa1',{uid:'sa1',role:'superAdmin',email:'o@t.l'});
  __fb.seed('orders/o1',{orderNumber:'ORD-1',item:'Agbada',customerUid:'c1',customerName:'Ada',status:'sewing',paymentStatus:'unquoted',createdAt:new Date()}); }"""
def opts(page, label):
    return page.locator(f"label:has-text('{label}') select option").all_inner_texts()
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(viewport={"width": 1280, "height": 1600}); errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    # --- defaults (nothing configured) ---
    page.goto(B + "/terms"); page.wait_for_timeout(1500)
    check("Terms page shows the built-in text when nothing is configured", page.locator("[data-testid=custom-policy]").count() == 0 and "Last reviewed" in page.inner_text("body"))
    page.goto(B + "/login"); page.wait_for_timeout(600); page.evaluate(SEED); page.evaluate("__fbAuthCtl.signInAs('c1')"); page.wait_for_timeout(2500)
    t = opts(page, "Appointment type")
    check("Customer appointment types default to the spec's six", t == ["Fashion consultation", "Measurement session", "Design discussion", "Fitting", "Final collection", "Corporate enquiry"], t)
    check("Order stage label default 'Sewing' visible to customer", "Sewing" in page.inner_text("body"))

    # --- owner changes the settings ---
    page.goto(B + "/login"); page.wait_for_timeout(600); page.evaluate(SEED); page.evaluate("__fbAuthCtl.signInAs('sa1')"); page.wait_for_timeout(2500)
    S = "[data-testid=business-settings] "; page.locator("[data-testid=business-settings]").scroll_into_view_if_needed()
    page.fill(S + "label:has-text('Appointment types') textarea", "Bridal fitting\nPickup\nbridal FITTING")
    page.click(S + "button[type=submit]"); page.wait_for_timeout(250)
    check("Duplicate appointment types are collapsed (case-insensitive) and saved", page.evaluate("__fb.read('publicSettings/businessConfig')")["appointmentTypes"] == ["Bridal fitting", "Pickup"], page.inner_text(S + "[role=alert]") if page.locator(S + "[role=alert]").count() else "")
    page.fill(S + "label:has-text('Expense categories') textarea", "x"); page.click(S + "button[type=submit]"); page.wait_for_timeout(200)
    check("Invalid entry blocked with a message", "2–40" in page.inner_text(S + "[role=alert]"))
    page.fill(S + "label:has-text('Expense categories') textarea", "Rent\nFuel for generator\nOther"); page.fill(S + "label:has-text('Product categories') textarea", "Agbada\nSuits")
    page.fill(S + "label:has-text('Sewing') input", "Stitching"); page.fill(S + "label:has-text('Terms of service') textarea", "# Our terms\n\nPay a deposit before we cut.\n\n<script>alert(1)</script>")
    page.click(S + "button[type=submit]"); page.wait_for_timeout(400)
    cfg = page.evaluate("__fb.read('publicSettings/businessConfig')")
    check("Saved: expense + product categories, only changed stage label, terms, audit fields", cfg and cfg["expenseCategories"] == ["Rent", "Fuel for generator", "Other"] and cfg["productCategories"] == ["Agbada", "Suits"] and cfg["stageLabels"] == {"sewing": "Stitching"} and cfg["updatedBy"] == "sa1" and "Pay a deposit" in cfg["termsText"], cfg)
    check("Settings change is audited", any(a["action"] == "business_config_updated" for a in page.evaluate("__fb.list('auditLogs')")))
    allopts = page.evaluate("[...document.querySelectorAll('select option')].map(o => o.textContent)")
    check("Owner's own forms follow immediately, no reload (expense + product categories)", "Fuel for generator" in allopts and "Agbada" in allopts and "Marketing" not in allopts, allopts[:12])
    check("Stage rename visible in the owner's order screens", "Stitching" in page.inner_text("body"))
    page.click(S + "button:has-text('Restore defaults')")
    check("Restore defaults refills the form without saving", "Fashion consultation" in page.input_value(S + "label:has-text('Appointment types') textarea") and page.evaluate("__fb.read('publicSettings/businessConfig')")["appointmentTypes"] == ["Bridal fitting", "Pickup"])

    # --- a FRESH visit (new browser context) with the saved settings already in the database, as in real life ---
    saved = {k: v for k, v in cfg.items() if k != "updatedAt"}
    ctx = b.new_context(viewport={"width": 1280, "height": 1400})
    ctx.add_init_script("""(c) => {}""") if False else None
    init = """
      globalThis.__fbStore = { docs: new Map([['publicSettings/businessConfig', %s]]), listeners: new Set(), seq: 0, guard: null, log: [] };
    """ % __import__("json").dumps(saved)
    ctx.add_init_script(init)
    fresh = ctx.new_page(); fresh.on("pageerror", lambda e: errors.append(str(e)))
    fresh.goto(B + "/terms"); fresh.wait_for_timeout(1500)
    body = fresh.inner_text("body")
    check("Public Terms page shows the owner's text with heading", fresh.locator("[data-testid=custom-policy] h3").first.inner_text() == "Our terms" and "Pay a deposit before we cut." in body, body[:200])
    check("Markup in policy text is shown as text, never executed", "<script>alert(1)</script>" in body and fresh.locator("[data-testid=custom-policy] script").count() == 0)
    check("Stale 'Last reviewed' date hidden when custom text is used", "Last reviewed" not in body)
    fresh.goto(B + "/login"); fresh.wait_for_timeout(600); fresh.evaluate(SEED); fresh.evaluate("__fbAuthCtl.signInAs('c1')"); fresh.wait_for_timeout(2500)
    t = opts(fresh, "Appointment type"); check("Customer's appointment types follow the owner's list", t == ["Bridal fitting", "Pickup"], t)
    check("Customer sees the renamed stage 'Stitching' (and not 'Sewing')", "Stitching" in fresh.inner_text("body") and "Sewing" not in fresh.inner_text("body"))
    check("No page errors", not errors, errors[:3]); b.close()
srv.shutdown(); print(f"\n{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
