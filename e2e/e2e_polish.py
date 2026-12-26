"""Interaction polish: sliding highlight, stagger, cursor word, magnetic button, toasts with undo, empty / error / offline / disabled states, the secret, reduced motion."""
from playwright.sync_api import sync_playwright
import json,os,sys,time
U="http://localhost:3100"; O=(sys.argv[1] if len(sys.argv)>1 else "out")+"/"; os.makedirs(O,exist_ok=True); res=[]
def ok(n,c,d=""): res.append(bool(c)); print("PASS" if c else "FAIL",n,d)
now=int(time.time()*1000); H=3600000
led=[dict(id=f"s{i}",completedAt=now-(9-i)*20*H,focusedMs=50*60000,kmPerMinute=50,activity="studying") for i in range(8)]
full=dict(version=1,plan=dict(departureId="seoul",stops=["tokyo","osaka","taipei","hong-kong","hanoi"]),ledger=led)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get("WM_CHROME"),args=["--no-sandbox"]); errs=[]
    def page(w=390,h=844,**k):
        g=b.new_context(viewport=dict(width=w,height=h),locale="ko-KR",timezone_id="Asia/Seoul",**k).new_page(); g.on("pageerror",lambda e:errs.append(str(e))); return g
    def load(g,s,path="/"):
        g.goto(U); g.evaluate("s=>localStorage.setItem('wandermin.v1',s)",json.dumps(s)); g.goto(U+path); g.wait_for_timeout(1500)
    g=page(); load(g,full)
    pill=g.locator("nav:visible .slide-indicator"); x0=pill.bounding_box()["x"]
    g.locator("nav:visible a",has_text="엽서함").click(); g.wait_for_selector('nav:visible a[aria-current="page"]:has-text("엽서함")'); g.wait_for_timeout(90); xm=pill.bounding_box()["x"]; g.wait_for_timeout(700); x1=pill.bounding_box()["x"]
    ok("tab highlight slides",x0<xm<x1+8 and x1>x0+100,(x0,xm,x1)); ok("page came from the right",g.locator("main").get_attribute("data-dir")=="right")
    g.get_by_role("tab",name="기록 · 탑승권").click(); g.wait_for_timeout(500); a=g.get_by_role("tab",name="기록 · 탑승권").bounding_box(); c=g.locator("[role=tablist] .slide-indicator").first.bounding_box(); ok("chip highlight sits on the chosen tab",abs(a["x"]-c["x"])<2 and abs(a["width"]-c["width"])<2)
    g.locator("nav:visible a",has_text="지도").click(); g.wait_for_timeout(700); ok("and back from the left",g.locator("main").get_attribute("data-dir")=="left"); ok("no sideways scroll",g.evaluate("document.documentElement.scrollWidth<=innerWidth"))
    g.goto(U); g.wait_for_timeout(1000); g.locator("#dest-search").fill("없는도시"); g.wait_for_timeout(200); g.locator("[data-no-results] button",has_text="부다페스트").click(); g.wait_for_timeout(300); ok("empty search offers cities",g.locator("#dest-results").get_by_text("부다페스트").count()>0)
    g.context.set_offline(True); g.wait_for_timeout(300); ok("offline shown",g.locator("[data-offline]").is_visible()); g.screenshot(path=O+"q1.png"); g.context.set_offline(False); g.wait_for_timeout(400); ok("back online toast",g.locator("[data-toast]",has_text="다시 연결").is_visible())
    g.goto(U+"/profile"); g.wait_for_timeout(900)
    g.locator("[data-testid=backup-file]").set_input_files(files=[dict(name="x.json",mimeType="application/json",buffer=b"nope")]); g.wait_for_timeout(300); ok("bad backup explained",g.locator("p[role=alert]").is_visible())
    for _ in range(5): g.locator("[data-version]").click()
    g.wait_for_timeout(500); ok("secret planes",g.locator("[data-planes] svg").count()==9 and g.locator("[data-toast]",has_text="종이비행기").is_visible()); g.screenshot(path=O+"q2.png"); g.wait_for_timeout(4300); ok("planes tidy up",g.locator("[data-planes]").count()==0)
    # empty journal
    e=page(); load(e,dict(version=1,plan=dict(departureId="seoul",stops=["tokyo"]),ledger=[]),"/journal"); ok("empty states",e.locator("[data-state=mailbox]").count()>=2); e.screenshot(path=O+"q3.png")
    e.get_by_role("tab",name="엽서",exact=True).click(); e.wait_for_timeout(300); ok("empty inbox",e.get_by_text("받은 엽서가 없어요").is_visible())
    # optimistic remove + undo
    m=page(); m.goto(U+"/card/tokyo#WzEsInNlb3VsIiwyOTk2Mzg3OSwyMywi66-87IiYIiwi7Jes6riwIOyVvOqyveydtCDsoJXrp5Ag7JiI67uQLiDrhIjrj4Qg7Jik64qYIO2emOuCtCEiXQ"); m.wait_for_timeout(900)
    n=lambda: m.evaluate("JSON.parse(localStorage['wandermin.v1']).inbox.length")
    m.locator("[data-keep]").click(); ok("kept at once",n()==1); m.wait_for_timeout(300); m.locator("[data-toast]").get_by_role("button",name="되돌리기").click(); ok("undo",n()==0)
    m.goto(U+"/card/tokyo#zz"); m.wait_for_timeout(700); ok("broken card state",m.locator("[data-state=torn]").is_visible()); m.screenshot(path=O+"q4.png")
    # drawing fails -> retry
    f=page(); f.add_init_script("window.Worker=function(){throw 1};window.__bad=true;const t=HTMLCanvasElement.prototype.toBlob;HTMLCanvasElement.prototype.toBlob=function(cb,...a){return window.__bad?cb(null):t.call(this,cb,...a)}"); load(f,full,"/journal"); f.wait_for_timeout(1500)
    er=f.locator("[data-art-error]"); had=er.count(); f.evaluate("window.__bad=false"); er.first.click() if had else None; f.wait_for_timeout(1500); ok("failed picture can be retried",had>0 and er.count()<had,(had,er.count()))
    # desktop
    d=page(1280,850); load(d,full,"/journal"); d.locator("[data-collected]").first.hover(); d.mouse.move(420,420); d.wait_for_timeout(300); ok("cursor word",d.locator(".cursor-word").get_attribute("data-show")=="1",d.locator(".cursor-word").inner_text()); d.screenshot(path=O+"q5.png")
    d.goto(U+"/card/tokyo#WzEsInNlb3VsIiwyOTk2Mzg3OSwyMywi66-87IiYIiwi7Jes6riwIl0"); d.wait_for_timeout(900); r=d.locator("[data-reply]"); bb=r.bounding_box(); d.mouse.move(bb["x"]+bb["width"]-20,bb["y"]+8,steps=4); d.wait_for_timeout(400); ok("magnetic",r.evaluate("e=>e.style.translate")not in("","0px 0px"),r.evaluate("e=>e.style.translate")); d.screenshot(path=O+"q6.png"); d.mouse.move(5,5); d.wait_for_timeout(400); ok("lets go",r.evaluate("e=>e.style.translate")=="")
    h=page(1280,850); load(h,full); hb=h.get_by_role("button",name="사용법"); w0=hb.bounding_box()["width"]; hb.hover(); h.wait_for_timeout(450); ok("label reveal",hb.bounding_box()["width"]>w0+20)
    # calm while focusing
    act=dict(id="x",kind="focus",activity="studying",plannedMs=25*60000,startedAt=now-20000,pausedAt=None,pausedTotalMs=0,kmPerMinute=50)
    load(h,{**full,"plan":dict(departureId="seoul",stops=full["plan"]["stops"]+["bangkok"]),"active":{**act,"startedAt":int(time.time()*1000)-9000}},"/focus"); q=h.locator(".play-morph"); ok("pause icon",q.get_attribute("data-paused") is None); h.get_by_role("button",name="일시정지").click(); h.wait_for_timeout(500); ok("morphs to play",q.get_attribute("data-paused")=="true"); h.screenshot(path=O+"q7.png")
    # reduced motion
    k=page(1280,850,reduced_motion="reduce"); load(k,full,"/journal"); k.locator("[data-collected]").first.hover(); k.mouse.move(420,420); k.wait_for_timeout(300); ok("reduced motion: no cursor word",k.locator(".cursor-word").get_attribute("data-show")!="1"); ok("reduced motion: no running animations",k.evaluate("document.getAnimations().filter(a=>a.playState==='running').length")==0)
    ok("no page errors "+"; ".join(errs),not errs); b.close()
print(f"{sum(res)}/{len(res)} passed"); sys.exit(0 if all(res) else 1)
