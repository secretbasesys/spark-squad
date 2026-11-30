import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "file:///workspace/downloads/spark-squad.html"
IDS = ['s1a', 's1b', 's1c', 's2a', 's2b', 's2c', 's3a', 's3b', 's3c', 's4a', 's4b', 's4c']

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    pg.goto(URL, wait_until='load'); pg.wait_for_timeout(300)
    pg.evaluate("()=>{localStorage.clear();localStorage.setItem('sparkSquad.save.v1', JSON.stringify({sound:false,bgm:false,reduceMotion:true,tutorialDone:true,ach:{},seenEnemies:{},seenRelics:{},bestSector:0,clears:0,runs:0,dailyBest:0,endlessBest:0,dailyDate:'',ascUnlocked:1}))}")
    pg.reload(wait_until='load'); pg.wait_for_timeout(300)

    for asc in (0, 1):
        pg.click('#btn-start'); pg.wait_for_timeout(300)
        if pg.locator('button[data-x="fresh"]').count():
            pg.click('button[data-x="fresh"]'); pg.wait_for_timeout(300)
        if asc > 0:
            pg.locator(f'.asc-chip[data-asc="{asc}"]').click(); pg.wait_for_timeout(200)
        pg.click('#btn-launch'); pg.wait_for_timeout(400)
        for mid in IDS:
            pg.evaluate(f"()=>SS.UI.startBattle('{mid}')")
            pg.wait_for_timeout(350)
            pg.evaluate("()=>{const s=SS.UI.st(); s.turn=s.turns; s.units.forEach(u=>{if(u.side==='ally')u.acted=true}); SS.UI.endTurn();}")
            pg.wait_for_timeout(900)
            if pg.locator('.rcard').count():
                pg.locator('.rcard').first.click(); pg.wait_for_timeout(500)
            for _ in range(4):
                if pg.locator('#modal:not(.hidden) button.btn.primary').count():
                    pg.locator('#modal:not(.hidden) button.btn.primary').first.click(); pg.wait_for_timeout(400)
                else:
                    break
        res = pg.evaluate("()=>{const s=SS.UI.save();return {ascUnlocked:s.ascUnlocked, clears:s.clears, ach:Object.keys(s.ach), bestSector:s.bestSector};}")
        print('after asc', asc, json.dumps(res, ensure_ascii=False))
        # 타이틀로
        pg.evaluate("()=>{const m=document.getElementById('modal'); if(m && !m.classList.contains('hidden')){document.getElementById('mbox').innerHTML='';m.classList.add('hidden');}}")
        pg.evaluate("()=>SS.UI.openMap()") if False else None
    print('errors', errs[:5])
    b.close()
