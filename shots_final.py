import os, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

OUT = "/workspace/work/spark-squad/shots"
os.makedirs(OUT, exist_ok=True)

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    # ---------- 390 ----------
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append('C:' + m.text) if m.type == 'error' else None)
    pg.goto('file:///workspace/downloads/spark-squad.html'); pg.wait_for_timeout(700)
    pg.screenshot(path=f"{OUT}/final_390_title.png")
    pg.click('#btn-start'); pg.wait_for_timeout(500)
    pg.screenshot(path=f"{OUT}/final_390_roster.png")
    pg.click('#btn-launch'); pg.wait_for_timeout(500)
    pg.screenshot(path=f"{OUT}/final_390_map.png")
    pg.click('#btn-enter'); pg.wait_for_timeout(500)
    pg.screenshot(path=f"{OUT}/final_390_brief.png")
    pg.click('button[data-x="go"]'); pg.wait_for_timeout(1500)
    if pg.locator('button[data-x="skip"]').count():
        pg.click('button[data-x="skip"]'); pg.wait_for_timeout(300)
    # 램을 슬래머 옆으로 옮겨 스킬 미리보기 연출
    pg.evaluate("""()=>{const E=SS.E,s=SS.UI.st();const ram=E.allies(s).find(u=>u.type==='ram');ram.x=4;ram.y=4;SS.R.sync();
      const ch=E.foes(s).find(u=>u.type==='slammer'); if(ch){ch.x=4;ch.y=3;} SS.R.sync(); SS.UI.selectUnit(ram.uid);}""")
    pg.wait_for_timeout(400)
    pg.screenshot(path=f"{OUT}/final_390_select.png")
    pg.locator('.sbtn[data-skill="slam"]').click(); pg.wait_for_timeout(300)
    tg = pg.evaluate("()=>{const E=SS.E,s=SS.UI.st();const u=E.allies(s).find(x=>x.type==='ram');return E.skillTargets(s,u,'slam')}")
    if tg:
        pg.locator(f'.cell[data-x="{tg[0]["x"]}"][data-y="{tg[0]["y"]}"]').click(); pg.wait_for_timeout(500)
    pg.screenshot(path=f"{OUT}/final_390_preview.png")
    pg.click('#btn-pgo'); pg.wait_for_timeout(900)
    pg.screenshot(path=f"{OUT}/final_390_after.png")
    # 턴 종료 연출
    pg.evaluate("()=>{const s=SS.UI.st(); s.units.forEach(u=>{if(u.side==='ally')u.acted=true}); SS.UI.endTurn();}")
    pg.wait_for_timeout(620)
    pg.screenshot(path=f"{OUT}/final_390_enemy.png")
    print("390 ERR", errs[:5])
    pg.close()

    # ---------- 360 ----------
    pg = b.new_page(viewport={'width': 360, 'height': 640}, device_scale_factor=2)
    pg.goto('file:///workspace/downloads/spark-squad.html'); pg.wait_for_timeout(600)
    pg.click('#btn-start'); pg.wait_for_timeout(400); pg.click('#btn-launch'); pg.wait_for_timeout(400)
    pg.click('#btn-enter'); pg.wait_for_timeout(400); pg.click('button[data-x="go"]'); pg.wait_for_timeout(1400)
    if pg.locator('button[data-x="skip"]').count(): pg.click('button[data-x="skip"]'); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{OUT}/final_360_battle.png")
    pg.close()

    # ---------- 1280 ----------
    pg = b.new_page(viewport={'width': 1280, 'height': 800}, device_scale_factor=1)
    pg.goto('file:///workspace/downloads/spark-squad.html'); pg.wait_for_timeout(600)
    pg.screenshot(path=f"{OUT}/final_1280_title.png")
    pg.click('#btn-start'); pg.wait_for_timeout(400); pg.click('#btn-launch'); pg.wait_for_timeout(400)
    pg.click('#btn-enter'); pg.wait_for_timeout(400); pg.click('button[data-x="go"]'); pg.wait_for_timeout(1500)
    if pg.locator('button[data-x="skip"]').count(): pg.click('button[data-x="skip"]'); pg.wait_for_timeout(300)
    pg.evaluate("""()=>{const E=SS.E,s=SS.UI.st();const ram=E.allies(s).find(u=>u.type==='ram');ram.x=4;ram.y=4;
      const ch=E.foes(s).find(u=>u.type==='slammer'); if(ch){ch.x=4;ch.y=3;} SS.R.sync(); SS.UI.selectUnit(ram.uid);}""")
    pg.wait_for_timeout(300)
    pg.locator('.sbtn[data-skill="slam"]').click(); pg.wait_for_timeout(250)
    tg = pg.evaluate("()=>{const E=SS.E,s=SS.UI.st();const u=E.allies(s).find(x=>x.type==='ram');return E.skillTargets(s,u,'slam')}")
    if tg:
        pg.locator(f'.cell[data-x="{tg[0]["x"]}"][data-y="{tg[0]["y"]}"]').click(); pg.wait_for_timeout(400)
    pg.screenshot(path=f"{OUT}/final_1280_preview.png")
    pg.close()
    b.close()
    print("done")
