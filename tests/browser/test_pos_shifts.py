"""Browser tests for POS shifts and the daily Z-report (section 14). Run: python3 tests/browser/test_pos_shifts.py"""
import os, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = tempfile.mkdtemp()
subprocess.check_call(["node", ROOT + "/tests/harness/build.mjs", ROOT + "/tests/harness/entry-pos.jsx", OUT + "/p.js"])
open(OUT + "/p.html", "w").write('<!doctype html><html><body><div id="root"></div><script src="p.js"></script></body></html>')
res = []
def check(n, c, d=""):
    res.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ((" -> " + str(d)) if (d and not c) else ""))
def alert(page):
    l = page.locator("[role=alert]"); return l.first.inner_text() if l.count() else ""
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(viewport={"width": 1100, "height": 1800}); errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto("file://" + OUT + "/p.html"); page.wait_for_selector("[data-testid=pos-shifts]"); page.wait_for_timeout(300)

    page.click("[data-testid=shift-open-form] button"); page.wait_for_timeout(200)
    check("Opening cash is required", "opening cash" in alert(page).lower())
    page.fill("[data-testid=shift-open-form] input", "5000"); page.click("[data-testid=shift-open-form] button"); page.wait_for_timeout(300)
    shifts = page.evaluate("__fb.list('posShifts')")
    check("Shift opened with integer kobo float", len(shifts) == 1 and shifts[0]["openingCashKobo"] == 500000 and shifts[0]["status"] == "open", shifts)
    check("Open marker created for cashier", page.evaluate("__fb.read('posOpenShifts/sa1')") is not None)
    check("Open form replaced by close form", page.locator("[data-testid=shift-open-form]").count() == 0 and page.locator("[data-testid=shift-close-form]").count() == 1)

    # sales made during the shift (cash 12,000 and card 8,000.50) plus one by someone else and one before the shift
    page.evaluate("""() => { const t = Date.now();
      __fb.seed('sales/s1',{receiptNumber:'R1',total:12000,amountPaid:12000,paymentMethod:'Cash',createdBy:'sa1',createdAt:new Date(t-30)});
      __fb.seed('sales/s2',{receiptNumber:'R2',total:8000.5,amountPaid:8000.5,paymentMethod:'Card',createdBy:'sa1',createdAt:new Date(t-20)});
      __fb.seed('sales/s3',{receiptNumber:'R3',total:999,amountPaid:999,paymentMethod:'Cash',createdBy:'other',createdAt:new Date(t-10)});
      __fb.seed('sales/s0',{receiptNumber:'R0',total:777,amountPaid:777,paymentMethod:'Cash',createdBy:'sa1',createdAt:new Date(t-86400000)}); }""")
    page.click("button:has-text('Refresh')"); page.wait_for_timeout(400)
    live = page.inner_text("[data-testid=shift-live]")
    check("Live figures: cash sales ₦12,000.00 only from this shift", "₦12,000.00" in live and "777" not in live and "999" not in live, live)
    check("Expected closing cash = 5,000 + 12,000 = ₦17,000.00", "₦17,000.00" in live, live)
    check("Other methods ₦8,000.50 and 2 sales", "₦8,000.50" in live and "Sales made2" in live.replace("\n", ""), live)

    page.fill("[data-testid=shift-close-form] label:has-text('Actual cash') input", "16500"); page.click("[data-testid=shift-close-form] button"); page.wait_for_timeout(300)
    check("Variance needs an explanation", "short" in alert(page) and page.evaluate("__fb.list('posShifts')")[0]["status"] == "open", alert(page))
    page.fill("[data-testid=shift-close-form] label:has-text('Notes') input", "Change given incorrectly"); page.click("[data-testid=shift-close-form] button"); page.wait_for_timeout(400)
    s = page.evaluate("__fb.list('posShifts')")[0]
    check("Shift closed with exact kobo figures", s["status"] == "closed" and s["expectedCashKobo"] == 1700000 and s["actualCashKobo"] == 1650000 and s["varianceKobo"] == -50000 and s["cashSalesKobo"] == 1200000 and s["otherSalesKobo"] == 800050, s)
    check("Method totals stored", s["methodTotals"]["Card"] == 800050 and s["methodTotals"]["Cash"] == 1200000)
    check("Open marker removed on close", page.evaluate("__fb.read('posOpenShifts/sa1')") is None)
    check("Open form is available again", page.locator("[data-testid=shift-open-form]").count() == 1)
    z = page.inner_text("[data-testid=z-report]")
    check("Z-report shows the closed shift, gross ₦20,000.50, variance short ₦500.00", "Shifts closed" in z and "₦20,000.50" in z and "(short)" in z and "₦500.00" in page.inner_text("[data-testid=z-variance]").replace("-", ""), z)
    check("Z-report number is dated", z.split("\n")[0].startswith("Z-" + __import__("datetime").date.today().strftime("%Y%m%d")))
    page.fill("[data-testid=pos-shifts] input[type=date]", "2001-01-01"); page.wait_for_timeout(200)
    check("Other dates show no shifts", "No shifts were closed" in page.inner_text("[data-testid=z-report]"))
    check("Audit trail for open and close", len([a for a in page.evaluate("__fb.list('auditLogs')") if a["action"].startswith("pos_shift")]) == 2)
    check("No page errors", not errors, errors); b.close()
print(f"\n{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
