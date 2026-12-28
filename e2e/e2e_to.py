"""A postcard for someone: choose who before flying, write to them on landing, and the receiver answers by flying in one tap."""
from playwright.sync_api import sync_playwright
import json, os, sys, time
U = "http://localhost:3100"; O = (sys.argv[1] if len(sys.argv) > 1 else "out") + "/"; os.makedirs(O, exist_ok=True); res = []
def ok(n, c, d=""): res.append(bool(c)); print("PASS" if c else "FAIL", n, d)
MOCK = "window.__s=[];navigator.share=async d=>{window.__s.push(d)};"
FF = "()=>{const s=JSON.parse(localStorage['wandermin.v1']);s.active.startedAt-=s.active.plannedMs-2500;localStorage['wandermin.v1']=JSON.stringify(s)}"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("WM_CHROME"), args=["--no-sandbox"]); errs = []
    def page(w=390, h=844): 
        g = b.new_context(viewport=dict(width=w, height=h), locale="ko-KR", timezone_id="Asia/Seoul").new_page(); g.on("pageerror", lambda e: errs.append(str(e))); g.add_init_script(MOCK); return g
    st = lambda g: json.loads(g.evaluate("localStorage.getItem('wandermin.v1')"))
    def land(g): g.wait_for_timeout(500); g.evaluate(FF); g.reload(); g.get_by_role("dialog").wait_for(timeout=20000); g.wait_for_timeout(900)
    a = page(); a.goto(U); a.evaluate("s=>localStorage.setItem('wandermin.v1',s)", json.dumps(dict(version=1, plan=dict(departureId="seoul", stops=["busan"]), ledger=[], settings=dict(penName="성민")))); a.goto(U); a.wait_for_timeout(1000)
    a.get_by_role("link", name="받는 사람 정하기").click(); a.wait_for_url("**/focus#to"); a.wait_for_timeout(700); f = a.locator("[data-recipient] input"); ok("lands on the field", f.evaluate("e=>e===document.activeElement"))
    f.fill("지은"); a.screenshot(path=O + "1_setup.png"); ok("kept", st(a)["replyTo"] == dict(name="지은", write=True))
    a.goto(U); a.wait_for_timeout(900); ok("home remembers who", a.get_by_text("지은님에게 쓸 엽서").is_visible()); a.goto(U + "/focus"); a.wait_for_timeout(900); ok("field keeps the name", f.input_value() == "지은")
    a.locator("button.cta").last.click(); a.wait_for_timeout(5500); ok("in flight: for whom", a.locator("[data-flying-to]").is_visible()); a.screenshot(path=O + "2_flight.png"); land(a)
    d = a.get_by_role("dialog"); sb = d.locator("[data-send-open]"); ok("one send button, with the name", sb.count() == 1 and "지은님에게" in sb.inner_text()); ok("it comes before the options", sb.bounding_box()["y"] < d.locator("[data-style-picker]").bounding_box()["y"]); a.screenshot(path=O + "3_arrival.png")
    sb.click(); a.locator("textarea").fill("부산 야경 보니까 네 생각이 났어. 다음 달에 같이 오자! 오늘 보고서 하나 끝냈다. 너도 시험 준비 힘내고, 끝나면 밥 살게. 곧 만나자"); a.wait_for_timeout(900)
    over = a.evaluate("()=>{const e=[...document.querySelectorAll('.pc-back')].find(x=>x.offsetWidth);return e.scrollHeight-e.clientHeight}"); ok("longest message with a name still fits", over <= 1, over); a.screenshot(path=O + "4_write.png")
    v = a.locator("[data-chat-preview]"); v.scroll_into_view_if_needed(); a.wait_for_timeout(900); a.screenshot(path=O + "4b_preview.png"); ok("chat preview shows the words, not the message", "To. 지은" in v.inner_text() and "야경" not in v.inner_text())
    a.locator("[data-send]").click(); a.wait_for_timeout(500); url = a.evaluate("window.__s[0].url"); shared = a.evaluate("window.__s[0].text"); print(shared, url, len(url)); s = st(a); ok("sent and remembered", s["replyTo"] is None and s["pals"] == ["지은"])
    r = page(); r.goto(url); r.wait_for_timeout(3600); ok("To. on the card", r.locator("[data-card-to]").inner_text() == "To. 지은"); ok("says what it took", r.get_by_text("성민님이 7분을 집중하고 쓴 엽서예요").is_visible()); ok("reply says how long", "7분 집중하고 답장 쓰기" in r.locator("[data-reply]").inner_text()); r.screenshot(path=O + "5_received.png")
    r.locator("[data-reply]").click(); r.wait_for_url("**/focus"); r.wait_for_timeout(1500); s = st(r); ok("one tap: flying, card kept", s["active"]["kind"] == "focus" and s["plan"]["departureId"] == "seoul" and len(s["inbox"]) == 1); land(r)
    r.locator("[data-send-open]").click(); ok("answer is addressed", r.locator("[data-recipient] input").input_value() == "성민"); r.locator("textarea").fill("고마워!"); r.locator("[data-send]").click(); r.wait_for_timeout(400); back = r.evaluate("window.__s[0].url")
    a.goto(back); a.wait_for_timeout(3000); ok("the answer arrives", a.locator("[data-card-to]").inner_text() == "To. 성민"); a.locator("[data-keep]").click(); a.goto(U); a.wait_for_timeout(1500); a.locator("[data-arrival-close]").click(); a.wait_for_timeout(900); a.goto(U + "/journal"); a.wait_for_timeout(1200); a.screenshot(path=O + "6_box.png"); a.get_by_role("button", name="고마워!").click(); a.wait_for_timeout(700); a.locator("[data-inbox-reply]").click(); a.wait_for_url("**/focus"); ok("answer from the box too", st(a)["replyTo"] is not None)
    q = page(); q.goto(U); q.evaluate("s=>localStorage.setItem('wandermin.v1',s)", json.dumps(dict(version=1, plan=dict(departureId="seoul", stops=["tokyo"]), ledger=[], pals=["지은", "민수"]))); q.goto(U + "/focus"); q.wait_for_timeout(900); q.locator("[data-pal=민수]").click(); ok("people offered again", st(q)["replyTo"]["name"] == "민수")
    q.locator("[data-recipient] input").fill(""); ok("cleared", st(q)["replyTo"] is None); ok("no sideways scroll", q.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    ok("no page errors", not errs, errs[:3]); b.close()
print(f"{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
