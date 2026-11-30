/* ============================================================
   스파크 스쿼드 — 렌더 (보드 · 유닛 · 예고선 · 연출)
   ============================================================ */
(function () {
  var E = SS.E, D = SS.data;
  var CSS = 6, CELL = 100;

  var R = SS.R = {};
  var st = null;
  var $board, $units, $ov, $ovTop, $fx, $wrap, $core;
  var unitEls = {};

  SS.asset = function (id) {
    return (SS.assetMap && SS.assetMap[id]) || ('assets/' + id + '.webp');
  };

  R.init = function (state) {
    st = state;
    $board = document.getElementById('board');
    $units = document.getElementById('units');
    $ov = document.getElementById('overlay');
    $ovTop = document.getElementById('overlayTop');
    $fx = document.getElementById('fxLayer');
    $wrap = document.getElementById('boardWrap');
    $core = document.getElementById('coreEl');
    unitEls = {};
    buildBoard();
    R.sync();
  };

  R.setSt = function (s) { st = s; };

  function tileCls(c) {
    var t = D.TILES[c] || {};
    var cls = 'cell';
    if (t.hazard) cls += ' hazard-' + t.hazard;
    if (c === '#') cls += ' wallt';
    if (c === '_') cls += ' chasm';
    if (c === '*') cls += ' crackt';
    if (c === 'i') cls += ' icet';
    if (c === 'c') cls += ' conduct';
    return cls;
  }

  function buildBoard() {
    $board.innerHTML = '';
    for (var y = 0; y < 6; y++) {
      for (var x = 0; x < 6; x++) {
        var c = st.map[y][x];
        var d = document.createElement('div');
        d.className = tileCls(c);
        d.dataset.x = x; d.dataset.y = y;
        var t = D.TILES[c];
        if (t && t.tex) d.style.setProperty('--tex', 'url(' + SS.asset(t.tex) + ')');
        d.innerHTML = '<span class="tick"></span>';
        $board.appendChild(d);
      }
    }
    R.syncTiles();
    positionCore();
  }

  R.syncTiles = function () {
    var cells = $board.children;
    var fires = {};
    (st.burns || []).forEach(function (b) { fires[b.x + ',' + b.y] = 1; });
    for (var y = 0; y < 6; y++) for (var x = 0; x < 6; x++) {
      var d = cells[y * 6 + x];
      var c = st.map[y][x];
      d.className = tileCls(c) + (fires[x + ',' + y] ? ' burning' : '');
      var t = D.TILES[c];
      if (t && t.tex) d.style.setProperty('--tex', 'url(' + SS.asset(t.tex) + ')');
      else d.style.removeProperty('--tex');
    }
  };

  function positionCore() {
    if (!$core) return;
    $core.style.transform = 'translate(' + st.core.x * 100 + '%,' + st.core.y * 100 + '%)';
    $core.classList.toggle('hurt', st.gridPower <= 4);
  }

  /* ---------------- 유닛 ---------------- */
  function unitHTML(u) {
    var d = E.defOf(u);
    var boss = u.boss ? ' boss' : '';
    return '<div class="u-pips"></div>' +
      '<div class="u-body"><img alt="" src="' + SS.asset(d.art) + '" draggable="false"></div>' +
      '<div class="u-foot"><span class="u-name">' + (u.side === 'ally' ? d.name : (u.boss ? d.name : d.name)) + '</span></div>' +
      '<div class="u-threat"></div>' +
      '<div class="u-acted">완료</div>';
  }

  R.sync = function () {
    if (!st) return;
    positionCore();
    // 유닛
    var alive = {};
    st.units.forEach(function (u) {
      if (!u.alive) return;
      alive[u.uid] = 1;
      var el = unitEls[u.uid];
      if (!el) {
        el = document.createElement('div');
        el.className = 'u ' + (u.side === 'ally' ? 'ally' : u.side === 'neutral' ? 'neutral' : 'enemy') + (u.boss ? ' boss' : '') + (u.flyer ? ' flyer' : '');
        el.dataset.uid = u.uid;
        el.style.transform = 'translate(' + u.x * 100 + '%,' + u.y * 100 + '%)';
        el.innerHTML = unitHTML(u);
        $units.appendChild(el);
        unitEls[u.uid] = el;
        requestAnimationFrame(function () { el.classList.add('in'); });
      }
      if (+el.dataset.x !== u.x || +el.dataset.y !== u.y) {
        el.dataset.x = u.x; el.dataset.y = u.y;
        el.style.transform = 'translate(' + u.x * 100 + '%,' + u.y * 100 + '%)';
      }
      var pips = el.querySelector('.u-pips');
      if (pips && (pips.dataset.hp !== u.hp + '/' + u.maxHp)) {
        pips.dataset.hp = u.hp + '/' + u.maxHp;
        var n = Math.min(u.maxHp, 14), html = '';
        for (var pi = 0; pi < n; pi++) html += '<i class="' + (pi < Math.min(u.hp, n) ? 'on' : 'off') + '"></i>';
        pips.innerHTML = html;
      }
      el.classList.toggle('low', u.hp <= 2);
      el.classList.toggle('acted', !!u.acted && u.side === 'ally');
      var tg = st.telegraphs.filter(function (t) { return t.uid === u.uid; })[0];
      el.classList.toggle('armed', !!tg);
      el.classList.toggle('pinned', (u.pin || 0) > 0);
      el.classList.toggle('enraged', !!u.enraged);
      el.classList.toggle('hurtflash', false);
    });
    // 죽은 유닛 정리
    Object.keys(unitEls).forEach(function (uid) {
      if (alive[uid]) return;
      var el = unitEls[uid];
      if (!el.parentNode) { delete unitEls[uid]; return; }
      if (!el.classList.contains('dying')) {
        el.classList.add('dying');
        (function (e) { setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, 340); })(el);
      }
      delete unitEls[uid];
    });
    drawTele();
  };

  R.unitEl = function (uid) { return unitEls[uid]; };
  R.clearUnitEls = function () { Object.keys(unitEls).forEach(function (k) { if (unitEls[k].parentNode) unitEls[k].parentNode.removeChild(unitEls[k]); }); unitEls = {}; };

  /* ---------------- 예고선 ---------------- */
  function arrowPath(cx, cy, dir, size) {
    var d = D.DIR[dir];
    var x1 = cx - d.x * size * 0.55, y1 = cy - d.y * size * 0.55;
    var x2 = cx + d.x * size * 0.75, y2 = cy + d.y * size * 0.75;
    var ang = Math.atan2(d.y, d.x);
    var a1 = ang - 0.62, a2 = ang + 0.62;
    var hx = x2 - Math.cos(ang) * size * 0.42, hy = y2 - Math.sin(ang) * size * 0.42;
    return 'M' + x1 + ' ' + y1 + 'L' + x2 + ' ' + y2 +
      'M' + hx + ' ' + hy + 'L' + (hx + Math.cos(a1) * size * 0.3) + ' ' + (hy + Math.sin(a1) * size * 0.3) +
      'M' + hx + ' ' + hy + 'L' + (hx + Math.cos(a2) * size * 0.3) + ' ' + (hy + Math.sin(a2) * size * 0.3);
  }

  function drawTele() {
    var out = [];
    var seen = {}, seenTg = {};
    st.telegraphs.forEach(function (tg) {
      var e = E.byUid(st, tg.uid);
      if (!e) return;
      var tiles = E.teleTiles(st, tg);
      tiles.forEach(function (c) {
        if (c.wall) return;
        var k = c.x + ',' + c.y;
        var cx = c.x * CELL + CELL / 2, cy = c.y * CELL + CELL / 2;
        out.push('<rect class="tel" x="' + (c.x * CELL + 4) + '" y="' + (c.y * CELL + 4) + '" width="' + (CELL - 8) + '" height="' + (CELL - 8) + '" rx="7"/>');
        if (!seen[k]) {
          seen[k] = 1;
          out.push('<path class="telArrow" d="' + arrowPath(cx, cy, E.dirTo(e, c), 34) + '"/>');
        }
      });
      if (tg.dmg > 1 && !seenTg[tg.uid]) {
        seenTg[tg.uid] = 1;
        out.push('<text class="telDmg" x="' + (e.x * CELL + 24) + '" y="' + (e.y * CELL + 96) + '">' + tg.dmg + '</text>');
      }
    });
    // 지형 경고
    (st.warns || []).forEach(function (w) {
      out.push('<rect class="warnTile ' + w.kind + '" x="' + (w.x * CELL + 8) + '" y="' + (w.y * CELL + 8) + '" width="' + (CELL - 16) + '" height="' + (CELL - 16) + '" rx="8"/>');
      out.push('<text class="warnT" x="' + (w.x * CELL + CELL / 2) + '" y="' + (w.y * CELL + CELL / 2 + 8) + '">' + (w.kind === 'lava' ? '용암' : '결빙') + '</text>');
    });
    // 소환 균열 표시
    st.spawns.forEach(function (s) {
      out.push('<circle class="spawnRing" cx="' + (s.x * CELL + CELL / 2) + '" cy="' + (s.y * CELL + CELL / 2) + '" r="38"/>');
      out.push('<text class="spawnT" x="' + (s.x * CELL + CELL / 2) + '" y="' + (s.y * CELL + CELL / 2 + 9) + '">' + s.timer + '</text>');
    });
    $ov.innerHTML = out.join('');
  }

  /* ---------------- 하이라이트 ---------------- */
  R.highlight = function (opts) {
    opts = opts || {};
    var cells = $board.children;
    for (var i = 0; i < cells.length; i++) {
      var d = cells[i];
      var k = d.dataset.x + ',' + d.dataset.y;
      d.classList.toggle('mrange', !!(opts.move && opts.move[k]));
      d.classList.toggle('trange', !!(opts.target && opts.target[k]));
      d.classList.toggle('hover', !!(opts.hover && opts.hover[k]));
      d.classList.toggle('path', !!(opts.path && opts.path[k]));
      d.classList.toggle('selftile', !!(opts.self && opts.self[k]));
      d.classList.toggle('dead', !!(opts.dead && opts.dead[k]));
    }
  };

  R.selUnit = function (uid) {
    Object.keys(unitEls).forEach(function (k) {
      unitEls[k].classList.toggle('sel', +k === uid);
    });
  };

  /* ---------------- 미리보기 ---------------- */
  R.drawPreview = function (pv, action) {
    var out = [];
    if (!$ovTop) return;
    if (!pv) { $ovTop.innerHTML = ''; return; }
    var before = {};
    st.units.forEach(function (u) { before[u.uid] = u.hp; });
    var after = {};
    (pv.after.units || []).forEach(function (u) { after[u.uid] = u; });
    // 피해/처치 예측
    Object.keys(before).forEach(function (uid) {
      var u = E.byUid(st, +uid);
      if (!u) return;
      var a = after[uid];
      var nhp = a ? a.hp : 0;
      var dmg = before[uid] - nhp;
      if (dmg > 0) {
        var cx = u.x * CELL + CELL / 2, cy = u.y * CELL + CELL / 2;
        out.push('<g class="pv"><circle class="pvRing" cx="' + cx + '" cy="' + cy + '" r="40"/>' +
          '<text class="pvDmg" x="' + cx + '" y="' + (cy + 10) + '">-' + dmg + '</text></g>');
        if (nhp <= 0) out.push('<text class="pvKill" x="' + cx + '" y="' + (cy - 34) + '">처치</text>');
      }
    });
    if (pv.after.gridPower < st.gridPower) {
      out.push('<text class="pvCore" x="' + (st.core.x * CELL + CELL / 2) + '" y="' + (st.core.y * CELL + 22) + '">코어 -' + (st.gridPower - pv.after.gridPower) + '</text>');
    }
    // 이동 경로
    if (action && action.kind === 'move') {
      var u = E.byUid(st, action.uid);
      var mm = E.moveMap(st, u);
      var p = E.pathTo(mm, u, action);
      if (p) {
        var pts = [{ x: u.x, y: u.y }].concat(p);
        out.push('<path class="pvPath" d="' + pts.map(function (q, i) { return (i ? 'L' : 'M') + (q.x * CELL + CELL / 2) + ' ' + (q.y * CELL + CELL / 2); }).join('') + '"/>');
        out.push('<circle class="pvDot" cx="' + (action.x * CELL + CELL / 2) + '" cy="' + (action.y * CELL + CELL / 2) + '" r="13"/>');
      }
    }
    // 밀림·이동 화살표 (위치 변화 추적)
    Object.keys(before).forEach(function (uid) {
      var u = E.byUid(st, +uid);
      var a = after[uid];
      if (!u || !a || a.hp <= 0) return;
      if (u.x === a.x && u.y === a.y) return;
      var x1 = u.x * CELL + CELL / 2, y1 = u.y * CELL + CELL / 2;
      var x2 = a.x * CELL + CELL / 2, y2 = a.y * CELL + CELL / 2;
      var ang = Math.atan2(y2 - y1, x2 - x1);
      var hx = x2 - Math.cos(ang) * 26, hy = y2 - Math.sin(ang) * 26;
      out.push('<path class="pvMove" d="M' + x1 + ' ' + y1 + 'L' + hx + ' ' + hy + '"/>');
      out.push('<path class="pvMoveHead" d="M' + hx + ' ' + hy +
        'L' + (hx - Math.cos(ang - 0.5) * 22) + ' ' + (hy - Math.sin(ang - 0.5) * 22) +
        'M' + hx + ' ' + hy + 'L' + (hx - Math.cos(ang + 0.5) * 22) + ' ' + (hy - Math.sin(ang + 0.5) * 22) + '"/>');
    });
    // 예고선 변화(고스트)
    var afterTele = E.telegraphMap(pv.after);
    var nowTele = E.telegraphMap(st);
    Object.keys(afterTele).forEach(function (k) {
      if (nowTele[k]) return;
      var c = afterTele[k];
      out.push('<rect class="pvTel new" x="' + (c.x * CELL + 6) + '" y="' + (c.y * CELL + 6) + '" width="' + (CELL - 12) + '" height="' + (CELL - 12) + '" rx="6"/>');
    });
    Object.keys(nowTele).forEach(function (k) {
      if (afterTele[k]) return;
      var c = nowTele[k];
      out.push('<rect class="pvTel gone" x="' + (c.x * CELL + 6) + '" y="' + (c.y * CELL + 6) + '" width="' + (CELL - 12) + '" height="' + (CELL - 12) + '" rx="6"/>');
    });
    $ovTop.innerHTML = '<g class="pvg">' + out.join('') + '</g>';
  };

  R.clearPreview = function () { if ($ovTop) $ovTop.innerHTML = ''; drawTele(); };

  /* ---------------- 연출 ---------------- */
  R.fx = function (events) {
    if (!events) return;
    var shake = 0, i;
    events.forEach(function (ev) {
      if (ev.type === 'hit') {
        num(ev.x, ev.y, '-' + ev.dmg, 'dmg');
        flashUnit(ev.uid);
        shake = Math.max(shake, 3);
        spark(ev.x, ev.y, ev.side === 'ally' ? '#ff7f6b' : '#ffd24a', 8);
      } else if (ev.type === 'coreHit') {
        num(ev.x, ev.y, '-' + ev.dmg, 'core');
        shake = Math.max(shake, 7);
        spark(ev.x, ev.y, '#6fe6ff', 12);
      } else if (ev.type === 'collide') {
        burstRing(ev.x, ev.y, '#ffd24a');
        shake = Math.max(shake, 6);
        num(ev.x, ev.y, '충돌', 'collide');
      } else if (ev.type === 'hazard') {
        spark(ev.x, ev.y, ev.kind === 'lava' ? '#ff8a3d' : ev.kind === 'water' ? '#6fd6ff' : '#b98cff', 14);
        shake = Math.max(shake, 5);
      } else if (ev.type === 'kill') {
        puff(ev.x, ev.y, ev.side);
        if (ev.side === 'enemy') num(ev.x, ev.y, '격파', 'kill');
        shake = Math.max(shake, 4);
      } else if (ev.type === 'block') {
        burstRing(ev.x, ev.y, '#7cf0a0');
        num(ev.x, ev.y, '소환 저지', 'block');
      } else if (ev.type === 'spawn') {
        burstRing(ev.x, ev.y, '#ff9a5a');
      } else if (ev.type === 'fire') {
        spark(ev.x, ev.y, '#ff5a4a', 6);
        beamFx(ev);
        shake = Math.max(shake, 3);
      } else if (ev.type === 'explode' || ev.type === 'boom') {
        burstRing(ev.x, ev.y, '#ffb03a');
        spark(ev.x, ev.y, '#ff8a3a', 12);
        shake = Math.max(shake, 8);
      } else if (ev.type === 'lock') {
        burstRing(ev.x, ev.y, '#8fe0b0');
        num(ev.x, ev.y, '고정', 'block');
      } else if (ev.type === 'heal') {
        num(ev.x, ev.y, '+' + ev.amount, 'heal');
        spark(ev.x, ev.y, '#8ff0b4', 8);
      } else if (ev.type === 'ignite') {
        burstRing(ev.x, ev.y, '#ff7a2a');
        spark(ev.x, ev.y, '#ffb03a', 10);
        shake = Math.max(shake, 2);
      } else if (ev.type === 'burn') {
        num(ev.x, ev.y, '-' + ev.dmg, 'dmg');
        flashUnit(ev.uid);
        spark(ev.x, ev.y, '#ff8a3a', 7);
      } else if (ev.type === 'burnout') {
        spark(ev.x, ev.y, '#8a6a4a', 4);
      } else if (ev.type === 'breakwall') {
        burstRing(ev.x, ev.y, '#c8b48a');
        spark(ev.x, ev.y, '#d8c8a8', 12);
        shake = Math.max(shake, 7);
        num(ev.x, ev.y, '분쇄', 'collide');
      } else if (ev.type === 'terrain') {
        burstRing(ev.x, ev.y, ev.kind === 'lava' ? '#ff7a3a' : '#9fe0ff');
      } else if (ev.type === 'burst') {
        burstRing(ev.x, ev.y, '#8fd8ff');
      } else if (ev.type === 'warp' || ev.type === 'leap') {
        spark(ev.x, ev.y, '#c79bff', 10);
        spark(ev.x2 !== undefined ? ev.x2 : ev.to.x, ev.y2 !== undefined ? ev.y2 : ev.to.y, '#c79bff', 10);
      } else if (ev.type === 'chain') {
        chainFx(ev);
        spark(ev.x, ev.y, '#c3b0ff', 6);
        spark(ev.x2, ev.y2, '#c3b0ff', 8);
        shake = Math.max(shake, 3);
      } else if (ev.type === 'enrage') {
        burstRing(ev.x, ev.y, '#ff5a3c');
        spark(ev.x, ev.y, '#ff7a4a', 16);
        shake = Math.max(shake, 9);
        var re = unitEls[ev.uid];
        if (re) {
          re.classList.add('enrage-pulse');
          setTimeout(function () { re.classList.remove('enrage-pulse'); }, 1600);
        }
        num(ev.x, ev.y, '격노', 'core');
      }
    });
    if (shake) {
      $wrap.classList.remove('shake');
      void $wrap.offsetWidth;
      $wrap.style.setProperty('--shake', shake + 'px');
      $wrap.classList.add('shake');
      setTimeout(function () { $wrap.classList.remove('shake'); }, 260);
    }
  };

  function chainFx(ev) {
    if (!$fx) return;
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 600 600');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('class', 'beamSvg');
    var x1 = ev.x * CELL + CELL / 2, y1 = ev.y * CELL + CELL / 2;
    var x2 = ev.x2 * CELL + CELL / 2, y2 = ev.y2 * CELL + CELL / 2;
    var dx = x2 - x1, dy = y2 - y1;
    var d = 'M' + x1 + ' ' + y1;
    var n = 5;
    for (var i = 1; i <= n; i++) {
      var t = i / n;
      var px = x1 + dx * t + (i < n ? (Math.random() - 0.5) * 34 : 0);
      var py = y1 + dy * t + (i < n ? (Math.random() - 0.5) * 34 : 0);
      d += 'L' + px.toFixed(1) + ' ' + py.toFixed(1);
    }
    svg.innerHTML = '<path class="chainArc" d="' + d + '"/>';
    $fx.appendChild(svg);
    setTimeout(function () { if (svg.parentNode) svg.parentNode.removeChild(svg); }, 420);
  }

  function beamFx(ev) {
    if (!$fx) return;
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 600 600');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('class', 'beamSvg');
    var cx = ev.x * CELL + CELL / 2, cy = ev.y * CELL + CELL / 2;
    var d = D.DIR[ev.dir || 0], len = (ev.len || 1) * CELL;
    var inner = '';
    if (ev.shape === 'line') {
      inner = '<path class="beam" d="M' + cx + ' ' + cy + 'L' + (cx + d.x * len) + ' ' + (cy + d.y * len) + '"/>';
    } else if (ev.shape === 'cross') {
      inner = [[0, -1], [1, 0], [0, 1], [-1, 0]].map(function (v) {
        return '<path class="beam" d="M' + cx + ' ' + cy + 'L' + (cx + v[0] * len) + ' ' + (cy + v[1] * len) + '"/>';
      }).join('');
    } else if (ev.shape === 'cone') {
      var px = -d.y, py = d.x, w = len * 0.55;
      inner = '<path class="beam" d="M' + cx + ' ' + cy + 'L' + (cx + d.x * len + px * w) + ' ' + (cy + d.y * len + py * w) +
        'L' + (cx + d.x * len - px * w) + ' ' + (cy + d.y * len - py * w) + 'Z"/>';
    } else {
      inner = '<circle class="beamCircle" cx="' + cx + '" cy="' + cy + '" r="' + (len * 1.6) + '"/>';
    }
    svg.innerHTML = inner;
    $fx.appendChild(svg);
    setTimeout(function () { if (svg.parentNode) svg.parentNode.removeChild(svg); }, 460);
  }

  function pct(x, y) { return { l: (x + 0.5) * 100 / 6, t: (y + 0.5) * 100 / 6 }; }

  function flashUnit(uid) {
    var el = unitEls[uid];
    if (!el) return;
    el.classList.remove('hitflash');
    void el.offsetWidth;
    el.classList.add('hitflash');
    setTimeout(function () { el.classList.remove('hitflash'); }, 240);
  }

  function num(x, y, text, cls) {
    var p = pct(x, y);
    var el = document.createElement('div');
    el.className = 'fnum ' + (cls || '');
    el.textContent = text;
    el.style.left = p.l + '%';
    el.style.top = p.t + '%';
    $fx.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 900);
  }

  function spark(x, y, color, n) {
    var p = pct(x, y);
    for (var i = 0; i < n; i++) {
      var el = document.createElement('div');
      el.className = 'fspark';
      el.style.left = p.l + '%';
      el.style.top = p.t + '%';
      el.style.background = color;
      var ang = Math.random() * Math.PI * 2, dist = 10 + Math.random() * 26;
      el.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      el.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
      $fx.appendChild(el);
      (function (e) { setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, 480); })(el);
    }
  }

  function burstRing(x, y, color) {
    var p = pct(x, y);
    var el = document.createElement('div');
    el.className = 'fring';
    el.style.left = p.l + '%';
    el.style.top = p.t + '%';
    el.style.borderColor = color;
    $fx.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 460);
  }

  function puff(x, y, side) {
    var p = pct(x, y);
    for (var i = 0; i < 10; i++) {
      var el = document.createElement('div');
      el.className = 'fpuff ' + (side === 'ally' ? 'ally' : '');
      el.style.left = p.l + '%';
      el.style.top = p.t + '%';
      var ang = Math.random() * Math.PI * 2, dist = 6 + Math.random() * 22;
      el.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      el.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
      el.style.width = el.style.height = (5 + Math.random() * 9) + 'px';
      $fx.appendChild(el);
      (function (e) { setTimeout(function () { if (e.parentNode) e.parentNode.removeChild(e); }, 600); })(el);
    }
  }

  R.fxText = function (x, y, text, cls) { num(x, y, text, cls); };
  R.pct = pct;
})();
