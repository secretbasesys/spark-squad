import os, sys, json
os.environ['LD_LIBRARY_PATH'] = '/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.cache/sysroot/lib/x86_64-linux-gnu'
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "file:///workspace/downloads/spark-squad.html"

JS = r"""
() => {
  const E = SS.E, D = SS.data;
  const errs = [];
  const missions = D.MISSIONS.filter(m => /^s\d/.test(m.id)).map(m => m.id);
  const squads = [['ram','hook','swap'],['volt','pin','nova'],['hook','swap','pin'],['ram','volt','nova']];
  const relicPool = Object.keys(D.RELICS);
  let battles = 0, actions = 0;
  for (let bi = 0; bi < 24; bi++) {
    const mid = missions[bi % missions.length];
    const squad = squads[bi % squads.length];
    const relics = relicPool.filter((_, i) => (bi * 7 + i * 3) % 5 === 0).slice(0, 6);
    const run = { seed: 1000 + bi * 137, ascension: bi % 6, gridPower: 10, maxGridPower: 12,
      relics: relics.slice(), upgrades: { slam: bi % 3, chain: bi % 2 }, squad: squad.slice() };
    let st;
    try { st = E.newBattle(run, mid); } catch (e) { errs.push('new:' + mid + ':' + e); continue; }
    battles++;
    let guard = 0;
    while (st.phase === 'player' && guard++ < 90) {
      const rnd = E.mulberry32(st.rng + guard * 31);
      const allies = E.allies(st).filter(u => !u.acted);
      let did = false;
      for (const u of allies) {
        const r = rnd();
        if (r < 0.45) {
          const mm = E.moveMap(st, u);
          const keys = Object.keys(mm.dist).filter(k => mm.dist[k] > 0);
          if (keys.length) {
            const k = keys[Math.floor(rnd() * keys.length) % keys.length].split(',');
            try { const res = E.applyAction(st, { kind: 'move', uid: u.uid, x: +k[0], y: +k[1] }); if (res.ok) { actions++; did = true; } } catch (e) { errs.push('move:' + e); }
          }
        } else if (r < 0.8) {
          const sids = D.PILOTS[u.type].skills.filter(sid => (u.charges[sid] || 0) > 0);
          if (sids.length) {
            const sid = sids[Math.floor(rnd() * sids.length) % sids.length];
            const tg = E.skillTargets(st, u, sid);
            if (tg.length) {
              const t = tg[Math.floor(rnd() * tg.length) % tg.length];
              try { const res = E.applyAction(st, { kind: 'skill', skill: sid, uid: u.uid, x: t.x, y: t.y }); if (res.ok) { actions++; did = true; } } catch (e) { errs.push('skill:' + sid + ':' + e); }
            }
          }
        } else {
          const dirs = E.DIR;
          for (const d of dirs) {
            const t = E.unitAt(st, u.x + d.x, u.y + d.y);
            if (t && t.side === 'enemy') {
              try { const res = E.applyAction(st, { kind: 'skill', skill: 'strike', uid: u.uid, x: t.x, y: t.y }); if (res.ok) { actions++; did = true; } } catch (e) { errs.push('strike:' + e); }
              break;
            }
          }
        }
        if (rnd() < 0.08) { try { E.undo(st); } catch (e) { errs.push('undo:' + e); } }
        if (st.phase !== 'player') break;
      }
      if (!did) {
        for (const u of E.allies(st)) { if (!u.acted) { try { E.applyAction(st, { kind: 'wait', uid: u.uid }); } catch (e) { errs.push('wait:' + e); } } }
      }
      try { E.enemyPhase(st); } catch (e) { errs.push('enemy:' + mid + ':' + e); break; }
      // 불변식 검사
      const occ = {};
      let bad = null;
      st.units.forEach(u => {
        if (!u.alive) return;
        if (!isFinite(u.hp) || u.hp < 0 || u.hp > u.maxHp + 20) bad = 'hp:' + u.type + ':' + u.hp;
        const k = u.x + ',' + u.y;
        if (occ[k]) bad = 'overlap:' + k + ':' + occ[k] + '+' + u.type;
        occ[k] = u.type;
        if (u.x < 0 || u.y < 0 || u.x > 5 || u.y > 5) bad = 'oob:' + u.type + ':' + u.x + ',' + u.y;
      });
      if (!isFinite(st.gridPower) || st.gridPower < 0) bad = 'power:' + st.gridPower;
      if (bad) { errs.push('inv:' + mid + ':' + bad); break; }
      if (st.phase === 'lose') break;
    }
  }
  return { battles: battles, actions: actions, errs: errs.slice(0, 20) };
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(executable_path='/workspace/.cache/chrome/chrome-linux64/chrome', args=['--no-sandbox', '--mute-audio'])
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    perr = []
    pg.on('pageerror', lambda e: perr.append(str(e)))
    pg.goto(URL, wait_until='load')
    pg.wait_for_timeout(500)
    res = pg.evaluate(JS)
    print(json.dumps(res, ensure_ascii=False))
    print("PAGEERR", perr[:5])
    b.close()
