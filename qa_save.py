import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "file:///workspace/downloads/spark-squad.html"
TAG = sys.argv[2] if len(sys.argv) > 2 else "save"
OUT = "/workspace/work/spark-squad/shots"
os.makedirs(OUT, exist_ok=True)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome',
                          args=['--no-sandbox', '--mute-audio'])
    for (w, h, dpr) in [(360, 640, 2), (390, 844, 2), (1280, 800, 1)]:
        page = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=dpr)
        errs = []
        page.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
        page.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
        page.goto(URL, wait_until='load')
        page.wait_for_timeout(400)
        page.evaluate("()=>localStorage.clear()")
        page.reload(wait_until='load'); page.wait_for_timeout(400)
        print(w, 'title continue visible:', page.is_visible('#btn-continue'))
        page.screenshot(path=f"{OUT}/{TAG}_{w}_0title.png")
        page.click('#btn-start'); page.wait_for_timeout(350)
        page.click('#btn-launch'); page.wait_for_timeout(350)
        page.click('#btn-enter'); page.wait_for_timeout(350)
        page.click('button[data-x="go"]'); page.wait_for_timeout(1600)
        if page.locator('button[data-x="skip"]').count():
            page.click('button[data-x="skip"]'); page.wait_for_timeout(300)
        # 이동 1회
        uid = page.evaluate("()=>SS.E.allies(SS.UI.st())[0].uid")
        mm = page.evaluate(f"()=>{{const E=SS.E,s=SS.UI.st();const u=E.byUid(s,{uid});const m=E.moveMap(s,u);for(const k in m.dist){{if(m.dist[k]===1){{const p=k.split(',');return [+p[0],+p[1]]}}}}return null}}")
        if mm:
            page.locator(f'.cell[data-x="{mm[0]}"][data-y="{mm[1]}"]').click()
            page.wait_for_timeout(500)
        # 턴 종료 → 적 턴
        page.click('#btn-end'); page.wait_for_timeout(300)
        if page.locator('button[data-x="ok"]').count():
            page.click('button[data-x="ok"]')
        page.wait_for_timeout(1800)
        before = page.evaluate("()=>{const s=SS.UI.st();return {turn:s.turn,power:s.gridPower,units:s.units.filter(u=>u.alive).length,map:s.map.join('|')}}")
        print(w, 'battle before reload:', json.dumps(before, ensure_ascii=False))
        # 새로고침 후 이어하기
        page.reload(wait_until='load'); page.wait_for_timeout(500)
        vis = page.is_visible('#btn-continue')
        label = page.inner_text('#btn-continue') if vis else ''
        page.screenshot(path=f"{OUT}/{TAG}_{w}_1continue.png")
        if not vis:
            print(w, 'FAIL no continue button', 'ERR', errs[:4]); page.close(); continue
        page.click('#btn-continue'); page.wait_for_timeout(900)
        after = page.evaluate("()=>{const s=SS.UI.st();return s?{turn:s.turn,power:s.gridPower,units:s.units.filter(u=>u.alive).length,map:s.map.join('|'),phase:s.phase}:null}")
        ok = after and after['turn'] == before['turn'] and after['power'] == before['power'] and after['map'] == before['map']
        dims = page.evaluate("()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,sh:document.documentElement.scrollHeight,ch:document.documentElement.clientHeight})")
        page.screenshot(path=f"{OUT}/{TAG}_{w}_2resumed.png")
        print(w, 'label:', label.replace('\n', ' / '), '| after:', json.dumps(after, ensure_ascii=False), '| MATCH', ok, '| overflowX', dims['sw'] - dims['cw'], 'ERR', errs[:4])
        # 지도 이어하기 (st=null)
        page.evaluate("()=>{const k='sparkSquad.run.v1';const s=JSON.parse(localStorage.getItem(k));s.st=null;localStorage.setItem(k,JSON.stringify(s))}")
        page.reload(wait_until='load'); page.wait_for_timeout(400)
        page.click('#btn-continue'); page.wait_for_timeout(600)
        onmap = page.is_visible('#scr-map') and page.evaluate("()=>document.querySelector('#scr-map').classList.contains('active')")
        print(w, 'map resume active:', onmap, 'label:', page.inner_text('#btn-continue').replace('\n', ' / ') if page.is_visible('#btn-continue') else '-')
        page.screenshot(path=f"{OUT}/{TAG}_{w}_3mapresume.png")
        # 새 작전 확인 모달
        page.click('#scr-map') if False else None
        print(w, 'ERR total', errs[:6])
        page.close()
    b.close()
