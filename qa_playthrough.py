import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "file:///workspace/downloads/spark-squad.html"
OUT = "/workspace/work/spark-squad/shots"

BEST = """(uid)=>{const E=SS.E,s=SS.UI.st();const u=E.byUid(s,uid);if(!u||u.acted)return null;
  const D=SS.data;
  let best=null;
  const score=(act)=>{const pv=E.preview(s,act);if(!pv.res.ok)return null;
    let dmg=0,kills=0;
    s.units.filter(b=>b.side==='enemy'&&b.alive).forEach(b=>{const a=pv.after.units.filter(q=>q.uid===b.uid)[0];if(!a||a.hp<b.hp){dmg+=b.hp-(a?a.hp:0);if(!a||a.hp<=0)kills++;}});
    const core=Math.max(0,s.gridPower-pv.after.gridPower);
    return {act,dmg,kills,score:dmg*3+kills*10-core*3};
  };
  D.PILOTS[u.type].skills.forEach(sid=>{if((u.charges[sid]||0)<=0)return;
    E.skillTargets(s,u,sid).forEach(t=>{const c=score({kind:'skill',skill:sid,uid,x:t.x,y:t.y});if(c&&(!best||c.score>best.score))best=c;});});
  for(let i=0;i<4;i++){const t=E.unitAt(s,u.x+E.DIR[i].x,u.y+E.DIR[i].y);if(t&&t.side==='enemy'){const c=score({kind:'skill',skill:'strike',uid,x:t.x,y:t.y});if(c&&(!best||c.score>best.score))best=c;}}
  return best;}"""

MOVE = """(uid)=>{const E=SS.E,s=SS.UI.st();const u=E.byUid(s,uid);if(!u||u.acted)return null;
  const mm=E.moveMap(s,u);let best=null,bd=999;
  for(const k in mm.dist){if(!mm.dist[k])continue;const p=k.split(',').map(Number);
    let d=999;E.foes(s).forEach(f=>{d=Math.min(d,Math.abs(f.x-p[0])+Math.abs(f.y-p[1]));});
    const dc=Math.abs(s.core.x-p[0])+Math.abs(s.core.y-p[1]);d=Math.min(d,dc*0.9);
    if(d<bd){bd=d;best={x:p[0],y:p[1]};}}
  return best;}"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    for (w, h, dpr) in [(360, 640, 2), (390, 844, 2), (1280, 800, 1)]:
        pg = b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=dpr)
        errs = []
        pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
        pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
        pg.goto(URL, wait_until='load'); pg.wait_for_timeout(300)
        pg.evaluate("()=>{localStorage.clear();localStorage.setItem('sparkSquad.save.v1', JSON.stringify({sound:false,bgm:false,haptics:false,reduceMotion:true,tutorialDone:true,ach:{},seenEnemies:{},seenRelics:{},bestSector:0,clears:0,runs:0,dailyBest:0,endlessBest:0,dailyDate:''}))}")
        pg.reload(wait_until='load'); pg.wait_for_timeout(400)
        pg.click('#btn-start'); pg.wait_for_timeout(300); pg.click('#btn-launch'); pg.wait_for_timeout(350)
        pg.click('#btn-enter'); pg.wait_for_timeout(300); pg.click('button[data-x="go"]'); pg.wait_for_timeout(900)
        turns = 0; undos = 0
        while turns < 6:
            for _ in range(6):
                uids = pg.evaluate("()=>SS.E.allies(SS.UI.st()).filter(u=>!u.acted).map(u=>u.uid)")
                if not uids:
                    break
                uid = uids[0]
                # 유닛 선택 (모바일: 분대 카드, 데스크톱: 파일럿 카드)
                sel = f'.scard[data-uid="{uid}"]' if w < 900 else f'.pilot[data-uid="{uid}"]'
                if pg.locator(sel).count():
                    pg.locator(sel).first.click(); pg.wait_for_timeout(150)
                act = pg.evaluate(BEST, uid)
                if act:
                    sid = act['act']['skill']
                    btn = pg.locator(f'#actPanel .sbtn[data-skill="{sid}"]')
                    if btn.count():
                        btn.first.click(); pg.wait_for_timeout(150)
                    tx, ty = act['act']['x'], act['act']['y']
                    pg.locator(f'.cell[data-x="{tx}"][data-y="{ty}"]').click(); pg.wait_for_timeout(200)
                    if pg.locator('#btn-pgo').count():
                        pg.click('#btn-pgo'); pg.wait_for_timeout(320)
                    else:
                        break
                else:
                    mv = pg.evaluate(MOVE, uid)
                    if mv:
                        pg.locator(f'.cell[data-x="{mv["x"]}"][data-y="{mv["y"]}"]').click(); pg.wait_for_timeout(300)
                    else:
                        # 대기
                        if pg.locator('#actPanel .sbtn[data-skill="wait"]').count():
                            pg.click('#actPanel .sbtn[data-skill="wait"]'); pg.wait_for_timeout(250)
                        else:
                            break
            # 되돌리기 한 번 검증 (첫 턴)
            if turns == 0 and undos == 0:
                if not pg.evaluate("()=>document.getElementById('btn-undo').disabled"):
                    pg.click('#btn-undo'); pg.wait_for_timeout(300); undos = 1
            if pg.locator('#btn-end').count():
                pg.click('#btn-end'); pg.wait_for_timeout(200)
                if pg.locator('button[data-x="ok"]').count():
                    pg.click('button[data-x="ok"]')
                pg.wait_for_timeout(1400)
            turns += 1
            st = pg.evaluate("()=>{const s=SS.UI.st();return s?{phase:s.phase,turn:s.turn}:null;}")
            if not st or st['phase'] != 'player':
                break
        res = pg.evaluate("()=>{const s=SS.UI.st();return s?{phase:s.phase,turn:s.turn,power:s.gridPower,kills:s.stats.kills}:null;}")
        modal = pg.evaluate("()=>!document.getElementById('modal').classList.contains('hidden')")
        title = pg.evaluate("()=>{const t=document.querySelector('.mtitle');return t?t.textContent:'';}")
        pg.screenshot(path=f"{OUT}/play_{w}.png")
        print(w, h, 'undoUsed', undos, json.dumps(res, ensure_ascii=False), 'modal', modal, title, 'ERR', errs[:3])
        pg.close()
    b.close()
