/* ============================================================
   스파크 스쿼드 — 엔진 (순수 로직)
   ============================================================ */
(function () {
  var D = SS.data;
  var DIR = D.DIR;
  var W = 6, H = 6;

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function inB(x, y) { return x >= 0 && y >= 0 && x < W && y < H; }
  function tileAt(st, x, y) { return inB(x, y) ? st.map[y][x] : '#'; }
  function setTile(st, x, y, c) { if (inB(x, y)) st.map[y] = st.map[y].substring(0, x) + c + st.map[y].substring(x + 1); }
  function unitAt(st, x, y) {
    for (var i = 0; i < st.units.length; i++) {
      var u = st.units[i];
      if (u.alive && u.x === x && u.y === y) return u;
    }
    return null;
  }
  function byUid(st, uid) {
    for (var i = 0; i < st.units.length; i++) if (st.units[i].uid === uid && st.units[i].alive) return st.units[i];
    return null;
  }
  function allies(st) { return st.units.filter(function (u) { return u.alive && u.side === 'ally'; }); }
  function foes(st) { return st.units.filter(function (u) { return u.alive && u.side === 'enemy'; }); }
  function coreUnit(st) { return { x: st.core.x, y: st.core.y, isCore: true }; }
  function isCoreAt(st, x, y) { return st.core.x === x && st.core.y === y; }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function hasRelic(st, id) { return st.relics.indexOf(id) >= 0; }
  function hasSet(st, id) {
    var def = D.RELIC_SETS && D.RELIC_SETS[id];
    if (!def) return false;
    var n = 0;
    for (var i = 0; i < def.ids.length; i++) if (st.relics.indexOf(def.ids[i]) >= 0) n++;
    return n >= def.need;
  }
  function setCount(st, id) {
    var def = D.RELIC_SETS && D.RELIC_SETS[id];
    if (!def) return 0;
    var n = 0;
    for (var i = 0; i < def.ids.length; i++) if (st.relics.indexOf(def.ids[i]) >= 0) n++;
    return n;
  }
  function defOf(u) {
    if (u.side === 'ally') return D.PILOTS[u.type];
    if (u.side === 'neutral') return D.PROPS[u.type] || D.PROPS.barrel;
    return D.ENEMIES[u.type];
  }
  function skillOf(u, id) {
    var s = D.SKILLS[id];
    var lv = (u.skillLv && u.skillLv[id]) || 0;
    var base = s.lv[Math.min(lv, s.lv.length - 1)];
    var o = {};
    for (var k in s) o[k] = s[k];
    for (var k2 in base) o[k2] = base[k2];
    o.level = lv;
    // 파일럿 특성
    if (u.type === 'hook' && id === 'hook') { o.range += 1; if (o.pull) o.pull += 1; }
    if (u.type === 'nova' && id === 'leap') { o.range += 1; }
    if (u.type === 'volt' && id === 'chain') { o.links = (o.links || 2) + 1; }
    return o;
  }

  /* ---------------- 돌발 변형 ---------------- */
  var VARIANTS = {
    reinforce: { id: 'reinforce', name: '증원', desc: '적 1기가 추가로 배치됩니다.' },
    terrain: { id: 'terrain', name: '지형 변동', desc: '지형 2칸이 위험 지대로 바뀝니다.' },
    barrels: { id: 'barrels', name: '폭발물', desc: '폭발 배럴 2개가 추가됩니다.' }
  };

  function eliteAffix(seed, missionId) {
    var h = 0;
    for (var i = 0; i < missionId.length; i++) h = (h * 31 + missionId.charCodeAt(i)) | 0;
    var r = mulberry32((seed * 13 + h) | 0)();
    return D.ELITE[Math.floor(r * D.ELITE.length) % D.ELITE.length];
  }

  function variantOf(seed, missionId, isBoss) {
    if (isBoss || missionId === 's1a') return null;
    var h = 0, i;
    for (i = 0; i < missionId.length; i++) h = (h * 31 + missionId.charCodeAt(i)) | 0;
    var r = mulberry32((seed + h) | 0)();
    if (r < 0.32) return VARIANTS.reinforce;
    if (r < 0.58) return VARIANTS.terrain;
    if (r < 0.76) return VARIANTS.barrels;
    return null;
  }

  function applyVariant(st, v) {
    if (!v) return;
    var rnd = mulberry32(st.rng + 991);
    var free = [];
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      if (!D.TILES[tileAt(st, x, y)].pass) continue;
      if (unitAt(st, x, y) || isCoreAt(st, x, y)) continue;
      free.push({ x: x, y: y });
    }
    free.sort(function () { return rnd() - 0.5; });
    if (v.id === 'reinforce' && free.length) {
      var p = free[0];
      var pool = st.sector === 0 ? ['needler', 'charger', 'slammer', 'buster', 'swarmer']
        : st.sector === 1 ? ['welder', 'beam', 'slammer', 'buster', 'charger', 'sniper', 'turret']
          : ['reaver', 'drone', 'shield', 'buster', 'leech', 'swarmer'];
      var typ = pool[Math.floor(rnd() * pool.length) % pool.length];
      var ne = spawnEnemy(st, typ, p.x, p.y);
      chooseTelegraph(st, ne);
      st.modNote = '증원 — ' + D.ENEMIES[typ].name;
    } else if (v.id === 'terrain') {
      var hz = st.sector === 0 ? '~' : st.sector === 1 ? '^' : '_';
      free.slice(0, 2).forEach(function (q) { setTile(st, q.x, q.y, hz); });
      st.modNote = '지형 변동 — ' + (st.sector === 0 ? '냉각수' : st.sector === 1 ? '용암' : '균열');
    } else if (v.id === 'barrels') {
      free.slice(0, 2).forEach(function (q) { spawnBarrel(st, q.x, q.y); });
      st.modNote = '폭발물 — 배럴 2개';
    }
    st.variant = v.id;
  }

  /* ---------------- 상태 생성 ---------------- */
  function layoutOf(seed, m) {
    if (!m.alts || !m.alts.length) return 0;
    var h = 0;
    for (var i = 0; i < m.id.length; i++) h = (h * 31 + m.id.charCodeAt(i)) | 0;
    var r = mulberry32((seed * 7 + h) | 0)();
    return r > 0.5 ? 1 : 0;
  }

  function newBattle(run, missionId, opts) {
    opts = opts || {};
    var m = D.MISSIONS.filter(function (x) { return x.id === missionId; })[0];
    if (!m) m = D.MISSIONS[0];
    var li = layoutOf(run.seed, m);
    var lay = li > 0 && m.alts && m.alts[li - 1] ? m.alts[li - 1] : m;
    var st = {
      v: 1,
      missionId: m.id,
      mission: m,
      layout: li,
      sector: m.sector,
      map: lay.map.map(function (r) { return r.replace(/C/g, lay.floor || '.'); }),
      core: { x: m.core[0], y: m.core[1] },
      units: [],
      telegraphs: [],
      spawns: [],
      warns: [],
      gridPower: run.gridPower,
      maxGridPower: run.maxGridPower,
      turn: 1,
      turns: m.turns,
      phase: 'player',
      relics: run.relics.slice(),
      burns: [],
      elite: !!opts.elite,
      rush: opts.rush || 0,
      rng: run.seed + m.id.charCodeAt(1) * 977 + (opts.wave || 0) * 31,
      uid: 1,
      undo: [],
      log: [],
      stats: { collisions: 0, turnCollisions: 0, hazardKills: 0, blockSpawn: 0, coreDamage: 0, losses: 0, kills: 0, undone: 0, checks: 0 },
      wave: opts.wave || null,
      objectiveDone: false,
      objective: m.objective,
      ended: null,
      banner: null
    };
    st.ascension = run.ascension || 0;
    st.ascDmg = st.ascension >= 3 ? 1 : 0;
    // 지형 소환 균열 -> 스폰 예약, 배럴 -> 설치물
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      if (st.map[y][x] === '*') st.spawns.push({ x: x, y: y, timer: 3, kind: 'mite' });
      if (st.map[y][x] === 'B') setTile(st, x, y, '.');
    }
    // 분대 배치: 임무 지정 좌표 우선, 없으면 코어 주변 빈 칸
    var pos = {}, used = {};
    (lay.squad || m.squad).forEach(function (p) {
      if (run.squad.indexOf(p[0]) >= 0) { pos[p[0]] = { x: p[1], y: p[2] }; used[p[1] + ',' + p[2]] = 1; }
    });
    run.squad.forEach(function (pid) {
      if (pos[pid]) return;
      var cand = [];
      for (var yy = 0; yy < H; yy++) for (var xx = 0; xx < W; xx++) {
        if (used[xx + ',' + yy]) continue;
        if (xx === st.core.x && yy === st.core.y) continue;
        var tt = D.TILES[st.map[yy][xx]];
        if (!tt || !tt.pass) continue;
        var dd = Math.abs(xx - st.core.x) + Math.abs(yy - st.core.y);
        if (dd > 3) continue;
        cand.push({ x: xx, y: yy, d: dd });
      }
      cand.sort(function (a, b) { return a.d - b.d; });
      if (cand.length) { pos[pid] = { x: cand[0].x, y: cand[0].y }; used[cand[0].x + ',' + cand[0].y] = 1; }
    });
    run.squad.forEach(function (pid) {
      var p = pos[pid];
      if (!p) return;
      var pd = D.PILOTS[pid];
      st.units.push({
        uid: st.uid++, side: 'ally', type: pid, x: p.x, y: p.y, hp: pd.hp, maxHp: pd.hp,
        move: pd.move, flyer: !!pd.flyer, acted: false, moved: false, charges: {}, skillLv: run.upgrades,
        alive: true, kills: 0
      });
    });
    // 유물: 체력/충전 보정
    var setPower = hasSet(st, 'power'), setRepair = hasSet(st, 'repair'), setMob = hasSet(st, 'mobility');
    if (hasRelic(st, 'reserve')) st.gridPower = Math.min(st.maxGridPower + 2, st.gridPower + 1);
    if (setPower) st.gridPower = Math.min(st.maxGridPower + 2, st.gridPower + 2);
    st.units.forEach(function (u) {
      if (hasRelic(st, 'spares')) { u.maxHp += 2; u.hp += 2; }
      if (hasRelic(st, 'plating')) { u.maxHp += 1; u.hp += 1; }
      if (setRepair) { u.maxHp += 2; u.hp += 2; }
      if (setMob) u.move += 1;
      if (run.squad.indexOf('pin') >= 0) { u.maxHp += 1; u.hp += 1; }
      if (run.hpBonus) { u.maxHp += run.hpBonus; u.hp += run.hpBonus; }
      if (run.metaHull) { u.maxHp += run.metaHull; u.hp += run.metaHull; }
      var pl = (run.prof && run.prof[u.type]) || 0;
      u.prof = pl;
      if (pl >= 3) { u.maxHp += 2; u.hp += 2; }
      D.PILOTS[u.type].skills.forEach(function (sid) {
        var sk = skillOf(u, sid);
        u.charges[sid] = sk.charges + (hasRelic(st, 'coil') ? 1 : 0) + (setPower ? 1 : 0) + (pl >= 2 ? 1 : 0);
      });
    });
    for (var y2 = 0; y2 < H; y2++) for (var x2 = 0; x2 < W; x2++) {
      if (lay.map[y2].charAt(x2) === 'B') spawnBarrel(st, x2, y2);
    }
    for (var e = 0; e < lay.enemies.length; e++) {
      var en = lay.enemies[e];
      spawnEnemy(st, en[0], en[1], en[2]);
    }
    st.units.forEach(function (u) { if (u.side === 'enemy') chooseTelegraph(st, u); });
    // 유물: 신호탑(적 고정) · 지뢰(배럴 추가)
    if (hasRelic(st, 'beacon')) {
      var pinT = foes(st).filter(function (f) { return !f.boss; }).sort(function (a, b) {
        return (Math.abs(a.x - st.core.x) + Math.abs(a.y - st.core.y)) - (Math.abs(b.x - st.core.x) + Math.abs(b.y - st.core.y));
      })[0];
      if (pinT) {
        pinT.pin = 2;
        st.log.push({ turn: 1, text: '신호탑 — ' + D.ENEMIES[pinT.type].name + ' 2턴 고정' });
      }
    }
    if (hasRelic(st, 'sapper')) {
      var rndS = mulberry32((st.rng + 4242) | 0), spots = [];
      for (var sy = 0; sy < H; sy++) for (var sx = 0; sx < W; sx++) {
        if (!D.TILES[tileAt(st, sx, sy)].pass) continue;
        if (unitAt(st, sx, sy) || isCoreAt(st, sx, sy)) continue;
        if (Math.abs(sx - st.core.x) + Math.abs(sy - st.core.y) < 2) continue;
        spots.push({ x: sx, y: sy });
      }
      spots.sort(function () { return rndS() - 0.5; });
      spots.slice(0, 2).forEach(function (q) { spawnBarrel(st, q.x, q.y); });
    }
    var v = variantOf(run.seed, m.id, !!m.boss);
    if (v && !opts.noVariant) applyVariant(st, v);
    // 상승 위험도
    var asc = run.ascension || 0;
    if (asc >= 1) {
      foes(st).forEach(function (u) { u.maxHp += 1; u.hp += 1; });
    }
    if (asc >= 5) {
      foes(st).forEach(function (u) { if (u.boss) { u.maxHp += 3; u.hp += 3; } });
    }
    if (asc >= 4) {
      var rndA = mulberry32((st.rng + 7171) | 0), freeA = [];
      for (var ay = 0; ay < H; ay++) for (var ax = 0; ax < W; ax++) {
        if (!D.TILES[tileAt(st, ax, ay)].pass) continue;
        if (unitAt(st, ax, ay) || isCoreAt(st, ax, ay)) continue;
        if (Math.abs(ax - st.core.x) + Math.abs(ay - st.core.y) < 2) continue;
        freeA.push({ x: ax, y: ay });
      }
      freeA.sort(function () { return rndA() - 0.5; });
      if (freeA.length) {
        var poolA = st.sector === 0 ? ['needler', 'charger', 'swarmer']
          : st.sector === 1 ? ['welder', 'sniper', 'slammer']
            : st.sector === 2 ? ['reaver', 'leech', 'drone']
              : st.sector === 3 ? ['sniper', 'turret', 'reaver'] : ['shard', 'smog', 'warden'];
        var typA = poolA[Math.floor(rndA() * poolA.length) % poolA.length];
        var extra = spawnEnemy(st, typA, freeA[0].x, freeA[0].y);
        chooseTelegraph(st, extra);
        st.log.push({ turn: 1, text: '위험도 4 — 적 1기 추가 (' + D.ENEMIES[typA].name + ')' });
      }
    }
    st.log.push({ turn: 1, text: '전투 개시 — ' + st.turns + '턴을 버티세요.' });
    if (st.elite) {
      var af = eliteAffix(run.seed, m.id);
      st.eliteAffix = af;
      foes(st).forEach(function (u) { u.maxHp += 1; u.hp += 1; });
      if (af.id === 'overcharge') { st.eliteDmg = 1; st.log.push({ turn: 1, text: '정예 특성 — 과충전 (예고선 피해 +1)' }); }
      if (af.id === 'swarm') {
        var swR = mulberry32((st.rng + 9091) | 0), freeS = [];
        for (var sy2 = 0; sy2 < H; sy2++) for (var sx2 = 0; sx2 < W; sx2++) {
          if (!D.TILES[tileAt(st, sx2, sy2)].pass) continue;
          if (unitAt(st, sx2, sy2) || isCoreAt(st, sx2, sy2)) continue;
          if (Math.abs(sx2 - st.core.x) + Math.abs(sy2 - st.core.y) < 3) continue;
          freeS.push({ x: sx2, y: sy2 });
        }
        freeS.sort(function () { return swR() - 0.5; });
        freeS.slice(0, 2).forEach(function (q) { var mu = spawnEnemy(st, 'mite', q.x, q.y); chooseTelegraph(st, mu); });
        st.log.push({ turn: 1, text: '정예 특성 — 증식 (스크랩 미트 2기)' });
      }
      var rndE = mulberry32((st.rng + 5150) | 0), freeE = [];
      for (var ey = 0; ey < H; ey++) for (var ex = 0; ex < W; ex++) {
        if (!D.TILES[tileAt(st, ex, ey)].pass) continue;
        if (unitAt(st, ex, ey) || isCoreAt(st, ex, ey)) continue;
        if (Math.abs(ex - st.core.x) + Math.abs(ey - st.core.y) < 3) continue;
        freeE.push({ x: ex, y: ey });
      }
      freeE.sort(function () { return rndE() - 0.5; });
      var poolE = st.sector === 0 ? ['needler', 'charger', 'swarmer']
        : st.sector === 1 ? ['welder', 'sniper', 'buster']
          : st.sector === 2 ? ['reaver', 'leech', 'stalker']
            : st.sector === 3 ? ['turret', 'sniper', 'reaver'] : ['shard', 'smog', 'warden'];
      var typE = poolE[Math.floor(rndE() * poolE.length) % poolE.length];
      if (freeE.length && (!st.eliteAffix || st.eliteAffix.id === 'encircle')) {
        var exU = spawnEnemy(st, typE, freeE[0].x, freeE[0].y);
        exU.maxHp += 1; exU.hp += 1;
        chooseTelegraph(st, exU);
      }
      st.log.push({ turn: 1, text: '정예 부대 — 적이 강화되었습니다. 승리 시 스크랩 2배' });
    }
    if (opts.rush) {
      var rk = opts.rush;
      foes(st).forEach(function (u) { u.maxHp += rk * 2; u.hp += rk * 2; });
      st.log.push({ turn: 1, text: '보스 러시 ' + rk + '단계 — 보스가 강화되었습니다' });
    }
    if (st.modNote) st.log.push({ turn: 1, text: '변형: ' + st.modNote });
    st.log.push({ turn: 1, text: '적 ' + foes(st).length + '기 접근 — 예고선을 확인하세요' });
    st.log.push({ turn: 1, text: '보너스 목표 — ' + m.objective.text });
    return st;
  }

  function spawnEnemy(st, type, x, y) {
    var d = D.ENEMIES[type];
    var u = {
      uid: st.uid++, side: 'enemy', type: type, x: x, y: y, hp: d.hp, maxHp: d.hp,
      move: d.move, flyer: !!d.flyer, armor: d.armor || 0, alive: true, boss: !!d.boss
    };
    st.units.push(u);
    return u;
  }

  function spawnBarrel(st, x, y) {
    var d = D.PROPS.barrel;
    var u = {
      uid: st.uid++, side: 'neutral', type: 'barrel', x: x, y: y, hp: d.hp, maxHp: d.hp,
      move: 0, alive: true, bomb: true
    };
    st.units.push(u);
    return u;
  }

  function explode(st, u, depth) {
    depth = depth || 0;
    var killsBefore = st.stats.kills;
    emit(st, { type: 'explode', x: u.x, y: u.y });
    var bonus = hasRelic(st, 'bombkit') ? 1 : 0;
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      var x = u.x + dx, y = u.y + dy;
      if (!inB(x, y)) continue;
      if (D.TILES[tileAt(st, x, y)].tag === 'wall') continue;
      if (isCoreAt(st, x, y)) { hitCore(st, 2); continue; }
      var t = unitAt(st, x, y);
      if (!t || t.uid === u.uid) continue;
      dealDamage(st, t, 2 + bonus, { cause: 'explosion' });
      if (t.alive) pushChain(st, t, dirTo(u, t), 1);
    }
    if (st.stats.kills - killsBefore >= 2) st.flagBoom3 = true;
  }

  /* ---------------- 이동 범위 ---------------- */
  function passable(st, u, x, y, ignoreUnits) {
    if (!inB(x, y)) return false;
    var c = tileAt(st, x, y);
    var t = D.TILES[c];
    if (!t) return false;
    if (t.tag === 'wall') return false;
    if (isCoreAt(st, x, y)) return false;
    if (t.hazard && !u.flyer) return false;
    if (!ignoreUnits && unitAt(st, x, y)) return false;
    return true;
  }

  function moveMap(st, u) {
    var res = { dist: {}, prev: {} }, q = [[u.x, u.y]], seen = {};
    seen[u.x + ',' + u.y] = 0;
    res.dist[u.x + ',' + u.y] = 0;
    var maxd = u.move + ((hasRelic(st, 'scout') && st.turn === 1) ? 1 : 0);
    while (q.length) {
      var cur = q.shift(), cx = cur[0], cy = cur[1], cd = seen[cx + ',' + cy];
      if (cd >= maxd) continue;
      for (var i = 0; i < 4; i++) {
        var nx = cx + DIR[i].x, ny = cy + DIR[i].y;
        if (!passable(st, u, nx, ny)) continue;
        var k = nx + ',' + ny;
        if (seen[k] !== undefined) continue;
        seen[k] = cd + 1;
        res.dist[k] = cd + 1;
        res.prev[k] = cx + ',' + cy;
        q.push([nx, ny]);
      }
    }
    return res;
  }

  function pathTo(mm, from, to) {
    var k = to.x + ',' + to.y, path = [];
    if (mm.dist[k] === undefined) return null;
    var cur = k, guard = 0;
    while (cur && cur !== (from.x + ',' + from.y) && guard++ < 40) {
      var p = cur.split(',');
      path.unshift({ x: +p[0], y: +p[1] });
      cur = mm.prev[cur];
    }
    return path;
  }

  /* ---------------- 데미지 · 처치 ---------------- */
  function emit(st, ev) { (st._events || (st._events = [])).push(ev); }

  function dealDamage(st, target, amount, opts) {
    opts = opts || {};
    if (!target || !target.alive) return;
    var dmg = amount;
    if (target.side === 'enemy' && hasRelic(st, 'coilcore') && tileAt(st, target.x, target.y) === 'c') dmg += 1;
    if (target.armor && !opts.ignoreArmor) dmg = Math.max(1, dmg - target.armor);
    target.hp -= dmg;
    emit(st, { type: 'hit', uid: target.uid, x: target.x, y: target.y, dmg: dmg, hp: Math.max(0, target.hp), side: target.side });
    if (target.hp <= 0) killUnit(st, target, opts.cause || 'damage');
    else if (target.side === 'enemy' && opts.cause === 'attack' && hasRelic(st, 'executor') && target.hp <= 2) {
      killUnit(st, target, 'executor');
    }
  }

  function killUnit(st, u, cause) {
    if (!u.alive) return;
    u.alive = false; u.hp = 0;
    emit(st, { type: 'kill', uid: u.uid, x: u.x, y: u.y, side: u.side, cause: cause });
    if (u.bomb) { emit(st, { type: 'boom', x: u.x, y: u.y }); explode(st, u, 0); }
    if (u.side === 'enemy') {
      st.stats.kills++;
      if (cause === 'hazard') st.stats.hazardKills++;
      if (cause === 'burn') st.stats.fireKills = (st.stats.fireKills || 0) + 1;
      if (hasRelic(st, 'sparkplug')) igniteTile(st, u.x, u.y, 2);
    } else if (u.side === 'ally') {
      st.stats.losses++;
      st.log.push({ turn: st.turn, text: D.PILOTS[u.type].name + ' 기체 파괴' });
    } else {
      st.log.push({ turn: st.turn, text: '폭발 배럴이 터졌습니다' });
    }
  }

  /* 공격 피해 계수 (과압 밸브) */
  function atkDmg(st, u, base) {
    var d = base;
    if (u && u.side === 'ally' && hasRelic(st, 'overdrive') && u.hp <= 3) d += 1;
    if (u && u.side === 'ally' && (u.prof || 0) >= 3) d += 1;
    return d;
  }

  function hitCore(st, amount, opts) {
    opts = opts || {};
    var dmg = amount;
    if (hasRelic(st, 'coolant')) dmg = Math.max(1, dmg - 1);
    st.gridPower = Math.max(0, st.gridPower - dmg);
    st.stats.coreDamage += dmg;
    emit(st, { type: 'coreHit', x: st.core.x, y: st.core.y, dmg: dmg, power: st.gridPower });
    st.log.push({ turn: st.turn, text: '코어 피격 — 방어막 ' + st.gridPower });
    if (hasRelic(st, 'warden')) {
      var hurt = allies(st).filter(function (a) { return a.hp < a.maxHp; }).sort(function (a, b) {
        return (a.hp / a.maxHp) - (b.hp / b.maxHp);
      })[0];
      if (hurt) {
        hurt.hp = Math.min(hurt.maxHp, hurt.hp + 1);
        emit(st, { type: 'heal', x: hurt.x, y: hurt.y, uid: hurt.uid, amount: 1 });
      }
    }
    if (st.gridPower <= 0) { st.phase = 'lose'; st.ended = 'core'; }
  }

  /* ---------------- 밀치기 / 끌기 ---------------- */
  function collisionDmg(st) { return 1 + (hasRelic(st, 'plates') ? 1 : 0) + (hasSet(st, 'impact') ? 1 : 0); }
  function collisionDmgTo(st, u) {
    var d = collisionDmg(st);
    if (u.side === 'ally' && hasRelic(st, 'dampener')) d = Math.max(1, d - 1);
    if (u.side === 'ally' && u.type === 'ram') d = Math.max(1, d - 1);
    return d;
  }

  function hazardAt(st, u, x, y) {
    var c = tileAt(st, x, y), t = D.TILES[c];
    if (!t || !t.hazard || u.flyer) return null;
    return t.hazard;
  }

  /* 불길·용암 피해 (블레이즈·잔불 코어 면역) */
  function lavaDmg(st, u) {
    if (u.type === 'blaze') return 0;
    var d = 4;
    if (u.side === 'ally' && hasRelic(st, 'embercore')) d = Math.max(0, d - 2);
    return d;
  }

  /* 불길 생성: 지나갈 수 있는 칸에만, 2턴 지속 후 원래 지형으로 복구 */
  function igniteTile(st, x, y, turns) {
    if (!inB(x, y)) return false;
    var c = tileAt(st, x, y);
    var t = D.TILES[c] || {};
    if (t.tag === 'wall' || t.hazard) return false;
    var dur = (turns || 2) + (hasSet(st, 'fire') ? 1 : 0);
    for (var i = 0; i < st.burns.length; i++) {
      if (st.burns[i].x === x && st.burns[i].y === y) {
        if (st.burns[i].left < dur) st.burns[i].left = dur;
        return true;
      }
    }
    st.burns.push({ x: x, y: y, left: dur, orig: c });
    setTile(st, x, y, '^');
    emit(st, { type: 'ignite', x: x, y: y });
    return true;
  }

  /* 불길 피해 정산 후 지속 턴 감소 */
  function tickBurns(st) {
    var base = 1 + (hasSet(st, 'fire') ? 1 : 0) + (hasRelic(st, 'cinder') ? 1 : 0);
    st.burns.forEach(function (b) {
      var u = unitAt(st, b.x, b.y);
      if (!u || !u.alive) return;
      if (u.side === 'ally' && u.type === 'blaze') return;
      var dmg = base;
      if (u.side === 'ally' && hasRelic(st, 'embercore')) dmg = Math.max(0, dmg - 2);
      if (dmg <= 0) return;
      emit(st, { type: 'burn', x: b.x, y: b.y, uid: u.uid, dmg: dmg });
      dealDamage(st, u, dmg, { ignoreArmor: true, cause: 'burn' });
    });
    var keep = [];
    st.burns.forEach(function (b) {
      b.left -= 1;
      if (b.left > 0) { keep.push(b); return; }
      if (b.orig !== '^') {
        setTile(st, b.x, b.y, b.orig);
        emit(st, { type: 'burnout', x: b.x, y: b.y });
      }
    });
    st.burns = keep;
  }

  function pushChain(st, u, dirIdx, steps, opts) {
    opts = opts || {};
    if (u.side === 'ally' && hasRelic(st, 'gyro') && steps > 1) steps = 1;
    var d = DIR[dirIdx];
    for (var s = 0; s < steps; s++) {
      if (!u.alive) return;
      var nx = u.x + d.x, ny = u.y + d.y;
      if (!inB(nx, ny)) { dealDamage(st, u, collisionDmg(st), { ignoreArmor: true, cause: 'collision' }); emit(st, { type: 'collide', x: u.x, y: u.y, wall: true }); return; }
      var c = tileAt(st, nx, ny), t = D.TILES[c];
      if (t.tag === 'wall') {
        dealDamage(st, u, collisionDmg(st), { ignoreArmor: true, cause: 'collision' });
        emit(st, { type: 'collide', x: nx, y: ny, wall: true });
        if (hasRelic(st, 'sledge') && u.side === 'enemy' && c === '#') {
          setTile(st, nx, ny, '.');
          emit(st, { type: 'breakwall', x: nx, y: ny });
          st.log.push({ turn: st.turn, text: '충격 분쇄기 — 잔해 벽을 부수었습니다' });
        }
        return;
      }
      if (isCoreAt(st, nx, ny)) {
        dealDamage(st, u, collisionDmg(st), { ignoreArmor: true, cause: 'collision' });
        emit(st, { type: 'collide', x: nx, y: ny, core: true });
        hitCore(st, 1);
        return;
      }
      var other = unitAt(st, nx, ny);
      if (other) {
        var cd = collisionDmg(st);
        emit(st, { type: 'collide', x: nx, y: ny, wall: false });
        var extraP = (hasRelic(st, 'piston') && other.side === 'enemy') ? 1 : 0;
        dealDamage(st, other, collisionDmgTo(st, other) + extraP, { ignoreArmor: true, cause: 'collision' });
        dealDamage(st, u, collisionDmgTo(st, u), { ignoreArmor: true, cause: 'collision' });
        st.stats.collisions++; st.stats.turnCollisions++;
        var oname = other.side === 'enemy' ? D.ENEMIES[other.type].name
          : other.side === 'neutral' ? '폭발 배럴' : D.PILOTS[other.type].name;
        st.log.push({ turn: st.turn, text: '충돌 — ' + oname + '와 부딪혔습니다' });
        return;
      }
      var hz = hazardAt(st, u, nx, ny);
      if (hz) {
        emit(st, { type: 'hazard', x: nx, y: ny, kind: hz, uid: u.uid });
        if (u.boss) {
          dealDamage(st, u, hz === 'lava' ? 4 : 3, { ignoreArmor: true, cause: 'hazard' });
          return;
        }
        if (hz === 'steam') {
          dealDamage(st, u, 2, { ignoreArmor: true, cause: 'hazard' });
          return;
        }
        if (hz === 'lava') {
          var ld = lavaDmg(st, u);
          if (ld === 0) { u.x = nx; u.y = ny; emit(st, { type: 'push', uid: u.uid, x: nx, y: ny }); continue; }
          dealDamage(st, u, ld, { ignoreArmor: true, cause: 'hazard' });
          if (u.alive) { u.x = nx; u.y = ny; }
        } else {
          killUnit(st, u, 'hazard');
        }
        return;
      }
      if (u.side === 'enemy' && hasRelic(st, 'targeting') && !opts.noBonus) {
        dealDamage(st, u, 1, { cause: 'impact' });
        opts.noBonus = true;
        if (!u.alive) return;
      }
      u.x = nx; u.y = ny;
      emit(st, { type: 'push', uid: u.uid, x: nx, y: ny });
      if (u.side === 'enemy' && hasRelic(st, 'vane')) {
        dealDamage(st, u, 1, { cause: 'impact', ignoreArmor: true });
        if (!u.alive) return;
      }
      // 빙판 미끄러짐
      if (t.slide && !u.flyer && !opts.noSlide && s === steps - 1) {
        var ex = u.x + d.x, ey = u.y + d.y;
        var ec = tileAt(st, ex, ey);
        var et = D.TILES[ec] || {};
        if (inB(ex, ey) && et.tags !== 'wall' && et.tag !== 'wall' && !unitAt(st, ex, ey) && !isCoreAt(st, ex, ey)) {
          emit(st, { type: 'slide', uid: u.uid, x: ex, y: ey });
          pushChain(st, u, dirIdx, 1, { noSlide: true });
        }
      }
    }
  }

  function pullChain(st, u, dirIdx, steps) {
    var d = DIR[dirIdx];
    for (var s = 0; s < steps; s++) {
      if (!u.alive) return;
      var nx = u.x + d.x, ny = u.y + d.y;
      if (!inB(nx, ny)) return;
      var c = tileAt(st, nx, ny), t = D.TILES[c];
      if (t.tag === 'wall') { dealDamage(st, u, collisionDmg(st), { ignoreArmor: true, cause: 'collision' }); emit(st, { type: 'collide', x: nx, y: ny, wall: true }); return; }
      if (isCoreAt(st, nx, ny)) return;
      var other = unitAt(st, nx, ny);
      if (other) {
        var cd = collisionDmg(st);
        emit(st, { type: 'collide', x: nx, y: ny, wall: false });
        dealDamage(st, other, collisionDmgTo(st, other), { ignoreArmor: true, cause: 'collision' });
        dealDamage(st, u, collisionDmgTo(st, u), { ignoreArmor: true, cause: 'collision' });
        st.stats.collisions++; st.stats.turnCollisions++;
        return;
      }
      var hz = hazardAt(st, u, nx, ny);
      if (hz) {
        emit(st, { type: 'hazard', x: nx, y: ny, kind: hz, uid: u.uid });
        if (u.boss) { dealDamage(st, u, hz === 'lava' ? 4 : 3, { ignoreArmor: true, cause: 'hazard' }); return; }
        if (hz === 'steam') { dealDamage(st, u, 2, { ignoreArmor: true, cause: 'hazard' }); return; }
        if (hz === 'lava') {
          var ld2 = lavaDmg(st, u);
          if (ld2 === 0) { u.x = nx; u.y = ny; emit(st, { type: 'pull', uid: u.uid, x: nx, y: ny }); continue; }
          dealDamage(st, u, ld2, { ignoreArmor: true, cause: 'hazard' });
          if (u.alive) { u.x = nx; u.y = ny; }
        }
        else killUnit(st, u, 'hazard');
        return;
      }
      u.x = nx; u.y = ny;
      emit(st, { type: 'pull', uid: u.uid, x: nx, y: ny });
    }
  }

  /* ---------------- 스킬 대상 ---------------- */
  function skillTargets(st, u, sid) {
    var sk = skillOf(u, sid), out = [];
    if (!u || !u.alive) return out;
    var i, x, y;
    if (sk.dirs === 'adj') {
      for (i = 0; i < 4; i++) {
        x = u.x + DIR[i].x; y = u.y + DIR[i].y;
        if (!inB(x, y)) continue;
        if (sk.kind === 'burst') { if (unitAt(st, x, y) && unitAt(st, x, y).side === 'enemy') out.push({ x: x, y: y }); }
        else { var t = unitAt(st, x, y); if (t && t.side === 'enemy') out.push({ x: x, y: y }); }
      }
    } else if (sk.dirs === 'line') {
      for (i = 0; i < 4; i++) {
        for (var r = 1; r <= sk.range; r++) {
          x = u.x + DIR[i].x * r; y = u.y + DIR[i].y * r;
          if (!inB(x, y)) break;
          if (D.TILES[tileAt(st, x, y)].tag === 'wall') break;
          if (sk.kind === 'fire') {
            var ft = D.TILES[tileAt(st, x, y)];
            if (!ft.pass || ft.hazard || isCoreAt(st, x, y)) break;
            if (unitAt(st, x, y)) break;
            out.push({ x: x, y: y });
            continue;
          }
          var tu = unitAt(st, x, y);
          if (tu) {
            if (tu.side === 'enemy' && sk.kind !== 'leap') out.push({ x: x, y: y });
            break;
          }
          if (sk.kind === 'leap' && D.TILES[tileAt(st, x, y)].pass !== false && !isCoreAt(st, x, y)) out.push({ x: x, y: y });
        }
      }
    } else if (sk.dirs === 'cross') {
      for (i = 0; i < 4; i++) for (var q = 1; q <= sk.range; q++) {
        x = u.x + DIR[i].x * q; y = u.y + DIR[i].y * q;
        if (!inB(x, y)) break;
        if (D.TILES[tileAt(st, x, y)].tag === 'wall') break;
        var cu = unitAt(st, x, y);
        if (cu && cu.side === 'enemy') out.push({ x: x, y: y });
        if (cu) break;
      }
    } else if (sk.dirs === 'free') {
      if (sk.kind === 'lock') {
        for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
          if (Math.abs(x - u.x) + Math.abs(y - u.y) > sk.range) continue;
          var lu = unitAt(st, x, y);
          if (lu && lu.side === 'enemy') out.push({ x: x, y: y });
        }
      } else if (sk.kind === 'heal') {
        for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
          if (Math.abs(x - u.x) + Math.abs(y - u.y) > sk.range) continue;
          var hu = unitAt(st, x, y);
          if (hu && hu.side === 'ally' && hu.hp < hu.maxHp) out.push({ x: x, y: y });
        }
      } else if (sk.kind === 'swap') {
        for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
          if (Math.abs(x - u.x) + Math.abs(y - u.y) > sk.range) continue;
          var su = unitAt(st, x, y);
          if (su && su.uid !== u.uid) out.push({ x: x, y: y });
        }
      } else if (sk.kind === 'chain') {
        for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
          if (Math.abs(x - u.x) + Math.abs(y - u.y) > sk.range) continue;
          var cu0 = unitAt(st, x, y);
          if (cu0 && cu0.side === 'enemy') out.push({ x: x, y: y });
        }
      } else if (sk.kind === 'leap') {
        for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
          if (Math.abs(x - u.x) + Math.abs(y - u.y) > sk.range) continue;
          var tt = D.TILES[tileAt(st, x, y)];
          if (!tt.pass || tt.hazard) continue;
          if (unitAt(st, x, y) || isCoreAt(st, x, y)) continue;
          out.push({ x: x, y: y });
        }
      }
    }
    return out;
  }

  /* ---------------- 행동 적용 ---------------- */
  function applyAction(st, action, sim) {
    st._events = [];
    var u = byUid(st, action.uid);
    if (!u || u.side !== 'ally' || !u.alive) return { ok: false, msg: '유닛 없음' };
    if (st.phase !== 'player') return { ok: false, msg: '지금은 아군 턴이 아닙니다.' };

    if (action.kind === 'move') {
      if (u.acted) return { ok: false, msg: '이미 행동을 마쳤습니다.' };
      var mm = moveMap(st, u);
      var p = pathTo(mm, u, action);
      if (!p) return { ok: false, msg: '이동할 수 없는 칸입니다.' };
      if (!sim) pushUndo(st, 'move');
      for (var i = 0; i < p.length; i++) { u.x = p[i].x; u.y = p[i].y; emit(st, { type: 'step', uid: u.uid, x: u.x, y: u.y, i: i }); }
      u.moved = true;
      return { ok: true, events: st._events };
    }

    if (action.kind === 'wait') {
      u.acted = true; u.moved = true;
      return { ok: true, events: [] };
    }

    // 스킬/기본 공격
    if (u.acted) return { ok: false, msg: '이미 행동을 마쳤습니다.' };
    var sid = action.skill;
    var targets;
    if (sid === 'strike') {
      sid = null;
      targets = skillTargets(st, u, 'slam'); // 인접 적, 같은 형태
      var tgt = unitAt(st, action.x, action.y);
      if (!tgt || tgt.side !== 'enemy' || Math.abs(tgt.x - u.x) + Math.abs(tgt.y - u.y) !== 1) return { ok: false, msg: '인접한 적을 지정하세요.' };
      if (!sim) pushUndo(st, 'strike');
      var di = dirTo(u, tgt);
      dealDamage(st, tgt, atkDmg(st, u, 1 + (hasRelic(st, 'battery') ? 1 : 0)), { cause: 'attack' });
      if (tgt.alive) pushChain(st, tgt, di, 1);
      u.acted = true;
      return { ok: true, events: st._events };
    }

    var sk = skillOf(u, sid);
    if (!(u.charges[sid] > 0)) return { ok: false, msg: '충전이 부족합니다.' };
    targets = skillTargets(st, u, sid);
    var ok = targets.some(function (t) { return t.x === action.x && t.y === action.y; });
    if (!ok) return { ok: false, msg: '대상이 아닙니다.' };
    if (!sim) pushUndo(st, sid);

    var tunit = unitAt(st, action.x, action.y);
    var pushBonus = hasRelic(st, 'hydraulic') ? 1 : 0;

    if (sk.kind === 'push') {
      var d0 = dirTo(u, { x: action.x, y: action.y });
      dealDamage(st, tunit, atkDmg(st, u, sk.dmg), { cause: 'attack' });
      if (tunit.alive) pushChain(st, tunit, d0, sk.push + pushBonus);
      emit(st, { type: 'zap', x: action.x, y: action.y, skill: sid });
    } else if (sk.kind === 'pull') {
      var d1 = dirTo({ x: action.x, y: action.y }, u); // 끌려오는 방향
      dealDamage(st, tunit, atkDmg(st, u, sk.dmg), { cause: 'attack' });
      if (tunit.alive) pullChain(st, tunit, d1, (sk.pull + (hasRelic(st, 'tether') ? 1 : 0)));
      emit(st, { type: 'zap', x: action.x, y: action.y, skill: sid });
    } else if (sk.kind === 'burst') {
      var hit = [];
      if (sk.dirs === 'adj') {
        for (var d = 0; d < 4; d++) { var ax = u.x + DIR[d].x, ay = u.y + DIR[d].y; var au = unitAt(st, ax, ay); if (au && au.side === 'enemy') hit.push({ u: au, dir: d }); }
      } else {
        for (var dd = 0; dd < 4; dd++) for (var r2 = 1; r2 <= sk.range; r2++) {
          var bx = u.x + DIR[dd].x * r2, by = u.y + DIR[dd].y * r2;
          if (!inB(bx, by) || D.TILES[tileAt(st, bx, by)].tag === 'wall') break;
          var bu = unitAt(st, bx, by);
          if (bu) { if (bu.side === 'enemy') hit.push({ u: bu, dir: dd }); break; }
        }
      }
      emit(st, { type: 'burst', x: u.x, y: u.y, r: sk.range, skill: sid });
      hit.forEach(function (h) {
        dealDamage(st, h.u, atkDmg(st, u, sk.dmg), { cause: 'attack' });
        if (h.u.alive) {
          if (sk.pin) {
            h.u.pin = sk.pin;
            emit(st, { type: 'lock', x: h.u.x, y: h.u.y, uid: h.u.uid });
          }
          pushChain(st, h.u, h.dir, sk.push + pushBonus);
        }
      });
    } else if (sk.kind === 'chain') {
      // 사슬: 대상 → 가까운 적 순으로 번개가 넘어간다. 각 지점에서 1칸 밀치기.
      var links = sk.links || 2;
      if (tileAt(st, tunit.x, tunit.y) === 'c' && hasRelic(st, 'conduit')) links += 1;
      if (hasSet(st, 'conduct')) links += 1;
      var seq = [tunit], seenU = {};
      seenU[tunit.uid] = 1;
      emit(st, { type: 'chain', x: u.x, y: u.y, x2: tunit.x, y2: tunit.y, skill: sid });
      var last = tunit;
      for (var li = 0; li < links; li++) {
        var cand = null, bestD = 99;
        var pool = foes(st);
        for (var pi = 0; pi < pool.length; pi++) {
          var f = pool[pi];
          if (seenU[f.uid]) continue;
          var dd0 = Math.abs(f.x - last.x) + Math.abs(f.y - last.y);
          if (dd0 <= 2 && dd0 < bestD) { bestD = dd0; cand = f; }
        }
        if (!cand) break;
        seenU[cand.uid] = 1;
        emit(st, { type: 'chain', x: last.x, y: last.y, x2: cand.x, y2: cand.y, skill: sid });
        seq.push(cand);
        last = cand;
      }
      seq.forEach(function (t, ti) {
        var dmg0 = sk.dmg - (ti > 0 ? 1 : 0);
        if (hasSet(st, 'conduct')) dmg0 += 1;
        dealDamage(st, t, atkDmg(st, u, Math.max(1, dmg0)), { cause: 'attack' });
        if (t.alive && hasRelic(st, 'grounding')) { t.pin = Math.max(t.pin || 0, 1); emit(st, { type: 'lock', x: t.x, y: t.y, uid: t.uid }); }
        if (t.alive) {
          var from = ti === 0 ? u : seq[ti - 1];
          pushChain(st, t, dirTo(from, t), sk.push + pushBonus);
        }
      });
      st.stats.chainMax = Math.max(st.stats.chainMax || 0, seq.length);
    } else if (sk.kind === 'swap') {
      emit(st, { type: 'warp', x: u.x, y: u.y, x2: action.x, y2: action.y, skill: sid });
      var ox = u.x, oy = u.y;
      if (tunit) {
        var isEnemy = tunit.side === 'enemy';
        u.x = tunit.x; u.y = tunit.y; tunit.x = ox; tunit.y = oy;
        if (isEnemy) dealDamage(st, tunit, sk.dmg, { cause: 'attack' });
        emit(st, { type: 'push', uid: tunit.uid, x: tunit.x, y: tunit.y });
      }
      emit(st, { type: 'push', uid: u.uid, x: u.x, y: u.y });
    } else if (sk.kind === 'lock') {
      dealDamage(st, tunit, atkDmg(st, u, sk.dmg), { cause: 'attack' });
      if (tunit.alive) {
        tunit.pin = sk.pinTurns || 2;
        emit(st, { type: 'lock', x: tunit.x, y: tunit.y, uid: tunit.uid });
        st.log.push({ turn: st.turn, text: D.ENEMIES[tunit.type].name + ' 고정 — ' + tunit.pin + '턴 이동 불가' });
      }
    } else if (sk.kind === 'heal') {
      var heal = (sk.heal || 3) + (u.type === 'pin' ? 1 : 0);
      tunit.hp = Math.min(tunit.maxHp, tunit.hp + heal);
      emit(st, { type: 'heal', x: tunit.x, y: tunit.y, uid: tunit.uid, amount: heal });
      st.log.push({ turn: st.turn, text: D.PILOTS[tunit.type].name + ' 수리 +' + heal });
    } else if (sk.kind === 'leap') {
      emit(st, { type: 'leap', uid: u.uid, from: { x: u.x, y: u.y }, to: { x: action.x, y: action.y } });
      u.x = action.x; u.y = action.y;
      emit(st, { type: 'burst', x: u.x, y: u.y, r: 1, skill: sid });
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        var lu = unitAt(st, u.x + dx, u.y + dy);
        if (lu && lu.side === 'enemy') {
          dealDamage(st, lu, atkDmg(st, u, sk.dmg), { cause: 'attack' });
          if (lu.alive) pushChain(st, lu, dirTo(u, lu), 1 + pushBonus);
        }
      }
    } else if (sk.kind === 'charge') {
      var cd2 = dirTo(u, { x: action.x, y: action.y });
      emit(st, { type: 'zap', x: action.x, y: action.y, skill: sid });
      for (var stp = 0; stp < sk.range; stp++) {
        var nx = u.x + DIR[cd2].x, ny = u.y + DIR[cd2].y;
        if (!inB(nx, ny) || D.TILES[tileAt(st, nx, ny)].tag === 'wall' || isCoreAt(st, nx, ny)) break;
        var cu = unitAt(st, nx, ny);
        if (cu) {
          if (cu.side === 'ally') break;
          dealDamage(st, cu, atkDmg(st, u, sk.dmg), { cause: 'attack' });
          if (cu.alive) {
            pushChain(st, cu, cd2, 1 + pushBonus);
            if (cu.alive && cu.x === nx && cu.y === ny) break;
          }
          if (unitAt(st, nx, ny)) break;
        }
        u.x = nx; u.y = ny;
        emit(st, { type: 'step', uid: u.uid, x: u.x, y: u.y, i: stp });
      }
    } else if (sk.kind === 'fire') {
      var fd = dirTo(u, { x: action.x, y: action.y });
      emit(st, { type: 'zap', x: action.x, y: action.y, skill: sid });
      var fx = action.x, fy = action.y, lit = 0;
      while (lit < 2) {
        if (!inB(fx, fy)) break;
        var ft2 = D.TILES[tileAt(st, fx, fy)];
        if (!ft2.pass || ft2.hazard) break;
        if (unitAt(st, fx, fy)) break;
        if (!igniteTile(st, fx, fy, sk.turns || 2)) break;
        lit++;
        fx += DIR[fd].x; fy += DIR[fd].y;
      }
      if (lit) st.log.push({ turn: st.turn, text: '점화 — ' + lit + '칸에 불길이 새겨졌습니다' });
    } else if (sk.kind === 'firepush') {
      var hitF = [];
      for (var dF = 0; dF < 4; dF++) {
        var ax2 = u.x + DIR[dF].x, ay2 = u.y + DIR[dF].y;
        var au2 = unitAt(st, ax2, ay2);
        if (au2 && au2.side === 'enemy') hitF.push({ u: au2, dir: dF });
      }
      emit(st, { type: 'burst', x: u.x, y: u.y, r: 1, skill: sid });
      hitF.forEach(function (h) {
        dealDamage(st, h.u, atkDmg(st, u, sk.dmg), { cause: 'attack' });
        if (h.u.alive) {
          pushChain(st, h.u, h.dir, sk.push + pushBonus);
          if (h.u.alive) igniteTile(st, h.u.x, h.u.y, sk.turns || 2);
        }
      });
      if (hitF.length) st.log.push({ turn: st.turn, text: '점화 밀치기 — 적 ' + hitF.length + '기를 태워 밀어냈습니다' });
    }

    u.charges[sid] = Math.max(0, u.charges[sid] - 1);
    u.acted = true;
    st.stats.checks++;
    return { ok: true, events: st._events };
  }

  function dirTo(a, b) {
    var dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 1 : 3;
    return dy >= 0 ? 2 : 0;
  }

  /* ---------------- 예고선 ---------------- */
  function teleTiles(st, tg) {
    var e = byUid(st, tg.uid);
    if (!e) return [];
    var out = [], d = DIR[tg.dir], i, r;
    if (tg.shape === 'line') {
      var x = e.x, y = e.y;
      for (i = 1; i <= tg.len; i++) {
        x += d.x; y += d.y;
        if (!inB(x, y)) break;
        if (D.TILES[tileAt(st, x, y)].tag === 'wall') { out.push({ x: x, y: y, wall: true }); break; }
        out.push({ x: x, y: y });
        if (unitAt(st, x, y) || isCoreAt(st, x, y)) break;
      }
    } else if (tg.shape === 'cone') {
      var px = -d.y, py = d.x;
      for (r = 1; r <= tg.len; r++) {
        for (var w = -r; w <= r; w++) {
          var cx = e.x + d.x * r + px * w, cy = e.y + d.y * r + py * w;
          if (!inB(cx, cy)) continue;
          if (D.TILES[tileAt(st, cx, cy)].tag === 'wall') continue;
          out.push({ x: cx, y: cy });
        }
      }
    } else if (tg.shape === 'cross') {
      for (i = 0; i < 4; i++) for (r = 1; r <= tg.len; r++) {
        var ax = e.x + DIR[i].x * r, ay = e.y + DIR[i].y * r;
        if (!inB(ax, ay)) break;
        if (D.TILES[tileAt(st, ax, ay)].tag === 'wall') { out.push({ x: ax, y: ay, wall: true }); break; }
        out.push({ x: ax, y: ay });
        if (unitAt(st, ax, ay)) break;
      }
    } else if (tg.shape === 'burst') {
      for (var yy = -1; yy <= 1; yy++) for (var xx = -1; xx <= 1; xx++) {
        if (!xx && !yy) continue;
        if (inB(e.x + xx, e.y + yy)) out.push({ x: e.x + xx, y: e.y + yy });
      }
    }
    return out;
  }

  function chooseTelegraph(st, e) {
    var d = D.ENEMIES[e.type];
    st.telegraphs = st.telegraphs.filter(function (t) { return t.uid !== e.uid; });
    if (!d || d.shape === 'none') {
      if (d && d.id === 'spawner') {
        var empt = [];
        for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
          if (!D.TILES[tileAt(st, x, y)].pass || unitAt(st, x, y) || isCoreAt(st, x, y)) continue;
          if (hasSpawn(st, x, y)) continue;
          empt.push({ x: x, y: y });
        }
        var rnd = mulberry32(st.rng + st.turn * 7 + e.uid);
        empt.sort(function () { return rnd() - 0.5; });
        empt.slice(0, 2).forEach(function (p) { st.spawns.push({ x: p.x, y: p.y, timer: 3, kind: 'mite', from: e.uid }); });
      }
      return;
    }
    // 보스 격노 — HP 50% 이하에서 공격 패턴·범위가 바뀐다.
    var base = d;
    if (d.boss && d.enrage && e.hp <= e.maxHp / 2) {
      base = {};
      for (var kb in d) base[kb] = d[kb];
      for (var ke in d.enrage) base[ke] = d.enrage[ke];
      if (!e.enraged) {
        e.enraged = true;
        st.log.push({ turn: st.turn, text: d.name + ' 격노 — 공격 패턴이 변했습니다' });
        emit(st, { type: 'enrage', uid: e.uid, x: e.x, y: e.y, name: d.name });
        if (st.phase === 'enemy') st.enrageBanner = d.name;
      }
    }
    var ascBonus = (!e.boss && st.ascDmg) ? st.ascDmg : 0;
    var elBonus = (!e.boss && st.eliteDmg) ? st.eliteDmg : 0;
    var tg = { uid: e.uid, shape: base.shape, len: base.len, dmg: base.dmg + ascBonus + elBonus, push: base.push || 0, dir: 2 };
    if (e.enraged) tg.enraged = true;
    var best = nearestTarget(st, e);
    if (base.shape === 'line' && !canHit(st, e, tg, best)) best = nearestAlly(st, e) || best;
    if (best) {
      if (base.shape === 'line') {
        var dirs = [];
        for (var i = 0; i < 4; i++) {
          var score = 0, x = e.x, y = e.y;
          for (var r = 1; r <= base.len; r++) {
            x += DIR[i].x; y += DIR[i].y;
            if (!inB(x, y)) break;
            if (D.TILES[tileAt(st, x, y)].tag === 'wall') break;
            if ((x === best.x && y === best.y)) score += 10;
            if (unitAt(st, x, y) || isCoreAt(st, x, y)) break;
          }
          score -= Math.abs(e.x + DIR[i].x - best.x) + Math.abs(e.y + DIR[i].y - best.y);
          dirs.push({ i: i, s: score });
        }
        dirs.sort(function (a, b) { return b.s - a.s; });
        tg.dir = dirs[0].i;
      } else {
        tg.dir = dirTo(e, best);
      }
    }
    st.telegraphs.push(tg);
  }

  function canHit(st, e, tg, target) {
    if (!target) return false;
    var i, r, x, y;
    if (tg.shape === 'line') {
      for (i = 0; i < 4; i++) {
        x = e.x; y = e.y;
        for (r = 1; r <= tg.len; r++) {
          x += DIR[i].x; y += DIR[i].y;
          if (!inB(x, y) || D.TILES[tileAt(st, x, y)].tag === 'wall') break;
          if (x === target.x && y === target.y) return true;
          if (unitAt(st, x, y) || isCoreAt(st, x, y)) break;
        }
      }
      return false;
    }
    if (tg.shape === 'cone' || tg.shape === 'cross') {
      return Math.abs(target.x - e.x) + Math.abs(target.y - e.y) <= tg.len + 1;
    }
    return true;
  }

  function randomEmpty(st, e, radius) {
    var spots = [];
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      if (Math.abs(x - e.x) + Math.abs(y - e.y) > radius) continue;
      if (unitAt(st, x, y) || isCoreAt(st, x, y)) continue;
      var t = D.TILES[tileAt(st, x, y)];
      if (!t.pass || t.hazard || t.tag === 'wall') continue;
      if (st.warns.some(function (w) { return w.x === x && w.y === y; })) continue;
      spots.push({ x: x, y: y });
    }
    if (!spots.length) return null;
    var r = mulberry32(st.rng + st.turn * 31 + e.uid)();
    return spots[Math.floor(r * spots.length) % spots.length];
  }

  function hasSpawn(st, x, y) { return st.spawns.some(function (s) { return s.x === x && s.y === y; }); }

  // 적은 언제나 코어를 노린다. 아군은 길을 막는 방벽일 뿐.
  function nearestTarget(st, e) {
    var d = D.ENEMIES[e.type];
    if (d && d.ai === 'hunt') {
      var a = nearestAlly(st, e);
      if (a) return a;
    }
    return { x: st.core.x, y: st.core.y, core: true };
  }
  function nearestAlly(st, e) {
    var best = null, bd = 999;
    allies(st).forEach(function (a) {
      var d = Math.abs(a.x - e.x) + Math.abs(a.y - e.y);
      if (d < bd) { bd = d; best = { x: a.x, y: a.y, uid: a.uid, ally: true }; }
    });
    return best;
  }

  /* ---------------- 적 턴 ---------------- */
  function enemyPhase(st) {
    if (st.phase !== 'player') return [];
    st._events = [];
    st.phase = 'enemy';
    st.stats.turnCollisions = 0;

    // 1) 예고선 공격 발동 (현재 위치 기준)
    var tele = st.telegraphs.slice();
    tele.forEach(function (tg) {
      var e = byUid(st, tg.uid);
      if (!e || !e.alive) return;
      var d = D.ENEMIES[e.type];
      emit(st, { type: 'fire', uid: e.uid, x: e.x, y: e.y, dir: tg.dir, shape: tg.shape, len: tg.len, dmg: tg.dmg });
      var tiles = teleTiles(st, tg);
      var hitUids = {};
      tiles.forEach(function (c) {
        if (c.wall) return;
        if (isCoreAt(st, c.x, c.y)) {
          hitCore(st, tg.dmg);
          if (e.type === 'coreEater' && e.alive) {
            e.hp = Math.min(e.maxHp, e.hp + tg.dmg);
            emit(st, { type: 'heal', x: e.x, y: e.y, uid: e.uid, amount: tg.dmg });
            st.log.push({ turn: st.turn, text: '코어 이터 — 코어 전력을 빨아들여 체력 +' + tg.dmg });
          }
          return;
        }
        var u = unitAt(st, c.x, c.y);
        if (!u || hitUids[u.uid]) return;
        hitUids[u.uid] = 1;
        var dmgIn = tg.dmg;
        if (u.side === 'ally' && hasRelic(st, 'chill')) dmgIn = Math.max(1, dmgIn - 1);
        dealDamage(st, u, dmgIn, { cause: 'attack' });
        if (u.alive && tg.push) pushChain(st, u, tg.dir, tg.push);
      });
    });
    if (st.phase === 'lose') return st._events;

    // 2) 이동
    foes(st).forEach(function (e) {
      var d = D.ENEMIES[e.type];
      if (e.pin > 0) { e.pin--; return; }
      if (!d || d.ai === 'hold' || !e.move) return;
      var target = nearestTarget(st, e);
      if (!target) return;
      if (d.ai === 'kite') {
        var dist = Math.abs(target.x - e.x) + Math.abs(target.y - e.y);
        if (dist <= 2) {
          var away = stepAway(st, e, target);
          if (away) { e.x = away.x; e.y = away.y; }
        }
        return;
      }
      var path = pathToward(st, e, target, e.move);
      path.forEach(function (p) { e.x = p.x; e.y = p.y; });
    });

    // 3) 소환 타이머
    var news = [];
    st.spawns.forEach(function (s) {
      s.timer--;
      if (s.timer > 0) { news.push(s); return; }
      if (unitAt(st, s.x, s.y) || isCoreAt(st, s.x, s.y)) {
        st.stats.blockSpawn++;
        emit(st, { type: 'block', x: s.x, y: s.y });
        st.log.push({ turn: st.turn, text: '소환 저지 — 균열 위 유닛이 봉쇄' });
        return;
      }
      var c = tileAt(st, s.x, s.y), t = D.TILES[c];
      if (!t.pass) { news.push(s); s.timer = 2; return; }
      var ne = spawnEnemy(st, s.kind, s.x, s.y);
      emit(st, { type: 'spawn', x: s.x, y: s.y, uid: ne.uid, type: s.kind });
    });
    st.spawns = news;

    // 4) 보스 특수 기믹 — 격노 시 강화
    foes(st).forEach(function (e) {
      var d = D.ENEMIES[e.type];
      if (!d || !d.boss) return;
      var extra = e.enraged ? 1 : 0;
      if (e.type === 'forge') {
        for (var fi = 0; fi <= extra; fi++) {
          var spot = randomEmpty(st, e, 2 + fi);
          if (spot) st.warns.push({ x: spot.x, y: spot.y, kind: 'lava', timer: 1 });
        }
      } else if (e.type === 'frost') {
        for (var si = 0; si <= extra; si++) {
          var spot2 = randomEmpty(st, e, 2 + si);
          if (spot2) st.warns.push({ x: spot2.x, y: spot2.y, kind: 'ice', timer: 1 });
        }
      } else if (e.type === 'thorn' && st.spawns.length < (e.enraged ? 5 : 3)) {
        for (var ti = 0; ti <= extra; ti++) {
          var spot3 = randomEmpty(st, e, 3);
          if (spot3) st.spawns.push({ x: spot3.x, y: spot3.y, timer: 3, kind: 'mite', from: e.uid });
        }
      } else if (e.type === 'abyss') {
        for (var ai2 = 0; ai2 <= extra; ai2++) {
          var spotA = randomEmpty(st, e, 2 + ai2);
          if (spotA) st.warns.push({ x: spotA.x, y: spotA.y, kind: 'water', timer: 1 });
        }
      } else if (e.type === 'coreEater') {
        if (e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + 1);
        if (st.spawns.length < (e.enraged ? 4 : 2)) {
          var spot4 = randomEmpty(st, e, 4);
          if (spot4) st.spawns.push({ x: spot4.x, y: spot4.y, timer: 2, kind: 'mite', from: e.uid });
        }
      }
    });
    // 지형 경고 처리
    var keepW = [];
    st.warns.forEach(function (w) {
      w.timer--;
      if (w.timer > 0) { keepW.push(w); return; }
      var occ = unitAt(st, w.x, w.y);
      if (occ || isCoreAt(st, w.x, w.y)) { w.timer = 1; keepW.push(w); return; }
      setTile(st, w.x, w.y, w.kind === 'lava' ? '^' : w.kind === 'water' ? '~' : 'i');
      emit(st, { type: 'terrain', x: w.x, y: w.y, kind: w.kind });
    });
    st.warns = keepW;

    // 웨이브 (오늘의 도전 · 무한 방어)
    if (st.wave && st.turn % st.wave.every === 0) {
      var pool2 = st.wave.pool;
      var placed = 0;
      for (var gy = 0; gy < 2 && placed < st.wave.count; gy++) for (var gx = 0; gx < W && placed < st.wave.count; gx++) {
        var rr = mulberry32(st.rng + st.turn * 77 + gx * 13 + gy)();
        if (rr > 0.45) continue;
        if (unitAt(st, gx, gy) || isCoreAt(st, gx, gy)) continue;
        if (!D.TILES[tileAt(st, gx, gy)].pass) continue;
        var typ = pool2[Math.floor(mulberry32(st.rng + st.turn * 31 + gx * 7)() * pool2.length) % pool2.length];
        var ne2 = spawnEnemy(st, typ, gx, gy);
        emit(st, { type: 'spawn', x: gx, y: gy, uid: ne2.uid, type: typ });
        placed++;
      }
    }
    // 무한 방어: 주기적으로 보스 출현
    if (st.wave && st.wave.bossEvery && st.turn % st.wave.bossEvery === 0) {
      var bpool = ['thorn', 'forge', 'frost'];
      var bt = bpool[Math.floor(st.turn / st.wave.bossEvery - 1) % bpool.length];
      var bspot = null;
      for (var by = 0; by < 2 && !bspot; by++) for (var bx = 0; bx < W; bx++) {
        if (unitAt(st, bx, by) || isCoreAt(st, bx, by)) continue;
        if (!D.TILES[tileAt(st, bx, by)].pass) continue;
        bspot = { x: bx, y: by };
        break;
      }
      if (bspot) {
        var be = spawnEnemy(st, bt, bspot.x, bspot.y);
        chooseTelegraph(st, be);
        emit(st, { type: 'bossWave', x: bspot.x, y: bspot.y, uid: be.uid, name: D.ENEMIES[bt].name });
        st.log.push({ turn: st.turn, text: '보스 출현 — ' + D.ENEMIES[bt].name });
      }
    }

    // 5) 자폭 유닛
    foes(st).slice().forEach(function (e) {
      var d = D.ENEMIES[e.type];
      if (d && d.selfd && e.alive) killUnit(st, e, 'self');
    });

    // 5.5) 불길 피해 · 소화
    tickBurns(st);
    if (st.phase === 'lose') return st._events;

    // 6) 새 예고선
    foes(st).forEach(function (e) { chooseTelegraph(st, e); });

    // 7) 턴 종료
    if (allies(st).length === 0) { st.phase = 'lose'; st.ended = 'squad'; return st._events; }
    if (st.gridPower <= 0) { st.phase = 'lose'; st.ended = 'core'; return st._events; }

    st.turn++;
    if (st.turn > st.turns) {
      st.phase = 'win';
      st.ended = 'clear';
      st.objectiveDone = checkObjective(st);
      return st._events;
    }
    // 플레이어 턴 시작
    st.units.forEach(function (u) {
      if (u.side === 'ally' && u.alive) { u.acted = false; u.moved = false; }
    });
    st.phase = 'player';
    st.undo = [];
    return st._events;
  }

  function stepAway(st, e, target) {
    var best = null, bd = -1;
    for (var i = 0; i < 4; i++) {
      var nx = e.x + DIR[i].x, ny = e.y + DIR[i].y;
      if (!passable(st, e, nx, ny)) continue;
      var d = Math.abs(target.x - nx) + Math.abs(target.y - ny);
      if (d > bd) { bd = d; best = { x: nx, y: ny }; }
    }
    return best;
  }

  function pathToward(st, e, target, steps) {
    var isCore = !!target.core;
    var dest = target;
    if (!isCore) {
      var best = null, bd = 1e9;
      for (var i = 0; i < 4; i++) {
        var ax = target.x + DIR[i].x, ay = target.y + DIR[i].y;
        if (!inB(ax, ay)) continue;
        if (ax === e.x && ay === e.y) { best = { x: ax, y: ay }; bd = 0; break; }
        if (!passable(st, e, ax, ay)) continue;
        var d0 = Math.abs(ax - e.x) + Math.abs(ay - e.y);
        if (d0 < bd) { bd = d0; best = { x: ax, y: ay }; }
      }
      if (!best) return [];
      dest = best;
    }
    var q = [[e.x, e.y]], prev = {}, seen = {};
    seen[e.x + ',' + e.y] = 1;
    var found = null;
    while (q.length) {
      var cur = q.shift(), cx = cur[0], cy = cur[1];
      if (cx === dest.x && cy === dest.y) { found = cx + ',' + cy; break; }
      for (var j = 0; j < 4; j++) {
        var nx = cx + DIR[j].x, ny = cy + DIR[j].y, k = nx + ',' + ny;
        if (seen[k]) continue;
        var isDest = (nx === dest.x && ny === dest.y);
        if (isDest) {
          if (!isCore && !(nx === e.x && ny === e.y) && !passable(st, e, nx, ny)) continue;
        } else {
          if (!passable(st, e, nx, ny)) continue;
          if (isCoreAt(st, nx, ny)) continue;
        }
        seen[k] = 1; prev[k] = cx + ',' + cy;
        q.push([nx, ny]);
      }
    }
    if (!found) return [];
    var path = [], cur2 = found, guard = 0;
    while (cur2 && cur2 !== (e.x + ',' + e.y) && guard++ < 30) {
      var p = cur2.split(',');
      if (!(isCoreAt(st, +p[0], +p[1]))) path.unshift({ x: +p[0], y: +p[1] });
      cur2 = prev[cur2];
    }
    return path.slice(0, steps);
  }

  function checkObjective(st) {
    var o = st.objective; if (!o) return false;
    if (o.kind === 'collisions') return st.stats.collisions >= o.need;
    if (o.kind === 'block_spawn') return st.stats.blockSpawn >= o.need;
    if (o.kind === 'hazard_kills') return st.stats.hazardKills >= o.need;
    if (o.kind === 'no_core_damage') return st.phase === 'win' && st.stats.coreDamage === 0;
    if (o.kind === 'low_core_damage') return st.phase === 'win' && st.stats.coreDamage <= (o.need || 3);
    if (o.kind === 'no_loss') return st.phase === 'win' && st.stats.losses === 0;
    return false;
  }

  /* ---------------- 되돌리기 ---------------- */
  function pushUndo(st, label) {
    var snap = {
      map: st.map.slice(), units: clone(st.units), telegraphs: clone(st.telegraphs),
      spawns: clone(st.spawns), gridPower: st.gridPower, turn: st.turn, phase: st.phase,
      stats: clone(st.stats), label: label
    };
    st.undo.push(snap);
    if (st.undo.length > 24) st.undo.shift();
  }

  function undo(st) {
    if (!st.undo.length) return false;
    var s = st.undo.pop();
    st.map = s.map; st.units = s.units; st.telegraphs = s.telegraphs;
    st.spawns = s.spawns; st.gridPower = s.gridPower; st.turn = s.turn; st.phase = s.phase;
    st.stats = s.stats; st.stats.undone++;
    st._events = [{ type: 'undo' }];
    return true;
  }

  function canUndo(st) { return st.undo.length > 0 && st.phase === 'player'; }

  /* ---------------- 미리보기 ---------------- */
  function preview(st, action) {
    var sim = clone(st);
    sim._events = [];
    var res = applyAction(sim, action, true);
    return { res: res, after: sim, events: sim._events || [] };
  }

  function forecast(st) {
    if (!st || st.phase !== 'player') return null;
    var sim = clone(st);
    sim._events = [];
    var alliesBefore = allies(sim).length;
    var hpBefore = 0;
    allies(sim).forEach(function (u) { hpBefore += u.hp; });
    enemyPhase(sim);
    var hpAfter = 0;
    allies(sim).forEach(function (u) { hpAfter += u.hp; });
    return {
      coreDmg: Math.max(0, st.gridPower - sim.gridPower),
      unitDmg: Math.max(0, hpBefore - hpAfter),
      losses: Math.max(0, alliesBefore - allies(sim).length),
      power: sim.gridPower,
      phase: sim.phase
    };
  }

  function telegraphMap(st) {
    var m = {};
    st.telegraphs.forEach(function (tg) {
      teleTiles(st, tg).forEach(function (c) {
        var k = c.x + ',' + c.y;
        if (!m[k] || m[k].dmg < tg.dmg) m[k] = { x: c.x, y: c.y, dmg: tg.dmg, uid: tg.uid, wall: c.wall };
      });
    });
    return m;
  }

  SS.E = {
    W: W, H: H, DIR: DIR, inB: inB, tileAt: tileAt, unitAt: unitAt, byUid: byUid,
    allies: allies, foes: foes, defOf: defOf, skillOf: skillOf, newBattle: newBattle,
    moveMap: moveMap, pathTo: pathTo, skillTargets: skillTargets, applyAction: applyAction,
    enemyPhase: enemyPhase, preview: preview, undo: undo, canUndo: canUndo,
    pushUndo: pushUndo, teleTiles: teleTiles, telegraphMap: telegraphMap, clone: clone,
    hasRelic: hasRelic, hasSet: hasSet, setCount: setCount, spawnEnemy: spawnEnemy, chooseTelegraph: chooseTelegraph,
    dealDamage: dealDamage, hitCore: hitCore, checkObjective: checkObjective, nearestTarget: nearestTarget,
    dirTo: dirTo, isCoreAt: isCoreAt, setTile: setTile, mulberry32: mulberry32, hasSpawn: hasSpawn, forecast: forecast,
    variantOf: variantOf, VARIANTS: VARIANTS, layoutOf: layoutOf,
    spawnBarrel: spawnBarrel, explode: explode, VARIANTS2: null,
    igniteTile: igniteTile, tickBurns: tickBurns, lavaDmg: lavaDmg, atkDmg: atkDmg, eliteAffix: eliteAffix
  };

  // 스폰용 약한 적
  D.ENEMIES.mite = {
    id: 'mite', name: '스크랩 미트', art: 'e_needler', hp: 1, move: 2, dmg: 1, shape: 'line', len: 1,
    ai: 'advance', range: '근접', threat: '전방 1칸 물기',
    tip: '소환된 잔챙이. 한 방이면 부서집니다.',
    bio: '균열에서 기어 나온 폐품 벌레. 숫자로 밀어붙인다.'
  };
})();
