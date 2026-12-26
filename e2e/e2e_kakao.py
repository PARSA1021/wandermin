"""KakaoTalk button. Build with NEXT_PUBLIC_KAKAO_JS_KEY=testkey and run with "on"; build without it and run with "off". Kakao's script is replaced by a stand-in."""
from playwright.sync_api import sync_playwright
import json, os, sys, time
mode = sys.argv[1]; O = sys.argv[2] + "/"; os.makedirs(O, exist_ok=True); U = "http://localhost:3100"; res = []
def ok(n, c, d=""): res.append(bool(c)); print("PASS" if c else "FAIL", n, d)
now = int(time.time() * 1000); M = 60000
s = dict(version=1, plan=dict(departureId="seoul", stops=["tokyo"]), ledger=[dict(id="a", completedAt=now - M, startedAt=now - 31 * M, focusedMs=30 * M, kmPerMinute=50, activity="studying")])
FAKE = "window.__k=[];window.Kakao={_i:0,init(k){this._i=1;window.__key=k},isInitialized(){return !!this._i},Share:{sendDefault(t){window.__k.push(t)}}};"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("WM_CHROME"), args=["--no-sandbox"]); errs = []; asked = []
    def page(tz="Asia/Seoul", loc="ko-KR", fail=False):
        g = b.new_context(viewport=dict(width=390, height=844), locale=loc, timezone_id=tz, service_workers="block").new_page(); g.on("pageerror", lambda e: errs.append(str(e)))
        def sdk(r): asked.append(1); r.abort() if fail else r.fulfill(body=FAKE, content_type="text/javascript", headers={"Access-Control-Allow-Origin": "*"})
        g.route("https://t1.kakaocdn.net/**", sdk)
        g.goto(U); g.evaluate("s=>localStorage.setItem('wandermin.v1',s)", json.dumps(s)); g.goto(U + "/journal"); g.wait_for_timeout(1200)
        g.locator("main button:has(img)").first.click(); g.wait_for_timeout(700); before = len(asked); g.locator("[data-send-open]").click(); g.wait_for_timeout(900); return g, before
    g, before = page(); k = g.locator("[data-send-kakao]")
    if mode == "off":
        ok("no key, no button", k.count() == 0); ok("Kakao is never contacted", not asked)
    else:
        ok("not contacted before the send screen", before == 0); ok("button shown, waiting for a message", k.is_visible() and k.is_disabled())
        g.locator("textarea").fill("야경이 예뻐!"); g.locator("input").first.fill("성민"); k.click(); g.wait_for_timeout(400); m = g.evaluate("window.__k"); c = m[0]["content"]
        ok("one card sent with the key", len(m) == 1 and g.evaluate("window.__key") == "testkey"); ok("title and city picture", "성민" in c["title"] and c["imageUrl"].endswith("/og/cards/tokyo.png"), c["title"])
        ok("the words are only inside the link", "야경" not in json.dumps({**c, "link": 0}, ensure_ascii=False) and "/card/tokyo#" in c["link"]["mobileWebUrl"])
        k.scroll_into_view_if_needed(); g.screenshot(path=O + "kakao.png"); r = b.new_context(locale="ko-KR").new_page(); r.goto(m[0]["buttons"][0]["link"]["webUrl"]); r.wait_for_timeout(3200); ok("the button opens the postcard", r.get_by_text("야경이 예뻐!").first.is_visible())
        ok("preview picture exists", r.request.get(c["imageUrl"]).status == 200)
        g, _ = page(fail=True); g.locator("textarea").fill("hi"); ok("script blocked: button off, link still works", g.locator("[data-send-kakao]").is_disabled() and g.locator("[data-send]").is_enabled())
        g, _ = page("Europe/Paris", "en-US"); ok("not shown to people elsewhere", g.locator("[data-send-kakao]").count() == 0)
    ok("no page errors", not errs, errs[:3]); b.close()
print(f"{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
