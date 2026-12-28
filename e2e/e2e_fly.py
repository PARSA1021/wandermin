"""Two people on the same flight: a link with a time in it, a gate, joining late, and a postcard to each other after landing."""
from playwright.sync_api import sync_playwright
import json, os, sys
U = "http://localhost:3100"; O = (sys.argv[1] if len(sys.argv) > 1 else "out") + "/"; os.makedirs(O, exist_ok=True); res = []
def ok(n, c, d=""): res.append(bool(c)); print("PASS" if c else "FAIL", n, d)
MOCK = "window.__s=[];navigator.share=async d=>{window.__s.push(d)};"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("WM_CHROME"), args=["--no-sandbox"]); errs = []
    def page(w=390, h=844, clock=None, share=True):
        g = b.new_context(viewport=dict(width=w, height=h), locale="ko-KR", timezone_id="Asia/Seoul", service_workers="block").new_page(); g.on("pageerror", lambda e: errs.append(str(e)))
        if share: g.add_init_script(MOCK)
        g.clock.install(time=clock or T0); return g
    T0 = "2026-12-28T16:00:00+09:00"
    st = lambda g: json.loads(g.evaluate("localStorage.getItem('wandermin.v1')"))
    def go(g, path): g.goto(U + path); g.clock.run_for(1500); g.wait_for_timeout(500)
    def tick(g, ms): g.clock.run_for(ms); g.wait_for_timeout(500)
    def seed(g, to="busan", **k): go(g, "/"); g.evaluate("s=>localStorage.setItem('wandermin.v1',s)", json.dumps(dict(version=1, plan=dict(departureId="seoul", stops=[to]), ledger=[], settings=dict(penName="성민"), **k)))
    a = page(); seed(a); go(a, "/focus"); a.locator("[data-together-open]").scroll_into_view_if_needed(); a.screenshot(path=O + "0_setup.png"); a.locator("[data-together-open]").click(); tick(a, 700); a.locator("[data-wait='5']").click(); tick(a, 300); a.screenshot(path=O + "1_sheet.png")
    a.locator("[data-together-send]").click(); tick(a, 700); m = a.evaluate("window.__s[0]"); print(m["text"], m["url"], len(m["url"])); g0 = st(a)["gate"]; ok("host waits at the gate", g0["host"] and a.locator("[data-gate]").is_visible() and "/fly/busan#" in m["url"]); a.screenshot(path=O + "2_gate.png")
    go(a, "/"); ok("home shows it", a.locator("[data-gate-banner]").is_visible())
    f = page(); go(f, m["url"].replace(U, "")); ok("friend sees who and where", "성민님이 부산행" in f.locator("h1").inner_text()); f.screenshot(path=O + "3_invited.png"); f.locator("[data-join]").click(); tick(f, 900); ok("friend waits too, without signing up", f.url.endswith("/focus") and f.locator("[data-gate]").is_visible())
    for g in (a, f): tick(g, 5 * 60_000 + 3000)
    sa, sf = st(a)["active"], st(f)["active"]; land = lambda s: s["startedAt"] + s["plannedMs"]; ok("both take off on their own", a.url.endswith("/focus") and bool(sa) and bool(sf)); ok("and land together", abs(land(sa) - land(sf)) < 3000 and abs(land(sa) - g0["landAt"]) < 3000, land(sa) - land(sf))
    tick(f, 5000); ok("flight names the friend", "성민님과 같은 비행기" in f.locator("[data-together]").inner_text()); f.screenshot(path=O + "4_flying.png")
    a.locator("[data-invite]").click(); tick(a, 500); late = a.evaluate("window.__s.at(-1)"); print(late["text"])
    now = f.evaluate("Date.now()"); l = page(clock=(now + 60_000) / 1000); go(l, late["url"].replace(U, "")); ok("late friend can still board", "지금 합류하기" in l.locator("[data-join]").inner_text(), l.locator("[data-join]").inner_text()); l.screenshot(path=O + "5_late.png"); l.locator("[data-join]").click(); tick(l, 900); s = st(l)["active"]; ok("lands with the others", l.url.endswith("/focus") and abs(land(s) - land(sa)) < 3000, land(s) - land(sa))
    for g in (a, f): tick(g, 7 * 60_000 + 5000)
    for n, g in (("host", a), ("friend", f)): ok(n + " arrives in Busan", g.get_by_role("dialog").is_visible() and st(g)["pendingArrivals"] == ["busan"])
    ok("friend writes back to the host", "성민님에게" in f.locator("[data-send-open]").inner_text()); f.screenshot(path=O + "6_landed.png")
    z = page(clock=(now + 20 * 60_000) / 1000); go(z, m["url"].replace(U, "")); ok("an old link says it has landed", z.get_by_text("이미 도착했어요").is_visible() and z.locator("[data-join]").count() == 0); go(z, "/fly/busan#zzz"); ok("broken link", z.locator("[data-state=torn]").is_visible())
    t = page(); seed(t, "tokyo"); go(t, m["url"].replace(U, "")); ok("someone on a trip keeps their route", t.locator("[data-route=own]").is_visible()); t.locator("[data-join]").click(); tick(t, 700); t.locator("[data-gate-leave]").click(); tick(t, 400); ok("can leave the gate", st(t)["gate"] is None and t.locator("[data-gate]").count() == 0)
    d = page(1366, 768, share=False); d.context.grant_permissions(["clipboard-read", "clipboard-write"], origin=U); seed(d); go(d, m["url"].replace(U, "")); d.screenshot(path=O + "7_pc.png"); go(d, "/focus"); d.locator("[data-together-open]").click(); tick(d, 600); d.locator("[data-together-send]").click(); tick(d, 600); c = d.evaluate("navigator.clipboard.readText()"); ok("copies where there is no share sheet", "/fly/busan#" in c and "출발해서" in c and d.locator("[data-gate]").is_visible())
    ok("no sideways scroll", all(g.evaluate("document.documentElement.scrollWidth<=innerWidth") for g in (a, f, l, d))); ok("no page errors", not errs, errs[:3]); b.close()
print(f"{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
