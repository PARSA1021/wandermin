from playwright.sync_api import sync_playwright
import json,os,sys,time
"""Landing line, sending / opening / answering a postcard link, time-first destinations, backup reminder."""
U="http://localhost:3100"; O=(sys.argv[1] if len(sys.argv)>1 else "out")+"/"; os.makedirs(O,exist_ok=True); res=[]
now=int(time.time()*1000)
def ok(n,c): res.append(bool(c)); print("PASS" if c else "FAIL",n)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get("WM_CHROME"),args=["--no-sandbox"])
    def ctx(**k):
        c=b.new_context(viewport=k.get("vp",dict(width=390,height=844)),locale="ko-KR",timezone_id="Asia/Seoul"); c.grant_permissions(["clipboard-read","clipboard-write"],origin=U)
        c.add_init_script("delete Navigator.prototype.share"); return c
    c=ctx(); g=c.new_page(); errs=[]; g.on("pageerror",lambda e:errs.append(str(e))); g.on("console",lambda m:errs.append(m.text) if m.type=="error" else None)
    st=dict(version=1,plan=dict(departureId="seoul",stops=["tokyo"]),ledger=[],active=dict(id="x",kind="focus",activity="studying",plannedMs=23*60000,startedAt=now-23*60000+4000,pausedAt=None,pausedTotalMs=0,kmPerMinute=50,note="알고리즘 문제 3개"))
    g.goto(U); g.evaluate("s=>localStorage.setItem('wandermin.v1',s)",json.dumps(st)); g.goto(U+"/focus")
    d=g.get_by_role("dialog"); d.wait_for(timeout=20000); g.wait_for_timeout(1500); g.screenshot(path=O+"1.png")
    ok("arrival title visible", g.locator("#arrival-title").bounding_box()["y"]>0)
    d.get_by_role("button",name="끝냈어요").click()
    d.locator("[data-landing-log] input").fill("DP 문제 3개 풀고 정리")
    d.locator("[data-send-open]").scroll_into_view_if_needed(); g.screenshot(path=O+"2.png")
    d.locator("[data-send-open]").click(); g.wait_for_timeout(900)
    ok("send disabled when empty", d.locator("[data-send]").is_disabled())
    d.get_by_role("button",name="끝낸 것 넣기").click(); d.locator("textarea").fill("여기 야경이 정말 예뻐. 너도 오늘 힘내!"); d.get_by_label("보내는 사람").fill("민수"); g.wait_for_timeout(700); g.screenshot(path=O+"3.png")
    d.locator("[data-send]").click(); g.wait_for_timeout(400); clip=g.evaluate("navigator.clipboard.readText()"); link=clip.split()[-1]; ok("words above the link",clip.count("\n")>=3 and "분 집중하고 썼어요" in clip); ok("copied",g.get_by_text("링크를 복사했어요").is_visible())
    d.get_by_role("button",name="돌아가기").click(); g.wait_for_timeout(500); ok("log kept",d.locator("[data-landing-log] input").input_value()=="DP 문제 3개 풀고 정리")
    d.locator("[data-arrival-close]").click(); g.wait_for_timeout(1200); g.screenshot(path=O+"4.png",full_page=True)
    g.locator("[data-minutes='60']").click(); g.wait_for_timeout(700); g.screenshot(path=O+"5.png",full_page=True); ok("60 min offers flights of about an hour","59분" in g.locator("[data-timed]").inner_text())
    g.goto(U+"/journal#log"); g.reload(); g.wait_for_timeout(1500); ok("log in journal",g.get_by_text("DP 문제 3개 풀고 정리").count()>0)
    # receiver
    c2=ctx(); r=c2.new_page(); r.on("pageerror",lambda e:errs.append("R "+str(e))); reqs=[]; r.on("request",lambda q:reqs.append(q.url))
    r.goto(link); r.wait_for_timeout(1500); r.screenshot(path=O+"6.png"); r.wait_for_timeout(2000); r.screenshot(path=O+"7.png")
    ok("message shown", r.get_by_text("여기 야경이 정말 예뻐").is_visible()); ok("fragment never requested", not any(link.split("#")[1] in q for q in reqs))
    r.locator("[data-reply-choose]").click(); r.wait_for_timeout(1500); r.screenshot(path=O+"8.png"); ok("banner",r.locator("[data-reply-banner]").is_visible())
    r.get_by_role("button",name="탑승하고 집중 시작").click(); r.wait_for_timeout(1500)
    r.evaluate("()=>{const s=JSON.parse(localStorage['wandermin.v1']);s.active.startedAt-=s.active.plannedMs-3000;localStorage['wandermin.v1']=JSON.stringify(s)}"); r.reload(); r.get_by_role("dialog").wait_for(timeout=20000); r.wait_for_timeout(800)
    b2=r.locator("[data-send-open]"); ok("reply button names sender","민수" in b2.inner_text())
    b2.click(); r.locator("textarea").fill("고마워!"); r.locator("[data-send]").click(); r.wait_for_timeout(300); ok("reply cleared",r.evaluate("JSON.parse(localStorage['wandermin.v1']).replyTo")is None)
    r.goto(U+"/journal"); r.wait_for_timeout(1500); r.screenshot(path=O+"9.png")
    for bad in ["/card/tokyo","/card/tokyo#zzz"]:
        x=c2.new_page(); x.goto(U+bad); x.wait_for_timeout(700); ok("broken "+bad,x.get_by_text("엽서를 읽을 수 없어요").is_visible())
    ok("unknown city is a 404",g.goto(U+"/card/atlantis").status==404); errs.clear()
    c3=ctx(vp=dict(width=1280,height=800)); w=c3.new_page(); w.goto(link); w.wait_for_timeout(3500); w.screenshot(path=O+"10.png")
    led=[dict(id=f"s{i}",completedAt=now-(16-i)*86400000,focusedMs=1500000,kmPerMinute=50) for i in range(16)]
    g.goto(U); g.evaluate("s=>localStorage.setItem('wandermin.v1',s)",json.dumps(dict(version=1,plan=dict(departureId="seoul",stops=["busan"],addedAt=[now]),ledger=led))); g.goto(U); g.wait_for_timeout(1200); ok("backup reminder",g.locator("[data-backup]").is_visible())
    with g.expect_download() as dl: g.locator("[data-backup]").get_by_role("button",name="백업 저장").click()
    ok("reminder gone",g.locator("[data-backup]").count()==0)
    g.get_by_role("link",name="시간·활동 바꾸기").click(); g.wait_for_timeout(1200); g.screenshot(path=O+"11.png"); ok("options open",g.locator("#focus-setup").is_visible()); ok("extend offered",g.locator("[data-extend]").is_visible())
    ok("no page errors "+"; ".join(errs),not errs); b.close()
print(f"{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
