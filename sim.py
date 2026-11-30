import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

JS = r"""
const SIM_ASC = 0;
() => {
  const E = SS.E, D = SS.data;
  function clone(o){ return JSON.parse(JSON.stringify(o)); }
  function enemyLoss(before, after){
    let dmg=0, kills=0;
    before.units.filter(u=>u.side==='enemy'&&u.alive).forEach(b=>{
      const a=after.units.filter(q=>q.uid===b.uid)[0];
      if(!a || a.hp<b.hp){ dmg += b.hp - (a?a.hp:0); if(!a||a.hp<=0) kills++; }
    });
    return {dmg,kills};
  }
  function bestAction(st,u){
    const cands=[];
    D.PILOTS[u.type].skills.forEach(sid=>{
      if((u.charges[sid]||0)<=0) return;
      E.skillTargets(st,u,sid).forEach(t=>{
        const act={kind:'skill',skill:sid,uid:u.uid,x:t.x,y:t.y};
        const pv=E.preview(st,act);
        if(!pv.res.ok) return;
        const L=enemyLoss(st,pv.after);
        const selfLoss=pv.after.units.filter(a=>a.side==='ally'&&a.alive).length < st.units.filter(a=>a.side==='ally'&&a.alive).length;
        const coreLoss=st.gridPower-pv.after.gridPower;
        cands.push({act,score:L.dmg*3+L.kills*10+ (L.dmg?3:0) - coreLoss*4 - (selfLoss?20:0)});
      });
    });
    // 기본 타격
    for(let i=0;i<4;i++){
      const t=E.unitAt(st,u.x+E.DIR[i].x,u.y+E.DIR[i].y);
      if(t&&t.side==='enemy'){
        const act={kind:'skill',skill:'strike',uid:u.uid,x:t.x,y:t.y};
        const pv=E.preview(st,act);
        const L=enemyLoss(st,pv.after);
        cands.push({act,score:L.dmg*3+L.kills*10+1});
      }
    }
    cands.sort((a,b)=>b.score-a.score);
    return cands[0] && cands[0].score>0 ? cands[0].act : null;
  }
  function moveToward(st,u){
    const mm=E.moveMap(st,u);
    const foes=E.foes(st);
    if(!foes.length) return null;
    let best=null,bd=999;
    for(const k in mm.dist){
      if(mm.dist[k]===0) continue;
      const p=k.split(',').map(Number);
      let d=999;
      foes.forEach(f=>{ d=Math.min(d, Math.abs(f.x-p[0])+Math.abs(f.y-p[1])); });
      // 코어 앞을 지키는 것도 고려
      const dc=Math.abs(st.core.x-p[0])+Math.abs(st.core.y-p[1]);
      d = Math.min(d, dc*0.9);
      if(d<bd){bd=d;best={x:p[0],y:p[1]};}
    }
    return best;
  }
  function playBattle(missionId, seed, opts){
    opts=opts||{};
    const asc=opts.asc||0;
    const run={seed:seed||1234, ascension:asc, gridPower:(opts.power||10)-(asc>=2?2:0), maxGridPower:12-(asc>=2?2:0), relics:opts.relics||[], upgrades:{}, squad:['ram','hook','swap','nova']};
    let st=E.newBattle(run, missionId);
    let guard=0, ap=0;
    while(st.phase==='player' && guard++<60){
      let moves;
      do{
        moves=false;
        for(const u of E.allies(st)){
          if(u.acted) continue;
          const act=bestAction(st,u);
          if(act){ const r=E.applyAction(st,act); if(r.ok){ ap++; moves=true; } }
        }
      } while(moves && guard++<200);
      // 이동
      for(const u of E.allies(st)){
        if(u.acted) continue;
        const t=moveToward(st,u);
        if(t) E.applyAction(st,{kind:'move',uid:u.uid,x:t.x,y:t.y});
      }
      // 이동 후 공격 재시도
      for(const u of E.allies(st)){
        if(u.acted) continue;
        const act=bestAction(st,u);
        if(act){ const r=E.applyAction(st,act); if(r.ok) ap++; }
      }
      E.enemyPhase(st);
      if(guard>400) break;
    }
    return {mission:missionId, phase:st.phase, turn:st.turn, turns:st.turns, power:st.gridPower,
      kills:st.stats.kills, losses:st.stats.losses, collisions:st.stats.collisions,
      hazard:st.stats.hazardKills, block:st.stats.blockSpawn, obj:st.objectiveDone, actions:ap};
  }
  const ASC = (typeof SIM_ASC!=='undefined')?SIM_ASC:0;
  const out=[];
  const missions=D.MISSIONS.filter(m=>!m.id.startsWith('daily'));
  for(const m of missions){
    for(const seed of [11,77,2024]){
      try{ out.push(playBattle(m.id, seed, {asc:ASC})); }catch(e){ out.push({mission:m.id, error:String(e&&e.stack||e)}); }
    }
  }
  return out;
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    page = b.new_page(viewport={'width': 390, 'height': 844})
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.goto(sys.argv[1] if len(sys.argv) > 1 else 'file:///workspace/downloads/spark-squad.html')
    page.wait_for_timeout(500)
    asc = int(sys.argv[2]) if len(sys.argv) > 2 else 0
    res = page.evaluate(JS.replace('const SIM_ASC = 0;', 'const SIM_ASC = %d;' % asc))
    for r in res:
        print(json.dumps(r, ensure_ascii=False))
    print("ERRORS", errs[:5])
    b.close()
