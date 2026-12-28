"""Daily use: the one-time landing-alert question, one prompt at a time on Home, the weekly recap, calendar booking, and the shorter postcard box and settings."""
from playwright.sync_api import sync_playwright
from PIL import Image
import datetime, json, os, sys, time
U = "http://localhost:3100"; O = (sys.argv[1] if len(sys.argv) > 1 else "out") + "/"; os.makedirs(O, exist_ok=True); res = []
def ok(n, c, d=""): res.append(bool(c)); print("PASS" if c else "FAIL", n, d)
M = 60000; seoul = datetime.timezone(datetime.timedelta(hours=9)); n = datetime.datetime.now(seoul)
mon = (n - datetime.timedelta(days=n.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
def at(days, h=10): return int((mon + datetime.timedelta(days=days, hours=h)).timestamp() * 1000)
def ses(i, t, log=None): return dict(id=f"s{i}", completedAt=t, startedAt=t - 25 * M, focusedMs=25 * M, kmPerMinute=50, activity="studying", **({"log": log} if log else {}))
plan = dict(departureId="seoul", stops=["tokyo", "osaka", "taipei", "hong-kong", "hanoi", "bangkok", "singapore"])
last = [ses(0, at(-7), "제안서 초안 완성"), ses(1, at(-6)), ses(2, at(-4), "영어 단어 30개"), ses(3, at(-3))]
one = [ses(9, int(time.time() * 1000) - 5 * M)]
GRANT = "window.__asked=0;class N{static permission='default';static async requestPermission(){window.__asked++;N.permission='%s';return N.permission}};window.Notification=N;"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("WM_CHROME"), args=["--no-sandbox"]); errs = []
    def page(w=390, h=844, loc="ko-KR", init=None):
        g = b.new_context(viewport=dict(width=w, height=h), locale=loc, timezone_id="Asia/Seoul", accept_downloads=True).new_page(); g.on("pageerror", lambda e: errs.append(str(e)))
        if init: g.add_init_script(init)
        return g
    def load(g, path="/", **k):
        s = dict(version=1, plan=plan, ledger=[], settings={}); s.update(k); g.goto(U); g.evaluate("s=>localStorage.setItem('wandermin.v1',s)", json.dumps(s)); g.goto(U + path); g.wait_for_timeout(1400)
    saved = lambda g: json.loads(g.evaluate("localStorage.getItem('wandermin.v1')"))["settings"]
    # landing alerts
    g = page(init=GRANT % "granted"); load(g); ok("nothing asked before the first flight", g.locator("[data-notice-ask]").count() == 0)
    load(g, ledger=one); ok("asked after the first flight", g.locator("[data-notice-ask=ask]").is_visible()); ok("permission is not asked for by itself", g.evaluate("window.__asked") == 0); g.screenshot(path=O + "ask.png")
    g.locator("[data-ask-yes]").click(); g.wait_for_timeout(400); s = saved(g); ok("alerts on", s["lockNotice"] and s["noticeAsked"]); ok("says what a locked screen does", g.get_by_text("화면을 꺼도").is_visible()); g.screenshot(path=O + "ask_on.png")
    g.locator("[data-ask-cabin]").click(); ok("cabin sound on", saved(g)["cabinSound"]); ok("question gone", g.locator("[data-notice-ask]").count() == 0)
    g = page(init=GRANT % "denied"); load(g, "/focus", ledger=one); g.locator("[data-ask-yes]").click(); g.wait_for_timeout(300); ok("blocked: explained, alerts stay off", g.locator("[data-notice-ask=denied]").is_visible() and not saved(g)["lockNotice"])
    g = page(init=GRANT % "granted"); load(g, ledger=one); g.locator("[data-ask-no]").click(); g.reload(); g.wait_for_timeout(1200); ok("a no is remembered", g.locator("[data-notice-ask]").count() == 0)
    # recap
    g = page(init=GRANT % "granted"); load(g, ledger=last); c = g.locator("[data-recap-card]"); ok("last week waits on Home, alone", c.count() == 1 and "지난주" in c.inner_text() and g.locator("[data-notice-ask]").count() == 0, c.inner_text().replace("\n", " / ")); g.screenshot(path=O + "home.png", full_page=True)
    c.click(); g.wait_for_timeout(1300); r = g.locator("[data-recap]"); ok("recap: cards, lines", r.locator("ul img").count() >= 2 and r.get_by_text("제안서 초안 완성").is_visible()); g.screenshot(path=O + "recap.png")
    with g.expect_download() as dl: r.locator("[data-recap-save]").click()
    f = O + "week.png"; dl.value.save_as(f); ok("saved as one picture", Image.open(f).size[0] == 1200, Image.open(f).size)
    r.locator("[data-repeat=daily]").click(); r.locator("input[type=time]").fill("07:30"); r.locator("[data-booking]").scroll_into_view_if_needed(); g.screenshot(path=O + "booking.png")
    with g.expect_download() as dl: r.locator("[data-book-ics]").click()
    f = O + "flight.ics"; dl.value.save_as(f); t = open(f, encoding="utf8", newline="").read(); ok("calendar file", "T073000\r\n" in t and "RRULE:FREQ=DAILY" in t and "/focus" in t and "BEGIN:VALARM" in t)
    g.evaluate("window.open=(u)=>{window.__u=u}"); r.locator("[data-book-google]").click(); ok("Google Calendar link", "calendar.google.com" in g.evaluate("window.__u") and "FREQ%3DDAILY" in g.evaluate("window.__u"))
    g.keyboard.press("Escape"); g.wait_for_timeout(600); ok("shown once", g.locator("[data-recap-card]").count() == 0)
    g = page(); load(g, ledger=one); ok("a week without flights is left unsaid", g.locator("[data-recap-card]").count() == 0)
    # shorter pages
    g = page(); full = dict(ledger=last + one); H = lambda: round(g.evaluate("document.documentElement.scrollHeight") / 844, 1)
    load(g, "/journal", **full); ok("box opens on postcards", g.locator("[role=tab][aria-selected=true]").first.inner_text().startswith("엽서") and g.locator("[data-passport]").count() == 0); h1 = H(); g.screenshot(path=O + "journal.png", full_page=True)
    g.goto(U + "/journal#log"); g.reload(); g.wait_for_timeout(1000); ok("link opens the log with both weeks", g.locator("[data-recap-card]").count() == 2); h2 = H(); g.screenshot(path=O + "log.png", full_page=True)
    g.goto(U + "/journal#passport"); g.reload(); g.wait_for_timeout(1000); ok("link opens the passport", g.locator("[data-passport]").is_visible()); h3 = H()
    load(g, "/profile", **full); h4 = H(); d = g.locator("[data-more-settings]"); ok("rarely used settings folded", not d.get_by_text("비행 속도").first.is_visible() if d.get_by_text("비행 속도").count() else True); d.locator("summary").click(); g.wait_for_timeout(200); ok("and unfold", d.get_by_role("radiogroup").first.is_visible()); g.screenshot(path=O + "settings.png", full_page=True)
    load(g, "/", **full); h0 = H(); print("SCREENS home", h0, "| box: postcards", h1, "log", h2, "passport", h3, "| settings", h4)
    ok("no sideways scroll", g.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    ok("no page errors", not errs, errs[:3]); b.close()
print(f"{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
