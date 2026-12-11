"""Production dashboard tests (section 11). Run: python3 tests/browser/test_production.py"""
import os, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = tempfile.mkdtemp()
subprocess.check_call(["node", ROOT + "/tests/harness/build.mjs", ROOT + "/tests/harness/entry-prod.jsx", OUT + "/p.js"])
open(OUT + "/p.html", "w").write('<!doctype html><html><body><div id="root"></div><script src="p.js"></script></body></html>')
res = []
def check(n, c, d=""):
    res.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ((" -> " + str(d)) if (d and not c) else ""))
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(); errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto("file://" + OUT + "/p.html"); page.wait_for_selector("[data-testid=production-dashboard]")
    n = lambda k: int(page.inner_text(f"[data-testid=bucket-{k}] strong"))
    check("Pre-production bucket = 1", n("pending") == 1)
    check("Awaiting production = 1", n("awaiting") == 1)
    check("In production = 3 (cutting, sewing x2)", n("producing") == 3)
    check("Fitting/alterations = 1", n("fitting") == 1)
    check("Awaiting inspection = 1", n("inspection") == 1)
    check("Ready for delivery = 1", n("ready") == 1)
    check("Delivered = 1", n("done") == 1)
    check("Overdue = 3 (delivered order excluded, undated excluded)", n("overdue") == 3, n("overdue"))
    first = page.locator("[data-testid=overdue-list] article").first.inner_text()
    check("Overdue list sorted oldest first", "ORD-1" in first and "2020-01-01" in first, first)
    rows = page.locator("[data-testid=workload] tbody tr").all_inner_texts()
    flat = [r.replace("\t", "|") for r in rows]
    check("Workload: Tola 4 active (2 overdue)... ", any(r.startswith("Tola|4|1") for r in flat), flat)
    check("Workload: Seun 2 active (1 overdue)", any(r.startswith("Seun|2|1") for r in flat), flat)
    check("Workload: unassigned shown", any(r.startswith("Unassigned|1|0") for r in flat), flat)
    check("Pre-production and delivered orders excluded from workload", sum(int(r.split("|")[1]) for r in flat) == 7, flat)
    r = page.evaluate("__prod.isOverdue({dueDate:'2026-11-28',status:'sewing'},'2026-11-29') && !__prod.isOverdue({dueDate:'2026-11-29',status:'sewing'},'2026-11-29') && !__prod.isOverdue({dueDate:'garbage',status:'sewing'},'2026-11-29')")
    check("Overdue boundary: due today is not overdue; bad dates ignored", r is True)
    check("No page errors", not errors, errors); b.close()
print(f"\n{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
