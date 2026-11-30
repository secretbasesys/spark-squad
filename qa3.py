import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "file:///workspace/downloads/spark-squad.html"
TAG = sys.argv[2] if len(sys.argv) > 2 else "v"
OUT = "/workspace/work/spark-squad/shots"
os.makedirs(OUT, exist_ok=True)

SIZES = [(360, 640, 2), (390, 844, 2), (1280, 800, 1)]

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    for (w, h, dpr) in SIZES:
        page = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=dpr)
        errs = []
        page.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
        page.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
        page.goto(URL, wait_until='load')
        page.wait_for_timeout(600)
        page.screenshot(path=f"{OUT}/{TAG}_{w}_title.png")
        page.click('#btn-start'); page.wait_for_timeout(400)
        page.click('#btn-launch') if page.locator('#btn-launch').count() else None; page.wait_for_timeout(500)
        if page.locator('#mbox [data-x="ok"]').count():
            page.evaluate('''()=>{const b=document.querySelector('#mbox [data-x="ok"]'); if(b) b.click();}'''); page.wait_for_timeout(300)
        page.screenshot(path=f"{OUT}/{TAG}_{w}_map.png")
        page.click('#btn-enter'); page.wait_for_timeout(400)
        page.screenshot(path=f"{OUT}/{TAG}_{w}_brief.png")
        page.click('button[data-x="go"]'); page.wait_for_timeout(1900)
        page.screenshot(path=f"{OUT}/{TAG}_{w}_battle.png")
        if page.locator('button[data-x="skip"]').count():
            page.click('button[data-x="skip"]'); page.wait_for_timeout(300)
        # 선택 + 스킬 조준
        uid = page.evaluate("()=>SS.E.allies(SS.UI.st())[0].uid")
        page.locator(f'.scard[data-uid="{uid}"]').click() if w < 900 else page.locator(f'.pilot[data-uid="{uid}"]').click()
        page.wait_for_timeout(350)
        page.screenshot(path=f"{OUT}/{TAG}_{w}_select.png")
        # 이동 후 스킬 조준
        mm = page.evaluate(f"()=>{{const E=SS.E,s=SS.UI.st();const u=E.byUid(s,{uid});const m=E.moveMap(s,u);const out=[];for(const k in m.dist){{if(m.dist[k]===1){{const p=k.split(',');out.push([+p[0],+p[1]])}}}}return out}}")
        if mm:
            page.locator(f'.cell[data-x="{mm[0][0]}"][data-y="{mm[0][1]}"]').click()
            page.wait_for_timeout(500)
            page.screenshot(path=f"{OUT}/{TAG}_{w}_moved.png")
        dims = page.evaluate("()=>({sw:document.documentElement.scrollWidth, cw:document.documentElement.clientWidth, sh:document.documentElement.scrollHeight, ch:document.documentElement.clientHeight, board:document.querySelector('.boardWrap').getBoundingClientRect().toJSON()})")
        print(w, h, json.dumps(dims), "ERR", errs[:4])
        page.close()
    b.close()
