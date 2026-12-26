"""Crew mode and the passport: UTC times, top-of-descent call, crew rest, crew logbook, the data page and its
machine lines, plus the walkthrough fixes (header format, first-flight arrival, home heading, tab names)."""
from playwright.sync_api import sync_playwright
import json, os, re, sys, time
U = "http://localhost:3100"; O = (sys.argv[1] if len(sys.argv) > 1 else "out") + "/"; os.makedirs(O, exist_ok=True); res = []
def ok(n, c, d=""): res.append(bool(c)); print("PASS" if c else "FAIL", n, d)
now = int(time.time() * 1000); H = 3600000; M = 60000
led = [dict(id=f"s{i}", completedAt=now - (9 - i) * 20 * H, startedAt=now - (9 - i) * 20 * H - 50 * M, focusedMs=50 * M, kmPerMinute=50, activity="studying") for i in range(8)]
plan = dict(departureId="seoul", stops=["tokyo", "osaka", "taipei", "hong-kong", "hanoi"])
def st(**k):
    s = dict(version=1, plan=plan, ledger=led, settings=dict(seatPref="crew", penName="Parsa Moon")); s.update(k); return s
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("WM_CHROME"), args=["--no-sandbox"]); errs = []
    def page(w=390, h=844, loc="ko-KR"):
        g = b.new_context(viewport=dict(width=w, height=h), locale=loc, timezone_id="Asia/Seoul").new_page(); g.on("pageerror", lambda e: errs.append(str(e))); return g
    def load(g, s, path="/"):
        g.goto(U); g.evaluate("s=>localStorage.setItem('wandermin.v1',s)", json.dumps(s)); g.goto(U + path); g.wait_for_timeout(1500)

    # passport data page
    g = page(); load(g, st(), "/journal")
    g.get_by_role("tab", name="여권").click(); g.wait_for_timeout(500)
    pp = g.locator("[data-passport]"); ok("passport shown", pp.is_visible())
    lines = g.locator("[data-mrz]").get_attribute("data-lines").split("\n")
    ok("two 44-char machine lines", len(lines) == 2 and all(len(l) == 44 for l in lines), lines)
    ok("crew passport type PC, fictional issuer, pen name", lines[0].startswith("PCAMDMOON<<PARSA"), lines[0])
    ok("says it is a keepsake", pp.get_by_text("여행 증명서 아님").is_visible())
    ok("holder name on data page", pp.get_by_text("Parsa Moon").first.is_visible())
    ok("visa pages numbered", g.locator("[data-passport] ol > li").count() >= 1)
    pp.screenshot(path=O + "passport_mobile.png")

    # crew logbook
    g.get_by_role("tab", name="기록").click(); g.wait_for_timeout(500)
    cl = g.locator("[data-crew-log]"); ok("crew logbook in crew mode", cl.is_visible())
    rows = cl.locator("tbody tr"); ok("sectors listed", rows.count() >= 3, rows.count())
    ok("UTC times", bool(re.match(r"\d{4}-\d\d-\d\d", rows.first.locator("td").first.inner_text())) and cl.get_by_text("ALL TIMES UTC").is_visible())
    ok("block time h:mm", bool(re.search(r"\d+:\d\d", cl.inner_text())))
    cl.screenshot(path=O + "crew_log.png")

    # passenger mode: no logbook, type P
    g2 = page(); load(g2, st(settings=dict(seatPref="window", penName="")), "/journal")
    g2.get_by_role("tab", name="기록").click(); g2.wait_for_timeout(300)
    ok("no logbook for passengers", g2.locator("[data-crew-log]").count() == 0)
    g2.get_by_role("tab", name="여권").click(); g2.wait_for_timeout(300)
    ok("passenger passport, default holder", g2.locator("[data-mrz]").get_attribute("data-lines").startswith("P<AMDAIRMIND<<TRAVELLER"))

    # in flight, ten minutes out: descent call, local time line, Zulu
    act = dict(id="a1", kind="focus", activity="studying", plannedMs=25 * M, startedAt=now - 16 * M, pausedAt=None, pausedTotalMs=0, kmPerMinute=50)
    g3 = page(); load(g3, st(active=act, ledger=led[:1]), "/focus"); g3.wait_for_timeout(800)
    hdr = g3.locator("main").inner_text()
    ok("landing time in 24h, no 오전/오후", "착륙" in hdr and "오후" not in hdr and "오전" not in hdr, hdr[:160])
    ok("destination local time labelled", "현지" in g3.locator("[data-local-time]").inner_text())
    ok("Zulu time in crew mode", g3.locator("[data-zulu]").inner_text().endswith("Z"))
    ok("top of descent chip", g3.locator("[data-phase=descent] [data-belt=on]").is_visible())
    ok("descent call toast", g3.get_by_text("Cabin crew, prepare for landing").first.is_visible())
    g3.screenshot(path=O + "descent.png")
    g3.reload(); g3.wait_for_timeout(1500)
    ok("descent call not repeated after reload", g3.locator("[data-toast]").count() == 0)

    # crew rest on a break
    brk = dict(act, id="b1", kind="break", plannedMs=5 * M, startedAt=now - M)
    g4 = page(); load(g4, st(active=brk, ledger=led[:1]), "/focus")
    ok("break is crew rest", g4.get_by_text("크루 레스트").first.is_visible())

    # walkthrough fixes: home heading, first-flight arrival without the connecting hint
    first = [dict(id="f1", completedAt=now - M, startedAt=now - 8 * M, focusedMs=7 * M, kmPerMinute=50, activity="studying")]
    g5 = page(); load(g5, dict(version=1, plan=dict(departureId="seoul", stops=["busan"]), ledger=first, pendingArrivals=["busan"]))
    dlg = g5.get_by_role("dialog"); dlg.wait_for(timeout=8000)
    ok("first arrival has no 'early' hint", "일찍 도착" not in dlg.inner_text())
    g5.keyboard.press("Escape"); g5.wait_for_timeout(500)
    g5.goto(U + "/"); g5.wait_for_timeout(1200)
    h1 = g5.locator("h1").first.inner_text(); ok("home says you're in the city", "에 있어요" in h1 and "근처" not in h1, h1)

    # settings explain crew mode
    g6 = page(); load(g6, st(), "/profile")
    ok("crew mode explained", g6.get_by_text("크루 모드").first.is_visible() and g6.locator("[data-crew-list] li").count() == 4)

    # desktop English passport
    g7 = page(1280, 900, "en-US"); load(g7, dict(st(), settings=dict(seatPref="crew", penName="Parsa", locale="en")), "/journal")
    g7.get_by_role("tab", name="Passport").click(); g7.wait_for_timeout(500)
    g7.locator("[data-passport]").screenshot(path=O + "passport_desktop.png")
    ok("English data page labels", g7.get_by_text("Date of issue").first.is_visible())

    # crew mode is a different app at a glance
    one = dict(ledger=led[:1])
    p1 = page(); load(p1, st(settings=dict(seatPref="window"), **one)); p1.screenshot(path=O + "home_passenger.png"); acc = "getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim()"
    c1 = page(); load(c1, st(**one)); c1.screenshot(path=O + "home_crew.png")
    ok("home: duty roster and three clocks for crew only", c1.locator("[data-crew-duty] tbody tr").count() >= 2 and c1.locator("[data-crew-clocks] dd").count() == 3 and p1.locator("[data-crew-duty]").count() == 0)
    ok("colours change", p1.evaluate(acc) != c1.evaluate(acc)); ok("CREW badge", c1.locator("[data-crew-badge]").is_visible()); ok("no sideways scroll", c1.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    c1.goto(U + "/focus"); c1.wait_for_timeout(900); br = c1.locator("[data-briefing]"); br.get_by_text("휴대폰을").click(); br.get_by_text("물과").click(); c1.get_by_placeholder("예: 영어 단어 2장").fill("보고서"); ok("briefing ends in CABIN READY", br.get_by_text("CABIN READY").is_visible())
    fl = page(); load(fl, st(active=dict(act, startedAt=int(time.time()*1000) - 8 * M), **one), "/focus"); fl.wait_for_timeout(12000); pn = fl.locator("[data-phase]"); ok("cruise with belts off, still lit when the screen calms", pn.get_attribute("data-phase") == "cruise" and pn.locator("[data-belt=off]").count() == 1 and float(pn.evaluate("e=>getComputedStyle(e).opacity")) == 1); fl.screenshot(path=O + "flight_crew.png")
    ar = page(); load(ar, st(plan=dict(departureId="seoul", stops=["busan"]), ledger=first, pendingArrivals=["busan"])); ar.wait_for_timeout(700); ok("sector report on landing", ar.locator("[data-sector-report]").is_visible()); ar.screenshot(path=O + "arrival_crew.png")
    nw = page(); nw.goto(U); nw.wait_for_timeout(1200); nw.locator("[data-crew-start]").click(); nw.wait_for_timeout(500); ok("newcomer can start as crew", nw.evaluate("document.documentElement.hasAttribute('data-crew')")); nw.screenshot(path=O + "onboarding_crew.png")
    dk = page(); load(dk, st(settings=dict(seatPref="crew", theme="dark"), **one)); dk.screenshot(path=O + "home_crew_dark.png")

    ok("no page errors", not errs, errs[:3])
    b.close()
print(f"{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
