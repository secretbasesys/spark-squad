import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = "file:///workspace/downloads/spark-squad.html"
OUT = "/workspace/work/spark-squad/shots"

def turns_until_end(pg, limit=14):
    for i in range(limit):
        if pg.locator('.rcard').count() or pg.locator('[data-x="retry"]').count() or pg.locator('.runcard').count():
            return i
        if not pg.locator('#btn-end').count():
            return i
        pg.evaluate("()=>{const b=document.getElementById('btn-end'); if(b) b.click();}"); pg.wait_for_timeout(250)
        if pg.locator('#mbox [data-x="ok"]').count():
            pg.evaluate('''()=>{const b=document.querySelector('#mbox [data-x="ok"]'); if(b) b.click();}'''); pg.wait_for_timeout(1500)

    return limit

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    pg.goto(URL, wait_until='load'); pg.wait_for_timeout(400)

    # ---- RUSH
    pg.click('#btn-rush'); pg.wait_for_timeout(350)
    pg.screenshot(path=f"{OUT}/r_roster.png")
    pg.click('#btn-launch'); pg.wait_for_timeout(600)
    pg.screenshot(path=f"{OUT}/r_brief.png")
    print("rush state", pg.evaluate("()=>({mode:SS.UI.run().mode, round:SS.UI.run().rushRound, modal:!document.querySelector('.modal').classList.contains('hidden')})"))
    pg.click('[data-x="go"]'); pg.wait_for_timeout(2200)
    pg.screenshot(path=f"{OUT}/r_battle.png")
    print("rush battle", pg.evaluate("()=>({rush:SS.UI.st().rush, enemies:SS.E.foes(SS.UI.st()).length, boss:SS.UI.st().mission.boss, turns:SS.UI.st().turns})"))
    if pg.locator('[data-x="skip"]').count(): pg.click('[data-x="skip"]'); pg.wait_for_timeout(300)
    n = turns_until_end(pg)
    pg.screenshot(path=f"{OUT}/r_after.png")
    print("rush after", n, pg.evaluate("()=>({round:SS.UI.run().rushRound, gp:SS.UI.run().gridPower, cards:document.querySelectorAll('.rcard').length})"), errs[:3])

    # ---- REST + SHOP purchase
    pg2 = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    errs2 = []
    pg2.on('pageerror', lambda e: errs2.append('PAGE:' + str(e)))
    pg2.goto(URL, wait_until='load'); pg2.wait_for_timeout(300)
    pg2.click('#btn-start'); pg2.wait_for_timeout(250); pg2.click('#btn-launch'); pg2.wait_for_timeout(400)
    pg2.evaluate("()=>{const r=SS.UI.run(); r.node=2; r.scrap=200; SS.UI.openMap();}"); pg2.wait_for_timeout(300)
    pg2.click('.node[data-node="shop"]'); pg2.wait_for_timeout(350)
    pg2.screenshot(path=f"{OUT}/r_shop.png")
    before = pg2.evaluate("()=>({scrap:SS.UI.run().scrap, relics:SS.UI.run().relics.length})")
    pg2.locator('.shopcard').first.click(); pg2.wait_for_timeout(400)
    after = pg2.evaluate("()=>({scrap:SS.UI.run().scrap, relics:SS.UI.run().relics.length, shopBuys:SS.UI.save().shopBuys})")
    print("shop buy", json.dumps(before), "->", json.dumps(after))
    pg2.screenshot(path=f"{OUT}/r_shop2.png")
    # buy repair
    pg2.locator('.shopcard.serv').first.click(); pg2.wait_for_timeout(300)
    print("repair buy", pg2.evaluate("()=>({scrap:SS.UI.run().scrap, gp:SS.UI.run().gridPower})"))
    pg2.click('[data-x="leave"]'); pg2.wait_for_timeout(400)
    print("after leave node", pg2.evaluate("()=>SS.UI.run().node"))
    # rest
    pg2.evaluate("()=>{const r=SS.UI.run(); r.node=2; SS.UI.openMap();}"); pg2.wait_for_timeout(250)
    pg2.click('.node[data-node="rest"]'); pg2.wait_for_timeout(350)
    pg2.screenshot(path=f"{OUT}/r_rest.png")
    print("rest cards", pg2.locator('.rcard').count())
    if pg2.locator('.rcard').count():
        pg2.locator('.rcard').first.click(); pg2.wait_for_timeout(400)
    print("after rest", pg2.evaluate("()=>({node:SS.UI.run().node, ups:Object.keys(SS.UI.run().upgrades).length, gp:SS.UI.run().gridPower})"))
    pg2.screenshot(path=f"{OUT}/r_map3.png")
    print("errs2", errs2[:4])
    b.close()
