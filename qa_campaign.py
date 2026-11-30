import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = "file:///workspace/downloads/spark-squad.html"

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    pg.goto(URL, wait_until='load'); pg.wait_for_timeout(400)
    pg.click('#btn-start'); pg.wait_for_timeout(300); pg.click('#btn-launch'); pg.wait_for_timeout(500)

    def state():
        return pg.evaluate("()=>{const r=SS.UI.run();return r?{sector:r.sector,node:r.node,gp:r.gridPower,relics:r.relics.length,scrap:r.scrap,prof:r.prof}:null}")

    log = []
    for step in range(70):
        if pg.locator('.runcard').count() or pg.evaluate("()=>document.querySelectorAll('.big-res').length>0"):
            log.append(('end', pg.evaluate("()=>document.querySelector('.big-res .bt').innerText")))
            break
        if pg.locator('.ending').count():
            if not pg.locator('.ed-next.ready').count(): pg.wait_for_timeout(1200); continue
            pg.eval_on_selector('.ed-next', 'e=>e.click()'); pg.wait_for_timeout(1000); continue
        # modal open? handle
        if pg.locator('#mbox .rcard').count():
            pg.locator('#mbox .rcard').first.click(); pg.wait_for_timeout(900)
            continue
        if pg.locator('#mbox [data-x="go"]').count():
            pg.click('#mbox [data-x="go"]'); pg.wait_for_timeout(800)
            continue
        if pg.locator('#mbox [data-x="leave"]').count():
            pg.click('#mbox [data-x="leave"]'); pg.wait_for_timeout(600)
            continue
        if pg.locator('#mbox [data-x="ok"]').count():
            pg.evaluate("()=>document.querySelector('#mbox [data-x=\\'ok\\']').click()"); pg.wait_for_timeout(700)
            continue
        if pg.locator('#btn-end').count() and pg.evaluate("()=>!!SS.UI.st()"):
            pg.evaluate("()=>{const s=SS.UI.st(); s.turn=s.turns; s.units.forEach(u=>{if(u.side==='ally')u.acted=true;});}")
            pg.evaluate("()=>document.getElementById('btn-end').click()"); pg.wait_for_timeout(300)
            if pg.locator('#mbox [data-x="ok"]').count():
                pg.evaluate("()=>document.querySelector('#mbox [data-x=\\'ok\\']').click()"); pg.wait_for_timeout(1800)
            else:
                pg.wait_for_timeout(1400)
            continue
        # map: choose node
        st = state()
        if st is None:
            log.append(('no-run', None)); break
        node = st['node']
        order = {0: ['a'], 1: ['b'], 2: ['shop'], 3: ['boss']}
        ids = order.get(node, ['boss'])
        picked = None
        for nid in ids:
            if pg.locator(f'.node[data-node="{nid}"]').count():
                picked = nid; break
        if not picked:
            log.append(('stuck', st)); break
        pg.eval_on_selector(f'.node[data-node="{picked}"]', 'e=>e.click()'); pg.wait_for_timeout(500)
        log.append((st, picked))
        # briefing or shop
        if pg.locator('#mbox [data-x="go"]').count() and picked != 'shop' and picked != 'rest':
            pg.click('#mbox [data-x="go"]'); pg.wait_for_timeout(1600)
            if pg.locator('[data-x="skip"]').count(): pg.click('[data-x="skip"]'); pg.wait_for_timeout(200)
    for l in log: print(l)
    print('final', state())
    print('clears', pg.evaluate("()=>SS.UI.save().clears"), 'errs', errs[:6])
    pg.screenshot(path='shots/campaign_end.png')
    b.close()
