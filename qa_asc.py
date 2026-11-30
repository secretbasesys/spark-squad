import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "file:///workspace/downloads/spark-squad.html"
OUT = "/workspace/work/spark-squad/shots"


def setup(asc_unlocked):
    return """()=>{localStorage.clear();localStorage.setItem('sparkSquad.save.v1', JSON.stringify({sound:false,bgm:false,reduceMotion:false,tutorialDone:true,ach:{},seenEnemies:{},seenRelics:{},bestSector:0,clears:0,runs:0,dailyBest:0,endlessBest:0,dailyDate:'',ascUnlocked:%d}));}""" % asc_unlocked


with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    for (w, h, dpr) in [(360, 640, 2), (390, 844, 2), (1280, 800, 1)]:
        pg = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=dpr)
        errs = []
        pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
        pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
        pg.goto(URL, wait_until='load'); pg.wait_for_timeout(300)
        pg.evaluate(setup(0)); pg.reload(wait_until='load'); pg.wait_for_timeout(300)
        pg.click('#btn-start'); pg.wait_for_timeout(400)
        locked0 = pg.evaluate("()=>[...document.querySelectorAll('.asc-chip')].map(e=>[e.textContent,e.disabled])")
        pg.screenshot(path=f"{OUT}/asc_{w}_0roster_locked.png")
        pg.click('#btn-launch'); pg.wait_for_timeout(300)
        # ascUnlocked 5로 올려 다시 편성
        pg.evaluate("()=>{const s=JSON.parse(localStorage.getItem('sparkSquad.save.v1'));s.ascUnlocked=5;localStorage.setItem('sparkSquad.save.v1',JSON.stringify(s));}")
        pg.reload(wait_until='load'); pg.wait_for_timeout(400)
        if pg.locator('#modal:not(.hidden)').count():
            pg.click('button[data-x="fresh"]'); pg.wait_for_timeout(300)
        pg.click('#btn-start'); pg.wait_for_timeout(300)
        if pg.locator('button[data-x="fresh"]').count():
            pg.click('button[data-x="fresh"]'); pg.wait_for_timeout(300)
        pg.locator('.asc-chip[data-asc="5"]').click(); pg.wait_for_timeout(200)
        pg.screenshot(path=f"{OUT}/asc_{w}_1roster5.png")
        pg.click('#btn-launch'); pg.wait_for_timeout(400)
        pg.screenshot(path=f"{OUT}/asc_{w}_2map.png")
        pg.click('#btn-enter'); pg.wait_for_timeout(300); pg.click('button[data-x="go"]'); pg.wait_for_timeout(1200)
        info = pg.evaluate("""()=>{const s=SS.UI.st(),r=SS.UI.run();
          return {asc:r.ascension, gp:[s.gridPower,s.maxGridPower], ascDmg:s.ascDmg,
            enemies:SS.E.foes(s).map(u=>[u.type,u.hp,u.maxHp]),
            tg:SS.E.foes(s).filter(u=>s.telegraphs.some(t=>t.uid===u.uid)).map(u=>s.telegraphs.filter(t=>t.uid===u.uid)[0].dmg)};}""")
        print(w, 'locked', locked0, '| asc5', json.dumps(info, ensure_ascii=False), 'ERR', errs[:3])
        pg.close()
    # 보스 위험도 5 체력
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    pg.goto(URL, wait_until='load'); pg.wait_for_timeout(300)
    pg.evaluate(setup(5))
    pg.evaluate("""()=>{localStorage.setItem('sparkSquad.run.v1', JSON.stringify({v:1,ts:Date.now(),st:null,run:{seed:7777,sector:0,node:2,gridPower:8,maxGridPower:10,ascension:5,relics:[],upgrades:{},squad:['ram','hook','swap'],cleared:[],stats:{kills:0,collisions:0,hazardKills:0,blockSpawn:0,losses:0,turns:0,battles:0}}}));}""")
    pg.reload(); pg.wait_for_timeout(400); pg.click('#btn-continue'); pg.wait_for_timeout(400); pg.click('#btn-enter'); pg.wait_for_timeout(300); pg.click('button[data-x="go"]'); pg.wait_for_timeout(1200)
    boss = pg.evaluate("()=>{const s=SS.UI.st();const b=SS.E.foes(s).filter(u=>u.boss)[0];return {hp:b.hp,maxHp:b.maxHp,tg:s.telegraphs.filter(t=>t.uid===b.uid)[0]};}")
    print('boss asc5', json.dumps(boss, ensure_ascii=False))
    pg.close(); b.close()
