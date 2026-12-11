"""Measurement revision history on the REAL portal (section 7). Run: python3 tests/browser/test_measurement_history.py"""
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
  __fb.seed('measurements/m1',{customerUid:'c1',customerName:'Ada',profileName:'My measurements',garmentType:'General body profile',chest:100,waist:80,notes:'',createdAt:new Date(),updatedAt:new Date()}); }"""
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(viewport={"width": 1280, "height": 1600}); errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(B + "/login"); page.wait_for_timeout(700); page.evaluate(SEED); page.evaluate("__fbAuthCtl.signInAs('c1')"); page.wait_for_timeout(2500)
    H1 = "[data-testid=mh-m1]"; page.locator(H1).scroll_into_view_if_needed()
    check("Unchanged profile says it was never changed", (page.click(H1 + " button"), page.wait_for_timeout(250), "never been changed" in page.inner_text(H1))[2])
    def customer_edit(chest):
        page.click("button:has-text('Edit profile')"); page.wait_for_timeout(200)
        inp = page.locator("label:has-text('Chest') input").first; inp.scroll_into_view_if_needed(); inp.fill(str(chest))
        page.click("button:text-is('Update measurement profile')"); page.wait_for_timeout(600)
    customer_edit(102)
    m = page.evaluate("__fb.read('measurements/m1')"); rv = page.evaluate("__fb.read('measurements/m1/revisions/1')")
    check("Edit applied and revision counter = 1", m["chest"] == 102 and m["revision"] == 1, m)
    check("Revision 1 kept the PREVIOUS values (chest 100) with actor + reason", rv and rv["previous"]["chest"] == 100 and rv["previous"]["waist"] == 80 and rv["changedByRole"] == "customer" and rv["changedByUid"] == "c1" and rv["reason"] == "Updated by customer", rv)
    customer_edit(105)
    check("Second edit -> revision 2 keeps chest 102; both revisions retained", page.evaluate("__fb.read('measurements/m1/revisions/2')")["previous"]["chest"] == 102 and page.evaluate("__fb.read('measurements/m1/revisions/1')")["previous"]["chest"] == 100)
    page.locator(H1).scroll_into_view_if_needed()
    if page.locator(H1 + " [data-testid=mh-timeline]").count() == 0: page.click(H1 + " button:has-text('Revision history')")
    page.wait_for_timeout(300); tl = page.inner_text(H1 + " [data-testid=mh-timeline]")
    check("Customer sees timeline: Chest 100 → 102 and 102 → 105, newest first", "Chest: 100 → 102" in tl and "Chest: 102 → 105" in tl and tl.index("Revision 2") < tl.index("Revision 1"), tl)
    check("Customer has no correction form", page.locator("[data-testid=mh-correct]").count() == 0)

    # ---- staff correction ----
    page.goto(B + "/login"); page.wait_for_timeout(700); page.evaluate(SEED)
    page.evaluate("__fb.seed('measurements/m1',{customerUid:'c1',customerName:'Ada',profileName:'My measurements',garmentType:'General body profile',chest:105,waist:80,notes:'',revision:2,createdAt:new Date(),updatedAt:new Date()})")
    page.evaluate("""() => { const base = {profileName:'My measurements',garmentType:'General body profile',waist:80,notes:''};
      __fb.seed('measurements/m1/revisions/1',{revision:1,previous:Object.assign({chest:100},base),changedByUid:'c1',changedByName:'Ada',changedByRole:'customer',reason:'Updated by customer',createdAt:new Date()});
      __fb.seed('measurements/m1/revisions/2',{revision:2,previous:Object.assign({chest:102},base),changedByUid:'c1',changedByName:'Ada',changedByRole:'customer',reason:'Updated by customer',createdAt:new Date()}); }""")
    page.evaluate("__fbAuthCtl.signInAs('sa1')"); page.wait_for_timeout(2500)
    H1 = "[data-testid=mh-m1]"; page.locator(H1).first.scroll_into_view_if_needed(); page.locator(H1).first.locator("button").first.click(); page.wait_for_timeout(300)
    F = "[data-testid=mh-correct] "
    page.click(F + "button[type=submit]"); check("Correction needs a measurement", "Choose the measurement" in page.locator("[role=alert]").last.inner_text())
    page.select_option(F + "label:has-text('Measurement') select", "waist"); page.fill(F + "label:has-text('Corrected value') input", "-5"); page.click(F + "button[type=submit]")
    check("Invalid value rejected", "positive measurement" in page.locator("[role=alert]").last.inner_text())
    page.fill(F + "label:has-text('Corrected value') input", "82"); page.click(F + "button[type=submit]")
    check("Reason is mandatory", "reason" in page.locator("[role=alert]").last.inner_text().lower() and page.evaluate("__fb.read('measurements/m1')")["waist"] == 80)
    page.fill(F + "label:has-text('Reason') input", "Re-measured at fitting"); page.click(F + "button[type=submit]"); page.wait_for_timeout(600)
    m = page.evaluate("__fb.read('measurements/m1')"); rv = page.evaluate("__fb.read('measurements/m1/revisions/3')")
    check("Correction applied: waist 82, revision 3", m["waist"] == 82 and m["revision"] == 3, m)
    check("Revision 3 keeps previous waist 80, staff role and reason", rv and rv["previous"]["waist"] == 80 and rv["changedByRole"] == "superAdmin" and rv["reason"] == "Re-measured at fitting", rv)
    tl = page.locator(H1).first.locator("[data-testid=mh-timeline]").inner_text()
    check("Timeline shows Waist 80 → 82 with reason, newest first", "Waist: 80 → 82" in tl and "Re-measured at fitting" in tl and tl.index("Revision 3") < tl.index("Revision 2"), tl)
    check("Audit event written for the correction", any(a["action"] == "measurement_corrected" for a in page.evaluate("__fb.list('auditLogs')")))
    check("No page errors", not errors, errors[:3]); b.close()
srv.shutdown(); print(f"\n{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
