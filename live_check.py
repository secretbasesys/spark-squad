import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "https://secretbasesys.github.io/spark-squad/"
OUT = "/workspace/work/spark-squad/shots"
TAG = sys.argv[2] if len(sys.argv) > 2 else "live"

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    resp = pg.goto(URL, wait_until='load')
    pg.wait_for_timeout(900)
    pg.screenshot(path=f"{OUT}/{TAG}_live_title.png")
    pg.click('#btn-start'); pg.wait_for_timeout(500)
    if pg.locator('#btn-launch').count(): pg.click('#btn-launch'); pg.wait_for_timeout(400)
    pg.click('#btn-enter'); pg.wait_for_timeout(400)
    pg.click('button[data-x="go"]'); pg.wait_for_timeout(1800)
    if pg.locator('button[data-x="skip"]').count(): pg.click('button[data-x="skip"]'); pg.wait_for_timeout(400)
    pg.screenshot(path=f"{OUT}/{TAG}_live_battle.png")
    info = pg.evaluate("""()=>{
      const s=SS.UI.st();
      return {status: document.readyState, imgs: [...document.images].filter(i=>!i.complete||i.naturalWidth===0).length,
              totalImgs: document.images.length, phase:s.phase, units:s.units.length,
              board: document.querySelector('.boardWrap').getBoundingClientRect().width,
              scroll:[document.documentElement.scrollWidth, innerWidth]};
    }""")
    info['http'] = resp.status if resp else None
    info['errs'] = errs[:6]
    print(json.dumps(info, ensure_ascii=False))
    b.close()
