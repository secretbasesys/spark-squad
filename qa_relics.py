import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "file:///workspace/downloads/spark-squad.html"
OUT = "/workspace/work/spark-squad/shots"


def save_js(relics, sector=0, node=0):
    return """()=>{localStorage.clear();
      localStorage.setItem('sparkSquad.save.v1', JSON.stringify({sound:false,bgm:false,reduceMotion:false,tutorialDone:true,ach:{},seenEnemies:{},seenRelics:{},bestSector:3,clears:1,runs:1,dailyBest:0,endlessBest:0,dailyDate:''}));
      localStorage.setItem('sparkSquad.run.v1', JSON.stringify({v:1,ts:Date.now(),st:null,run:{seed:424242,sector:%d,node:%d,gridPower:10,maxGridPower:12,relics:%s,upgrades:{},squad:['ram','hook','swap'],cleared:[],stats:{kills:0,collisions:0,hazardKills:0,blockSpawn:0,losses:0,turns:0,battles:0}}}));}""" % (sector, node, json.dumps(relics))


with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    pg.goto(URL, wait_until='load'); pg.wait_for_timeout(300)
    # 세트 3종 완성 + 신규 유물 전부
    pg.evaluate(save_js(['plates', 'hydraulic', 'targeting', 'coil', 'capacitor', 'reserve', 'spares', 'plating', 'dampener', 'vane', 'piston', 'beacon', 'sapper', 'battery', 'warden', 'chill', 'executor']))
    pg.reload(wait_until='load'); pg.wait_for_timeout(400)
    pg.click('#btn-continue'); pg.wait_for_timeout(500)
    pg.screenshot(path=f"{OUT}/relic_0map.png")
    sets_map = pg.evaluate("()=>[...document.querySelectorAll('#mapLoadout .setchip')].map(e=>[e.textContent, e.classList.contains('on')])")
    pg.click('#btn-enter'); pg.wait_for_timeout(300)
    pg.click('button[data-x="go"]'); pg.wait_for_timeout(1200)
    pg.screenshot(path=f"{OUT}/relic_1battle.png")
    info = pg.evaluate("""()=>{const E=SS.E,s=SS.UI.st();
      return {impact:E.hasSet(s,'impact'),power:E.hasSet(s,'power'),repair:E.hasSet(s,'repair'),
        gp:[s.gridPower,s.maxGridPower],charges:E.allies(s).map(u=>[u.type,u.charges]),
        barrels:s.units.filter(u=>u.type==='barrel').length,
        pinned:E.foes(s).filter(u=>u.pin>0).length,
        hp:E.allies(s).map(u=>[u.type,u.hp,u.maxHp]),
        setchips:[...document.querySelectorAll('#leftPanel .setchip')].map(e=>e.textContent)};}""")
    print('sets', json.dumps(sets_map, ensure_ascii=False))
    print('battle', json.dumps(info, ensure_ascii=False))
    # 집행 장치 / 예비 전지 / 뱌인 피해 검증(엔진 시뮬)
    chk = pg.evaluate("""()=>{const E=SS.E,s=SS.UI.st();
      const u=E.allies(s)[0]; u.acted=false;
      const en=E.foes(s).filter(f=>!f.boss)[0];
      // 인접으로 붙여 기본 타격
      const dirs=[[0,-1],[1,0],[0,1],[-1,0]]; let placed=null;
      for(const d of dirs){const x=u.x+d[0],y=u.y+d[1];const t=E.tileAt(s,x,y);if(!SS.data.TILES[t]||!SS.data.TILES[t].pass)continue;if(E.unitAt(s,x,y))continue;u.x=x;u.y=y;placed=[x,y];break;}
      const pv=E.preview(s,{kind:'skill',skill:'strike',uid:u.uid,x:en.x,y:en.y});
      const enAfter=pv.after.units.filter(q=>q.uid===en.uid)[0];
      return {placed:placed, ok:pv.res.ok, enemyHpBefore:en.hp, enemyHpAfter:enAfter?enAfter.hp:0, alive:!!(enAfter&&enAfter.alive)};}""")
    print('strike', json.dumps(chk, ensure_ascii=False))
    # 도감 세트 탭
    pg.evaluate("()=>SS.UI.openMap()"); pg.wait_for_timeout(300)
    pg.evaluate("()=>{const b=document.getElementById('btn-codex'); if(b) b.click();}")
    pg.wait_for_timeout(400)
    tabs = pg.evaluate("()=>[...document.querySelectorAll('#mbox .tab')].map(e=>e.textContent)")
    pg.locator('#mbox .tab', has_text='세트').click(); pg.wait_for_timeout(400)
    pg.screenshot(path=f"{OUT}/relic_2codex.png")
    print('tabs', tabs, 'ERR', errs[:4])
    b.close()
