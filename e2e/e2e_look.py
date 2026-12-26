"""Card styles and arrival light, the redrawn card back, passport covers, the /why page, cancel + undo, a break after finishing early, and collecting a card offline."""
from playwright.sync_api import sync_playwright
import json, os, sys, time
U = "http://localhost:3100"; O = (sys.argv[1] if len(sys.argv) > 1 else "out") + "/"; os.makedirs(O, exist_ok=True); res = []
def ok(n, c, d=""): res.append(bool(c)); print("PASS" if c else "FAIL", n, d)
now = int(time.time() * 1000); H = 3600000; M = 60000
led = [dict(id=f"s{i}", completedAt=now - (6 - i) * 17 * H, startedAt=now - (6 - i) * 17 * H - 50 * M, focusedMs=50 * M, kmPerMinute=50, activity="studying", nonstop=i % 2 == 0, log="보고서 초안을 끝냈다") for i in range(6)]
base = dict(version=1, plan=dict(departureId="seoul", stops=["tokyo", "osaka", "taipei", "hong-kong", "hanoi", "bangkok"]), ledger=led, settings=dict(penName="Parsa"))
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("WM_CHROME"), args=["--no-sandbox"]); errs = []
    def page(w=390, h=844, loc="ko-KR"):
        g = b.new_context(viewport=dict(width=w, height=h), locale=loc, timezone_id="Asia/Seoul").new_page(); g.on("pageerror", lambda e: errs.append(str(e))); return g
    def load(g, s, path="/"):
        g.goto(U); g.evaluate("s=>localStorage.setItem('wandermin.v1',s)", json.dumps(s)); g.goto(U + path); g.wait_for_timeout(1500)
    saved = lambda g: json.loads(g.evaluate("localStorage.getItem('wandermin.v1')"))
    g = page(); load(g, base, "/journal"); g.wait_for_timeout(1500); g.screenshot(path=O + "board.png")
    g.get_by_role("button", name="타이베이").first.click(); g.wait_for_timeout(1500)
    d = g.get_by_role("dialog"); ok("style picker in the viewer", d.locator("[data-style]").count() == 4)
    before = d.locator(".pc-face img:visible").first.get_attribute("src")
    d.locator("[data-style=poster]").click(); g.wait_for_timeout(900)
    ok("card changes to the poster", d.locator(".pc-face img:visible").first.get_attribute("src") != before)
    ok("style saved on that session only", [s.get("cardStyle") for s in saved(g)["ledger"]].count("poster") == 1)
    g.screenshot(path=O + "viewer.png")
    d.get_by_role("button", name="뒷면").first.click(); g.wait_for_timeout(1200); g.screenshot(path=O + "back.png")
    over = g.evaluate("() => { const e=[...document.querySelectorAll('.pc-back')].find(x=>x.offsetWidth); return [e.scrollHeight-e.clientHeight, e.scrollWidth-e.clientWidth] }")
    ok("nothing spills off the card back", max(over) <= 1, over)
    d.locator("[data-send-open]").click(); g.wait_for_timeout(600); d.locator("textarea").fill("같이 가자! 다음엔 둘이서 야시장에 가면 좋겠다. 오늘 집중한 만큼 가까워졌어. 곧 만나자"); g.wait_for_timeout(900)
    over = g.evaluate("() => { const e=[...document.querySelectorAll('.pc-back')].find(x=>x.offsetWidth); return e.scrollHeight-e.clientHeight }"); ok("a long message still fits", over <= 1, over); g.screenshot(path=O + "write.png")
    # passport covers
    g = page(); load(g, base, "/journal"); g.get_by_role("tab", name="여권").click(); g.wait_for_timeout(400)
    pp = g.locator("[data-passport]"); c0 = pp.evaluate("e=>getComputedStyle(e).backgroundColor")
    for c in ["navy", "green", "black", "red", "sky"]:
        g.locator(f"[data-cover={c}]").click(); g.wait_for_timeout(450); pp.screenshot(path=O + f"pass_{c}.png")
    ok("cover colour changes", pp.evaluate("e=>getComputedStyle(e).backgroundColor") != c0)
    g.reload(); g.wait_for_timeout(1200); g.get_by_role("tab", name="여권").click(); g.wait_for_timeout(300); ok("cover remembered", pp.get_attribute("data-passport") == "sky")
    # why page, as a newcomer
    g = page(); g.goto(U + "/"); g.wait_for_timeout(1200); g.get_by_role("link", name="왜 AIRMIND").click(); g.wait_for_url("**/why"); g.wait_for_timeout(1500)
    a = g.locator("[data-why-city]").inner_text(); g.screenshot(path=O + "why_mobile.png", full_page=True)
    g.locator("[data-minutes='90']").click(); g.wait_for_timeout(900); ok("longer time reaches another city", g.locator("[data-why-city]").inner_text() != a, a)
    ok("no sideways scroll", g.evaluate("document.documentElement.scrollWidth<=innerWidth")); g.get_by_role("link", name="첫 엽서 받으러").click(); g.wait_for_timeout(900); ok("start leads to the first flight", g.get_by_text("출발").first.is_visible())
    e = page(1280, 900, "en-US"); e.goto(U + "/why"); e.wait_for_timeout(1800); e.screenshot(path=O + "why_desktop.png", full_page=True); ok("English page", e.get_by_text("Phone timer").is_visible())
    # cancel + undo, then finish early and take a break
    act = dict(id="a1", kind="focus", activity="studying", plannedMs=25 * M, startedAt=now - 5 * M, pausedAt=None, pausedTotalMs=0, kmPerMinute=50)
    s = dict(base, ledger=led[:1], active=act)
    g = page(); load(g, s, "/focus"); g.mouse.click(195, 300); g.get_by_role("button", name="기록하지 않고 그만두기").click(); g.get_by_role("alertdialog").locator("button").last.click(); g.wait_for_timeout(600)
    ok("cancelled, nothing recorded", saved(g)["active"] is None and len(saved(g)["ledger"]) == 1)
    g.get_by_role("button", name="되돌리기").first.click(); g.wait_for_timeout(600); ok("undo brings the session back", (saved(g)["active"] or {}).get("id") == "a1")
    g.mouse.click(195, 300); g.get_by_role("button", name="지금 마치기").first.click(); g.get_by_role("alertdialog").locator("button").last.click(); g.wait_for_timeout(1000); ok("finishing early is recorded", len(saved(g)["ledger"]) == 2)
    g.get_by_role("button", name="5분 휴식").click(); g.wait_for_timeout(800); ok("break starts", saved(g)["active"]["kind"] == "break")
    # offline: one visit, then no network at all
    g = page(); g.goto(U); g.wait_for_timeout(4000); g.reload(); g.wait_for_timeout(2500); g.context.set_offline(True)
    s = dict(version=1, plan=dict(departureId="seoul", stops=["busan"]), ledger=[], active=dict(act, startedAt=int(time.time()*1000) - 26 * M, id="off"))
    g.evaluate("s=>localStorage.setItem('wandermin.v1',s)", json.dumps(s)); g.goto(U + "/focus"); g.wait_for_timeout(5000)
    dlg = g.get_by_role("dialog"); ok("lands while offline", dlg.count() and dlg.is_visible()); ok("and the postcard is drawn", dlg.locator(".deal-in img").count() >= 1); g.screenshot(path=O + "offline.png")
    ok("no page errors", not errs, errs[:3]); b.close()
print(f"{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
