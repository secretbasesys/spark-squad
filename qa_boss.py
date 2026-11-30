import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "file:///workspace/downloads/spark-squad.html"
TAG = sys.argv[2] if len(sys.argv) > 2 else "boss"
OUT = "/workspace/work/spark-squad/shots"

def mkrunsave(sector, node, seed=7777):
    return """()=>{ localStorage.setItem('sparkSquad.save.v1', JSON.stringify({sound:true,reduceMotion:false,tutorialDone:true,ach:{},seenEnemies:{},seenRelics:{},bestSector:0,clears:0,runs:0,dailyBest:0,endlessBest:0,dailyDate:''}));
      localStorage.setItem('sparkSquad.run.v1', JSON.stringify({v:1,ts:Date.now(),st:null,run:{seed:%d,sector:%d,node:%d,gridPower:10,maxGridPower:12,relics:['plates','coil'],upgrades:{slam:1},squad:['ram','hook','swap','pin'],cleared:[],stats:{kills:0,collisions:0,hazardKills:0,blockSpawn:0,losses:0,turns:0,battles:0}}})); }""" % (seed, sector, node)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',
                          args=['--no-sandbox', '--mute-audio'])
    for (w, h, dpr) in [(360, 640, 2), (390, 844, 2), (1280, 800, 1)]:
        page = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=dpr)
        errs = []
        page.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
        page.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
        page.goto(URL, wait_until='load'); page.wait_for_timeout(300)
        page.evaluate(mkrunsave(0, 2))
        page.reload(wait_until='load'); page.wait_for_timeout(400)
        page.click('#btn-continue'); page.wait_for_timeout(400)
        page.click('#btn-enter'); page.wait_for_timeout(300)
        page.screenshot(path=f"{OUT}/{TAG}_{w}_0brief.png")
        page.click('button[data-x="go"]'); page.wait_for_timeout(900)
        page.screenshot(path=f"{OUT}/{TAG}_{w}_1intro.png")
        page.wait_for_timeout(3000)
        page.screenshot(path=f"{OUT}/{w and TAG}_{w}_2battle.png")
        # 보스 HP를 절반 이하로 낮추고 턴 종료 → 격노
        info = page.evaluate("""()=>{const s=SS.UI.st();const b=SS.E.foes(s).filter(u=>u.boss)[0];
          const before=b?{hp:b.hp,maxHp:b.maxHp,tg:s.telegraphs.filter(t=>t.uid===b.uid)[0]}:null; if(b) b.hp=3; return before;}""")
        page.click('#btn-end'); page.wait_for_timeout(250)
        if page.locator('button[data-x="ok"]').count():
            page.click('button[data-x="ok"]')
        page.wait_for_timeout(2600)
        page.screenshot(path=f"{OUT}/{TAG}_{w}_3enraged.png")
        after = page.evaluate("""()=>{const s=SS.UI.st();const b=SS.E.foes(s).filter(u=>u.boss)[0];
          const tg=b?s.telegraphs.filter(t=>t.uid===b.uid)[0]:null;return b?{hp:b.hp,enraged:!!b.enraged,shape:tg&&tg.shape,len:tg&&tg.len,dmg:tg&&tg.dmg,enraged_tg:!!(tg&&tg.enraged),cls:document.querySelector('.u.boss')&&document.querySelector('.u.boss').className}:null;}""")
        dims = page.evaluate("()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,sh:document.documentElement.scrollHeight,ch:document.documentElement.clientHeight})")
        print(w, 'before', json.dumps(info, ensure_ascii=False), '| after', json.dumps(after, ensure_ascii=False), '| overflowX', dims['sw'] - dims['cw'], 'ERR', errs[:4])
        page.close()
    # 레이아웃 A/B 분포 확인
    page = b.new_page(viewport={'width': 390, 'height': 844})
    page.goto(URL, wait_until='load'); page.wait_for_timeout(300)
    dist = page.evaluate("""()=>{const out={};SS.data.MISSIONS.filter(m=>m.id[0]==='s').forEach(m=>{let a=0,b=0;for(let s=1;s<400;s++){const l=SS.E.layoutOf(s,m);if(l===0)a++;else b++;}out[m.id]=[a,b,!!m.alts];});return out;}""")
    print('layouts', json.dumps(dist))
    page.close()
    b.close()
