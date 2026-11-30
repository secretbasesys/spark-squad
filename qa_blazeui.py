import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = "file:///workspace/downloads/spark-squad.html"
OUT = "/workspace/work/spark-squad/shots"
SIZES = [(360, 640, 2), (390, 844, 2), (1280, 800, 1)]

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    for (w, h, dpr) in SIZES:
        pg = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=dpr)
        errs = []
        pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
        pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
        pg.goto(URL, wait_until='load'); pg.wait_for_timeout(400)
        pg.screenshot(path=f"{OUT}/b_{w}_title.png")
        pg.click('#btn-start'); pg.wait_for_timeout(300)
        pg.locator('.pick[data-p="blaze"]').click(); pg.wait_for_timeout(200)
        pg.screenshot(path=f"{OUT}/b_{w}_roster.png")
        pg.click('#btn-launch'); pg.wait_for_timeout(500)
        pg.screenshot(path=f"{OUT}/b_{w}_map.png")
        pg.click('.node[data-node="a"]'); pg.wait_for_timeout(300)
        pg.click('[data-x="go"]'); pg.wait_for_timeout(1500)
        pg.locator('button[data-x="skip"]').click() if pg.locator('button[data-x="skip"]').count() else None
        pg.wait_for_timeout(300)
        # select blaze
        uid = pg.evaluate("()=>{const E=SS.E,s=SS.UI.st();const u=E.allies(s).filter(x=>x.type==='blaze')[0];return u.uid}")
        pg.evaluate(f"()=>{{const E=SS.E,s=SS.UI.st();const u=E.byUid(s,{uid}); u.charges.ignite=3; SS.UI.openMap; }}")
        if w < 900:
            pg.locator(f'.scard[data-uid="{uid}"]').click()
        else:
            pg.locator(f'.pilot[data-uid="{uid}"]').click()
        pg.wait_for_timeout(300)
        # arm ignite
        btn = pg.locator('.sbtn', has_text='점화').first
        if btn.count():
            btn.click(); pg.wait_for_timeout(300)
        tg = pg.evaluate(f"()=>{{const E=SS.E,s=SS.UI.st();const u=E.byUid(s,{uid});const t=E.skillTargets(s,u,'ignite');return t.length?t[0]:null}}")
        if tg:
            pg.locator(f'.cell[data-x="{tg["x"]}"][data-y="{tg["y"]}"]').click(); pg.wait_for_timeout(400)
            pg.locator('#btn-pgo').click(); pg.wait_for_timeout(700)
        pg.screenshot(path=f"{OUT}/b_{w}_fire.png")
        info = pg.evaluate("()=>({burns:SS.UI.st().burns.length, scroll:[document.documentElement.scrollWidth, innerWidth], eh:document.querySelector('.dock').getBoundingClientRect().bottom, ih:innerHeight})")
        print(w, json.dumps(info), "ERR", errs[:4])
        pg.close()
    b.close()
