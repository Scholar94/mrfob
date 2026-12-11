"""Browser tests for Quality Control (section 12) and QR codes (section 22).
Runs the real React components in Chromium against the in-memory Firebase stand-in.
Prerequisites: node, python3 + playwright (+ chromium), opencv-python, numpy.
Run:  python3 tests/browser/test_qc_qr.py
"""
import os, subprocess, sys, tempfile, cv2, numpy as np
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = tempfile.mkdtemp()
subprocess.check_call(["node", os.path.join(ROOT, "tests/harness/build.mjs"), os.path.join(ROOT, "tests/harness/entry-qc.jsx"), os.path.join(OUT, "qc.js")])
open(os.path.join(OUT, "qc.html"), "w").write('<!doctype html><html><body><div id="root"></div><script src="qc.js"></script></body></html>')
URL = "file://" + os.path.join(OUT, "qc.html")
results = []
def check(name, cond, detail=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + ((" -> " + str(detail)) if (detail and not cond) else ""))

def inspect(page, order, scores, result, defects="", actions=""):
    page.select_option("[data-testid=qc-form] label:has-text('Order') select", order)
    for label, value in scores.items():
        page.select_option(f"[data-testid=qc-form] label:has-text('{label}') select", str(value))
    page.select_option("[data-testid=qc-form] label:has-text('Result') select", result)
    page.fill("[data-testid=qc-form] textarea >> nth=0", defects)
    page.fill("[data-testid=qc-form] textarea >> nth=1", actions)
    page.click("[data-testid=qc-form] button[type=submit]")
    page.wait_for_timeout(250)

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1100, "height": 1600})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(URL + "?role=manager")
    page.wait_for_selector("[data-testid=quality-control]")

    # ---- QR codes: render, screenshot the element, decode with a real QR reader ----
    det = cv2.QRCodeDetector()
    for qid, expected in (("whatsapp", "https://wa.me/2348055472913"), ("website", "https://scholar94.github.io/mrfob/")):
        path = os.path.join(OUT, f"{qid}.png")
        page.locator(f"[data-testid=qr-{qid}] .qr-kit-image").screenshot(path=path)
        img = cv2.imread(path)
        img = cv2.copyMakeBorder(img, 20, 20, 20, 20, cv2.BORDER_CONSTANT, value=(255, 255, 255))
        text, _, _ = det.detectAndDecode(img)
        check(f"QR '{qid}' scans to {expected}", text == expected, text)
    check("QR downloads offered (SVG+PNG)", page.locator("[data-testid=qr-whatsapp] button").count() == 2)
    with page.expect_download() as d:
        page.click("[data-testid=qr-website] button:has-text('Download SVG')")
    check("SVG download works", d.value.suggested_filename == "mrfop-qr-website.svg")
    with page.expect_download() as d:
        page.click("[data-testid=qr-whatsapp] button:has-text('Download PNG')")
    check("PNG download works", d.value.suggested_filename == "mrfop-qr-whatsapp.png")

    # ---- Quality control ----
    base = {"Stitching": 4, "Measurement": 4, "Fabric": 4, "Finishing": 4, "Design": 4, "Customer": 4}
    inspect(page, "o1", base, "rejected", defects="")
    check("Rejected without defects is blocked", "Describe the defects" in page.inner_text("[role=alert]"))
    check("Nothing saved after blocked submit", len(page.evaluate("__fb.list('qualityInspections')")) == 0)

    inspect(page, "o1", {**base, "Stitching": 2}, "approved")
    check("Approval blocked when a score is below 3", "cannot be approved" in page.inner_text("[role=alert]"))

    inspect(page, "o1", {**base, "Finishing": 2}, "requires_adjustment", defects="Loose hem", actions="Re-stitch hem")
    rows = page.evaluate("__fb.list('qualityInspections')")
    check("Requires-adjustment inspection stored", len(rows) == 1 and rows[0]["result"] == "requires_adjustment" and rows[0]["inspectorUid"] == "m1")
    check("No approval marker after adjustment result", page.evaluate("__fb.read('qualityApprovals/o1')") is None)

    inspect(page, "o1", base, "approved", actions="Hem corrected")
    appr = page.evaluate("__fb.read('qualityApprovals/o1')")
    check("Approved inspection writes approval marker", appr and appr["orderId"] == "o1" and appr["approvedBy"] == "m1")
    rows = page.evaluate("__fb.list('qualityInspections')")
    check("History keeps both inspections (append-only)", len(rows) == 2)
    check("Approval references the approved inspection", appr and any(r["id"] == appr["inspectionId"] and r["result"] == "approved" for r in rows))
    check("Audit events recorded", len(page.evaluate("__fb.list('auditLogs')")) >= 2)
    summary = page.inner_text("[data-testid=qc-summary]")
    check("Summary counts update", "Approved\n1" in summary.replace("\n\n", "\n") or "Approved1" in summary.replace("\n", ""), summary)

    inspect(page, "o1", {**base, "Stitching": 1}, "rejected", defects="Seams failed on re-check")
    check("Failed re-inspection withdraws clearance", page.evaluate("__fb.read('qualityApprovals/o1')") is None)
    check("Other orders unaffected", page.evaluate("__fb.read('qualityApprovals/o2')") is None)

    # ---- Role handling: a tailor can read but not record ----
    page2 = browser.new_page()
    page2.goto(URL + "?role=tailor&uid=t1"); page2.wait_for_selector("[data-testid=quality-control]")
    check("Tailor sees no recording form", page2.locator("[data-testid=qc-form]").count() == 0)
    check("Tailor sees review message", "recorded by the Manager" in page2.inner_text("[data-testid=quality-control]"))
    check("No uncaught page errors", not errors, errors)
    browser.close()

failed = [n for n, ok in results if not ok]
print(f"\n{len(results)-len(failed)}/{len(results)} passed")
sys.exit(1 if failed else 0)
