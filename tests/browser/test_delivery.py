"""Delivery & collection record tests (section 12). Run: python3 tests/browser/test_delivery.py"""
import os, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = tempfile.mkdtemp()
subprocess.check_call(["node", ROOT + "/tests/harness/build.mjs", ROOT + "/tests/harness/entry-delivery.jsx", OUT + "/d.js"])
open(OUT + "/d.html", "w").write('<!doctype html><html><body><div id="root"></div><script src="d.js"></script></body></html>')
res = []
def check(n, c, d=""):
    res.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ((" -> " + str(d)) if (d and not c) else ""))
def alert(page):
    l = page.locator("[role=alert]"); return l.first.inner_text() if l.count() else ""
F = "[data-testid=delivery-form] "
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(); errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto("file://" + OUT + "/d.html"); page.wait_for_selector("[data-testid=delivery-records]"); page.wait_for_timeout(250)
    page.evaluate("__fb.seed('orders/o1',{orderNumber:'ORD-1',status:'completed',customerUid:'c1'}); __fb.seed('orders/o2',{orderNumber:'ORD-2',status:'completed',customerUid:'c2'})")
    opts = page.locator(F + "label:has-text('Order') select option").all_inner_texts()
    check("Only completed/ready/dispatched/delivered orders offered", len(opts) == 3 and not any("ORD-3" in o for o in opts), opts)

    page.select_option(F + "label:has-text('Order') select", "o1"); page.select_option(F + "label:has-text('Method') select", "dispatch")
    page.click(F + "button[type=submit]"); check("Dispatch needs an address", "delivery address" in alert(page).lower(), alert(page))
    page.fill(F + "label:has-text('Delivery address') input", "12 Bonojo Road, Ijebu Ode")
    page.select_option(F + "label:has-text('Delivery status') select", "dispatched")
    page.click(F + "button[type=submit]"); check("Dispatched needs a dispatch date", "dispatch date" in alert(page).lower(), alert(page))
    page.fill(F + "label:has-text('Dispatch date') input", "2026-11-29"); page.click(F + "button[type=submit]"); page.wait_for_timeout(350)
    d = page.evaluate("__fb.read('deliveries/o1')")
    check("Dispatch record saved with responsible staff", d and d["status"] == "dispatched" and d["responsibleStaffUid"] == "m1" and d["customerUid"] == "c1", d)
    check("Order status moved to 'dispatched'", page.evaluate("__fb.read('orders/o1')")["status"] == "dispatched")

    # delivered needs recipient, proof, date, confirmation
    page.select_option(F + "label:has-text('Order') select", "o1")
    check("Existing record reloads into the form", page.input_value(F + "label:has-text('Delivery address') input").startswith("12 Bonojo"))
    page.select_option(F + "label:has-text('Delivery status') select", "delivered"); page.click(F + "button[type=submit]")
    check("Delivered needs recipient", "received the order" in alert(page), alert(page))
    page.fill(F + "label:has-text('Received by') input", "Mrs Ada"); page.click(F + "button[type=submit]"); check("Delivered needs proof", "proof of delivery" in alert(page).lower(), alert(page))
    page.fill(F + "label:has-text('Proof of delivery') input", "Receipt RC-778"); page.fill(F + "label:has-text('Date delivered') input", "2026-11-30"); page.click(F + "button[type=submit]")
    check("Delivered needs customer confirmation", "acknowledged receipt" in alert(page), alert(page))
    page.check(F + "input[type=checkbox]"); page.click(F + "button[type=submit]"); page.wait_for_timeout(300)
    check("Blocked without approved quality inspection", "quality inspection" in alert(page).lower() and page.evaluate("__fb.read('deliveries/o1')")["status"] == "dispatched", alert(page))

    page.evaluate("__fb.seed('qualityApprovals/o1',{orderId:'o1',inspectionId:'i1',approvedBy:'m1',approvedAt:new Date()})")
    page.click(F + "button[type=submit]"); page.wait_for_timeout(400)
    d = page.evaluate("__fb.read('deliveries/o1')")
    check("Delivered saved with proof and confirmation", d["status"] == "delivered" and d["proofNote"] == "Receipt RC-778" and d["customerConfirmed"] is True and d["recipientName"] == "Mrs Ada", d)
    check("Order status becomes 'delivered'", page.evaluate("__fb.read('orders/o1')")["status"] == "delivered")

    page.select_option(F + "label:has-text('Order') select", "o1")
    check("Delivered record locked in the UI", page.locator(F + "button[type=submit]").is_disabled() and page.locator(F + "label:has-text('Received by') input").is_disabled())

    # collection path: no address needed
    page.select_option(F + "label:has-text('Order') select", "o2"); page.select_option(F + "label:has-text('Delivery status') select", "dispatched"); page.click(F + "button[type=submit]"); page.wait_for_timeout(300)
    check("Collection ready: no address required; order -> ready_for_collection", page.evaluate("__fb.read('orders/o2')")["status"] == "ready_for_collection")
    check("History lists both orders", page.locator("[data-testid=delivery-history] article").count() == 2)
    check("Audit events written", len([a for a in page.evaluate("__fb.list('auditLogs')") if a["action"].startswith("delivery_")]) == 3)
    check("No page errors", not errors, errors); b.close()
print(f"\n{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
