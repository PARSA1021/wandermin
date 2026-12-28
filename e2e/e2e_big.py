"""Bigger screens: the mini window (Chrome/Edge) and the big view, on a tablet, a laptop and a monitor."""
from playwright.sync_api import sync_playwright
import json, os, sys
U = "http://localhost:3100"; O = (sys.argv[1] if len(sys.argv) > 1 else "out") + "/"; os.makedirs(O, exist_ok=True); res = []
def ok(n, c, d=""): res.append(bool(c)); print("PASS" if c else "FAIL", n, d)
FF = "()=>{const s=JSON.parse(localStorage['wandermin.v1']);s.active.startedAt=Date.now()-s.active.pausedTotalMs-s.active.plannedMs+%d;localStorage['wandermin.v1']=JSON.stringify(s)}"
P = "documentPictureInPicture.window"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("WM_CHROME"), args=["--no-sandbox"], headless=not os.environ.get("HEADED")); errs = []
    def flying(w, h, **st):
        g = b.new_context(viewport=dict(width=w, height=h), locale="ko-KR", timezone_id="Asia/Seoul").new_page(); g.on("pageerror", lambda e: errs.append(str(e))); g.goto(U)
        g.evaluate("s=>localStorage.setItem('wandermin.v1',s)", json.dumps(dict(version=1, plan=dict(departureId="seoul", stops=["busan"]), ledger=[], settings=dict(penName="성민"), **st))); g.goto(U + "/focus"); g.wait_for_timeout(900)
        g.locator("button.cta").last.click(); g.wait_for_timeout(5300); return g
    inside = lambda g, sel: g.evaluate("s=>{const e=document.querySelector(s);const r=e.getBoundingClientRect();return r.top>=-1&&r.left>=-1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1}", sel)
    st = lambda g: json.loads(g.evaluate("localStorage['wandermin.v1']"))
    for n, w, h in [("tablet", 820, 1180), ("tabletL", 1180, 820), ("laptop", 1366, 768), ("pc", 1920, 1080)]:
        g = flying(w, h); g.screenshot(path=O + n + "_1.png")
        ok(n + ": nothing is cut off", g.evaluate("document.documentElement.scrollHeight<=innerHeight+1"), g.evaluate("document.documentElement.scrollHeight-innerHeight")); small = g.locator(".flight-window").bounding_box()["width"]
        g.locator("[data-big-toggle]").click(); g.wait_for_timeout(900); g.screenshot(path=O + n + "_2.png")
        ok(n + ": big view", g.locator(".flight-window").bounding_box()["width"] > small * 1.2 and not g.locator("aside").is_visible() and all(inside(g, s) for s in (".flight-window", ".flight-clock", "[data-big-toggle]")) and g.evaluate("document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight+1"))
        a, c = g.locator(".flight-window").bounding_box(), g.locator(".flight-clock svg").bounding_box(); ok(n + ": window and clock do not overlap", c["x"] >= a["x"] + a["width"] or c["y"] >= a["y"] + a["height"] - 1)
        g.keyboard.press("f"); g.wait_for_timeout(500); ok(n + ": F leaves it", g.locator("aside").is_visible() and not g.evaluate("!!document.fullscreenElement"))
    g.keyboard.press("f"); g.wait_for_timeout(500); g.evaluate("document.exitFullscreen()"); g.wait_for_timeout(500); ok("leaving fullscreen leaves the big view", g.evaluate("!('big' in document.documentElement.dataset)"))
    g.keyboard.press("f"); g.wait_for_timeout(400); g.evaluate(FF % 1500); g.reload(); g.get_by_role("dialog").wait_for(timeout=15000); ok("landing hands the screen back", g.evaluate("!document.fullscreenElement&&!('big' in document.documentElement.dataset)"))
    m = flying(390, 844); ok("phone: no extra buttons", not m.locator("[data-big-toggle]").is_visible() and m.locator("[data-mini-toggle]:visible").count() == 0)
    g = flying(1366, 768)
    if not g.evaluate("'documentPictureInPicture' in window"): print("SKIP mini window: not in this browser")
    else:
        q = lambda s: g.evaluate(f"s=>{{const e={P}?.document.querySelector(s);return e&&e.textContent}}", s)
        g.locator("[data-mini-toggle]").click(); g.wait_for_timeout(1200); ok("mini opens with the time", bool(q("[role=timer]")), q("[role=timer]"))
        fit = g.evaluate(f"()=>{{const w={P},d=w.document;return [w.innerWidth,w.innerHeight,d.documentElement.scrollHeight,...['[role=timer]','[data-mini-pause]','.window-view'].map(s=>{{const r=d.querySelector(s).getBoundingClientRect();return [r.width|0,r.top|0,r.bottom|0]}})]"+"}"); ok("everything fits in it", fit[2] <= fit[1] + 1 and all(r[1] >= 0 and r[2] <= fit[1] and r[0] > 0 for r in fit[3:]), fit)
        open(O + "mini.html", "w").write(g.evaluate(f"{P}.document.documentElement.outerHTML").replace("<head>", f"<head><base href='{U}/'>"))
        t1 = q("[role=timer]"); g.wait_for_timeout(2300); ok("it ticks", q("[role=timer]") != t1)
        g.evaluate(f"{P}.document.querySelector('[data-mini-pause]').click()"); g.wait_for_timeout(300); ok("pause from it", st(g)["active"]["pausedAt"] is not None); g.evaluate(f"{P}.document.querySelector('[data-mini-pause]').click()"); g.wait_for_timeout(300); ok("resume from it", st(g)["active"]["pausedAt"] is None)
        g.locator("aside a[href='/map']").click(); g.wait_for_timeout(900); ok("stays while moving around the app", bool(q("[role=timer]")))
        g.locator("aside a[href='/']").click(); g.wait_for_timeout(600); g.goto(U + "/focus"); g.wait_for_timeout(1200); ok("closing or reloading the page closes it", g.evaluate(f"!{P}"))
        g.evaluate(FF % 9000); g.reload(); g.wait_for_timeout(1200); g.keyboard.press("m"); g.wait_for_timeout(900); ok("M opens it", bool(q("[role=timer]"))); g.wait_for_timeout(9000); ok("it says you have landed", "부산에 도착했어요" in (q("[data-mini=done]") or ""), q("[data-mini=done]"))
        open(O + "done.html", "w").write(g.evaluate(f"{P}.document.documentElement.outerHTML").replace("<head>", f"<head><base href='{U}/'>"))
        g.evaluate(f"{P}.document.querySelector('[data-mini-back]').click()"); g.wait_for_timeout(600); ok("back to the card", g.evaluate(f"!{P}") and g.get_by_role("dialog").is_visible())
        for f in ("mini", "done"):
            v = b.new_context(viewport=dict(width=260, height=320)).new_page(); v.goto(U + "/version.json"); v.set_content(open(O + f + ".html").read()); v.wait_for_timeout(900); v.screenshot(path=O + f + ".png")
    ok("no page errors", not errs, errs[:3]); b.close()
print(f"{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
