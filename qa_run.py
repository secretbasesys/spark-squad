import os, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

IDS = ['s1a', 's1b', 's1c', 's2a', 's2b', 's2c', 's3a', 's3b', 's3c', 's4a', 's4b', 's4c']

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    pg.goto('file:///workspace/downloads/spark-squad.html')
    pg.wait_for_timeout(500)
    pg.click('#btn-start'); pg.wait_for_timeout(400)
    pg.click('#btn-launch'); pg.wait_for_timeout(400)

    for i, mid in enumerate(IDS):
        pg.evaluate(f"()=>SS.UI.startBattle('{mid}')")
        pg.wait_for_timeout(900)
        pg.evaluate("()=>{const s=SS.UI.st(); s.turn=s.turns; s.units.forEach(u=>{if(u.side==='ally')u.acted=true}); SS.UI.endTurn();}")
        pg.wait_for_timeout(1600)
        st = pg.evaluate("()=>({phase:SS.UI.st()?SS.UI.st().phase:'null', modal:!document.getElementById('modal').classList.contains('hidden'), title:document.querySelector('.mtitle')?document.querySelector('.mtitle').textContent:''})")
        print(mid, json.dumps(st, ensure_ascii=False))
        cards = pg.locator('.rcard')
        if cards.count():
            cards.first.click()
            pg.wait_for_timeout(800)
        # 노바 합류 모달 등
        for _ in range(3):
            if pg.locator('#modal:not(.hidden)').count():
                btn = pg.locator('#modal button.btn.primary')
                if btn.count():
                    btn.first.click()
                    pg.wait_for_timeout(500)
            else:
                break
        rr = pg.evaluate("()=>{const r=SS.UI.run();return r?{sector:r.sector,node:r.node,power:r.gridPower,squad:r.squad,relics:r.relics,upgrades:r.upgrades}:null}")
        print('   run', json.dumps(rr, ensure_ascii=False))
    pg.screenshot(path='shots/qa_run_end.png')
    print("ERRORS", json.dumps(errs[:6], ensure_ascii=False))
    b.close()
