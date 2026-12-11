"""Production task allocation UI tests (section 11). Run: python3 tests/browser/test_tasks.py"""
import os, subprocess, sys, tempfile, datetime
from playwright.sync_api import sync_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = tempfile.mkdtemp()
subprocess.check_call(["node", ROOT + "/tests/harness/build.mjs", ROOT + "/tests/harness/entry-tasks.jsx", OUT + "/t.js"])
open(OUT + "/t.html", "w").write('<!doctype html><html><head><meta charset="utf-8"></head><body><div id="root"></div><script src="t.js"></script></body></html>')
res = []
def check(n, c, d=""):
    res.append(bool(c)); print(("PASS " if c else "FAIL ") + n + ((" -> " + str(d)) if (d and not c) else ""))
alert = lambda pg: pg.locator("[role=alert]").first.inner_text() if pg.locator("[role=alert]").count() else ""
tomorrow = (datetime.date.today() + datetime.timedelta(days=3)).isoformat(); yesterday = (datetime.date.today() - datetime.timedelta(days=2)).isoformat()
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(viewport={"width": 1100, "height": 1700}); errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto("file://" + OUT + "/t.html?role=manager"); page.wait_for_selector("[data-testid=production-tasks]")
    page.evaluate("__fb.seed('roles/t1',{uid:'t1',role:'tailor',displayName:'Tola',email:'t@x.com'}); __fb.seed('roles/t2',{uid:'t2',role:'tailor',displayName:'Seun'}); __fb.seed('roles/s1',{uid:'s1',role:'sales'})")
    page.click("button:has-text('Refresh')"); page.wait_for_timeout(300)
    F = "[data-testid=task-form] "
    opts = page.locator(F + "label:has-text('Assign to') select option").all_inner_texts()
    check("Assignee list = tailors only", opts[1:] == ["Tola", "Seun"], opts)
    check("Delivered orders not offered", not any("ORD-9" in o for o in page.locator(F + "label:has-text('Order') select option").all_inner_texts()))
    page.click(F + "button[type=submit]"); check("Order required", "Select the order" in alert(page), alert(page))
    page.select_option(F + "label:has-text('Order') select", "o1"); page.select_option(F + "label:has-text('Assign to') select", "t1")
    page.fill(F + "label:has-text('Deadline') input", yesterday); page.click(F + "button[type=submit]"); check("Past deadline refused", "past" in alert(page), alert(page))
    page.fill(F + "label:has-text('Deadline') input", tomorrow); page.fill(F + "label:has-text('Instructions') input", "Use double stitching"); page.click(F + "button[type=submit]"); page.wait_for_timeout(350)
    tasks = page.evaluate("__fb.list('productionTasks')")
    check("Task created as 'todo' with assignee, deadline, creator", len(tasks) == 1 and tasks[0]["status"] == "todo" and tasks[0]["assigneeUid"] == "t1" and tasks[0]["dueDate"] == tomorrow and tasks[0]["createdBy"] == "m1" and tasks[0]["orderNumber"] == "ORD-1", tasks)
    page.select_option(F + "label:has-text('Order') select", "o2"); page.select_option(F + "label:has-text('Production step') select", "Sewing"); page.select_option(F + "label:has-text('Assign to') select", "t2"); page.fill(F + "label:has-text('Deadline') input", tomorrow); page.click(F + "button[type=submit]"); page.wait_for_timeout(300)
    page.evaluate("__fb.seed('productionTasks/old1',{orderId:'o1',orderNumber:'ORD-1',step:'Cutting',assigneeUid:'t1',assigneeName:'Tola',dueDate:'2020-01-01',status:'in_progress',notes:'',createdBy:'m1',createdAt:new Date(),updatedAt:new Date()})")
    page.click("button:has-text('Refresh')"); page.wait_for_timeout(300)
    wl = page.inner_text("[data-testid=task-workload]").replace("\t", " ")
    check("Workload table: Tola 2 open (1 in progress, 1 overdue), Seun 1 open", "Tola" in wl and "Seun" in wl and page.locator("[data-testid=task-workload] tbody tr").first.inner_text().replace("\t", " ").startswith("Tola 2 1 0 1 0"), wl)
    check("Overdue task flagged", page.locator(".task-overdue").count() == 1 and "OVERDUE" in page.inner_text(".task-overdue"))
    page.select_option("[aria-label='Filter tasks by status']", "in_progress"); check("Status filter", page.locator("[data-testid=task-list] article").count() == 1)
    page.select_option("[aria-label='Filter tasks by status']", "")
    check("Manager audit trail for creation", len([a for a in page.evaluate("__fb.list('auditLogs')") if a["action"] == "production_task_created"]) == 2)

    # ---- tailor view ----
    t = b.new_page(viewport={"width": 1100, "height": 1500}); t.goto("file://" + OUT + "/t.html?role=tailor&uid=t1"); t.wait_for_selector("[data-testid=production-tasks]")
    t.evaluate("""(() => { const mk=(id,o)=>__fb.seed('productionTasks/'+id,Object.assign({notes:'',createdBy:'m1',createdAt:new Date(),updatedAt:new Date()},o));
      mk('a',{orderId:'o1',orderNumber:'ORD-1',step:'Cutting',assigneeUid:'t1',assigneeName:'Tola',dueDate:'2099-01-01',status:'todo'});
      mk('b',{orderId:'o2',orderNumber:'ORD-2',step:'Sewing',assigneeUid:'t2',assigneeName:'Seun',dueDate:'2099-01-01',status:'todo'}); })()""")
    t.click("button:has-text('Refresh')"); t.wait_for_timeout(300)
    check("Tailor sees only their own tasks", t.locator("[data-testid=task-list] article").count() == 1 and "ORD-1" in t.inner_text("[data-testid=task-list]"))
    check("Tailor has no assignment form", t.locator("[data-testid=task-form]").count() == 0 and "My Production Tasks" in t.inner_text("[data-testid=production-tasks]"))
    btns = t.locator("[data-testid=task-list] button").all_inner_texts()
    check("From 'To do' tailor can only Start or Block (no Mark done)", sorted(btns) == ["Mark blocked", "Start"], btns)
    t.click("button:text-is('Start')"); t.wait_for_timeout(300)
    d = t.evaluate("__fb.read('productionTasks/a')"); check("Start -> in_progress with startedAt", d["status"] == "in_progress" and d.get("startedAt") is not None, d)
    t.click("button:text-is('Mark blocked')"); t.wait_for_timeout(250)
    check("Blocked can only Resume or Return to to-do (no Mark done)", sorted(t.locator("[data-testid=task-list] button").all_inner_texts()) == ["Resume", "Return to to-do"])
    t.click("button:text-is('Resume')"); t.wait_for_timeout(250); t.click("button:text-is('Mark done')"); t.wait_for_timeout(300)
    d = t.evaluate("__fb.read('productionTasks/a')"); check("Done with completedAt; no further actions", d["status"] == "done" and d.get("completedAt") is not None and t.locator("[data-testid=task-list] button").count() == 0, d)
    check("Tailor actions audited", len([a for a in t.evaluate("__fb.list('auditLogs')") if a["action"].startswith("production_task_")]) >= 4)
    check("No page errors", not errors, errors[:3]); b.close()
print(f"\n{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
