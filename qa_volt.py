import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "file:///workspace/downloads/spark-squad.html"
TAG = sys.argv[2] if len(sys.argv) > 2 else "volt"
OUT = "/workspace/work/spark-squad/shots"

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    for (w, h, dpr) in [(360, 640, 2), (390, 844, 2), (1280, 800, 1)]:
        page = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=dpr)
        errs = []
        page.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
        page.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
        page.goto(URL, wait_until='load'); page.wait_for_timeout(300)
        page.evaluate("()=>{localStorage.clear();localStorage.setItem('sparkSquad.save.v1', JSON.stringify({sound:true,bgm:false,reduceMotion:false,tutorialDone:true,ach:{},seenEnemies:{},seenRelics:{},bestSector:0,clears:0,runs:0,dailyBest:0,endlessBest:0,dailyDate:''}))}")
        page.reload(wait_until='load'); page.wait_for_timeout(400)
        page.click('#btn-start'); page.wait_for_timeout(400)
        picks = page.locator('.pick').count()
        page.screenshot(path=f"{OUT}/{TAG}_{w}_0roster.png")
        page.locator('.pick[data-p="volt"]').click(); page.wait_for_timeout(250)
        page.screenshot(path=f"{OUT}/{TAG}_{w}_1picked.png")
        page.click('#btn-launch'); page.wait_for_timeout(400)
        page.click('#btn-enter'); page.wait_for_timeout(300)
        page.click('button[data-x="go"]'); page.wait_for_timeout(1200)
        squad = page.evaluate("()=>SS.UI.run().squad")
        uid = page.evaluate("()=>{const u=SS.E.allies(SS.UI.st()).filter(x=>x.type==='volt')[0];return u?u.uid:null}")
        if uid is None:
            print(w, 'FAIL no volt unit', squad, errs[:3]); page.close(); continue
        # 사거리 안으로 볼트를 옮겨 전격 사슬 검증
        page.evaluate(f"()=>{{const E=SS.E,s=SS.UI.st();const v=E.byUid(s,{uid});const e=E.foes(s)[0];"
                      "let best=null;for(let y=0;y<6;y++)for(let x=0;x<6;x++){if(!E.tileAt(s,x,y)||SS.data.TILES[E.tileAt(s,x,y)].pass!==true)continue;if(E.unitAt(s,x,y)||E.isCoreAt(s,x,y))continue;const d=Math.abs(x-e.x)+Math.abs(y-e.y);if(d<=3&&(!best||d<best.d))best={x,y,d};}"
                      "if(best){v.x=best.x;v.y=best.y;}SS.R.sync();SS.UI.selectUnit(v.uid);}")
        page.locator(f'.scard[data-uid="{uid}"]').click() if w < 900 else page.locator(f'.pilot[data-uid="{uid}"]').click()
        page.wait_for_timeout(300)
        page.locator('#actPanel .sbtn[data-skill="chain"]').click(); page.wait_for_timeout(300)
        tg = page.evaluate(f"()=>{{const E=SS.E,s=SS.UI.st();const u=E.byUid(s,{uid});return E.skillTargets(s,u,'chain');}}")
        before = page.evaluate("()=>SS.E.foes(SS.UI.st()).map(u=>[u.type,u.hp])")
        if tg:
            page.locator(f'.cell[data-x="{tg[0]["x"]}"][data-y="{tg[0]["y"]}"]').click(); page.wait_for_timeout(400)
            page.screenshot(path=f"{OUT}/{TAG}_{w}_2preview.png")
            page.click('#btn-pgo'); page.wait_for_timeout(900)
        after = page.evaluate("()=>SS.E.foes(SS.UI.st()).map(u=>[u.type,u.hp])")
        page.screenshot(path=f"{OUT}/{TAG}_{w}_3after.png")
        # arc 검증(엔진 직접)
        arcv = page.evaluate("""()=>{
          const E=SS.E,s=SS.E.clone(SS.UI.st());
          const v=s.units.filter(u=>u.side==='ally'&&u.type==='volt')[0];
          if(!v) return {err:'no volt'};
          v.acted=false; v.charges.arc=1; v.charges.chain=1;
          for(let y=0;y<6;y++)for(let x=0;x<6;x++){
            const t=E.tileAt(s,x,y); if(!SS.data.TILES[t].pass) continue;
            if(E.unitAt(s,x,y)||E.isCoreAt(s,x,y)) continue;
            v.x=x; v.y=y; v.acted=false;
            const tg=E.skillTargets(s,v,'arc');
            if(!tg.length) continue;
            const pv=E.preview(s,{kind:'skill',skill:'arc',uid:v.uid,x:tg[0].x,y:tg[0].y});
            const pinned=pv.after.units.filter(u=>u.side==='enemy'&&u.pin>0).length;
            const dmg=pv.after.units.filter(u=>u.side==='enemy').reduce((a,u)=>{const b=s.units.filter(q=>q.uid===u.uid)[0];return a+Math.max(0,(b?b.hp:0)-u.hp);},0);
            return {from:[x,y], tgts:tg.length, ok:pv.res.ok, pinned:pinned, dmg:dmg};
          }
          return {tgts:0};
        }""")
        dims = page.evaluate("()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth})")
        print(w, 'picks', picks, 'squad', squad, 'targets', len(tg), 'before', before, 'after', after, 'arc', arcv, 'ovf', dims['sw'] - dims['cw'], 'ERR', errs[:3])
        page.close()
    b.close()
