"""Boarding passes: opened, saved and shared alone or with the postcard; sent along with a postcard link and seen by the receiver."""
from playwright.sync_api import sync_playwright
from PIL import Image
import json, os, sys, time
U = "http://localhost:3100"; O = (sys.argv[1] if len(sys.argv) > 1 else "out") + "/"; os.makedirs(O, exist_ok=True); res = []
def ok(n, c, d=""): res.append(bool(c)); print("PASS" if c else "FAIL", n, d)
now = int(time.time() * 1000); H = 3600000; M = 60000
led = [dict(id=f"s{i}", completedAt=now - (6 - i) * 17 * H, startedAt=now - (6 - i) * 17 * H - 50 * M, focusedMs=50 * M, kmPerMinute=50, activity="studying") for i in range(6)]
base = dict(version=1, plan=dict(departureId="seoul", stops=["tokyo", "osaka", "taipei", "hong-kong", "hanoi", "bangkok"]), ledger=led, settings=dict(penName="Parsa Moon"))
MOCK = "window.__shared=[];navigator.canShare=()=>true;navigator.share=async d=>{window.__shared.push({files:(d.files||[]).map(f=>f.name),text:d.text,url:d.url})};"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("WM_CHROME"), args=["--no-sandbox"]); errs = []
    def page(share=False, w=390, h=844, loc="ko-KR"):
        g = b.new_context(viewport=dict(width=w, height=h), locale=loc, timezone_id="Asia/Seoul", accept_downloads=True).new_page(); g.on("pageerror", lambda e: errs.append(str(e)))
        g.add_init_script(MOCK if share else "delete Navigator.prototype.share;"); return g
    def load(g, s, path="/"):
        g.goto(U); g.evaluate("s=>localStorage.setItem('wandermin.v1',s)", json.dumps(s)); g.goto(U + path); g.wait_for_timeout(1500)
    def save(g, what):
        d = g.get_by_role("dialog"); d.locator(f"[data-what={what}]").click()
        with g.expect_download() as dl: d.locator("[data-save-picture]").click()
        f = O + dl.value.suggested_filename; dl.value.save_as(f); return f, Image.open(f).size
    g = page(); load(g, base, "/journal"); g.get_by_role("tab", name="기록").click(); g.wait_for_timeout(1500); g.screenshot(path=O + "journal.png", full_page=True)
    g.locator("[data-pass]").first.click(); g.wait_for_timeout(1200); g.screenshot(path=O + "viewer.png"); v = g.locator("[data-pass-viewer]"); ok("pass opens large", v.is_visible())
    ok("opens on the ticket itself", v.locator("[data-what=pass]").get_attribute("aria-checked") == "true")
    ok("no share button where the browser can't share pictures", v.locator("[data-share-picture]").count() == 0)
    f, z = save(g, "pass"); ok("ticket saved", z == (1680, 672), (f, z)); f, z = save(g, "card"); ok("postcard saved", z == (1680, 1148), z); f, z = save(g, "both"); ok("both saved as one picture", z == (1800, 2000), z)
    ok("no sideways scroll", g.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    g = page(share=True); load(g, base, "/journal"); g.get_by_role("button", name="타이베이").first.click(); g.wait_for_timeout(1200); d = g.get_by_role("dialog")
    for w in ["card", "pass", "both"]: d.locator(f"[data-what={w}]").click(); d.locator("[data-share-picture]").click(); g.wait_for_timeout(900)
    n = g.evaluate("window.__shared"); ok("each can be shared on its own or together", [x["files"][0].split("-", 2)[-1] for x in n] == ["postcard.png", "boarding-pass.png", "set.png"], n)
    g.locator("[data-keep-pictures]").scroll_into_view_if_needed(); g.screenshot(path=O + "card_viewer.png")
    d.locator("[data-style=airmail]").click(); d.locator("[data-send-open]").click(); g.wait_for_timeout(600); g.locator("textarea").fill("야시장 같이 가자!"); g.locator("[data-with-pass]").scroll_into_view_if_needed(); g.wait_for_timeout(700); g.screenshot(path=O + "send.png")
    g.locator("[data-send]").click(); g.wait_for_timeout(500); url = g.evaluate("window.__shared.at(-1).url"); g.locator("[data-with-pass]").click(); g.locator("[data-send]").click(); g.wait_for_timeout(500); bare = g.evaluate("window.__shared.at(-1).url")
    r = page(); r.goto(url); r.wait_for_timeout(3500); ok("receiver sees the ticket", r.locator("[data-received-pass] img").is_visible()); r.screenshot(path=O + "received.png")
    r.locator("[data-keep]").click(); r.reload(); r.wait_for_timeout(800); ok("kept with its ticket", json.loads(r.evaluate("localStorage.getItem('wandermin.v1')"))["inbox"][0].get("pass", {}).get("seq") == 3)
    r = page(); r.goto(bare); r.wait_for_timeout(1500); ok("switched off, only the postcard goes", r.locator("[data-received-pass]").count() == 0 and r.locator("[data-flip]").is_visible())
    act = dict(id="x", kind="focus", activity="studying", plannedMs=25 * M, startedAt=now - 26 * M, pausedAt=None, pausedTotalMs=0, kmPerMinute=50)
    g = page(share=True); load(g, dict(version=1, plan=dict(departureId="seoul", stops=["busan"]), ledger=[], active=act), "/focus"); g.wait_for_timeout(1500); d = g.get_by_role("dialog"); ok("arrival offers both together", d.locator("[data-what=both]").get_attribute("aria-checked") == "true"); g.screenshot(path=O + "arrival.png")
    e = page(w=1280, h=900, loc="en-US"); load(e, base); e.screenshot(path=O + "home_desktop.png")
    ok("no page errors", not errs, errs[:3]); b.close()
print(f"{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
