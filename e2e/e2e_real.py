"""Real flight times: what the app promises, what one session flies, and how a long route is shown."""
from playwright.sync_api import sync_playwright
import json, os, sys
U = "http://localhost:3100"; O = (sys.argv[1] if len(sys.argv) > 1 else "out") + "/"; os.makedirs(O, exist_ok=True); res = []
def ok(n, c, d=""): res.append(bool(c)); print("PASS" if c else "FAIL", n, d)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("WM_CHROME"), args=["--no-sandbox"]); errs = []
    def page(stops, w=390, h=844, **k):
        g = b.new_context(viewport=dict(width=w, height=h), locale="ko-KR", timezone_id="Asia/Seoul", service_workers="block").new_page(); g.on("pageerror", lambda e: errs.append(str(e))); g.goto(U)
        g.evaluate("s=>localStorage.setItem('wandermin.v1',s)", json.dumps(dict(version=1, plan=dict(departureId="seoul", stops=stops), ledger=[], settings=dict(speedMode="real", **k)))); g.goto(U); g.wait_for_timeout(1300); return g
    st = lambda g: json.loads(g.evaluate("localStorage['wandermin.v1']"))
    g = page(["busan", "fukuoka"]); n = g.locator("[data-real-time]").inner_text(); ok("says the real time and where it is from", "서울→부산" in n and "70분" in n and "시간표" in n, n); g.screenshot(path=O + "1_busan.png")
    g.get_by_role("button", name="도착까지 70분").click(); ok("the button promises 70 minutes", "70분 집중 시작" in g.locator("button.cta").last.inner_text()); g.locator("button.cta").last.click(); g.wait_for_timeout(5300); ok("flies exactly that", 69 * 60000 < st(g)["active"]["plannedMs"] <= 70 * 60000, st(g)["active"]["plannedMs"] / 60000)
    g.evaluate("()=>{const s=JSON.parse(localStorage['wandermin.v1']);s.active.startedAt=Date.now()-s.active.plannedMs+1500;localStorage['wandermin.v1']=JSON.stringify(s)}"); g.reload(); g.get_by_role("dialog").wait_for(timeout=15000); g.wait_for_timeout(1500); ok("lands in Busan, not further", st(g)["pendingArrivals"] == ["busan"] and "70분" in g.get_by_role("dialog").inner_text()); g.screenshot(path=O + "2_landed.png")
    g = page(["budapest"], 1440, 900); n = g.locator("[data-real-time]").inner_text(); ok("long flight in hours", "12시간 50분" in n, n); g.screenshot(path=O + "3_budapest.png"); g.locator("button.cta").last.click(); g.wait_for_timeout(5300); ok("starts with a normal session", st(g)["active"]["plannedMs"] == 25 * 60000)
    g = page(["helsinki"]); ok("an estimate says so", "약 " in g.locator("[data-real-time]").inner_text(), g.locator("[data-real-time]").inner_text())
    g.goto(U + "/journal"); g.wait_for_timeout(1300); g.screenshot(path=O + "4_cards.png"); g.goto(U + "/profile"); g.wait_for_timeout(900); g.get_by_text("자세한 설정").click(); g.wait_for_timeout(500); g.get_by_text("실제 비행 시간").first.scroll_into_view_if_needed(); g.wait_for_timeout(300); g.screenshot(path=O + "5_setting.png"); ok("setting explains itself", g.get_by_text("서울→도쿄 2시간").is_visible())
    ok("no sideways scroll", g.evaluate("document.documentElement.scrollWidth<=innerWidth")); ok("no page errors", not errs, errs[:3]); b.close()
print(f"{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
