import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = "file:///workspace/downloads/spark-squad.html"
OUT = "/workspace/work/spark-squad/shots"

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    errs = []
    pg.on('pageerror', lambda e: errs.append('PAGE:' + str(e)))
    pg.on('console', lambda m: errs.append('CONS:' + m.text) if m.type == 'error' else None)
    pg.goto(URL, wait_until='load'); pg.wait_for_timeout(400)

    # 1) blaze skill test in a controlled battle
    out = pg.evaluate("""()=>{
      const E=SS.E, D=SS.data, UI=SS.UI;
      const run={seed:12345, gridPower:10, maxGridPower:12, ascension:0, relics:['embercore','sparkplug','cinder'], upgrades:{}, squad:['blaze','ram','hook'], stats:{}};
      const st=E.newBattle(run,'s1a');
      UI._test = {st, run};
      const u=E.allies(st).filter(u=>u.type==='blaze')[0];
      const res={};
      // ignite: find empty line target
      const tg=E.skillTargets(st,u,'ignite');
      res.igniteTargets=tg.length;
      if(tg.length){
        const a={kind:'skill',skill:'ignite',uid:u.uid,x:tg[0].x,y:tg[0].y};
        const pv=E.preview(st,a); res.previewOk=pv.res.ok;
        const r=E.applyAction(st,a);
        res.applied=r.ok; res.burns=st.burns.length; res.tile=st.map[tg[0].y][tg[0].x];
        res.burnTurns=st.burns[0]?st.burns[0].left:0;
      }
      return res;
    }""")
    print("ignite", json.dumps(out))

    out = pg.evaluate("""()=>{
      const E=SS.E, D=SS.data, UI=SS.UI;
      const {st,run}=UI._test;
      const u=E.allies(st).filter(u=>u.type==='blaze')[0];
      // enemy adjacent for firepush: move an enemy next to blaze
      const e=E.foes(st)[0];
      const spots=[]; for(const d of E.DIR){const nx=u.x+d.x, ny=u.y+d.y; if(E.inB(nx,ny)&&!E.unitAt(st,nx,ny)&&!E.isCoreAt(st,nx,ny)&&D.TILES[E.tileAt(st,nx,ny)].pass) spots.push({x:nx,y:ny});}
      if(spots.length){ e.x=spots[0].x; e.y=spots[0].y; }
      E.chooseTelegraph(st,e);
      u.charges.flamepush=2; u.acted=false;
      const tg=E.skillTargets(st,u,'flamepush');
      const res={targets:tg.length, enemyHp:e.hp};
      if(tg.length){
        const r=E.applyAction(st,{kind:'skill',skill:'flamepush',uid:u.uid,x:tg[0].x,y:tg[0].y});
        res.ok=r.ok; res.enemy={x:e.x,y:e.y,hp:e.hp}; res.burns=st.burns.length;
        res.tileUnder=st.map[e.y][e.x];
      }
      return res;
    }""")
    print("firepush", json.dumps(out))

    out = pg.evaluate("""()=>{
      const E=SS.E, UI=SS.UI;
      const {st,run}=UI._test;
      // place an enemy on a burning tile and tick
      st.turn=1; st.phase='player';
      const b=st.burns[0];
      let e=E.foes(st)[0];
      if(b){ e.x=b.x; e.y=b.y; st.burns.forEach(x=>{}); }
      const hp0=e.hp;
      const ev=E.enemyPhase(st);
      const burns=ev.filter(x=>x.type==='burn');
      return {hp0, hp1:e.hp, burnEvents:burns.length, fireKills:st.stats.fireKills||0, left:st.burns.map(x=>x.left)};
    }""")
    print("burn tick", json.dumps(out))
    print("errs", errs[:5])
    b.close()
