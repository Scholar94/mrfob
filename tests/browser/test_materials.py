"""Browser tests for Materials, Suppliers and Stock (section 13). Run: python3 tests/browser/test_materials.py"""
import os, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = tempfile.mkdtemp()
subprocess.check_call(["node", ROOT + "/tests/harness/build.mjs", ROOT + "/tests/harness/entry-mat.jsx", OUT + "/m.js"])
open(OUT + "/m.html", "w").write('<!doctype html><html><body><div id="root"></div><script src="m.js"></script></body></html>')
res = []
def check(n, c, d=""):
    res.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ((" -> " + str(d)) if (d and not c) else ""))
def err(page): 
    l = page.locator("[role=alert]:not([data-testid=mat-low-alert])"); return l.first.inner_text() if l.count() else ""
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(viewport={"width": 1100, "height": 2000}); errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto("file://" + OUT + "/m.html"); page.wait_for_selector("[data-testid=materials-inventory]"); page.wait_for_timeout(300)

    # pure logic
    r = page.evaluate("""() => ({ a: __mat.planMovement({quantity:10,unit:'metre'},{type:'out',quantity:4}), b: __mat.planMovement({quantity:3,unit:'metre'},{type:'out',quantity:4}),
       c: __mat.planMovement({quantity:0.1},{type:'in',quantity:0.2}), d: __mat.nairaToKobo('1,234.56'), e: __mat.nairaToKobo('abc'),
       f: __mat.valuation([{quantity:2,costKobo:150050,category:'Fabric',reorderLevel:1},{quantity:0,costKobo:100,category:'Zips',reorderLevel:5},{quantity:9,costKobo:100,active:false}]),
       g: __mat.stockReportCsv([{itemRef:'MAT-1',name:'=cmd()',quantity:1,costKobo:100}]) })""")
    check("Stock out reduces quantity", r["a"]["newQty"] == 6)
    check("Cannot remove more than in stock", "cannot remove" in r["b"]["error"])
    check("Decimal quantities do not drift (0.1+0.2)", r["c"]["newQty"] == 0.3)
    check("Naira to kobo is exact integer", r["d"] == 123456 and r["e"] != r["e"])
    check("Valuation excludes archived, counts out-of-stock", r["f"]["totalKobo"] == 300100 and r["f"]["outOfStock"] == 1 and r["f"]["itemCount"] == 2)
    check("CSV export neutralises spreadsheet formulas", "'=cmd()" in r["g"])

    # supplier
    page.fill("[data-testid=supplier-form] label:has-text('Supplier name') input", "Balogun Textiles")
    page.fill("[data-testid=supplier-form] label:has-text('Phone') input", "08011111111")
    page.click("[data-testid=supplier-form] button[type=submit]"); page.wait_for_timeout(300)
    check("Supplier saved", len(page.evaluate("__fb.list('suppliers')")) == 1 and "Balogun Textiles" in page.inner_text("[data-testid=supplier-list]"))

    # material with opening stock
    f = "[data-testid=mat-form] "
    page.fill(f + "label:has-text('Name') input", "Black senator"); page.fill(f + "label:has-text('Opening quantity') input", "10")
    page.fill(f + "label:has-text('Cost price') input", "2500.50"); page.fill(f + "label:has-text('Reorder level') input", "4")
    page.fill(f + "label:has-text('Storage location') input", "Shelf A2")
    page.select_option(f + "label:has-text('Supplier') select", label="Balogun Textiles")
    page.click(f + "button[type=submit]"); page.wait_for_timeout(300)
    mats = page.evaluate("__fb.list('materials')"); mid = mats[0]["id"] if mats else ""
    check("Material created with ref MAT-0001 and integer kobo cost", len(mats) == 1 and mats[0]["itemRef"] == "MAT-0001" and mats[0]["costKobo"] == 250050, mats)
    check("Opening stock recorded as a movement", len(page.evaluate("__fb.list('materialMovements')")) == 1)
    check("Valuation shown = 10 x 2500.50", "₦25,005.00" in page.inner_text("[data-testid=mat-summary]"))

    def move(t, qty="", reason="", order="", to=""):
        m = "[data-testid=mat-move-form] "
        page.select_option(m + "label:has-text('Material') select", mid); page.select_option(m + "label:has-text('Movement') select", t)
        if t != "transfer": page.fill(m + "input[type=number]", qty)
        else: page.fill(m + "label:has-text('Destination') input", to)
        page.fill(m + "label:has-text('Reason') input", reason)
        if order: page.select_option(m + "label:has-text('Linked production order') select", order)
        page.click(m + "button[type=submit]"); page.wait_for_timeout(300)

    move("out", "7", "Cut for agbada", order="o1")
    m = page.evaluate("__fb.read('materials/%s')" % mid)
    check("Stock out reduces quantity to 3", m["quantity"] == 3)
    check("Low-stock alert appears (3 <= reorder 4)", page.locator("[data-testid=mat-low-alert]").count() == 1)
    mv = [x for x in page.evaluate("__fb.list('materialMovements')") if x["type"] == "out"]
    check("Consumption linked to production order", len(mv) == 1 and mv[0]["orderId"] == "o1" and mv[0]["previousQty"] == 10 and mv[0]["newQty"] == 3)
    move("out", "5", "Too much")
    check("Over-issue blocked with message", "cannot remove" in err(page) and page.evaluate("__fb.read('materials/%s')" % mid)["quantity"] == 3, err(page))
    move("out", "1", "")
    check("Reason required", "reason" in err(page).lower())
    move("in", "20", "Restock invoice 55")
    check("Stock in adds quantity (23)", page.evaluate("__fb.read('materials/%s')" % mid)["quantity"] == 23)
    check("Low-stock alert cleared", page.locator("[data-testid=mat-low-alert]").count() == 0)
    move("adjust", "22", "Physical count")
    check("Adjustment sets counted quantity (22)", page.evaluate("__fb.read('materials/%s')" % mid)["quantity"] == 22)
    move("transfer", reason="", to="Store room")
    m = page.evaluate("__fb.read('materials/%s')" % mid)
    check("Transfer changes location, keeps quantity", m["location"] == "Store room" and m["quantity"] == 22)
    mvs = page.evaluate("__fb.list('materialMovements')")
    check("Full movement history kept (opening,out,in,adjust,transfer)", len(mvs) == 5, [x['type'] for x in mvs])
    check("Audit events written for movements", len(page.evaluate("__fb.list('auditLogs')")) >= 5)
    check("History visible in UI", page.locator("[data-testid=mat-history] article").count() == 5)

    # archive / filter / export
    page.click("[data-testid=mat-list] button:has-text('Archive')"); page.wait_for_timeout(300)
    check("Archive keeps record, marks inactive", page.evaluate("__fb.read('materials/%s')" % mid)["active"] is False)
    check("Archived items excluded from valuation", "₦0.00" in page.inner_text("[data-testid=mat-summary]"))
    page.click("[data-testid=mat-list] button:has-text('Restore')"); page.wait_for_timeout(300)
    with page.expect_download() as d: page.click("button:has-text('Export CSV')")
    check("CSV stock report downloads", d.value.suggested_filename.startswith("mrfop-stock-report-"))
    check("No page errors", not errors, errors); b.close()
print(f"\n{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
