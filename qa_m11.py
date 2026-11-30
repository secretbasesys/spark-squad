import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "file:///workspace/downloads/spark-squad.html"
OUT = "/workspace/work/spark-squad/shots"
os.makedirs(OUT, exist_ok=True)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    pg.goto(URL, wait_until='load')
    pg.wait_for_timeout(500)
    print("title ok", pg.evaluate("()=>!!SS && SS.data.VERSION"))
    pg.screenshot(path=f"{OUT}/m11_title.png")
    pg.click('#btn-start'); pg.wait_for_timeout(350)
    print("roster picks", pg.locator('.pick').count())
    pg.screenshot(path=f"{OUT}/m11_roster.png")
    pg.click('#btn-launch'); pg.wait_for_timeout(600)
    pg.screenshot(path=f"{OUT}/m11_map.png")
    info = pg.evaluate("""()=>{
      const r=SS.UI.run();
      return {node:r.node, sector:r.sector, scrap:r.scrap, stages:document.querySelectorAll('.stage').length,
              nodes:document.querySelectorAll('.node').length, cur:document.querySelectorAll('.node.cur').length,
              scroll:[document.documentElement.scrollWidth, innerWidth]};
    }""")
    print("map", json.dumps(info))
    # shop
    pg.evaluate("()=>{SS.UI.run().node=1;SS.UI.openMap()}"); pg.wait_for_timeout(400)
    pg.click(".node[data-node=\"shop\"]"); pg.wait_for_timeout(400)
    pg.screenshot(path=f"{OUT}/m11_shop.png")
    print("shop cards", pg.locator('.shopcard').count())
    pg.click('[data-x="leave"]'); pg.wait_for_timeout(400)
    print("after shop node", pg.evaluate("()=>SS.UI.run().node"))
    pg.screenshot(path=f"{OUT}/m11_map2.png")
    # elite battle
    pg.evaluate("()=>{SS.UI.run().node=1;SS.UI.openMap()}"); pg.wait_for_timeout(300)
    pg.click('.node[data-node="be"]'); pg.wait_for_timeout(400)
    pg.click('[data-x="go"]'); pg.wait_for_timeout(1800)
    pg.screenshot(path=f"{OUT}/m11_battle.png")
    st = pg.evaluate("()=>({elite:SS.UI.st().elite, enemies:SS.E.foes(SS.UI.st()).length, phase:SS.UI.st().phase})")
    print("battle", json.dumps(st))
    pg.click('[data-x="skip"]') if pg.locator('[data-x="skip"]').count() else None
    # end turns fast to finish
    for i in range(8):
        if pg.locator('#btn-end').count() == 0: break
        pg.click('#btn-end'); pg.wait_for_timeout(300)
        if pg.locator('.confirm-row [data-x="ok"]').count():
            pg.click('.confirm-row [data-x="ok"]'); pg.wait_for_timeout(1400)
        elif pg.locator('[data-x="ok"]').count():
            pg.locator('[data-x="ok"]').last.click(); pg.wait_for_timeout(600)
        if pg.locator('.rcard').count(): break
        if pg.locator('[data-x="retry"]').count(): break
    pg.screenshot(path=f"{OUT}/m11_reward.png")
    print("reward cards", pg.locator('.rcard').count(), "errs", errs[:6])
    b.close()
