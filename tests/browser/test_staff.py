"""Staff HR records tests (section 18). Run: python3 tests/browser/test_staff.py"""
import os, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = tempfile.mkdtemp()
subprocess.check_call(["node", ROOT + "/tests/harness/build.mjs", ROOT + "/tests/harness/entry-staff.jsx", OUT + "/s.js"])
open(OUT + "/s.html", "w").write('<!doctype html><html><body><div id="root"></div><script src="s.js"></script></body></html>')
res = []
def check(n, c, d=""):
    res.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ((" -> " + str(d)) if (d and not c) else ""))
SEED = """() => { __fb.seed('roles/t1',{uid:'t1',role:'tailor',email:'tola@x.com'}); __fb.seed('roles/s1',{uid:'s1',role:'sales',email:'sade@x.com'});
  __fb.seed('roles/c1',{uid:'c1',role:'customer'}); __fb.seed('roles/sa1',{uid:'sa1',role:'superAdmin'}); }"""
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(); errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto("file://" + OUT + "/s.html?role=superAdmin"); page.wait_for_selector("[data-testid=staff-records]")
    page.evaluate(SEED); page.click("button:has-text('Refresh')"); page.wait_for_timeout(300)
    check("Lists staff only (no customers / super admin)", page.locator("[data-testid=staff-list] article").count() == 2)
    check("Shows 'No staff ID yet' before HR record", "No staff ID yet" in page.inner_text("[data-testid=staff-list]"))
    def create(idx, name, phone="", dept="Production", status="Active"):
        page.locator("[data-testid=staff-list] article").nth(idx).locator("button").click()
        f = "[data-testid=staff-form] "
        page.fill(f + "label:has-text('Full name') input", name); page.fill(f + "label:has-text('Phone') input", phone)
        page.select_option(f + "label:has-text('Department') select", dept); page.select_option(f + "label:has-text('Employment') select", status)
        page.click(f + "button[type=submit]"); page.wait_for_timeout(350)
    create(0, "Sade Ola", "not-a-phone"); check("Invalid phone rejected", "valid phone" in page.inner_text("[role=alert]"))
    page.fill("[data-testid=staff-form] label:has-text('Phone') input", "08012345678"); page.click("[data-testid=staff-form] button[type=submit]"); page.wait_for_timeout(350)
    check("First profile gets STF-0001 and claim doc", page.evaluate("__fb.read('staffIdClaims/STF-0001')") is not None and any(x["staffId"] == "STF-0001" for x in page.evaluate("__fb.list('staffProfiles')")))
    create(1, "Tola Bello", "", "Production", "On leave")
    ids = sorted(x["staffId"] for x in page.evaluate("__fb.list('staffProfiles')"))
    check("Second profile gets unique STF-0002", ids == ["STF-0001", "STF-0002"], ids)
    txt = page.inner_text("[data-testid=staff-list]")
    check("List shows department/status/ID", "On leave" in txt and "STF-0002" in txt and "Sales Representative" in txt, txt)
    # edit keeps staff ID
    page.locator("[data-testid=staff-list] article", has_text="Tola Bello").locator("button").click()
    page.select_option("[data-testid=staff-form] label:has-text('Employment') select", "Active"); page.click("[data-testid=staff-form] button[type=submit]"); page.wait_for_timeout(350)
    tp = [x for x in page.evaluate("__fb.list('staffProfiles')") if x["id"] == "t1"][0]
    check("Edit updates status but keeps the staff ID", tp["employmentStatus"] == "Active" and tp["staffId"] == "STF-0002")
    page.fill("[aria-label='Search staff']", "stf-0001"); page.wait_for_timeout(150)
    check("Search by staff ID", page.locator("[data-testid=staff-list] article").count() == 1)
    check("Audit trail written", len([a for a in page.evaluate("__fb.list('auditLogs')") if a["action"].startswith("staff_profile")]) == 3)
    page2 = b.new_page(); page2.goto("file://" + OUT + "/s.html?role=manager"); page2.wait_for_selector("[data-testid=staff-records]")
    page2.evaluate(SEED); page2.click("button:has-text('Refresh')"); page2.wait_for_timeout(300)
    check("Manager can view but has no edit buttons", page2.locator("[data-testid=staff-list] article").count() == 2 and page2.locator("[data-testid=staff-list] button").count() == 0)
    check("No page errors", not errors, errors); b.close()
print(f"\n{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
