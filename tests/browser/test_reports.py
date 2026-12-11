"""Business dashboard & reports UI tests (sections 23-24). Run: python3 tests/browser/test_reports.py"""
import os, subprocess, sys, tempfile, json
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = tempfile.mkdtemp()
subprocess.check_call(["node", ROOT + "/tests/harness/build.mjs", ROOT + "/tests/harness/entry-reports.jsx", OUT + "/r.js"])
open(OUT + "/r.html", "w").write('<!doctype html><html><head><meta charset="utf-8"></head><body><div id="root"></div><script src="r.js"></script></body></html>')
res = []
def check(n, c, d=""):
    res.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ((" -> " + str(d)) if (d and not c) else ""))
SEED = """() => { const now = Date.now(), d = n => new Date(now - n * 86400000);
  __fb.seed('sales/s1',{total:12000,amountPaid:12000,totalCost:7000,paymentMethod:'Cash',createdBy:'sa1',createdAt:new Date(now-1000),items:[{name:'Kaftan',price:6000,quantity:2}]});
  __fb.seed('sales/s2',{total:8000.5,amountPaid:8000.5,totalCost:3000.25,paymentMethod:'Card',createdBy:'sa1',createdAt:d(60),items:[{name:'Cap',price:8000.5,quantity:1}]});
  __fb.seed('payments/p1',{amount:50000,method:'Bank transfer',createdAt:new Date(now-2000)}); __fb.seed('payments/p2',{amount:25000.75,method:'Cash',createdAt:d(60)});
  __fb.seed('expenses/e1',{category:'Rent',amount:30000,expenseDate:new Date(now).toISOString().slice(0,10),createdAt:new Date(now-3000)});
  __fb.seed('orders/o1',{orderNumber:'ORD-1',customerUid:'c1',customerName:'Ada',amount:100000,amountPaid:50000,paymentStatus:'part_paid',status:'sewing',dueDate:'2020-01-01',createdAt:new Date(now-4000),assignedDesignerName:'Tola'});
  __fb.seed('orders/o2',{orderNumber:'ORD-2',customerUid:'c2',customerName:'Bayo',amount:80000,amountPaid:0,paymentStatus:'unpaid',status:'confirmed',dueDate:'2099-01-01',createdAt:d(60)});
  __fb.seed('users/c1',{uid:'c1',accountType:'customer',createdAt:new Date(now-5000)}); __fb.seed('users/c2',{uid:'c2',accountType:'customer',createdAt:d(90)});
  __fb.seed('materials/m1',{itemRef:'MAT-1',name:'Senator',category:'Fabric',quantity:3,reorderLevel:4,unit:'metre',costKobo:250050,active:true});
  __fb.seed('qualityInspections/i1',{orderId:'o1',orderNumber:'ORD-1',result:'approved',createdAt:new Date(now-6000)}); }"""
def kpi(page, label):
    return page.locator("[data-testid=kpi-grid] article", has_text=label).first.locator("strong").inner_text()
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(viewport={"width": 1200, "height": 1600}); errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto("file://" + OUT + "/r.html"); page.wait_for_selector("[data-testid=business-reports]"); page.evaluate(SEED)
    page.click("button:has-text('Refresh data')"); page.wait_for_selector("[data-testid=kpi-grid]"); page.wait_for_timeout(400)
    check("Period buttons: Today / This week / This month / This year / Custom", page.locator(".report-period button").all_inner_texts() == ["Today", "This week", "This month", "This year", "Custom range"])
    check("Default period is this month and is displayed", page.get_attribute(".report-period button.active", "aria-pressed") == "true" and "Period:" in page.inner_text("[data-testid=report-range]"))
    check("KPI grid shows 17 tiles", page.locator("[data-testid=kpi-grid] article").count() == 17)
    check("Total sales this month = ₦12,000.00 (old sale excluded)", kpi(page, "Total sales in period") == "₦12,000.00", kpi(page, "Total sales in period"))
    check("Payments received = 50,000 + 12,000 POS = ₦62,000.00", kpi(page, "Payments received in period") == "₦62,000.00", kpi(page, "Payments received in period"))
    check("Outstanding balances (live orders) = ₦130,000.00", kpi(page, "Outstanding balances") == "₦130,000.00")
    check("Expenses this month ₦30,000.00", kpi(page, "Business expenses") == "₦30,000.00")
    check("Overdue orders = 1; low stock = 1", kpi(page, "Overdue orders") == "1" and kpi(page, "Low-stock materials") == "1")
    check("Registered customers = 2, new this month = 1", kpi(page, "Registered customers") == "2" and kpi(page, "New customers") == "1")
    page.click(".report-period button:has-text('This year')"); page.wait_for_timeout(200)
    yr = kpi(page, "Total sales in period")
    page.click(".report-period button:has-text('Today')"); page.wait_for_timeout(200)
    check("Period switch recomputes locally (today ≤ year)", kpi(page, "Total sales in period") == "₦12,000.00" and page.inner_text("[data-testid=report-range]").startswith("Period: Today"))
    page.click(".report-period button:has-text('Custom range')")
    page.fill(".report-custom label:has-text('From') input", "2026-11-10"); page.fill(".report-custom label:has-text('To') input", "2026-11-01"); page.wait_for_timeout(150)
    check("Custom range validation message", "end date must not be before" in page.inner_text("[role=alert]") and page.locator("[data-testid=kpi-grid]").count() == 0)
    page.fill(".report-custom label:has-text('From') input", "2001-01-01"); page.fill(".report-custom label:has-text('To') input", "2001-01-31"); page.wait_for_timeout(150)
    check("Custom range with no data shows zeros, not errors", kpi(page, "Total sales in period") == "₦0.00" and kpi(page, "Orders in period") == "0")
    page.click(".report-period button:has-text('This month')")

    page.click("[role=tab]:has-text('Financial')"); page.wait_for_selector("[data-testid=report-view]")
    v = page.inner_text("[data-testid=report-view]")
    check("Financial report: income ₦62,000.00, net ₦25,000.00? (62,000 - 30,000 - 7,000 COGS)", "₦62,000.00" in v and "₦25,000.00" in v, v[:400])
    check("Financial report lists order with balance", "ORD-2" in v and "₦80,000.00" in v)
    check("Financial report has accessible charts (income + expenses, by method)", page.locator("[data-testid=bar-chart]").count() == 2 and page.locator("[data-testid=bar-chart] svg[role=img]").count() == 2)
    first = page.locator("[data-testid=bar-chart]").first
    check("Chart is described for screen readers with the real figures", "Income" in first.locator("desc").text_content() and "₦" in first.locator("desc").text_content(), first.locator("desc").text_content()[:160])
    check("Chart draws one bar per series per period", first.locator("[data-testid=bar]").count() >= 2)
    with page.expect_download() as d: page.click("button:has-text('Export CSV')")
    csv = open(d.value.path()).read()
    check("CSV export: named, plain decimals, includes period", d.value.suggested_filename.startswith("mrfop-finance-report-") and "Income received,62000.00" in csv and "Period," in csv, csv[:200])
    page.click("button:has-text('Print')"); page.wait_for_selector("[data-testid=report-print-frame]", state="attached")
    html = page.evaluate("document.querySelector('[data-testid=report-print-frame]').srcdoc")
    check("Print view built from the report (title, period, figures)", "MR FOP FASHIONS — Financial report" in html and "₦62,000.00" in html)
    # security regression: hostile text in customer data must never become live HTML in the print view or the screen
    page.evaluate("__fb.seed('orders/evil',{orderNumber:'ORD-X',customerUid:'c9',customerName:'<img src=x onerror=window.__pwned=1>',amount:5000,amountPaid:0,paymentStatus:'unpaid',status:'received',createdAt:new Date()})")
    page.click("button:has-text('Refresh data')"); page.wait_for_timeout(500); page.click("[role=tab]:has-text('Financial')"); page.wait_for_timeout(200)
    page.click("button:has-text('Print')"); page.wait_for_timeout(300)
    html = page.evaluate("[...document.querySelectorAll('[data-testid=report-print-frame]')].pop().srcdoc")
    check("Print view escapes hostile customer names (no live <img>)", "&lt;img src=x onerror=window.__pwned=1&gt;" in html and "<img src=x" not in html)
    check("On-screen report shows hostile name as text and runs nothing", page.evaluate("window.__pwned") is None and page.locator("[data-testid=report-view] img").count() == 0 and "<img src=x" in page.inner_text("[data-testid=report-view]"))
    for tab, needle in [("Sales", "Kaftan"), ("Production", "Tola"), ("Inventory", "Senator"), ("Customers", "Ada"), ("Institute", "New enrolments")]:
        page.click(f"[role=tab]:has-text('{tab}')"); page.wait_for_timeout(120)
        check(f"{tab} report renders with data", needle in page.inner_text("[data-testid=report-view]"), page.inner_text("[data-testid=report-view]")[:150])
    page.click("[role=tab]:has-text('Production')")
    check("Production report: QC approval rate 100% and overdue listed", "100%" in page.inner_text("[data-testid=report-view]") and "ORD-1" in page.inner_text("[data-testid=report-view]"))

    # role limits + truncation honesty
    page.evaluate("__fb.denyReads(['users','auditLogs'])"); page.evaluate("for (let i=0;i<500;i++) __fb.seed('reviews/r'+i,{rating:5,status:'approved',createdAt:new Date()})")
    page.click("button:has-text('Refresh data')"); page.wait_for_timeout(1200)
    check("Datasets denied by rules are named, not silently ignored", "customers" in page.inner_text("[data-testid=report-denied]") and "auditLogs" in page.inner_text("[data-testid=report-denied]"), page.inner_text("[data-testid=business-reports]")[:300])
    check("Truncated large datasets are disclosed", "reviews (latest 500)" in page.inner_text("[data-testid=report-truncated]"))
    check("No page errors", not errors, errors[:3]); b.close()
print(f"\n{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
