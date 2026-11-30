/* ============================================================
   스파크 스쿼드 — UI · 화면 흐름
   ============================================================ */
(function () {
  var D = SS.data, E = SS.E, R = SS.R;
  var SAVE_KEY = 'sparkSquad.save.v1';
  var RUN_KEY = 'sparkSquad.run.v1';
  var $ = function (id) { return document.getElementById(id); };

  var UI = SS.UI = {};
  var save = loadSave();
  var run = null, st = null;
  var sel = null, armed = null, pending = null, busy = false;

  UI.openMap = function () { openMap(); };
  UI.openNode = function (id) { var o = D.nodeById(run.sector, id); if (o) openNode(o); };
  UI.rushBrief = function () { rushBrief(); };
  UI.st = function () { return st; };
  UI.run = function () { return run; };
  UI.sel = function () { return sel; };

  /* ---------------- 저장 ---------------- */
  function loadSave() {
    var d = { sound: true, bgm: true, bgmVol: 1, sfxVol: 1, haptics: true, reduceMotion: false, tutorialDone: false, ach: {}, seenEnemies: {}, seenRelics: {}, bestSector: 0, clears: 0, runs: 0, dailyBest: 0, endlessBest: 0, dailyDate: '', ascUnlocked: 0, lifeKills: 0, lifeCollisions: 0, lifeHazards: 0, rushBest: 0, rushClears: 0, shopBuys: 0, scrapBest: 0, seedLog: [], shards: 0, meta: {}, history: [], mapHint: false };
    try {
      var s = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
      for (var k in d) if (s[k] === undefined) s[k] = d[k];
      return s;
    } catch (e) { return d; }
  }
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { } }
  UI.save = function () { return save; };
  UI.persist = persist;
  function metaLv(id) { return (save.meta && save.meta[id]) || 0; }
  function priceCut() { return 1 - 0.08 * metaLv('trade'); }

  /* ---------------- 진행 중인 작전 자동 저장 (v1.9) ---------------- */
  var saveTimer = null;

  function persistRunNow() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    if (!run) return;
    // 전투 연출(적 턴) 중에는 직전 플레이어 턴 상태를 유지한다.
    if (st && st.phase !== 'player') return;
    var snap = { v: 1, ts: Date.now(), run: run, st: null };
    if (st) {
      var copy = {};
      for (var k in st) copy[k] = st[k];
      copy._events = [];
      copy.undo = (st.undo || []).slice(-4);
      snap.st = copy;
    }
    try { localStorage.setItem(RUN_KEY, JSON.stringify(snap)); } catch (e) { }
  }

  function scheduleRunSave() {
    if (!run || saveTimer) return;
    saveTimer = setTimeout(function () { saveTimer = null; persistRunNow(); }, 140);
  }

  function loadRunSave() {
    try {
      var s = JSON.parse(localStorage.getItem(RUN_KEY) || 'null');
      if (!s || !s.run || !s.run.squad) return null;
      if (s.run.v !== 2) { try { localStorage.removeItem(RUN_KEY); } catch (e) { } return null; }
      return s;
    } catch (e) { return null; }
  }

  function clearRunSave() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    try { localStorage.removeItem(RUN_KEY); } catch (e) { }
  }

  UI.saveRun = persistRunNow;
  UI.loadRunSave = loadRunSave;
  UI.clearRunSave = clearRunSave;

  function updateContinue() {
    var b = $('btn-continue');
    if (!b) return;
    var s = loadRunSave();
    if (!s) { b.style.display = 'none'; return; }
    var r = s.run;
    var sec = D.SECTORS[r.sector] || D.SECTORS[0];
    var mis = s.st ? s.st.mission : null;
    var title = r.daily ? (r.endless ? '무한 방어 이어하기' : '오늘의 도전 이어하기')
      : r.mode === 'rush' ? '보스 러시 이어하기' : '작전 이어하기';
    b.style.display = '';
    b.querySelector('b').textContent = title;
    var sub = $('continueSub');
    if (sub) {
      sub.textContent = r.daily
        ? '버틴 턴 ' + Math.max(0, (s.st ? s.st.turn - 1 : 0)) + ' · 방어막 ' + (s.st ? s.st.gridPower : r.gridPower)
        : r.mode === 'rush'
          ? '보스 러시 ' + Math.min(4, (r.rushRound || 0) + 1) + '/4' + (mis ? ' · ' + mis.name : '') + '  ·  방어막 ' + (s.st ? s.st.gridPower : r.gridPower)
          : sec.name + ' · ' + (mis ? mis.name : '경로 선택') + '  ·  ' + (s.st ? 'T' + Math.min(s.st.turn, s.st.turns) + '/' + s.st.turns + ' · 방어막 ' + s.st.gridPower : '작전 지도') + (r.ascension ? ' · 위험도 ' + r.ascension : '');
    }
  }

  function resumeSaved() {
    var s = loadRunSave();
    if (!s) { updateContinue(); return; }
    run = s.run;
    run.relics = run.relics || [];
    run.upgrades = run.upgrades || {};
    run.cleared = run.cleared || [];
    run.history = run.history || [];
    run.path = run.path || [];
    run.scrap = run.scrap || 0;
    run.stats = run.stats || { kills: 0, collisions: 0, hazardKills: 0, blockSpawn: 0, losses: 0, turns: 0, battles: 0 };
    run.squad = run.squad || ['ram', 'hook', 'swap'];
    if (s.st && s.st.map && s.st.units) {
      st = s.st;
      st._events = [];
      st.undo = st.undo || [];
      st.log = st.log || [];
      st.warns = st.warns || [];
      st.spawns = st.spawns || [];
      st.telegraphs = st.telegraphs || [];
      st.burns = st.burns || [];
      st.relics = st.relics || run.relics;
      sel = null; armed = null; pending = null; busy = false;
      show('scr-battle');
      mountBattle();
      SS.audio.music(battleTrack(st));
      banner('작전 이어하기', st.mission.name + ' · T' + st.turn + ' / ' + st.turns, 1500);
      SS.audio.play('start');
      var first = E.allies(st).filter(function (u) { return !u.acted; })[0];
      if (first) selectUnit(first.uid);
    } else {
      st = null;
      if (run.mode === 'rush') { showRushMap(); return; }
      openMap();
      flash('이어서 작전을 진행합니다.');
    }
  }

  /* ---------------- 화면 ---------------- */
  function dur(ms) { return save.reduceMotion ? Math.min(90, ms) : ms; }
  function show(id) {
    ['scr-title', 'scr-map', 'scr-battle'].forEach(function (s) {
      $(s).classList.toggle('active', s === id);
    });
  }

  /* ---------------- 타이틀 ---------------- */
  function initTitle() {
    updateContinue();
    var best = $('bestLine');
    var parts = [];
    if (save.clears) parts.push('완주 ' + save.clears + '회');
    if (save.bestSector) parts.push('최고 섹터 ' + save.bestSector);
    if (save.dailyBest) parts.push('도전 최고 ' + save.dailyBest + '턴');
    if (save.rushBest) parts.push('보스 러시 ' + save.rushBest + '/4');
    best.textContent = parts.length ? parts.join('  ·  ') : '첫 작전을 시작하세요';
    var ts = $('titleSquad');
    if (ts) ts.innerHTML = ['ram', 'hook', 'swap', 'pin', 'nova', 'volt', 'blaze'].map(function (k) {
      return '<img src="' + SS.asset(D.PILOTS[k].art) + '" alt="' + D.PILOTS[k].name + '">';
    }).join('');
    $('btn-continue').onclick = function () {
      SS.audio.play('click');
      resumeSaved();
    };
    $('btn-start').onclick = function () {
      SS.audio.play('click');
      var s = loadRunSave();
      if (!s) { showRoster(); return; }
      var r = s.run;
      modal('<div class="mhead"><div class="mtitle"><small>IN PROGRESS</small>진행 중인 작전</div></div>' +
        '<div class="mbody"><p>' + (D.SECTORS[r.sector] || D.SECTORS[0]).name + ' 진행 중인 작전 기록이 남아 있습니다.</p>' +
        '<p style="color:var(--muted);font-size:.78rem">새 작전을 시작하면 이어하기 기록은 사라집니다.</p></div>' +
        '<div class="mfoot"><button class="btn ghost" data-x="close">취소</button><button class="btn ghost" data-x="resume">이어하기</button><button class="btn primary" data-x="fresh">새로 시작</button></div>',
        {
          resume: function () { closeModal(); resumeSaved(); },
          fresh: function () { closeModal(); clearRunSave(); showRoster(); }
        });
    };
    var metaBtn = $('btn-meta');
    if (metaBtn) {
      metaBtn.textContent = save.shards ? '강화 ◈' + save.shards : '강화';
      metaBtn.onclick = function () { SS.audio.play('click'); showMeta(); };
    }
    $('btn-codex').onclick = function () { SS.audio.play('click'); showCodex(); };
    $('btn-stats').onclick = function () { SS.audio.play('click'); showStats(); };
    $('btn-settings').onclick = function () { SS.audio.play('click'); showSettings(); };
    var dailyBtn = $('btn-daily');
    if (dailyBtn) {
      dailyBtn.onclick = function () { SS.audio.play('click'); startDaily(); };
      var di = dailyInfo();
      dailyBtn.textContent = '오늘의 도전 · ' + di.mod.name;
    }
    var endlessBtn = $('btn-endless');
    if (endlessBtn) {
      endlessBtn.style.display = save.clears > 0 ? '' : 'none';
      endlessBtn.onclick = function () { SS.audio.play('click'); startEndless(); };
    }
    var rushBtn = $('btn-rush');
    if (rushBtn) {
      rushBtn.onclick = function () { SS.audio.play('click'); showRoster('rush'); };
      var rl = $('rushSub');
      if (rl) rl.textContent = save.rushBest ? '최고 ' + save.rushBest + '/4 · 완주 ' + (save.rushClears || 0) + '회' : '4연속 보스전';
    }
  }

  function showRoster(mode) {
    var picked = ['ram', 'hook', 'swap'];
    var keys = ['ram', 'hook', 'swap', 'pin', 'nova', 'volt', 'blaze'];
    var pickedAsc = 0;
    var ascMax = Math.min(5, save.ascUnlocked || 0);
    var rush = mode === 'rush';
    function cardHtml(k) {
      var p = D.PILOTS[k], on = picked.indexOf(k) >= 0;
      return '<button class="pick' + (on ? ' on' : '') + '" data-p="' + k + '">' +
        '<img src="' + SS.asset(p.art) + '" alt="">' +
        '<div class="pk"><div class="pn">' + p.name + '<small>' + p.call + '</small></div>' +
        '<div class="pr">' + p.role + ' · HP ' + p.hp + ' · 이동 ' + p.move + '</div>' +
        '<div class="ps">' + p.skills.map(function (sid) { return D.SKILLS[sid].name; }).join(' · ') + '</div>' +
        (p.passive ? '<div class="pp">특성 · ' + p.passive.name + ' — ' + p.passive.desc + '</div>' : '') +
        '</div>' +
        '<span class="pk-chk">' + (on ? '✓' : '') + '</span></button>';
    }
    function refresh() {
      $('mbox').querySelectorAll('.pick').forEach(function (el) {
        var on = picked.indexOf(el.dataset.p) >= 0;
        el.classList.toggle('on', on);
        el.querySelector('.pk-chk').textContent = on ? '✓' : '';
      });
      $('mbox').querySelectorAll('.asc-chip').forEach(function (el) {
        el.classList.toggle('on', +el.dataset.asc === pickedAsc);
      });
      var ascDesc = $('mbox').querySelector('#ascDesc');
      if (ascDesc) {
        var parts = [];
        for (var ai = 1; ai <= pickedAsc; ai++) if (D.ASC[ai]) parts.push(D.ASC[ai].desc);
        ascDesc.textContent = parts.length ? '누적 — ' + parts.join(' · ') : D.ASC[0].desc;
      }
      var go = $('mbox').querySelector('#btn-launch');
      go.disabled = picked.length !== 3;
      go.textContent = picked.length === 3 ? '출격' : picked.length + ' / 3기 선택';
    }
    function ascHtml() {
      return '<div class="asc-row"><div class="asc-head"><span class="h">위험도</span><span class="asc-desc" id="ascDesc"></span></div>' +
        '<div class="asc-chips">' + D.ASC.map(function (a) {
          var lock = a.lv > ascMax;
          return '<button class="asc-chip' + (lock ? ' locked' : '') + '" data-asc="' + a.lv + '"' + (lock ? ' disabled' : '') + '>' + (lock ? '🔒 ' : '') + a.lv + '</button>';
        }).join('') + '</div></div>';
    }
    var box = modal('<div class="mhead"><div><div class="mtitle"><small>' + (rush ? 'BOSS RUSH' : 'SQUAD') + '</small>' + (rush ? '보스 러시 분대' : '분대 편성') + '</div></div>' +
      '<button class="iconBtn" data-x="close">✕</button></div>' +
      '<div class="mbody"><p>' + (rush
        ? '<b>4연속 보스전</b>에 나설 <b>3기</b>를 고르세요. 전투 사이에 보급을 고르고 방어막 +3을 받습니다. 코어가 무너지면 즉시 종료됩니다.'
        : '<b>7기 중 3기</b>를 골라 출격하세요. 1섹터를 돌파하면 <b>노바</b>가 합류합니다(이미 편성했다면 합류하지 않음).') + '</p>' +
      '<div class="roster">' + keys.map(cardHtml).join('') + '</div>' +
      (rush ? '' : ascHtml()) +
      '<div class="seedrow"><span>시드</span><input id="seedInput" inputmode="numeric" maxlength="6" placeholder="자동" aria-label="시드 직접 입력"><small>친구와 같은 지도로 겨루려면 시드를 적으세요</small></div>' +
      '<div class="tipbox">' + (rush ? '보스는 HP 50% 이하에서 격노합니다. 러시 단계가 오를수록 보스 체력이 +2씩 강화됩니다.' : D.TIPS[0]) + '</div></div>' +
      '<div class="mfoot"><button class="btn ghost" data-x="close">취소</button><button class="btn primary" id="btn-launch">' + (rush ? '러시 개시' : '출격') + '</button></div>');
    box.querySelectorAll('.asc-chip').forEach(function (el) {
      el.addEventListener('click', function () {
        if (el.disabled) return;
        pickedAsc = +el.dataset.asc;
        SS.audio.play('select');
        refresh();
      });
    });
    box.querySelectorAll('.pick').forEach(function (el) {
      el.addEventListener('click', function () {
        var k = el.dataset.p, i = picked.indexOf(k);
        if (i >= 0) { if (picked.length > 1) picked.splice(i, 1); }
        else if (picked.length < 3) picked.push(k);
        else { picked.shift(); picked.push(k); }
        SS.audio.play('select');
        refresh();
      });
    });
    box.querySelector('#btn-launch').addEventListener('click', function () {
      if (picked.length !== 3) return;
      var seedEl = box.querySelector('#seedInput');
      var sd = seedEl ? parseInt(seedEl.value, 10) : NaN;
      var opts = { mode: rush ? 'rush' : 'campaign' };
      if (!isNaN(sd) && sd > 0) opts.seed = sd % 1000000;
      closeModal();
      newRun(picked.slice(), pickedAsc, opts);
    });
    refresh();
  }

  function newRun(picked, ascension, opts) {
    clearRunSave();
    var asc = ascension || 0;
    opts = opts || {};
    var mode = opts.mode || 'campaign';
    run = {
      v: 2,
      mode: mode,
      seed: opts.seed || ((Date.now() % 900000) + 1000),
      sector: 0, node: 0, path: [],
      gridPower: (mode === 'rush' ? 10 + 2 * metaLv('rush') : 10 + metaLv('core')) - (asc >= 2 ? 2 : 0),
      maxGridPower: 12 - (asc >= 2 ? 2 : 0),
      ascension: asc,
      metaHull: metaLv('hull'),
      scrap: metaLv('scrap') * 12,
      prof: {}, hpBonus: 0,
      relics: [], upgrades: {},
      squad: (picked && picked.length ? picked.slice() : ['ram', 'hook', 'swap']),
      cleared: [], history: [], rushRound: 0,
      stats: { kills: 0, collisions: 0, hazardKills: 0, blockSpawn: 0, losses: 0, turns: 0, battles: 0 }
    };
    if (metaLv('relic')) {
      var pool0 = Object.keys(D.RELICS);
      var r0 = pool0[Math.floor(Math.random() * pool0.length)];
      run.relics.push(r0);
      save.seenRelics[r0] = 1;
    }
    save.runs++;
    persist();
    if (mode === 'rush') { showRushMap(); return; }
    openMap();
  }

  /* ---------------- 작전 지도 ---------------- */
  function trackPath(si) { return (run.paths && run.paths[si]) || []; }

  function openMap() {
    show('scr-map');
    SS.audio.music('map');
    var wrap = $('mapSectors');
    wrap.innerHTML = D.SECTORS.map(function (s, si) {
      var cur = si === run.sector;
      var past = si < run.sector;
      var track = D.TRACK(si);
      var chosen = trackPath(si);
      var rows = track.map(function (stage) {
        var stageState = past ? 'past' : si > run.sector ? 'lock' : (stage.stage < run.node ? 'past' : stage.stage === run.node ? 'cur' : 'lock');
        var opts = stage.opts.map(function (o) {
          var pick = chosen[stage.stage] === o.id;
          var state = pick ? 'done' : stageState === 'past' ? 'skip' : stageState === 'lock' ? 'lock' : 'cur';
          var nt = D.NODE_TYPES[o.kind];
          var body = '<span class="ni">' + (state === 'done' ? '✓' : state === 'cur' ? '▶' : '·') + '</span>' +
            '<span class="nn">' + o.name + '</span>' +
            '<span class="nd">' + nt.tag + '</span>';
          return state === 'cur'
            ? '<button class="node ' + state + ' k-' + o.kind + '" data-node="' + o.id + '">' + body + '</button>'
            : '<div class="node ' + state + ' k-' + o.kind + '">' + body + '</div>';
        }).join('');
        var lbl = stage.stage === 3 ? 'BOSS' : ('0' + (stage.stage + 1));
        return '<div class="stage ' + stageState + (stage.stage === 3 ? ' boss-stage' : '') + (chosen[stage.stage] ? ' picked' : '') + '"><span class="stage-lbl">' + lbl + '</span>' +
          '<div class="stage-opts n' + stage.opts.length + '">' + opts + '</div></div>';
      }).join('');
      return '<div class="sec panel ' + (cur ? 'cur' : '') + (past ? ' done' : '') + (si > run.sector ? ' future' : '') + '" style="--secbg:url(' + SS.asset(s.bg) + ')">' +
        '<div class="sec-top"><div class="sec-name"><small>' + s.sub + '</small>' + s.name + '</div>' +
        '<div class="sec-tag ' + (past ? 'ok' : cur ? 'cur' : '') + '">' + (past ? '돌파' : cur ? '진행 중' : '대기') + '</div></div>' +
        '<div class="sec-desc">' + s.desc + '</div>' +
        '<div class="stages">' + rows + '</div></div>';
    }).join('');

    var pills = '';
    for (var i = 0; i < run.maxGridPower; i++) pills += '<i class="' + (i < run.gridPower ? (run.gridPower <= 4 ? 'crit' : 'on') : '') + '"></i>';
    $('mapCore').innerHTML = pills;
    $('mapCoreN').textContent = run.gridPower + '/' + run.maxGridPower;
    var sc = $('mapScrap');
    if (sc) sc.innerHTML = '<b>' + (run.scrap || 0) + '</b> SCRAP';
    var sum = $('mapSummary');
    if (sum) sum.textContent = '유물 ' + run.relics.length + ' · 강화 ' + Object.keys(run.upgrades).length + ' · 격파 ' + (run.stats.kills || 0) + (run.ascension ? ' · 위험도 ' + run.ascension : '');

    var rl = run.relics.map(function (id) { return '<button class="rtag rbtn" data-relic="' + id + '">' + D.RELICS[id].name + '</button>'; }).join('');
    if (!rl) rl = '<span class="rtag empty">유물 없음</span>';
    $('mapLoadout').innerHTML =
      '<div class="h">분대 · 유물</div>' +
      '<div class="squad-row" style="margin-top:.35rem">' + run.squad.map(function (p) {
        var lv = profLevel(p);
        return '<span class="pchip"><img src="' + SS.asset(D.PILOTS[p].art) + '" alt=""><span>' + D.PILOTS[p].name + (lv > 1 ? ' <b class="lv">L' + lv + '</b>' : '') + '</span></span>';
      }).join('') + '</div>' +
      '<div class="relic-row" style="margin-top:.4rem">' + rl + '</div>' +
      '<div class="relic-row" style="margin-top:.4rem">' + setChips(run.relics) + '</div>';

    var rules = $('mapRules');
    if (rules) {
      rules.innerHTML = '<div class="h">핵심 규칙</div><ul class="rules">' +
        '<li>매 단계 <b>경로를 고릅니다</b>. 정예전은 적이 강화되는 대신 스크랩과 유물이 두둑합니다.</li>' +
        '<li><b>상점·정비소</b>는 전투 없이 지나가며 스크랩으로 유물·수리·강화를 삽니다.</li>' +
        '<li><b>예고선</b>은 적을 밀거나 당기면 함께 움직입니다. 적끼리 맞히면 오사가 됩니다.</li>' +
        '</ul>';
    }

    $('mapLoadout').querySelectorAll('.rbtn').forEach(function (el) {
      el.addEventListener('click', function () { SS.audio.play('click'); showRelic(el.dataset.relic); });
    });
    wrap.querySelectorAll('.node[data-node]').forEach(function (el) {
      el.addEventListener('click', function () {
        var o = D.nodeById(run.sector, el.dataset.node);
        if (!o) return;
        SS.audio.play('click');
        openNode(o);
      });
    });

    var stage = D.TRACK(run.sector)[run.node];
    var first = stage ? stage.opts[0] : null;
    var btn = $('btn-enter');
    if (first) {
      btn.textContent = (first.kind === 'shop' ? '상점 열기' : first.kind === 'rest' ? '정비소 입장' : first.kind === 'boss' ? '보스전 개시' : '작전 개시') + ' — ' + first.name;
      btn.disabled = false;
      btn.onclick = function () { SS.audio.play('click'); openNode(first); };
    } else {
      btn.textContent = '작전 완료';
      btn.disabled = true;
    }
    $('btn-map-menu').onclick = function () { SS.audio.play('click'); showSettings(); };
    scheduleRunSave();
    if (!save.mapHint && run.mode !== 'rush') {
      save.mapHint = true; persist();
      (function () {
        modal('<div class="mhead"><div class="mtitle"><small>OPERATION MAP</small>경로를 고르세요</div></div>' +
          '<div class="mbody"><p>섹터마다 <b>01 · 02 · 03 · BOSS</b> 네 단계가 있고, 단계마다 갈래가 있습니다.</p>' +
          '<div class="objrow" style="margin-top:.35rem"><span class="dot"></span><b>01·02</b> 일반 전투 / 정예전 / 사건 — 정예는 위험하지만 스크랩 2배</div>' +
          '<div class="objrow" style="margin-top:.25rem"><span class="dot"></span><b>03</b> 스크랩 상점 / 정비소 — 전투 없이 보급</div>' +
          '<div class="objrow" style="margin-top:.25rem"><span class="dot"></span><b>BOSS</b> 섹터 보스</div>' +
          '<div class="tipbox">금색으로 빛나는 노드를 탭하면 그 경로로 진행합니다. 지나간 섹터는 선택한 경로만 남습니다.</div></div>' +
          '<div class="mfoot"><button class="btn primary" data-x="ok">알겠습니다</button></div>',
          { ok: function () { closeModal(); } });
      })();
    }
  }

  function openNode(node) {
    if (node.kind === 'shop') { showShop(); return; }
    if (node.kind === 'rest') { showRest(); return; }
    if (node.kind === 'event') { showEvent(node); return; }
    showBriefing(node);
  }

  function pickNode(node) {
    run.paths = run.paths || {};
    var arr = run.paths[run.sector] = run.paths[run.sector] || [];
    arr[run.node] = node.id;
    persistRunNow();
  }

  function currentStage() { return D.TRACK(run.sector)[run.node] || null; }

  /* ---------------- 브리핑 ---------------- */
  function showBriefing(node) {
    var m = D.MISSIONS.filter(function (x) { return x.id === node.mission; })[0];
    if (!m) { return; }
    var elite = node.kind === 'elite';
    var seen = {};
    var eps = m.enemies.map(function (e) {
      if (seen[e[0]]) return '';
      seen[e[0]] = 1;
      var d = D.ENEMIES[e[0]];
      return '<span class="epv"><img src="' + SS.asset(d.art) + '" alt="">' + d.name + ' <small>' + d.threat + '</small></span>';
    }).join('');
    var sec = D.SECTORS[m.sector];
    var vv = E.variantOf(run.seed, m.id, !!m.boss);
    modal(
      '<div class="mhead"><div><div class="mtitle"><small>' + sec.sub + ' · ' + sec.name + '</small>' + (elite ? '정예 · ' : '') + m.name + '</div></div>' +
      '<button class="iconBtn" data-x="close">✕</button></div>' +
      '<div class="mbody"><p>' + m.brief + '</p>' +
      (elite ? (function () {
        var af = E.eliteAffix(run.seed, m.id);
        return '<div class="variant elite"><span>정예 부대</span><b>적 체력 +1 · ' + af.name + '</b> — ' + af.desc + ' · 승리 시 스크랩 2배, 보너스 유물</div>';
      })() : '') +
      '<div class="objrow" style="margin-top:.5rem"><span class="dot"></span>목표 · ' + m.turns + '턴 버티기</div>' +
      '<div class="objrow" style="margin-top:.3rem"><span class="dot"></span>보너스 · ' + m.objective.text + '</div>' +
      (m.alts && m.alts.length ? '<div class="objrow" style="margin-top:.3rem"><span class="dot"></span>지형 배치 ' + (E.layoutOf(run.seed, m) ? 'B' : 'A') + ' — 시드별로 달라집니다</div>' : '') +
      (m.boss ? '<div class="objrow" style="margin-top:.3rem"><span class="dot"></span>보스 · HP 50% 이하에서 <b style="color:var(--red)">격노</b> (공격 범위 확대)</div>' : '') +
      (vv ? '<div class="variant"><span>돌발 변형</span><b>' + vv.name + '</b> · ' + vv.desc + '</div>' : '') +
      '<div class="enemy-preview">' + eps + '</div>' +
      '<div class="tipbox">' + m.tip + '</div></div>' +
      '<div class="mfoot"><button class="btn ghost" data-x="close">취소</button><button class="btn primary" data-x="go">전투 시작</button></div>',
      {
        go: function () { closeModal(); pickNode(node); startBattle(m.id, { elite: elite }); }
      }
    );
  }

  /* ---------------- 전투 시작 ---------------- */
  function startBattle(missionId, opts) {
    opts = opts || {};
    if (opts.elite) opts.noVariant = true;
    st = E.newBattle(run, missionId, opts);
    sel = null; armed = null; pending = null; busy = false;
    show('scr-battle');
    mountBattle();
    var sec = D.SECTORS[st.sector];
    banner(sec.sub + ' · ' + st.mission.name + (st.elite ? ' · 정예' : ''), sec.name, 1500);
    SS.audio.play('start');
    SS.audio.music(battleTrack(st));
    if (st.mission.boss) {
      var bm = st.mission;
      clearTimeout(banner._t);
      banner('', '', 1);
      setTimeout(function () { if (st || bm) showBossIntro(bm); }, 380);
      setTimeout(function () {
        banner(sec.sub + ' · ' + bm.name, sec.name, 1500);
      }, 4200);
    }
    if (!save.tutorialDone && missionId === 's1a' && !st.elite) setTimeout(function () { showTutorial(0); }, 700);
    else { var first = E.allies(st)[0]; if (first) selectUnit(first.uid); }
  }

  function battleTrack(state) {
    if (state.mission && state.mission.boss) return 'boss';
    return ['battle', 'battle', 'frost', 'orbit', 'abyss'][state.sector] || 'battle';
  }

  function mountBattle() {
    var sec = D.SECTORS[st.sector] || D.SECTORS[0];
    $('battleBg').style.backgroundImage = 'url(' + SS.asset(sec.bg) + ')';
    $('coreImg').src = SS.asset('obj_core');
    R.clearUnitEls();
    R.init(st);
    fitBoard();
    markSeen();
    renderAll();
    requestAnimationFrame(function () { fitBoard(); requestAnimationFrame(fitBoard); });
  }

  function markSeen() {
    st.units.forEach(function (u) {
      if (u.side === 'enemy') save.seenEnemies[u.type] = 1;
      if (u.side === 'neutral') save.seenEnemies['prop_' + u.type] = 1;
    });
    persist();
  }

  function fitBoard() {
    var f = document.querySelector('.field');
    if (!f) return;
    var cs = getComputedStyle(f);
    var w = f.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    var h = f.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    var s = Math.max(180, Math.min(w, h));
    var wrap = $('boardWrap');
    wrap.style.width = s + 'px';
    wrap.style.height = s + 'px';
  }
  window.addEventListener('resize', function () { if (st && $('scr-battle').classList.contains('active')) fitBoard(); });
  if (window.ResizeObserver) {
    try {
      var ro = new ResizeObserver(function () { if (st) fitBoard(); });
      ro.observe(document.querySelector('.field'));
      ro.observe(document.querySelector('.dock'));
    } catch (e) { }
  }
  window.addEventListener('orientationchange', function () { setTimeout(function () { if (st) fitBoard(); }, 200); });

  /* ---------------- 렌더 ---------------- */
  function renderAll() {
    if (!st) return;
    R.sync();
    renderHUD();
    renderPanels();
    renderFeed();
    renderLog();
    renderTip();
    renderDock();
    renderHighlights();
    scheduleRunSave();
  }

  function setChips(ids) {
    ids = ids || [];
    return Object.keys(D.RELIC_SETS).map(function (k) {
      var s = D.RELIC_SETS[k], n = 0;
      s.ids.forEach(function (id) { if (ids.indexOf(id) >= 0) n++; });
      var on = n >= s.need;
      return '<span class="setchip' + (on ? ' on' : '') + '" title="' + s.desc + '">' + s.name + ' ' + n + '/' + s.need + (on ? ' · ' + s.tag : '') + '</span>';
    }).join('');
  }

  function objState() {
    var o = st.objective, done = E.checkObjective(st);
    if (o.kind === 'collisions') return { text: '충돌 ' + st.stats.collisions + '/' + o.need + '회', done: done, broken: false };
    if (o.kind === 'block_spawn') return { text: '소환 저지 ' + st.stats.blockSpawn + '/' + o.need + '회', done: done, broken: false };
    if (o.kind === 'hazard_kills') return { text: '지형 처치 ' + st.stats.hazardKills + '/' + o.need + '기', done: done, broken: false };
    if (o.kind === 'no_core_damage') return { text: st.stats.coreDamage === 0 ? '코어 피해 0 유지' : '코어 피해 ' + st.stats.coreDamage + ' — 실패', done: done, broken: st.stats.coreDamage > 0 };
    if (o.kind === 'low_core_damage') return { text: '코어 피해 ' + st.stats.coreDamage + '/' + (o.need || 3) + ' 허용', done: done, broken: st.stats.coreDamage > (o.need || 3) };
    if (o.kind === 'no_loss') return { text: st.stats.losses === 0 ? '파일럿 손실 0 유지' : '손실 ' + st.stats.losses + '기 — 실패', done: done, broken: st.stats.losses > 0 };
    return { text: o.text, done: done, broken: false };
  }

  function renderHUD() {
    var sec = D.SECTORS[st.sector];
    document.querySelector('.hud-sec').textContent = run.daily ? 'DAILY CHALLENGE' : sec.sub + (run.ascension ? ' · 위험도 ' + run.ascension : '');
    var elb = document.getElementById('msElite');
    if (elb) {
      elb.style.display = st.elite ? '' : 'none';
      if (st.elite) elb.textContent = '정예' + (st.eliteAffix ? ' · ' + st.eliteAffix.name : '');
    }
    document.querySelector('.hud-mis').textContent = (run.daily ? (run.endless ? '무한 방어' : '오늘의 도전') + (run.dailyMod ? ' · ' + (D.DAILY_MODS.filter(function (m) { return m.id === run.dailyMod; })[0] || {}).name : '') : sec.name + ' · ' + st.mission.name);
    var p = '';
    for (var i = 0; i < st.maxGridPower; i++) {
      var cls = i < st.gridPower ? (st.gridPower <= 4 ? 'crit' : 'on') : '';
      p += '<i class="' + cls + '"></i>';
    }
    $('coreBar').innerHTML = p;
    $('turnNum').textContent = run.endless ? Math.max(1, st.turn - 1) : Math.min(st.turn, st.turns);
    $('turnMax').textContent = run.endless ? 'TURN' : '/ ' + st.turns;
    var mo = $('msObj');
    if (mo) {
      var os = objState();
      mo.textContent = run.endless
        ? '버틴 턴 ' + Math.max(1, st.turn - 1)
        : Math.min(st.turn, st.turns) + '/' + st.turns + '턴 · ' + Math.max(0, st.turns - st.turn + 1) + '턴 남음';
      $('msBonus').textContent = '보너스 · ' + os.text;
      $('msBonus').style.color = os.broken ? '#ff8a76' : os.done ? 'var(--green)' : 'var(--muted)';
      $('msEnemy').textContent = '적 ' + E.foes(st).length + '기';
      mo.parentNode.classList.toggle('objdone', os.done);
      var fc = $('msForecast');
      if (fc) {
        var f = E.forecast(st);
        if (f && st.phase === 'player') {
          if (f.coreDmg > 0) { fc.textContent = '이대로 종료 시 코어 -' + f.coreDmg; fc.className = 'ms threat bad'; }
          else if (f.unitDmg > 0) { fc.textContent = '이대로 종료 시 분대 -' + f.unitDmg; fc.className = 'ms threat warn'; }
          else { fc.textContent = '코어 안전'; fc.className = 'ms threat ok'; }
        } else { fc.textContent = ''; }
      }
    }
    $('btn-undo').disabled = !E.canUndo(st) || st.phase !== 'player';
    $('btn-end').disabled = st.phase !== 'player';
    renderBossBar();
  }

  function renderBossBar() {
    var bar = $('bossBar');
    if (!bar) return;
    var boss = null;
    E.foes(st).forEach(function (u) { if (u.boss && !boss) boss = u; });
    if (!boss) { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    var d = D.ENEMIES[boss.type];
    $('bossName').textContent = d.name;
    $('bossHp').textContent = Math.max(0, boss.hp) + '/' + boss.maxHp;
    $('bossFill').style.width = Math.max(0, Math.min(100, boss.hp / boss.maxHp * 100)) + '%';
    bar.classList.toggle('rage', !!boss.enraged);
    $('bossRageMark').style.display = boss.enraged ? 'none' : 'block';
  }

  function pilotCard(u) {
    var d = D.PILOTS[u.type];
    var sk = d.skills.map(function (sid) {
      var s = E.skillOf(u, sid);
      var ch = u.charges[sid] || 0;
      return '<button class="skl' + (armed && armed.uid === u.uid && armed.sid === sid ? ' on' : '') + (ch <= 0 ? ' empty' : '') + '" data-uid="' + u.uid + '" data-skill="' + sid + '">' +
        s.name + '<span class="ch' + (ch <= 0 ? ' none' : '') + '">' + ch + '</span></button>';
    }).join('');
    return '<div class="pilot' + (sel === u.uid ? ' sel' : '') + (u.acted ? ' done' : '') + '" data-uid="' + u.uid + '">' +
      '<img src="' + SS.asset(d.art) + '" alt="">' +
      '<div class="pi"><div class="pn"><span>' + d.name + '</span><small>' + d.call + '</small>' + (u.prof >= 2 ? '<em class="lvbig">숙련 Lv.' + u.prof + '</em>' : '') + '</div>' +
      '<div class="pr">' + d.role + ' · HP ' + u.hp + '/' + u.maxHp + ' · 이동 ' + u.move + (d.passive ? ' · <b style="color:var(--cyan)">' + d.passive.name + '</b>' : '') + '</div>' +
      '<div class="hpbar"><i style="width:' + (u.hp / u.maxHp * 100) + '%"></i></div>' +
      '<div class="skills">' + sk + '</div></div></div>';
  }

  var TIPI = 0;
  var ACHNAME = {};
  D.ACHIEVEMENTS.forEach(function (a) { ACHNAME[a.id] = a.name; });
  function achSnapshot() {
    var o = {};
    Object.keys(save.ach).forEach(function (k) { o[k] = true; });
    return o;
  }
  function toastAch(before) {
    var newly = Object.keys(save.ach).filter(function (k) { return save.ach[k] && !before[k]; });
    if (!newly.length) return;
    var names = newly.map(function (k) { return ACHNAME[k] || k; });
    setTimeout(function () { flash('업적 달성 — ' + names.join(' · ')); }, 900);
    SS.audio.play('coin');
  }

  function renderTip() {
    var el = $('tipLine');
    if (!el) return;
    var tips = [
      '적은 오직 코어를 노립니다. 길을 막거나 예고선을 돌리세요.',
      '예고선은 적을 밀면 함께 움직입니다. 적끼리 맞히면 오사!',
      '물·균열로 밀면 즉시 파괴. 용암은 4 피해. 벽 충돌은 추가 피해.',
      '소환 균열 위에 유닛을 올려두면 소환을 저지합니다.',
      '되돌리기는 무제한. 실행 전 예상 결과를 꼭 확인하세요.'
    ];
    el.innerHTML = '<b>팁</b> · ' + tips[st.turn % tips.length];
  }

  function renderLog() {
    var el = $('mobLog');
    if (!el) return;
    var rows = st.log.slice(-14).map(function (l) {
      var hot = /피격|파괴|저지|충돌/.test(l.text);
      return '<div class="le' + (hot ? ' hot' : '') + '"><b>T' + l.turn + '</b><span>' + l.text + '</span></div>';
    }).join('');
    el.innerHTML = '<div class="lh">전투 기록</div>' + rows;
    el.scrollTop = el.scrollHeight;
  }

  function renderFeed() {
    var feed = $('mobFeed');
    if (!feed) return;
    var list = E.foes(st);
    feed.innerHTML = list.map(function (e) {
      var d = D.ENEMIES[e.type];
      var tg = st.telegraphs.filter(function (t) { return t.uid === e.uid; })[0];
      return '<button class="fchip" data-euid="' + e.uid + '">' +
        '<img src="' + SS.asset(d.art) + '" alt="">' +
        '<span class="fn">' + d.name + '</span>' +
        (tg ? '<span class="fd">' + tg.dmg + '</span>' : '') + '</button>';
    }).join('') || '<span class="fchip" style="color:var(--muted)"><span class="fn">남은 적 없음</span></span>';
    feed.querySelectorAll('.fchip[data-euid]').forEach(function (el) {
      el.addEventListener('click', function () {
        var u = E.byUid(st, +el.dataset.euid);
        if (u) showEnemy(u);
      });
    });
  }

  function renderPanels() {
    var allies = E.allies(st);
    $('leftPanel').innerHTML =
      '<div class="p-title"><span class="h">분대</span><span class="h" style="color:var(--muted)">' + allies.filter(function (u) { return !u.acted; }).length + '/' + allies.length + ' 대기</span></div>' +
      '<div class="p-card panel" style="padding:.4rem">' + allies.map(pilotCard).join('') + '</div>' +
      '<div class="p-card panel objbox">' +
      '<div class="h">목표</div>' +
      '<div class="objrow' + (st.objectiveDone ? ' done' : '') + '" style="margin-top:.35rem"><span class="dot"></span>' + st.turns + '턴 버티기</div>' +
      '<div class="objrow' + (objState().done ? ' done' : '') + '" style="margin-top:.3rem"><span class="dot"></span>보너스 · ' + objState().text + '</div>' +
      '<div class="logbox" style="margin-top:.5rem">' + st.log.slice(-4).map(function (l) { return '<div><b>T' + l.turn + '</b> ' + l.text + '</div>'; }).join('') + '</div>' +
      '</div>' +
      '<div class="p-card panel objbox" style="padding:.45rem .55rem">' +
      '<div class="h">유물</div>' +
      '<div class="relic-row" style="margin-top:.3rem">' + (run.relics.length ? run.relics.map(function (id) { return '<span class="rtag">' + D.RELICS[id].name + '</span>'; }).join('') : '<span class="rtag empty">없음</span>') + '</div>' +
      '<div class="relic-row" style="margin-top:.3rem">' + setChips(st.relics) + '</div>' +
      '</div>';

    var threats = E.foes(st).map(function (e) {
      var d = D.ENEMIES[e.type];
      var tg = st.telegraphs.filter(function (t) { return t.uid === e.uid; })[0];
      return '<div class="trow">' +
        '<img src="' + SS.asset(d.art) + '" alt="">' +
        '<div style="flex:1;min-width:0"><div class="tn">' + d.name + ' <span class="th">' + e.hp + '/' + e.maxHp + '</span>' + (e.enraged ? ' <span class="tt rage">격노</span>' : '') + (d.ai === 'hunt' ? ' <span class="tt">파일럿 추적</span>' : '') + '</div>' +
        '<div class="th">' + (tg ? d.threat : (d.shape === 'none' ? '소환 준비' : '이동 중')) + '</div></div>' +
        (tg ? '<span class="tt">' + tg.dmg + ' 피해</span>' : '') +
        '</div>';
    }).join('');
    var f2 = E.forecast(st);
    var fcHtml = '';
    if (f2 && st.phase === 'player') {
      var cls = f2.coreDmg > 0 ? 'bad' : f2.unitDmg > 0 ? 'warn' : 'ok';
      var txt = f2.coreDmg > 0 ? '코어 -' + f2.coreDmg + ' 예상' : f2.unitDmg > 0 ? '분대 -' + f2.unitDmg + ' 예상' : '피해 없음';
      fcHtml = '<div class="forecast ' + cls + '"><span class="fh">이대로 턴 종료 시</span><b>' + txt + '</b>' +
        (f2.losses ? '<span class="fs">기체 파괴 ' + f2.losses + '</span>' : '') + '</div>';
    }
    $('rightPanel').innerHTML =
      '<div class="p-title"><span class="h">위협</span><span class="h" style="color:var(--muted)">' + E.foes(st).length + '기</span></div>' +
      fcHtml +
      '<div class="p-card panel" style="padding:.4rem"><div class="tlist">' + threats + '</div></div>' +
      '<div class="p-card panel" style="padding:.5rem">' +
      '<div class="h">지형</div>' +
      '<div class="cd" style="font-size:.64rem;color:var(--muted);line-height:1.6;margin-top:.3rem">' +
      '물 · 균열 — 밀려나면 파괴<br>용암 — 4 피해<br>빙판 — 한 칸 더 미끄러짐<br>벽 · 유닛 — 충돌 피해<br>배럴 — 밀면 주변 8칸 폭발</div></div>';

    // 파일럿 카드 클릭 / 스킬
    $('leftPanel').querySelectorAll('.pilot').forEach(function (el) {
      el.addEventListener('click', function (ev) {
        var sk = ev.target.closest('.skl');
        var uid = +el.dataset.uid;
        if (sk) { ev.stopPropagation(); tryArm(uid, sk.dataset.skill); return; }
        selectUnit(uid);
      });
    });
  }

  function renderSquadStrip() {
    var strip = $('squadStrip');
    if (!strip) return;
    strip.innerHTML = E.allies(st).map(function (u) {
      var d = D.PILOTS[u.type];
      return '<button class="scard' + (sel === u.uid ? ' sel' : '') + (u.acted ? ' done' : '') + '" data-uid="' + u.uid + '">' +
        '<img src="' + SS.asset(d.art) + '" alt="">' +
        '<span class="snm">' + d.name + (u.prof >= 2 ? '<b class="lv">L' + u.prof + '</b>' : '') + '</span>' +
        '<span class="shp"><i style="width:' + (u.hp / u.maxHp * 100) + '%"></i></span>' +
        '</button>';
    }).join('');
    strip.querySelectorAll('.scard').forEach(function (el) {
      el.addEventListener('click', function () { selectUnit(+el.dataset.uid); });
    });
  }

  function renderDock() {
    renderSquadStrip();
    var panel = $('actPanel');
    if (!st) return;
    if (!sel) {
      panel.className = 'act-panel idle';
      panel.innerHTML = '<div class="hintbar">파일럿을 선택해 이동 · 스킬을 지시하세요</div>' +
        '<div class="act-btns"><button class="btn ghost small" id="btn-dstrike" disabled>기본 타격</button>' +
        '<button class="btn ghost small" id="btn-dwait" disabled>대기</button></div>';
      return;
    }
    var u = E.byUid(st, sel);
    if (!u) { sel = null; return renderDock(); }
    var d = D.PILOTS[u.type];
    panel.className = 'act-panel';
    if (pending) {
      panel.innerHTML =
        '<div class="act-head"><span class="an">' + d.name + '</span><span class="badge">' + (armed && armed.sid ? E.skillOf(u, armed.sid).name : '타격') + '</span>' +
        '<span style="margin-left:auto;font-size:.62rem;color:var(--muted)">예상 결과를 확인하세요</span></div>' +
        '<div class="hintbar">' + previewHint + '</div>' +
        '<div class="confirm-row"><button class="btn ghost" id="btn-pcancel">취소</button><button class="btn primary" id="btn-pgo">실행</button></div>';
      $('btn-pcancel').onclick = function () { cancelPending(); };
      $('btn-pgo').onclick = function () { executePending(); };
      return;
    }
    var sk = d.skills.map(function (sid) {
      var s = E.skillOf(u, sid);
      var ch = u.charges[sid] || 0;
      var on = armed && armed.uid === u.uid && armed.sid === sid;
      return '<button class="sbtn' + (on ? ' on' : '') + '" data-skill="' + sid + '"' + (ch <= 0 || u.acted ? ' disabled' : '') + '>' +
        '<span class="s1">' + s.name + '<span class="chg">' + ch + '</span></span>' +
        '<span class="s2">' + s.text + '</span></button>';
    }).join('');
    panel.innerHTML =
      '<div class="act-head"><span class="an">' + d.name + '</span>' +
      '<span class="badge">HP ' + u.hp + '/' + u.maxHp + '</span>' +
      '<span class="badge">이동 ' + u.move + '</span>' +
      '<span style="margin-left:auto;font-size:.6rem;color:var(--muted)">' + d.role + '</span></div>' +
      (armed ? '<div class="hintbar">' + hintText() + '</div>' : '') +
      '<div class="act-btns">' + sk +
      '<button class="sbtn strike" data-skill="strike"' + (u.acted ? ' disabled' : '') + '><span class="s1">기본 타격</span><span class="s2">피해 1 · 밀치기 1</span></button>' +
      '<button class="sbtn strike" data-skill="wait"' + (u.acted ? ' disabled' : '') + '><span class="s1">대기</span><span class="s2">이 유닛 행동 종료</span></button>' +
      '</div>';
    panel.querySelectorAll('.sbtn').forEach(function (el) {
      el.addEventListener('click', function () {
        var sid = el.dataset.skill;
        if (sid === 'wait') { doWait(); return; }
        tryArm(sel, sid);
      });
    });
  }

  var previewHint = '';

  function hintText() {
    if (armed) {
      if (armed.sid === 'strike') return '때릴 인접한 적을 선택하세요';
      var s = E.skillOf(E.byUid(st, sel), armed.sid);
      return s.name + ' — 대상 칸을 선택하세요';
    }
    return '이동할 칸을 고르거나 스킬을 선택하세요 · 되돌리기는 무제한';
  }

  /* ---------------- 선택 · 조준 ---------------- */
  function selectUnit(uid) {
    if (st.phase !== 'player') return;
    var u = E.byUid(st, uid);
    if (!u || u.side !== 'ally') return;
    SS.audio.play('select');
    sel = uid; armed = null; pending = null;
    R.selUnit(uid);
    renderPanels(); renderDock(); renderHighlights();
  }

  function tryArm(uid, sid) {
    if (st.phase !== 'player' || busy) return;
    var u = E.byUid(st, uid);
    if (!u) return;
    if (u.acted) { flash('이미 행동을 마친 파일럿입니다.'); return; }
    if (sid !== 'strike') {
      var ch = u.charges[sid] || 0;
      if (ch <= 0) { flash('충전이 부족합니다. 다음 전투에서 회복됩니다.'); return; }
    }
    if (sel !== uid) { sel = uid; R.selUnit(uid); }
    armed = { uid: uid, sid: sid };
    pending = null;
    SS.audio.play('arm');
    R.clearPreview();
    renderDock(); renderPanels(); renderHighlights();
  }

  function cancelPending() {
    pending = null; previewHint = '';
    R.clearPreview();
    renderDock(); renderHighlights();
  }

  function renderHighlights() {
    if (!st) return;
    var opts = { move: {}, target: {}, self: {} };
    if (sel && st.phase === 'player') {
      var u = E.byUid(st, sel);
      if (u && !u.acted) {
        if (armed) {
          if (armed.sid === 'strike') {
            for (var i = 0; i < 4; i++) {
              var t = E.unitAt(st, u.x + E.DIR[i].x, u.y + E.DIR[i].y);
              if (t && t.side === 'enemy') opts.target[(t.x) + ',' + t.y] = 1;
            }
          } else {
            E.skillTargets(st, u, armed.sid).forEach(function (c) { opts.target[c.x + ',' + c.y] = 1; });
          }
          opts.self[u.x + ',' + u.y] = 1;
        } else {
          var mm = E.moveMap(st, u);
          Object.keys(mm.dist).forEach(function (k) { if (mm.dist[k] > 0) opts.move[k] = 1; });
          opts.self[u.x + ',' + u.y] = 1;
        }
      }
    }
    R.highlight(opts);
  }

  function cellClick(x, y) {
    if (!st || st.phase !== 'player' || busy) return;
    var u = E.byUid(st, sel);
    // 조준 중
    if (armed && u) {
      var okT = false;
      if (armed.sid === 'strike') {
        var t = E.unitAt(st, x, y);
        okT = t && t.side === 'enemy' && (Math.abs(t.x - u.x) + Math.abs(t.y - u.y) === 1);
      } else {
        okT = E.skillTargets(st, u, armed.sid).some(function (c) { return c.x === x && c.y === y; });
      }
      if (okT) { setPending(x, y); return; }
      var eu = E.unitAt(st, x, y);
      if (eu && eu.side === 'enemy') { showEnemy(eu); return; }
      if (eu && eu.side === 'ally') { selectUnit(eu.uid); return; }
      flash('선택할 수 없는 칸입니다.');
      return;
    }
    // 이동
    var au = E.unitAt(st, x, y);
    if (au) {
      if (au.side === 'ally') selectUnit(au.uid);
      else showEnemy(au);
      return;
    }
    if (u && !u.acted) {
      var mm = E.moveMap(st, u);
      if (mm.dist[x + ',' + y] !== undefined) { doMove(u, x, y); return; }
    }
    sel = null; armed = null; R.selUnit(null);
    renderPanels(); renderDock(); renderHighlights();
  }

  function setPending(x, y) {
    var u = E.byUid(st, sel);
    var action = actionFor(u, x, y);
    var pv = E.preview(st, action);
    if (!pv.res.ok) { flash(pv.res.msg || '사용할 수 없습니다.'); return; }
    pending = { x: x, y: y, action: action, pv: pv };
    R.clearPreview();
    R.drawPreview(pv, action);
    var dmg = 0, kills = 0;
    st.units.forEach(function (b) {
      var a = pv.after.units.filter(function (q) { return q.uid === b.uid; })[0];
      if (!a || a.hp < b.hp) { dmg += b.hp - (a ? a.hp : 0); if (!a || a.hp <= 0) kills++; }
    });
    previewHint = (dmg ? '예상 피해 ' + dmg : '직접 피해 없음') + (kills ? ' · 격파 ' + kills : '') + (pv.after.gridPower < st.gridPower ? ' · 코어 -' + (st.gridPower - pv.after.gridPower) : '');
    SS.audio.play('hover');
    renderDock();
  }

  function actionFor(u, x, y) {
    var sid = armed ? armed.sid : null;
    if (!sid) return { kind: 'move', uid: u.uid, x: x, y: y };
    if (sid === 'strike') return { kind: 'skill', skill: 'strike', uid: u.uid, x: x, y: y };
    return { kind: 'skill', skill: sid, uid: u.uid, x: x, y: y };
  }

  function executePending() {
    if (!pending || busy) return;
    var act = pending.action;
    pending = null; previewHint = '';
    R.clearPreview();
    doAction(act, true);
  }

  function doMove(u, x, y) {
    doAction({ kind: 'move', uid: u.uid, x: x, y: y }, false);
  }

  function doWait() {
    if (!sel || busy) return;
    var u = E.byUid(st, sel);
    if (!u) return;
    E.applyAction(st, { kind: 'wait', uid: u.uid });
    armed = null; pending = null;
    renderAll();
    nextUnit();
  }

  function doAction(action, clearArm) {
    busy = true;
    var res = E.applyAction(st, action);
    if (!res.ok) { flash(res.msg || '실행할 수 없습니다.'); busy = false; return; }
    armed = null; pending = null; previewHint = '';
    R.sync();
    R.fx(res.events);
    sfx(res.events, action.kind === 'move' ? 'step' : 'skill');
    renderHUD(); renderPanels(); renderDock(); renderHighlights();
    setTimeout(function () {
      busy = false;
      if (st.phase !== 'player') { checkEnd(); return; }
      var u = E.byUid(st, sel);
      if (action.kind === 'move') {
        if (u) { renderHighlights(); }
      } else {
        nextUnit();
      }
    }, dur(240));
  }

  function nextUnit() {
    var nx = E.allies(st).filter(function (u) { return !u.acted; })[0];
    if (nx) { selectUnit(nx.uid); }
    else { sel = null; armed = null; R.selUnit(null); renderPanels(); renderDock(); renderHighlights(); }
  }

  /* ---------------- 턴 종료 ---------------- */
  function endTurn() {
    if (!st || st.phase !== 'player' || busy) return;
    var left = E.allies(st).filter(function (u) { return !u.acted; }).length;
    if (left > 0) {
      modal('<div class="mhead"><div class="mtitle"><small>TURN ' + st.turn + '</small>턴을 종료할까요?</div></div>' +
        '<div class="mbody"><p>아직 행동하지 않은 파일럿이 ' + left + '기 있습니다.</p><p>지금 종료하면 적이 예고선대로 공격합니다.</p></div>' +
        '<div class="mfoot"><button class="btn ghost" data-x="close">계속 지휘</button><button class="btn primary" data-x="ok">턴 종료</button></div>',
        { ok: function () { closeModal(); runEnemy(); } });
      return;
    }
    runEnemy();
  }

  function runEnemy() {
    if (busy) return;
    busy = true;
    sel = null; armed = null; pending = null;
    R.selUnit(null);
    R.clearPreview();
    R.highlight({});
    renderDock();
    banner('적 턴', '예고선이 발동합니다', dur(900));
    SS.audio.play('alarm');
    setTimeout(function () {
      var ev = E.enemyPhase(st);
      R.sync();
      R.fx(ev);
      sfx(ev, 'enemy');
      var enr = (ev || []).filter(function (e) { return e.type === 'enrage'; })[0];
      if (enr) setTimeout(function () {
        banner(enr.name + ' 격노', '공격 패턴이 변했습니다', 1800);
        SS.audio.music('boss', { rate: 1.12, restart: true });
      }, 360);
      var bw = (ev || []).filter(function (e) { return e.type === 'bossWave'; })[0];
      if (bw) setTimeout(function () {
        banner('보스 출현', bw.name + ' — 무한 방어', 1800);
        SS.audio.play('bossIn');
        SS.audio.music('boss', { rate: 1, restart: true });
      }, 500);
      if (run.endless && st.phase === 'player' && st.turn % 5 === 0) grantEndlessRelic();
      setTimeout(function () {
        busy = false;
        if (st.phase === 'player') {
          markSeen();
          banner('턴 ' + Math.min(st.turn, st.turns), st.remaining !== undefined ? '' : '남은 ' + Math.max(0, st.turns - st.turn + 1) + '턴', 900);
        }
        renderAll();
        if (st.phase === 'player') {
          var nx2 = E.allies(st).filter(function (u) { return !u.acted; })[0];
          if (nx2) selectUnit(nx2.uid);
        }
        checkEnd();
      }, dur(420));
    }, dur(420));
  }

  function grantEndlessRelic() {
    var pool = Object.keys(D.RELICS).filter(function (id) { return run.relics.indexOf(id) < 0; });
    if (!pool.length) { run.gridPower = Math.min(run.maxGridPower + 4, run.gridPower + 2); flash('무한 방어 보급 — 방어막 +2'); return; }
    var id = pool[Math.floor(Math.random() * pool.length)];
    run.relics.push(id);
    if (st.relics.indexOf(id) < 0) st.relics.push(id);
    save.seenRelics[id] = 1;
    persist();
    SS.audio.play('coin');
    flash('무한 방어 보급 — ' + D.RELICS[id].name);
  }

  function checkEnd() {
    if (st.phase === 'win') { winBattle(); return; }
    if (st.phase === 'lose') { loseBattle(); return; }
    if (E.allies(st).length === 0) { st.phase = 'lose'; st.ended = 'squad'; loseBattle(); }
  }

  var TUTORIAL = [
    { t: '이동', d: '아래 분대 카드나 보드의 파일럿을 탭하세요. 파란 칸이 이동 가능 범위입니다. 칸을 탭하면 이동합니다.' },
    { t: '스킬', d: '이동한 뒤 스킬을 고르면 노란 칸이 대상입니다. 대상을 탭하면 궤적·예상 피해·처치 표시가 겹쳐 보입니다. [실행]을 누르세요.' },
    { t: '예고선', d: '적의 붉은 화살표는 다음 턴 공격입니다. 적을 밀거나 당기면 화살표도 함께 움직여 아군이나 적끼리 맞게 만들 수 있습니다.' },
    { t: '턴 종료', d: '모두 행동했으면 [턴 종료]. 마음에 안 들면 언제든 [되돌리기]로 되돌립니다. 코어 방어막이 0이 되면 작전 실패입니다.' }
  ];

  function selectFirst() {
    if (!st) return;
    var u = E.allies(st).filter(function (q) { return !q.acted; })[0];
    if (u) selectUnit(u.uid);
  }

  function showTutorial(step) {
    if (step >= TUTORIAL.length) { save.tutorialDone = true; persist(); selectFirst(); return; }
    var T = TUTORIAL[step];
    modal('<div class="mhead"><div><div class="mtitle"><small>FIELD MANUAL ' + (step + 1) + '/' + TUTORIAL.length + '</small>' + T.t + '</div></div>' +
      '<button class="iconBtn" data-x="close">✕</button></div>' +
      '<div class="mbody"><p>' + T.d + '</p></div>' +
      '<div class="mfoot"><button class="btn ghost" data-x="skip">건너뛰기</button>' +
      '<button class="btn primary" data-x="next">' + (step === TUTORIAL.length - 1 ? '전투 시작' : '다음') + '</button></div>',
      {
        skip: function () { save.tutorialDone = true; persist(); closeModal(); selectFirst(); },
        next: function () { closeModal(); showTutorial(step + 1); }
      });
  }

  /* ---------------- 배너 ---------------- */
  function sfx(events, base) {
    if (!events) { SS.audio.play(base); return; }
    SS.audio.play(base);
    var has = function (t) { return events.some(function (e) { return e.type === t; }); };
    if (has('hit')) setTimeout(function () { SS.audio.play('hit'); }, 90);
    if (has('collide')) setTimeout(function () { SS.audio.play('push'); }, 120);
    if (has('kill')) setTimeout(function () { SS.audio.play('kill'); }, 220);
    if (has('coreHit')) setTimeout(function () { SS.audio.play('core'); }, 160);
    if (has('block')) setTimeout(function () { SS.audio.play('block'); }, 200);
    if (has('spawn')) setTimeout(function () { SS.audio.play('spawn'); }, 200);
    if (has('enrage')) setTimeout(function () { SS.audio.play('enrage'); }, 260);
    if (save.haptics !== false && navigator.vibrate) {
      if (has('coreHit')) navigator.vibrate(60);
      else if (has('enrage')) navigator.vibrate([30, 50, 30]);
      else if (has('kill')) navigator.vibrate(25);
    }
    if (has('chain')) setTimeout(function () { SS.audio.play('chain'); }, 120);
    if (has('ignite')) setTimeout(function () { SS.audio.play('ignite'); }, 160);
    if (has('hazard')) setTimeout(function () { SS.audio.play('splash'); }, 180);
    if (has('breakwall')) setTimeout(function () { SS.audio.play('break'); }, 150);
  }

  function showBossIntro(mission) {
    var el = $('bossIntro');
    if (!el) return;
    var boss = null;
    (mission.enemies || []).forEach(function (e) {
      var d = D.ENEMIES[e[0]];
      if (d && d.boss && !boss) boss = d;
    });
    if (!boss) return;
    $('biImg').src = SS.asset(boss.art);
    $('biName').textContent = boss.name;
    $('biThreat').textContent = boss.threat;
    $('biHint').textContent = boss.enrageText ? 'HP 50% 이하 — 격노: ' + boss.enrageText : boss.tip;
    el.classList.remove('hide');
    void el.offsetWidth;
    el.classList.add('show');
    SS.audio.play('bossIn');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('show'); el.classList.add('hide'); }, 3600);
  }

  function banner(main, sub, ms) {
    var el = $('turnBanner');
    if (!el) return;
    el.innerHTML = '<b>' + main + '</b>' + (sub ? '<span>' + sub + '</span>' : '');
    el.classList.remove('hide');
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('show'); el.classList.add('hide'); }, ms || 1200);
  }

  function flash(msg) {
    var el = $('hintToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.classList.remove('show'); }, 1600);
  }

  /* ---------------- 결과 ---------------- */
  function scrapGain(state, obj) {
    var m = state.mission;
    var base = m.boss ? D.SCRAP.boss : state.elite ? D.SCRAP.elite : D.SCRAP.win;
    if (obj) base += D.SCRAP.obj;
    if (E.hasRelic(state, 'magnet')) base += D.SCRAP.magnet;
    return base;
  }

  function winBattle() {
    if (run.daily) { run.gridPower = st.gridPower; dailyOver(true); return; }
    var achBefore = achSnapshot();
    var m = st.mission;
    var obj = E.checkObjective(st);
    run.gridPower = Math.min(run.maxGridPower + 2, st.gridPower + (obj && (run.ascension || 0) < 5 ? 1 : 0));
    if (obj && E.hasRelic(st, 'capacitor')) run.gridPower = Math.min(run.maxGridPower + 2, run.gridPower + 1);
    run.cleared.push(m.id);
    run.stats.kills += st.stats.kills;
    run.stats.collisions += st.stats.collisions;
    run.stats.hazardKills += st.stats.hazardKills;
    run.stats.blockSpawn += st.stats.blockSpawn;
    run.stats.losses += st.stats.losses;
    run.stats.battles++;
    var gain = scrapGain(st, obj);
    st._scrapGain = gain;
    var shardGain = (run.mode === 'rush' ? D.SHARDS.rushRound : D.SHARDS.win) + (st.elite ? D.SHARDS.elite : 0) + (m.boss ? D.SHARDS.boss : 0);
    st._shardGain = shardGain;
    save.shards = (save.shards || 0) + shardGain;
    if (save.shards >= 30) save.ach.shards30 = true;
    run.scrap = (run.scrap || 0) + gain;
    if (run.scrap > (save.scrapBest || 0)) save.scrapBest = run.scrap;
    if (run.scrap >= 120) save.ach.scrap120 = true;
    save.lifeKills = (save.lifeKills || 0) + st.stats.kills;
    save.lifeCollisions = (save.lifeCollisions || 0) + st.stats.collisions;
    save.lifeHazards = (save.lifeHazards || 0) + st.stats.hazardKills;
    save.ach.first = save.ach.first || true;
    if (st.elite) save.ach.elite1 = true;
    if (m.boss && m.sector === D.SECTORS.length - 1) save.ach.abyss = true;
    if (st.stats.turnCollisions >= 3) save.ach.combo3 = true;
    if (st.stats.blockSpawn >= 2) save.ach.block2 = true;
    if (st.stats.undone === 0) save.ach.noundo = true;
    if (st.stats.hazardKills >= 5) save.ach.hazard5 = true;
    if (run.relics.length >= 4) save.ach.relic4 = true;
    if (run.relics.length >= 8) save.ach.relic8 = true;
    if (st.stats.coreDamage === 0) { run.noCoreBattles = (run.noCoreBattles || 0) + 1; if (run.noCoreBattles >= 3) save.ach.noCore3 = true; if (m.boss) save.ach.flawless = true; }
    if (st.stats.hazardKills && run.stats.hazardKills >= 10) save.ach.hazard10 = true;
    if (st.flagBoom3) save.ach.boom3 = true;
    if ((run.upgradeCount || 0) >= 8) save.ach.upgrade8 = true;
    if ((st.stats.chainMax || 0) >= 3) save.ach.chain3 = true;
    if ((st.stats.fireKills || 0) >= 3) save.ach.firehunt = true;
    if (st.units.some(function (u) { return u.side === 'ally' && u.type === 'volt'; })) save.ach.voltwin = true;
    if (st.units.some(function (u) { return u.side === 'ally' && u.type === 'blaze'; })) save.ach.blaze1 = true;
    if (Object.keys(D.RELIC_SETS).some(function (k) { return E.hasSet(st, k); })) save.ach.setone = true;
    var ascRun = run.ascension || 0;
    if (ascRun >= 1) save.ach.asc1 = true;
    if (ascRun >= 3) save.ach.asc3 = true;
    if (ascRun >= 5) save.ach.asc5 = true;
    var foeSeen = Object.keys(save.seenEnemies).filter(function (k) { return k.indexOf('prop_') !== 0 && k !== 'mite'; }).length;
    if (foeSeen >= 14) save.ach.codex14 = true;
    if (save.clears >= 2) save.ach.clear2 = true;
    if (run.sector + 1 > save.bestSector) save.bestSector = run.sector + 1;
    run.rerolls = 1;
    run.prof = run.prof || {};
    var aliveT = {};
    st.units.forEach(function (u) { if (u.side === 'ally') aliveT[u.type] = 1; });
    var xp = D.PROF.xpWin + Math.min(3, Math.floor((st.stats.kills || 0) / 3));
    var levups = [];
    run.squad.forEach(function (pid) {
      if (!aliveT[pid]) return;
      var beforeL = profLevel(pid);
      run.prof[pid] = (run.prof[pid] || 0) + xp;
      var afterL = profLevel(pid);
      if (afterL > beforeL) {
        levups.push(D.PILOTS[pid].name + ' Lv.' + afterL);
        if (afterL >= 3) save.ach.prof3 = true;
        if (run.squad.every(function (p) { return profLevel(p) >= 2; })) save.ach.allprof = true;
      }
    });
    persist();
    if (levups.length) setTimeout(function () { flash('숙련 상승 — ' + levups.join(' · ')); }, 1400);
    toastAch(achBefore);
    SS.audio.play('win');
    SS.audio.music('victory');
    banner('전투 승리', obj ? '보너스 목표 달성' : '방어 성공', 1100);
    setTimeout(function () { showReward(obj); }, 700);
  }

  function loseBattle() {
    SS.audio.play('lose');
    SS.audio.stopMusic();
    clearRunSave();
    if (run.daily) { dailyOver(false); return; }
    if (run.mode === 'rush') {
      logRun('lose');
      save.rushBest = Math.max(save.rushBest || 0, run.rushRound || 0);
      persist();
      var rr = (run.rushRound || 0) + 1;
      modal('<div class="big-res lose"><div class="bt">러시 종료</div><div class="bs">' + (st.ended === 'core' ? '코어 방어막이 모두 소진되었습니다.' : '분대가 전멸했습니다.') + '</div></div>' +
        '<div class="resline"><span>도달</span><b>보스 러시 ' + rr + ' / ' + D.RUSH.length + '</b></div>' +
        runCardHtml('보스 러시 ' + rr + '/' + D.RUSH.length) +
        '<div class="mfoot"><button class="btn ghost" data-x="title">타이틀</button><button class="btn primary" data-x="retry">다시 도전</button></div>',
        {
          title: function () { closeModal(); show('scr-title'); initTitle(); },
          retry: function () { closeModal(); newRun(run.squad.slice(), 0, { mode: 'rush' }); },
          copy: function () { copyRunReport(); },
          seed: function () { closeModal(); newRun(run.squad.slice(), run.ascension || 0, { mode: run.mode, seed: run.seed }); }
        });
      return;
    }
    logRun('lose');
    var reason = st.ended === 'core' ? '코어의 방어막이 모두 소진되었습니다.' : '분대가 전멸했습니다.';
    modal('<div class="big-res lose"><div class="bt">작전 실패</div><div class="bs">' + reason + '</div></div>' +
      '<div class="resline"><span>도달</span><b>' + D.SECTORS[st.sector].name + ' · ' + st.mission.name + '</b></div>' +
      '<div class="resline"><span>격파</span><b>' + st.stats.kills + '기</b></div>' +
      '<div class="resline"><span>충돌</span><b>' + st.stats.collisions + '회</b></div>' +
      runCardHtml(D.SECTORS[st.sector].name + ' · ' + st.mission.name) +
      '<div class="mfoot"><button class="btn ghost" data-x="title">타이틀</button><button class="btn primary" data-x="retry">다시 시작</button></div>',
      {
        title: function () { closeModal(); show('scr-title'); initTitle(); },
        retry: function () { closeModal(); newRun(run.squad.slice(), run.ascension || 0, { seed: run.seed }); },
        copy: function () { copyRunReport(); },
        seed: function () { closeModal(); newRun(run.squad.slice(), run.ascension || 0, { mode: run.mode, seed: run.seed }); }
      });
  }

  /* ---------------- 보상 ---------------- */
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  function availableUpgrades() {
    var ups = [];
    run.squad.forEach(function (pid) {
      D.PILOTS[pid].skills.forEach(function (sid) {
        var lv = run.upgrades[sid] || 0;
        if (lv < D.SKILLS[sid].lv.length - 1) ups.push({ kind: 'upgrade', sid: sid, lv: lv + 1 });
      });
    });
    return ups.sort(function () { return Math.random() - 0.5; });
  }

  function rewardOptions(obj) {
    var opts = [];
    var upgrades = availableUpgrades();
    var relics = Object.keys(D.RELICS).filter(function (id) { return run.relics.indexOf(id) < 0; }).sort(function () { return Math.random() - 0.5; });
    if (upgrades.length) opts.push(upgrades.shift());
    if (relics.length) opts.push({ kind: 'relic', id: relics.shift() });
    if ((obj || (st && st.elite)) && relics.length) opts.push({ kind: 'relic', id: relics.shift(), bonus: true });
    if (run.gridPower < run.maxGridPower + 2 || opts.length < 2) opts.push({ kind: 'repair', amount: 3 });
    if (upgrades.length) opts.push(upgrades.shift());
    if (relics.length) opts.push({ kind: 'relic', id: relics.shift() });
    if (opts.length < 3) opts.push({ kind: 'repair', amount: 2 });
    return opts.slice(0, 3);
  }

  function showReward(obj, opts) {
    if (!opts) opts = rewardOptions(obj);
    var rerolls = run.rerolls || 0;
    var gain = (st && st._scrapGain) || 0;
    var html = '<div class="mhead"><div><div class="mtitle"><small>전투 승리' + (st.elite ? ' · 정예' : '') + '</small>보급 선택</div></div>' +
      '<div class="scrap-badge">◈ +' + gain + ' · 파편 +' + ((st._shardGain) || 0) + '</div></div>' +
      '<div class="mbody"><p>' + st.mission.name + ' — ' + st.turns + '턴 방어 성공. 한 가지 보급을 선택하세요.</p>' +
      (obj ? '<div class="objrow done" style="margin-top:.4rem"><span class="dot"></span>보너스 목표 달성 — 방어막 +1</div>' : '<div class="objrow" style="margin-top:.4rem;color:var(--muted)"><span class="dot" style="background:#4a566e"></span>보너스 목표 미달</div>') +
      '<div class="objrow" style="margin-top:.35rem"><span class="dot" style="background:var(--amber)"></span>스크랩 +' + gain + ' — 상점에서 유물·수리·강화에 사용</div>' +
      '</div><div class="reward-grid" style="margin-top:.6rem">';
    opts.forEach(function (o, i) {
      html += '<button class="rcard" data-i="' + i + '">' + rewardCard(o) + '</button>';
    });
    html += '</div>';
    if (rerolls > 0) html += '<div class="mfoot" style="margin-top:.5rem"><button class="btn ghost small" id="btn-reroll">보급 다시 뽑기 (' + rerolls + ')</button></div>';
    modal(html, null, '.mbox.wide');
    var box = $('mbox');
    box.querySelectorAll('.rcard').forEach(function (el) {
      el.addEventListener('click', function () {
        var o = opts[+el.dataset.i];
        SS.audio.play('coin');
        applyReward(o);
        closeModal();
        advance();
      });
    });
    var rb = box.querySelector('#btn-reroll');
    if (rb) rb.addEventListener('click', function () {
      run.rerolls = rerolls - 1;
      SS.audio.play('click');
      showReward(obj);
    });
  }

  function rewardCard(o) {
    if (o.kind === 'upgrade') {
      var s = D.SKILLS[o.sid], p = D.PILOTS[s.pilot];
      return '<span class="ic">' + iconUp() + '</span><span style="flex:1"><span class="rk">스킬 강화 · ' + p.name + '</span>' +
        '<div class="rn">' + s.name + ' Lv.' + (o.lv + 1) + '</div>' +
        '<div class="rd">' + s.lv[o.lv].text + ' · ' + s.desc + '</div></span>';
    }
    if (o.kind === 'relic') {
      var r = D.RELICS[o.id];
      var setLine = Object.keys(D.RELIC_SETS).filter(function (k) { return D.RELIC_SETS[k].ids.indexOf(o.id) >= 0; }).map(function (k) {
        var s = D.RELIC_SETS[k];
        var n = run.relics.filter(function (id) { return s.ids.indexOf(id) >= 0; }).length;
        return '<div class="rd" style="color:' + (n + 1 >= s.need ? 'var(--green)' : 'var(--muted)') + '">' + s.name + ' ' + n + ' → ' + (n + 1) + '/' + s.need + (n + 1 >= s.need ? ' · 활성!' : '') + '</div>';
      }).join('');
      return '<span class="ic">' + iconRelic() + '</span><span style="flex:1"><span class="rk">유물' + (o.bonus ? ' · 보너스' : '') + '</span>' +
        '<div class="rn">' + r.name + '</div><div class="rd">' + r.desc + '</div>' + setLine + '</span>';
    }
    if (o.kind === 'maxcore') {
      return '<span class="ic">' + iconCore() + '</span><span style="flex:1"><span class="rk">동력 증설</span>' +
        '<div class="rn">최대 방어막 +1</div><div class="rd">코어 최대 방어막이 1 늘고 즉시 1 회복됩니다.</div></span>';
    }
    return '<span class="ic">' + iconCore() + '</span><span style="flex:1"><span class="rk">보급</span>' +
      '<div class="rn">코어 수리</div><div class="rd">방어막을 ' + o.amount + ' 회복합니다.</div></span>';
  }

  function applyReward(o) {
    var beforeSets = {};
    Object.keys(D.RELIC_SETS).forEach(function (k) { beforeSets[k] = E.setCount({ relics: run.relics }, k) >= D.RELIC_SETS[k].need; });
    if (o.kind === 'upgrade') { run.upgrades[o.sid] = o.lv; run.upgradeCount = (run.upgradeCount || 0) + 1; }
    else if (o.kind === 'relic') { run.relics.push(o.id); save.seenRelics[o.id] = 1; }
    else if (o.kind === 'repair') { run.gridPower = Math.min(run.maxGridPower + 2, run.gridPower + o.amount); }
    else if (o.kind === 'maxcore') { run.maxGridPower += 1; run.gridPower = Math.min(run.maxGridPower + 2, run.gridPower + 1); }
    Object.keys(D.RELIC_SETS).forEach(function (k) {
      var now = run.relics.filter(function (id) { return D.RELIC_SETS[k].ids.indexOf(id) >= 0; }).length >= D.RELIC_SETS[k].need;
      if (now && !beforeSets[k]) flash(D.RELIC_SETS[k].name + ' 활성 — ' + D.RELIC_SETS[k].tag);
    });
    persist();
    scheduleRunSave();
  }

  function showRelic(id) {
    var r = D.RELICS[id];
    if (!r) return;
    var sets = Object.keys(D.RELIC_SETS).filter(function (k) { return D.RELIC_SETS[k].ids.indexOf(id) >= 0; }).map(function (k) {
      var sd = D.RELIC_SETS[k];
      var n = run ? run.relics.filter(function (x) { return sd.ids.indexOf(x) >= 0; }).length : 0;
      return '<div class="resline"><span>' + sd.name + '</span><b>' + n + ' / ' + sd.need + '</b></div>';
    }).join('');
    modal('<div class="mhead"><div><div class="mtitle"><small>RELIC · ' + (r.tier === 3 ? '전설' : r.tier === 2 ? '고급' : '일반') + '</small>' + r.name + '</div></div>' +
      '<button class="iconBtn" data-x="close">✕</button></div>' +
      '<div class="mbody"><div class="objrow"><span class="dot"></span>' + r.desc + '</div>' + sets +
      '<div class="tipbox">상점 가격 ' + (D.RELIC_TIER_PRICE[r.tier || 1]) + ' 스크랩 기준입니다.</div></div>' +
      '<div class="mfoot"><button class="btn primary" data-x="close">닫기</button></div>');
  }

  /* ---------------- 코어 강화 (메타 진행) ---------------- */
  function showMeta() {
    var sh = save.shards || 0;
    var html = '<div class="mhead"><div><div class="mtitle"><small>PERMANENT UPGRADE</small>코어 강화</div></div>' +
      '<div class="scrap-badge">◈ ' + sh + ' 파편</div></div>' +
      '<div class="mbody"><p>작전을 마치면 <b>코어 파편</b>이 쌓입니다. 파편으로 영구 강화를 사면 다음 작전부터 적용됩니다.</p>' +
      '<div class="metagrid">';
    D.META.forEach(function (m) {
      var lv = metaLv(m.id), maxed = lv >= m.max, cost = maxed ? null : m.cost[lv];
      var can = cost != null && sh >= cost;
      var pips = '';
      for (var i = 0; i < m.max; i++) pips += '<i class="' + (i < lv ? 'on' : '') + '"></i>';
      html += '<button class="metacard' + (maxed ? ' maxed' : '') + (can ? '' : ' poor') + '" data-m="' + m.id + '">' +
        '<span class="mic">' + m.icon + '</span>' +
        '<span class="minfo"><b>' + m.name + '</b><span class="md">' + m.desc + '</span><span class="mpips">' + pips + '</span></span>' +
        '<span class="mcost">' + (maxed ? 'MAX' : '◈ ' + cost) + '</span></button>';
    });
    html += '</div><div class="tipbox" style="margin-top:.5rem">파편은 전투 승리(1) · 정예(2) · 보스(3) · 완주(+15) · 러시 완주(+10)로 얻습니다.</div></div>' +
      '<div class="mfoot"><button class="btn primary" data-x="close">닫기</button></div>';
    modal(html, null, '.mbox.wide');
    var box = $('mbox');
    box.querySelectorAll('.metacard[data-m]').forEach(function (el) {
      el.addEventListener('click', function () {
        var m = D.META.filter(function (x) { return x.id === el.dataset.m; })[0];
        var lv = metaLv(m.id);
        if (lv >= m.max) return;
        var cost = m.cost[lv];
        if ((save.shards || 0) < cost) { flash('파편이 부족합니다'); SS.audio.play('block'); return; }
        save.shards -= cost;
        save.meta[m.id] = lv + 1;
        if (!save.ach.meta1) { save.ach.meta1 = true; }
        persist();
        SS.audio.play('coin');
        closeModal();
        showMeta();
        flash(m.name + ' Lv.' + (lv + 1) + ' — 다음 작전부터 적용');
      });
    });
  }

  /* ---------------- 엔딩 ---------------- */
  function playEnding(cb) {
    var el = document.createElement('div');
    el.className = 'ending';
    var lines = [
      '무너진 송전탑 너머로 아침이 밝아온다.',
      '다섯 섹터의 코어가 다시 숨을 쉬고, 도시의 창문마다 불이 하나씩 켜진다.',
      '분대는 잔해 위에 서서, 아직 남은 신호를 기다린다.'
    ];
    el.innerHTML =
      '<div class="ed-art" style="background-image:url(' + SS.asset('bg_ending') + ')"></div>' +
      '<div class="ed-veil"></div>' +
      '<div class="ed-copy"><small>OPERATION COMPLETE</small><b>도시에 다시 불이 켜졌다</b>' +
      lines.map(function (l, i) { return '<p style="animation-delay:' + (0.5 + i * 0.9) + 's">' + l + '</p>'; }).join('') +
      '<span class="ed-stat">완주 ' + (save.clears || 0) + '회 · 최고 위험도 ' + (save.ascUnlocked || 0) + ' · 코어 파편 ' + (save.shards || 0) + '</span>' +
      '</div>' +
      '<button class="btn primary ed-next">계속</button>';
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('show'); });
    SS.audio.play('win');
    var done = false;
    function next() {
      if (done) return;
      done = true;
      el.classList.remove('show');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); cb(); }, 500);
    }
    el.querySelector('.ed-next').addEventListener('click', next);
    setTimeout(function () { if (el.parentNode) el.querySelector('.ed-next').classList.add('ready'); }, 2600);
  }

  /* ---------------- 사건 노드 ---------------- */
  function profLevel(pid) {
    var xp = (run.prof && run.prof[pid]) || 0;
    return xp >= D.PROF.lv3 ? 3 : xp >= D.PROF.lv2 ? 2 : 1;
  }

  function applyEffect(eff) {
    var msg = [];
    if (!eff) return msg;
    if (eff.scrap) { run.scrap = Math.max(0, (run.scrap || 0) + eff.scrap); msg.push('스크랩 ' + (eff.scrap > 0 ? '+' : '') + eff.scrap); }
    if (eff.power) {
      run.gridPower = Math.max(0, Math.min(run.maxGridPower + 4, run.gridPower + eff.power));
      msg.push('방어막 ' + (eff.power > 0 ? '+' : '') + eff.power);
    }
    if (eff.maxPower) { run.maxGridPower = Math.max(6, run.maxGridPower + eff.maxPower); msg.push('최대 방어막 ' + eff.maxPower); }
    if (eff.maxHp) { run.hpBonus = (run.hpBonus || 0) + eff.maxHp; msg.push('분대 최대 체력 +' + eff.maxHp); }
    if (eff.relic) {
      var pool = Object.keys(D.RELICS).filter(function (id) { return run.relics.indexOf(id) < 0; });
      if (pool.length) {
        var idp = pool[Math.floor(Math.random() * pool.length)];
        run.relics.push(idp);
        save.seenRelics[idp] = 1;
        msg.push('유물 ' + D.RELICS[idp].name);
      } else { run.scrap += 12; msg.push('스크랩 +12'); }
    }
    for (var i = 0; i < (eff.upgrade || 0); i++) {
      var ups = availableUpgrades();
      if (!ups.length) { run.scrap += 8; msg.push('스크랩 +8'); break; }
      applyReward(ups[0]);
      msg.push(D.SKILLS[ups[0].sid].name + ' Lv.' + (ups[0].lv + 1));
    }
    persist();
    scheduleRunSave();
    return msg;
  }

  function showEvent(node) {
    var ev = D.EVENTS.filter(function (e) { return e.id === node.event; })[0] || D.EVENTS[0];
    var html = '<div class="mhead"><div><div class="mtitle"><small>EVENT</small>' + ev.name + '</div></div></div>' +
      '<div class="mbody"><p>' + ev.text + '</p>' +
      '<div class="evopts">';
    ev.choices.forEach(function (c, i) {
      html += '<button class="rcard" data-i="' + i + '"><span class="ic" style="font-size:1.1rem;font-weight:900;color:var(--amber)">' + (i + 1) + '</span>' +
        '<span style="flex:1"><div class="rn">' + c.label + '</div><div class="rd">' + c.desc + '</div></span></button>';
    });
    html += '</div></div><div class="mfoot"><button class="btn ghost" data-x="close">돌아가기</button></div>';
    modal(html, null, '.mbox.wide');
    var box = $('mbox');
    box.querySelectorAll('.rcard').forEach(function (el) {
      el.addEventListener('click', function () {
        var c = ev.choices[+el.dataset.i];
        pickNode(node);
        run.events = (run.events || 0) + 1;
        if (run.events >= 3) save.ach.event3 = true;
        if (run.events >= 5) save.ach.event5 = true;
        SS.audio.play('coin');
        var eff = c.gain, okText = null;
        if (c.risk) {
          var roll = Math.random() < c.risk.chance;
          eff = roll ? (c.risk.ok || {}) : (c.risk.fail || {});
          okText = roll ? (c.risk.okText || '성공했습니다.') : (c.risk.failText || '실패했습니다.');
        }
        var msg = applyEffect(eff);
        closeModal();
        modal('<div class="mhead"><div><div class="mtitle"><small>EVENT RESULT</small>' + ev.name + '</div></div></div>' +
          '<div class="mbody">' + (okText ? '<p>' + okText + '</p>' : '') +
          (msg.length ? '<div class="objrow" style="margin-top:.35rem"><span class="dot"></span>' + msg.join(' · ') + '</div>' : '') +
          '<div class="objrow" style="margin-top:.35rem;color:var(--muted)"><span class="dot" style="background:#4a566e"></span>스크랩 ' + (run.scrap || 0) + ' · 방어막 ' + run.gridPower + '/' + run.maxGridPower + '</div>' +
          '</div><div class="mfoot"><button class="btn primary" data-x="go">계속</button></div>',
          { go: function () { closeModal(); advance(null); } });
      });
    });
  }

  /* ---------------- 스크랩 상점 ---------------- */
  function relicPrice(id) {
    var base = D.RELIC_TIER_PRICE[D.RELICS[id].tier || 1];
    return Math.round(base * (run.relics.indexOf('salvage') >= 0 ? 0.8 : 1) * priceCut());
  }
  function servPrice(base) { return Math.round(base * priceCut()); }

  function repairAmount() { return D.SHOP.repair.amount + (run.relics.indexOf('toolbox') >= 0 ? 2 : 0); }

  function shopStock() {
    run.shopStock = run.shopStock || {};
    var key = run.sector + ':' + run.node;
    if (!run.shopStock[key]) {
      run.shopStock[key] = Object.keys(D.RELICS)
        .filter(function (id) { return run.relics.indexOf(id) < 0; })
        .sort(function () { return Math.random() - 0.5; })
        .slice(0, 3);
    }
    return run.shopStock[key];
  }

  function shopUpgrade() {
    run.shopStock = run.shopStock || {};
    var key = 'up:' + run.sector + ':' + run.node;
    if (run.shopStock[key] === undefined) {
      var ups = availableUpgrades();
      run.shopStock[key] = ups.length ? { kind: 'upgrade', sid: ups[0].sid, lv: ups[0].lv } : null;
    }
    return run.shopStock[key];
  }

  function showShop() {
    var stock = shopStock();
    var upStock = shopUpgrade();
    var html = '<div class="mhead"><div><div class="mtitle"><small>SCRAP SHOP</small>스크랩 상점</div></div>' +
      '<div class="scrap-badge"><b>◈ ' + (run.scrap || 0) + '</b></div></div>' +
      '<div class="mbody"><p>모은 스크랩으로 보급품을 삽니다. 전투 없이 지나가는 노드입니다.</p>' +
      '<div class="shop-grid">';
    stock.forEach(function (id, i) {
      var r = D.RELICS[id];
      var price = relicPrice(id);
      var can = (run.scrap || 0) >= price;
      html += '<button class="shopcard' + (can ? '' : ' poor') + '" data-buy="relic:' + i + '">' +
        '<span class="rk">유물 · ' + (D.RELICS[id].tier === 3 ? '전설' : D.RELICS[id].tier === 2 ? '고급' : '일반') + '</span>' +
        '<div class="rn">' + r.name + '</div><div class="rd">' + r.desc + '</div>' +
        '<span class="price">◈ ' + price + '</span></button>';
    });
    var servs = [
      { id: 'repair', label: '코어 수리 +' + repairAmount(), desc: '코어 방어막을 ' + repairAmount() + ' 회복합니다.', price: servPrice(D.SHOP.repair.scrap) },
      { id: 'upgrade', label: '스킬 강화 — ' + (upStock ? D.SKILLS[upStock.sid].name : '가능한 스킬 없음'), desc: upStock ? ('Lv.' + (upStock.lv + 1) + ' · ' + D.SKILLS[upStock.sid].lv[upStock.lv].text) : '분대 스킬이 모두 최대 단계입니다.', price: servPrice(D.SHOP.upgrade.scrap), off: !upStock },
      { id: 'maxcore', label: '동력 증설 · 최대 방어막 +1', desc: '코어 최대 방어막이 늘고 즉시 1 회복됩니다.', price: servPrice(D.SHOP.maxcore.scrap) }
    ];
    servs.forEach(function (s) {
      var can = (run.scrap || 0) >= s.price && !s.off;
      html += '<button class="shopcard serv' + (can ? '' : ' poor') + '" data-buy="' + s.id + '">' +
        '<span class="rk">정비</span><div class="rn">' + s.label + '</div><div class="rd">' + s.desc + '</div>' +
        '<span class="price">◈ ' + s.price + '</span></button>';
    });
    html += '</div></div>' +
      '<div class="mfoot"><button class="btn ghost" data-x="leave">나가기</button></div>';
    modal(html, null, '.mbox.wide');
    var box = $('mbox');
    function buy(kind, idx) {
      if ((run.scrap || 0) <= 0) return;
      var o = null, price = 0;
      if (kind === 'relic') {
        var id = stock[idx];
        if (!id) return;
        price = relicPrice(id);
        o = { kind: 'relic', id: id };
      } else if (kind === 'repair') {
        price = servPrice(D.SHOP.repair.scrap);
        o = { kind: 'repair', amount: repairAmount() };
      } else if (kind === 'upgrade') {
        var up = shopUpgrade();
        if (!up) return;
        price = servPrice(D.SHOP.upgrade.scrap);
        o = up;
      } else if (kind === 'maxcore') {
        price = servPrice(D.SHOP.maxcore.scrap);
        o = { kind: 'maxcore' };
      }
      if (!o || (run.scrap || 0) < price) { flash('스크랩이 부족합니다'); SS.audio.play('block'); return; }
      run.scrap -= price;
      save.shopBuys = (save.shopBuys || 0) + 1;
      save.ach.shop1 = true;
      SS.audio.play('coin');
      applyReward(o);
      if (kind === 'relic') {
        var arr = run.shopStock[run.sector + ':' + run.node];
        arr.splice(idx, 1);
      } else if (kind === 'upgrade') {
        run.shopStock['up:' + run.sector + ':' + run.node] = null;
      }
      persistRunNow();
      closeModal();
      showShop();
    }
    box.querySelectorAll('[data-buy]').forEach(function (el) {
      el.addEventListener('click', function () {
        var v = el.getAttribute('data-buy').split(':');
        buy(v[0], v[1] != null ? +v[1] : 0);
      });
    });
    box.querySelector('[data-x="leave"]').addEventListener('click', function () {
      SS.audio.play('click');
      closeModal();
      pickNode({ id: 'shop', kind: 'shop' });
      advance(null);
    });
  }

  /* ---------------- 정비소 ---------------- */
  function showRest() {
    var heal = repairAmount();
    if (run.gridPower < run.maxGridPower + 2) applyReward({ kind: 'repair', amount: heal });
    var ups = availableUpgrades().slice(0, 2);
    var html = '<div class="mhead"><div><div class="mtitle"><small>REPAIR BAY</small>정비소</div></div></div>' +
      '<div class="mbody"><p>전투 없이 기체를 정비합니다. <b>코어 방어막 +' + heal + '</b> 완료. 스킬 하나를 무료로 강화하세요.</p>' +
      '<div class="reward-grid" style="margin-top:.5rem">';
    if (ups.length) {
      ups.forEach(function (o, i) { html += '<button class="rcard" data-i="' + i + '">' + rewardCard(o) + '</button>'; });
    } else {
      html += '<div class="tipbox">강화할 스킬이 없습니다. 방어막만 회복하고 떠납니다.</div>';
    }
    html += '</div></div><div class="mfoot"><button class="btn ghost" data-x="skip">강화 건너뛰기</button></div>';
    modal(html, null, '.mbox.wide');
    var box = $('mbox');
    function done(o) {
      if (o) applyReward(o);
      closeModal();
      pickNode({ id: 'rest', kind: 'rest' });
      advance(null);
    }
    box.querySelectorAll('.rcard').forEach(function (el) {
      el.addEventListener('click', function () {
        SS.audio.play('coin');
        closeModal(); // then done in fresh modal state
        var o = ups[+el.dataset.i];
        applyReward(o);
        pickNode({ id: 'rest', kind: 'rest' });
        advance(null);
      });
    });
    box.querySelector('[data-x="skip"]').addEventListener('click', function () {
      SS.audio.play('click');
      done(null);
    });
  }

  /* ---------------- 진행 ---------------- */
  function advance(mission) {
    var m = mission === undefined ? (st ? st.mission : null) : mission;
    var boss = m && m.boss;
    var lastSector = m ? m.sector === D.SECTORS.length - 1 : false;
    if (st) st = null;
    if (run.mode === 'rush') { rushAdvance(); return; }
    if (boss && lastSector) {
      save.shards = (save.shards || 0) + D.SHARDS.clear;
      save.clears++;
      save.ach.clear = true;
      save.bestSector = D.SECTORS.length;
      persist();
      showRunClear();
      return;
    }
    run.node++;
    if (run.node > 3) {
      run.sector++;
      run.node = 0;
      run.gridPower = Math.min(run.maxGridPower + 2, run.gridPower + 2);
      run.log = (run.log || []).concat(['섹터 보급 — 방어막 +2']);
      if (run.sector === 1 && run.squad.indexOf('nova') < 0) {
        run.squad.push('nova');
        save.ach.nova = true;
        persist();
        modal('<div class="mhead"><div class="mtitle"><small>새 파일럿</small>노바 합류</div></div>' +
          '<div class="mbody"><p>1섹터 돌파 신호를 받고 격납고가 열렸습니다. 시험기 <b>노바</b>가 분대에 합류합니다.</p>' +
          '<div class="objrow" style="margin-top:.4rem"><span class="dot"></span>섹터 보급 — 코어 방어막 +2</div>' +
          '<div class="tipbox">도약 — 3칸 안의 빈 칸으로 뛰어올라 착지 사방의 적을 밀치고 피해를 줍니다.<br>추진 강타 — 일직선으로 돌진하며 지나치는 적을 모두 밀칩니다.</div></div>' +
          '<div class="mfoot"><button class="btn primary" data-x="ok">계속</button></div>',
          { ok: function () { closeModal(); openMap(); } });
        return;
      }
      persist();
      modal('<div class="mhead"><div class="mtitle"><small>SECTOR CLEAR</small>' + D.SECTORS[run.sector].name + '</div></div>' +
        '<div class="mbody"><p>' + D.SECTORS[run.sector].sub + ' 진입. 섹터 보급으로 <b>코어 방어막 +2</b>를 회복했습니다.</p>' +
        '<div class="tipbox">' + D.SECTORS[run.sector].desc + '</div></div>' +
        '<div class="mfoot"><button class="btn primary" data-x="ok">작전 지도</button></div>',
        { ok: function () { closeModal(); openMap(); } });
      return;
    }
    openMap();
  }

  /* ---------------- 보스 러시 ---------------- */
  function showRushMap() { rushBrief(); }

  function rushBrief() {
    var idx = run.rushRound || 0;
    var m = D.MISSIONS.filter(function (x) { return x.id === D.RUSH[idx]; })[0];
    var sec = D.SECTORS[m.sector];
    var steps = D.RUSH.map(function (id, i) {
      var mm = D.MISSIONS.filter(function (x) { return x.id === id; })[0];
      var on = i < idx ? 'done' : i === idx ? 'cur' : 'lock';
      return '<div class="rushstep ' + on + '"><b>' + (i + 1) + '</b><span>' + D.ENEMIES[mm.enemies[0][0]].name + '</span>' +
        '<em>' + (on === 'done' ? '격파' : on === 'cur' ? '진행' : '대기') + '</em></div>';
    }).join('');
    show('scr-map');
    modal('<div class="mhead"><div><div class="mtitle"><small>BOSS RUSH</small>보스 러시 ' + (idx + 1) + ' / ' + D.RUSH.length + '</div></div></div>' +
      '<div class="mbody"><p>' + sec.name + ' — <b>' + D.ENEMIES[m.enemies[0][0]].name + '</b>. 코어 방어막 <b>' + run.gridPower + '</b>' + (run.gridPower > run.maxGridPower ? ' (최대 ' + run.maxGridPower + ' +보급)' : ' / ' + run.maxGridPower) + ' 로 이어서 싸웁니다.</p>' +
      '<div class="rushline">' + steps + '</div>' +
      '<div class="objrow" style="margin-top:.5rem"><span class="dot"></span>러시 ' + (idx + 1) + '단계 — 보스 체력 +' + (idx * 2) + '</div>' +
      '<div class="objrow" style="margin-top:.3rem"><span class="dot"></span>승리 시 방어막 +3, 보급 1회</div>' +
      (run.relics.length ? '<div class="relic-row" style="margin-top:.45rem">' + run.relics.map(function (id) { return '<span class="rtag">' + D.RELICS[id].name + '</span>'; }).join('') + '</div>' : '') +
      '<div class="tipbox">' + D.ENEMIES[m.enemies[0][0]].tip + '</div></div>' +
      '<div class="mfoot"><button class="btn ghost" data-x="title">타이틀</button><button class="btn primary" data-x="go">전투 시작</button></div>',
      {
        title: function () { closeModal(); clearRunSave(); show('scr-title'); initTitle(); },
        go: function () { closeModal(); startBattle(m.id, { rush: idx }); }
      });
  }

  function rushAdvance() {
    run.rushRound = (run.rushRound || 0) + 1;
    if (run.rushRound >= D.RUSH.length) { showRushClear(); return; }
    run.gridPower = Math.min(run.maxGridPower + 4, run.gridPower + 3);
    save.rushBest = Math.max(save.rushBest || 0, run.rushRound);
    persist();
    persistRunNow();
    rushBrief();
  }

  function showRushClear() {
    clearRunSave();
    logRun('clear');
    save.shards = (save.shards || 0) + D.SHARDS.rushClear;
    save.rushClears = (save.rushClears || 0) + 1;
    save.rushBest = D.RUSH.length;
    save.ach.rush4 = true;
    persist();
    modal('<div class="big-res win"><div class="bt">보스 러시 정복</div><div class="bs">' + D.RUSH.length + '연속 보스전을 모두 넘겼습니다.</div></div>' +
      '<div class="resline"><span>완주</span><b>' + (save.rushClears) + '회</b></div>' +
      runCardHtml('보스 러시 4/4 완주') +
      '<div class="mfoot"><button class="btn ghost" data-x="title">타이틀</button><button class="btn primary" data-x="again">다시 도전</button></div>',
      {
        title: function () { closeModal(); show('scr-title'); initTitle(); },
        again: function () { closeModal(); newRun(run.squad.slice(), 0, { mode: 'rush' }); },
        copy: function () { copyRunReport(); },
        seed: function () { closeModal(); newRun(run.squad.slice(), 0, { mode: 'rush', seed: run.seed }); }
      });
  }

  /* ---------------- 런 요약 카드 ---------------- */
  function activeSets() {
    return Object.keys(D.RELIC_SETS).filter(function (k) {
      return run.relics.filter(function (id) { return D.RELIC_SETS[k].ids.indexOf(id) >= 0; }).length >= D.RELIC_SETS[k].need;
    });
  }

  function runReportText() {
    var where = run.mode === 'rush'
      ? '보스 러시 ' + Math.min(D.RUSH.length, (run.rushRound || 0) + (st ? 1 : 0)) + '/4'
      : D.SECTORS[Math.min(run.sector, D.SECTORS.length - 1)].name;
    var sets = activeSets().map(function (k) { return D.RELIC_SETS[k].name; });
    return [
      'SPARK SQUAD v' + D.VERSION + ' — ' + where,
      'SEED ' + run.seed + (run.ascension ? ' · 위험도 ' + run.ascension : ''),
      '분대 ' + run.squad.map(function (p) { return D.PILOTS[p].name; }).join(' · '),
      '유물 ' + run.relics.length + '종' + (sets.length ? ' · 세트 ' + sets.join(', ') : ''),
      '격파 ' + run.stats.kills + ' · 충돌 ' + run.stats.collisions + ' · 지형 ' + run.stats.hazardKills + ' · 스크랩 ' + (run.scrap || 0)
    ].join('\n');
  }

  function copyRunReport() {
    var txt = runReportText();
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = txt;
      ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { }
      document.body.removeChild(ta);
      flash(ok ? '기록을 복사했습니다' : '복사에 실패했습니다');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { flash('기록을 복사했습니다'); }, fallback);
    } else fallback();
  }

  function runCardHtml(title) {
    var sets = activeSets().map(function (k) { return '<span class="rtag">' + D.RELIC_SETS[k].name + '</span>'; }).join('');
    var relicTags = run.relics.slice(0, 10).map(function (id) { return '<span class="rtag">' + D.RELICS[id].name + '</span>'; }).join('') || '<span class="rtag empty">유물 없음</span>';
    var squad = run.squad.map(function (p) {
      return '<span class="pchip"><img src="' + SS.asset(D.PILOTS[p].art) + '" alt=""><span>' + D.PILOTS[p].name + '</span></span>';
    }).join('');
    return '<div class="runcard">' +
      '<div class="rc-head"><span class="rc-k">RUN REPORT</span><b>' + title + '</b></div>' +
      '<div class="rc-seed"><span>SEED</span><b>' + run.seed + '</b>' + (run.ascension ? '<em>위험도 ' + run.ascension + '</em>' : '') + '</div>' +
      '<div class="rc-grid">' +
      '<div><span>격파</span><b>' + run.stats.kills + '</b></div>' +
      '<div><span>충돌</span><b>' + run.stats.collisions + '</b></div>' +
      '<div><span>지형</span><b>' + run.stats.hazardKills + '</b></div>' +
      '<div><span>스크랩</span><b>' + (run.scrap || 0) + '</b></div>' +
      '</div>' +
      '<div class="rc-squad">' + squad + '</div>' +
      '<div class="relic-row" style="margin-top:.35rem">' + relicTags + '</div>' +
      (sets ? '<div class="relic-row" style="margin-top:.3rem">' + sets + '</div>' : '') +
      '<div class="rc-actions"><button class="btn ghost small" data-x="copy">기록 복사</button><button class="btn ghost small" data-x="seed">같은 시드로</button></div>' +
      '</div>';
  }

  function logRun(res) {
    save.history = save.history || [];
    save.history.unshift({
      t: Date.now(), seed: run.seed, mode: run.mode || 'campaign', res: res,
      sector: run.mode === 'rush' ? (run.rushRound || 0) + 1 : run.sector + 1,
      kills: run.stats.kills || 0, scrap: run.scrap || 0,
      squad: run.squad.slice(0, 3)
    });
    save.history = save.history.slice(0, 10);
    persist();
  }

  function showRunClear() {
    clearRunSave();
    logRun('clear');
    save.ach.clear4 = true;
    var asc = run.ascension || 0, unlocked = 0;
    if (asc >= (save.ascUnlocked || 0) && asc < 5) {
      save.ascUnlocked = Math.min(5, asc + 1);
      unlocked = save.ascUnlocked;
    }
    persist();
    playEnding(function () {
    modal('<div class="big-res win"><div class="bt">도시 재가동</div><div class="bs">' + D.SECTORS.length + '개 섹터의 코어가 모두 살아났습니다.</div></div>' +
      '<div class="resline"><span>유물</span><b>' + run.relics.length + '종</b></div>' +
      '<div class="resline"><span>위험도</span><b>' + asc + '</b></div>' +
      (unlocked ? '<div class="resline"><span>해금</span><b style="color:var(--amber)">위험도 ' + unlocked + '</b></div>' : '') +
      runCardHtml('도시 재가동 · 완주') +
      '<div class="mfoot"><button class="btn ghost" data-x="endless">무한 방어</button><button class="btn ghost" data-x="title">타이틀</button><button class="btn primary" data-x="ok">새 작전</button></div>',
      {
        ok: function () { closeModal(); showRoster(); },
        title: function () { closeModal(); show('scr-title'); initTitle(); },
        endless: function () { closeModal(); startEndless(); },
        copy: function () { copyRunReport(); },
        seed: function () { closeModal(); newRun(run.squad.slice(), run.ascension || 0, { seed: run.seed }); }
      });
    });
  }


  /* ---------------- 적 정보 ---------------- */
  function showEnemy(e) {
    var d = D.ENEMIES[e.type];
    var tg = st.telegraphs.filter(function (t) { return t.uid === e.uid; })[0];
    var range = '';
    if (tg) {
      var tiles = E.teleTiles(st, tg);
      range = '<p>현재 예고: <b style="color:var(--red)">' + d.threat + '</b> · 피해 ' + tg.dmg + ' · 위협 칸 ' + tiles.length + '개</p>';
    } else if (d.shape === 'none') {
      range = '<p>현재 예고: <b style="color:var(--amber)">소환 준비</b> — 2턴 뒤 균열이 열립니다.</p>';
    }
    modal('<div class="mhead"><div><div class="mtitle"><small>적 정보</small>' + d.name + '</div></div><button class="iconBtn" data-x="close">✕</button></div>' +
      '<div class="mbody" style="display:flex;gap:.7rem"><img src="' + SS.asset(d.art) + '" alt="" style="width:5rem;height:5rem;object-fit:contain;image-rendering:pixelated;background:#0a1424;border:1px solid var(--line2)">' +
      '<div style="flex:1"><p>HP ' + e.hp + '/' + e.maxHp + ' · 이동 ' + e.move + ' · ' + d.range + '</p>' + range +
      '<p style="color:var(--muted);font-size:.74rem;margin-top:.4rem">' + d.bio + '</p></div></div>' +
      '<div class="tipbox">' + d.tip + '</div>' +
      '<div class="mfoot"><button class="btn primary" data-x="close">닫기</button></div>');
  }

  function showThreats() {
    var list = E.foes(st).map(function (e) {
      var d = D.ENEMIES[e.type];
      var tg = st.telegraphs.filter(function (t) { return t.uid === e.uid; })[0];
      return '<div class="trow" style="margin-bottom:.3rem"><img src="' + SS.asset(d.art) + '" alt="">' +
        '<div style="flex:1"><div class="tn">' + d.name + '</div><div class="th">' + (tg ? d.threat : (d.shape === 'none' ? '소환 준비' : '이동 중')) + '</div></div>' +
        (tg ? '<span class="tt">' + tg.dmg + '</span>' : '') + '</div>';
    }).join('') || '<p>남은 적이 없습니다.</p>';
    modal('<div class="mhead"><div class="mtitle"><small>THREAT</small>적 위협</div><button class="iconBtn" data-x="close">✕</button></div>' +
      '<div class="mbody">' + list + '<div class="tipbox">예고선은 적을 밀거나 당기면 함께 움직입니다. 적끼리 맞게 만들 수도 있습니다.</div></div>' +
      '<div class="mfoot"><button class="btn primary" data-x="close">닫기</button></div>');
  }

  /* ---------------- 모달 ---------------- */
  function modal(html, handlers, cls) {
    var m = $('modal'), box = $('mbox');
    box.className = 'mbox' + (cls ? ' ' + cls.replace('.mbox', '') : '');
    box.innerHTML = html;
    m.classList.remove('hidden');
    box.querySelectorAll('[data-x]').forEach(function (el) {
      el.addEventListener('click', function () {
        var k = el.dataset.x;
        if (k === 'close') { closeModal(); return; }
        if (handlers && handlers[k]) { handlers[k](); return; }
        closeModal();
      });
    });
    return box;
  }
  function closeModal() { $('modal').classList.add('hidden'); $('mbox').innerHTML = ''; }
  UI.modal = modal;
  UI.closeModal = closeModal;

  /* ---------------- 도감 ---------------- */
  function showCodex(tab) {
    tab = tab || 'enemy';
    var body = '';
    if (tab === 'enemy') {
      var propKeys = Object.keys(D.PROPS);
      body = '<div class="cdx-grid">' + propKeys.map(function (k) {
        var p = D.PROPS[k], seenP = save.seenEnemies['prop_' + k];
        return '<div class="cdx' + (seenP ? '' : ' locked') + '">' +
          (seenP ? '<img src="' + SS.asset(p.art) + '" alt="">' : '<span class="lockicon">?</span>') +
          '<div><div class="cn">' + (seenP ? p.name : '???') + '</div><div class="cd">' + (seenP ? p.threat : '아직 보지 못했습니다.') + '</div></div></div>';
      }).join('') + Object.keys(D.ENEMIES).filter(function (k) { return k !== 'mite'; }).map(function (k) {
        var d = D.ENEMIES[k];
        var seen = save.seenEnemies[k];
        return '<div class="cdx' + (seen ? '' : ' locked') + '">' +
          (seen ? '<img src="' + SS.asset(d.art) + '" alt="">' : '<span class="lockicon">?</span>') +
          '<div><div class="cn">' + (seen ? d.name : '???') + '</div><div class="cd">' + (seen ? d.threat : '아직 조우하지 않았습니다.') + '</div></div></div>';
      }).join('') + '</div>';
    } else if (tab === 'pilot') {
      body = '<div class="cdx-grid">' + Object.keys(D.PILOTS).map(function (k) {
        var p = D.PILOTS[k];
        var unlocked = true;
        return '<div class="cdx' + (unlocked ? '' : ' locked') + '">' +
          (unlocked ? '<img src="' + SS.asset(p.art) + '" alt="">' : '<span class="lockicon">?</span>') +
          '<div><div class="cn">' + (unlocked ? p.name : '???') + '</div><div class="cd">' + (unlocked ? p.line : '1섹터를 돌파하면 합류합니다.') +
          (unlocked && p.passive ? '<br><b style="color:var(--cyan)">특성 ' + p.passive.name + '</b> — ' + p.passive.desc : '') + '</div></div></div>';
      }).join('') + '</div>';
    } else if (tab === 'relic') {
      body = '<div class="cdx-grid">' + Object.keys(D.RELICS).map(function (k) {
        var r = D.RELICS[k];
        var seen = save.seenRelics[k];
        return '<div class="cdx' + (seen ? '' : ' locked') + '">' + iconRelic() +
          '<div><div class="cn">' + (seen ? r.name : '???') + '</div><div class="cd">' + (seen ? r.desc : '보급에서 획득할 수 있습니다.') + '</div></div></div>';
      }).join('') + '</div>';
    } else if (tab === 'tile') {
      var tileNotes = {
        '.': '기본 지형. 밀려난 유닛이 부딪히면 1 피해.',
        '=': '단단한 바닥. 밀치기 충돌 피해가 없는 대신 통로가 넓습니다.',
        'i': '밀려난 유닛이 1칸 더 미끄러집니다.',
        '#': '통과 불가. 밀려나면 충돌 피해. 충격 분쇄기로 부술 수 있습니다.',
        '~': '밀려나면 즉시 침몰. 비행 유닛은 무시합니다.',
        '^': '밀려나면 4 피해. 보스는 3 피해만 입습니다.',
        '_': '밀려나면 즉시 침몰. 비행 유닛은 무시합니다.',
        '*': '3턴마다 스크랩 미트를 소환. 유닛을 올려두면 저지됩니다.',
        'c': '전도성 판 — 연쇄 번개가 1기 더 이어지고 전격 피해가 커집니다.',
        's': '증기 구덩이 — 밀려나면 2 피해를 받고 그 자리에 멈춥니다.'
      };
      body = '<div class="cdx-grid">' + Object.keys(D.TILES).map(function (k) {
        var t = D.TILES[k];
        return '<div class="cdx"><div class="tswatch" style="background-image:url(' + SS.asset(t.tex) + ')"></div>' +
          '<div><div class="cn">' + t.name + ' <small style="color:var(--muted)">' + (t.pass ? '통과' : '차단') + (t.hazard ? ' · 위험' : '') + '</small></div>' +
          '<div class="cd">' + (tileNotes[k] || '') + '</div></div></div>';
      }).join('') + '</div>';
    } else if (tab === 'set') {
      body = '<div class="cdx-grid">' + Object.keys(D.RELIC_SETS).map(function (k) {
        var s = D.RELIC_SETS[k];
        return '<div class="cdx"><div><div class="cn">' + s.name + ' <small style="color:var(--muted)">' + s.need + '종</small></div>' +
          '<div class="cd">' + s.desc + '</div><div class="cd" style="color:var(--amber2);margin-top:.15rem">' +
          s.ids.map(function (id) { return D.RELICS[id].name; }).join(' · ') + '</div></div></div>';
      }).join('') + '</div>';
    } else {
      body = '<div class="tipbox" style="margin-top:0;margin-bottom:.55rem">위험도 해금 <b>' + (save.ascUnlocked || 0) + ' / 5</b><br>' +
        D.ASC.filter(function (a) { return a.lv > 0; }).map(function (a) { return a.lv + ' — ' + a.desc; }).join('<br>') + '</div>' +
        D.ACHIEVEMENTS.map(function (a) {
        var on = save.ach[a.id];
        return '<div class="ach' + (on ? ' on' : '') + '"><div style="flex:1"><div class="an">' + a.name + '</div><div class="ad">' + a.desc + '</div></div>' +
          '<span style="font-size:.62rem;font-weight:800;color:' + (on ? 'var(--green)' : 'var(--muted)') + '">' + (on ? '달성' : '미달성') + '</span></div>';
      }).join('');
    }
    var box = modal('<div class="mhead"><div><div class="mtitle"><small>ARCHIVE</small>도감</div></div><button class="iconBtn" data-x="close">✕</button></div>' +
      '<div class="tabs">' +
      ['enemy:적', 'pilot:파일럿', 'relic:유물', 'set:세트', 'tile:지형', 'ach:업적'].map(function (x) {
        var p = x.split(':');
        return '<button class="tab' + (tab === p[0] ? ' on' : '') + '" data-tab="' + p[0] + '">' + p[1] + '</button>';
      }).join('') + '</div><div class="mbody">' + body + '</div>', null, '.mbox.wide');
    box.querySelectorAll('.tab').forEach(function (el) {
      el.addEventListener('click', function () { showCodex(el.dataset.tab); });
    });
  }

  /* ---------------- 설정 ---------------- */
  function showStats() {
    var foeKeys = Object.keys(D.ENEMIES).filter(function (k) { return k !== 'mite'; });
    var seenFoes = foeKeys.filter(function (k) { return save.seenEnemies[k]; }).length;
    var seenRelics = Object.keys(D.RELICS).filter(function (k) { return save.seenRelics[k]; }).length;
    var achOn = D.ACHIEVEMENTS.filter(function (a) { return save.ach[a.id]; }).length;
    function row(k, v) { return '<div class="resline"><span>' + k + '</span><b>' + v + '</b></div>'; }
    modal('<div class="mhead"><div><div class="mtitle"><small>RECORDS</small>기록</div></div><button class="iconBtn" data-x="close">✕</button></div>' +
      '<div class="mbody">' +
      row('완주', save.clears + '회') +
      row('최고 섹터', (save.bestSector || 0) + ' / ' + D.SECTORS.length) +
      row('위험도 해금', (save.ascUnlocked || 0) + ' / 5') +
      row('누적 격파', (save.lifeKills || 0) + '기') +
      row('누적 충돌', (save.lifeCollisions || 0) + '회') +
      row('누적 지형 처치', (save.lifeHazards || 0) + '기') +
      row('보스 러시 최고', (save.rushBest || 0) + ' / ' + D.RUSH.length + ' · 완주 ' + (save.rushClears || 0) + '회') +
      row('최고 스크랩', (save.scrapBest || 0)) +
      row('코어 파편', (save.shards || 0)) +
      row('도전 최고', (save.dailyBest || 0) + '턴') +
      row('무한 방어 최고', (save.endlessBest || 0) + '턴') +
      row('적·보스 도감', seenFoes + ' / ' + foeKeys.length) +
      row('유물 도감', seenRelics + ' / ' + Object.keys(D.RELICS).length) +
      row('업적', achOn + ' / ' + D.ACHIEVEMENTS.length) +
      ((save.history || []).length ? '<div class="h" style="margin:.6rem 0 .3rem">최근 작전</div>' + save.history.map(function (h) {
        var d = new Date(h.t);
        var ds = (d.getMonth() + 1) + '/' + d.getDate();
        return '<div class="histrow"><span class="hd">' + ds + '</span>' +
          '<span class="hm ' + (h.res === 'clear' ? 'ok' : '') + '">' + (h.mode === 'rush' ? '러시' : '작전') + ' ' + (h.res === 'clear' ? '완주' : '실패') + '</span>' +
          '<span class="hs">SEED ' + h.seed + ' · 섹터 ' + h.sector + ' · 격파 ' + h.kills + '</span></div>';
      }).join('') : '') +
      '</div><div class="mfoot"><button class="btn primary" data-x="close">닫기</button></div>');
  }

  function showSettings() {
    SS.audio.play('click');
    var box = modal('<div class="mhead"><div class="mtitle"><small>SETTINGS</small>설정</div><button class="iconBtn" data-x="close">✕</button></div>' +
      '<div class="mbody">' +
      '<div class="switch"><span>배경 음악 <small>BGM</small></span><button class="btn small" id="sw-bgm">' + (save.bgm !== false ? '켜짐' : '꺼짐') + '</button></div>' +
      '<div class="switch"><span>BGM 음량</span><button class="btn small" id="sw-bgmvol">' + ['작게', '보통', '크게'][save.bgmVol || 1] + '</button></div>' +
      '<div class="switch"><span>효과음 <small>SFX</small></span><button class="btn small" id="sw-sound">' + (save.sound ? '켜짐' : '꺼짐') + '</button></div>' +
      '<div class="switch"><span>효과음 음량</span><button class="btn small" id="sw-sfxvol">' + ['작게', '보통', '크게'][save.sfxVol || 1] + '</button></div>' +
      '<div class="switch"><span>화면 연출</span><button class="btn small" id="sw-motion">' + (save.reduceMotion ? '간단히' : '풍부히') + '</button></div>' +
      '<div class="switch"><span>진동 <small>모바일</small></span><button class="btn small" id="sw-haptic">' + (save.haptics !== false ? '켜짐' : '꺼짐') + '</button></div>' +
      (run ? '<div class="switch"><span>진행 중인 작전 <small>' + (run.mode === 'rush' ? '보스 러시 ' + Math.min(4, (run.rushRound || 0) + 1) + '/4' : (D.SECTORS[Math.min(run.sector, D.SECTORS.length - 1)].name)) + '</small></span><button class="btn small danger" id="sw-abandon">포기</button></div>' : '') +
      '<div class="switch"><span>진행 기록</span><button class="btn small danger" id="sw-reset">초기화</button></div>' +
      '<div class="tipbox">조작 · 파일럿을 탭해 선택 → 이동 칸을 탭해 이동 → 스킬을 탭하고 대상 칸을 탭하면 예상 결과가 표시됩니다. 실행을 누르면 적용되고, 되돌리기로 언제든 취소할 수 있습니다. 키보드: Z 되돌리기 · Enter 턴 종료 · Tab 기체 전환 · M 음소거</div>' +
      '</div><div class="mfoot"><button class="btn primary" data-x="close">닫기</button></div>');
    box.querySelector('#sw-motion').onclick = function () {
      save.reduceMotion = !save.reduceMotion; persist();
      document.documentElement.classList.toggle('reduce-motion', !!save.reduceMotion);
      this.textContent = save.reduceMotion ? '간단히' : '풍부히';
    };
    box.querySelector('#sw-bgm').onclick = function () {
      save.bgm = !(save.bgm !== false); persist();
      SS.audio.setMusicEnabled(save.bgm);
      SS.audio.play('click');
      this.textContent = save.bgm ? '켜짐' : '꺼짐';
    };
    box.querySelector('#sw-bgmvol').onclick = function () {
      save.bgmVol = ((save.bgmVol == null ? 1 : save.bgmVol) + 1) % 3; persist();
      SS.audio.setVolumes(save.bgmVol, save.sfxVol);
      SS.audio.play('click');
      this.textContent = ['작게', '보통', '크게'][save.bgmVol];
    };
    box.querySelector('#sw-sfxvol').onclick = function () {
      save.sfxVol = ((save.sfxVol == null ? 1 : save.sfxVol) + 1) % 3; persist();
      SS.audio.setVolumes(save.bgmVol, save.sfxVol);
      SS.audio.play('click');
      this.textContent = ['작게', '보통', '크게'][save.sfxVol];
    };
    box.querySelector('#sw-sound').onclick = function () {
      save.sound = !save.sound; persist(); SS.audio.setEnabled(save.sound);
      this.textContent = save.sound ? '켜짐' : '꺼짐';
    };
    box.querySelector('#sw-haptic').onclick = function () {
      save.haptics = !(save.haptics !== false); persist();
      this.textContent = save.haptics ? '켜짐' : '꺼짐';
      if (save.haptics && navigator.vibrate) navigator.vibrate(30);
    };
    var ab = box.querySelector('#sw-abandon');
    if (ab) ab.onclick = function () {
      modal('<div class="mhead"><div class="mtitle"><small>ABANDON</small>작전 포기</div></div>' +
        '<div class="mbody"><p>지금 작전을 포기하면 이번 런의 진행(유물·스크랩·숙련)이 모두 사라집니다. 저장된 이어하기 기록도 삭제됩니다.</p></div>' +
        '<div class="mfoot"><button class="btn ghost" data-x="close">계속하기</button><button class="btn danger" data-x="yes">포기</button></div>',
        {
          yes: function () {
            closeModal(); clearRunSave();
            run = null; st = null;
            show('scr-title'); initTitle();
            flash('작전을 포기했습니다');
          }
        });
    };
    box.querySelector('#sw-reset').onclick = function () {
      if (!confirm('도감·업적·기록을 모두 지웁니다. 계속할까요?')) return;
      save = { sound: save.sound, bgm: save.bgm, ach: {}, seenEnemies: {}, seenRelics: {}, bestSector: 0, clears: 0, runs: 0, dailyBest: 0, dailyDate: '' };
      clearRunSave();
      persist(); closeModal(); flash('기록을 초기화했습니다.');
    };
  }

  /* ---------------- 아이콘 ---------------- */
  function svg(inner, vb) { return '<svg viewBox="' + (vb || '0 0 24 24') + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square" shape-rendering="crispEdges">' + inner + '</svg>'; }
  function iconUp() { return svg('<path d="M12 19V6M6 12l6-6 6 6"/>'); }
  function iconRelic() { return '<svg viewBox="0 0 24 24" style="width:1.8rem;height:1.8rem" fill="none" stroke="#5ad4e6" stroke-width="2" shape-rendering="crispEdges"><path d="M12 2l7 5v10l-7 5-7-5V7z"/><path d="M12 7v10M8 10h8"/></svg>'; }
  function iconCore() { return '<svg viewBox="0 0 24 24" style="width:1.8rem;height:1.8rem" fill="none" stroke="#6ee7a0" stroke-width="2" shape-rendering="crispEdges"><rect x="5" y="5" width="14" height="14"/><path d="M12 8v8M8 12h8"/></svg>'; }

  /* ---------------- 오늘의 도전 ---------------- */
  function startEndless() {
    startChallenge('endless');
  }

  function startDaily() {
    startChallenge('daily');
  }

  function dailyInfo() {
    var today = new Date();
    var key = today.getFullYear() + '-' + (today.getMonth() + 1) + '-' + today.getDate();
    var seed = 0;
    for (var i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) % 99991;
    return { seed: seed, mod: D.DAILY_MODS[seed % D.DAILY_MODS.length], key: key };
  }

  function startChallenge(mode) {
    var isEndless = mode === 'endless';
    var today = new Date();
    var key = today.getFullYear() + '-' + (today.getMonth() + 1) + '-' + today.getDate();
    var seed = 0;
    for (var i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) % 99991;
    if (isEndless) seed = (seed * 7 + 13) % 99991;
    var rnd = E.mulberry32(seed);
    var maps = [
      ['......', '.~..~.', '..~~..', '......', '.=..=.', '..C...'],
      ['#....#', '.i..i.', '..**..', '.~..~.', '.=..=.', '..C...'],
      ['^..^.^', '......', '.^..^.', '..B...', '.#..=.', '..C...'],
      ['..#...', '.~.B~.', '......', '..*...', '.#..=.', '..C...'],
      ['..._..', '.i..i.', '..##..', '.~..~.', '.=..=.', '..C...']
    ];
    var map = maps[Math.floor(rnd() * maps.length) % maps.length].slice();
    var pool = ['needler', 'slammer', 'charger', 'beam', 'reaver', 'drone', 'welder', 'shield', 'buster', 'sniper', 'swarmer', 'turret', 'leech', 'stalker', 'smog', 'shard'];
    var enemies = [], tries = 0;
    while (enemies.length < (isEndless ? 5 : 4) && tries++ < 80) {
      var x = Math.floor(rnd() * 6), y = Math.floor(rnd() * 3);
      if (map[y].charAt(x) !== '.') continue;
      if (enemies.some(function (q) { return q[1] === x && q[2] === y; })) continue;
      if (x === 2 && y === 5) continue;
      enemies.push([pool[Math.floor(rnd() * pool.length) % pool.length], x, y]);
    }
    var mid = isEndless ? 'endless1' : 'daily1';
    var mod = isEndless ? null : D.DAILY_MODS[seed % D.DAILY_MODS.length];
    var def = {
      id: mid, sector: 0, idx: 0, name: isEndless ? '무한 방어' : '오늘의 도전', turns: isEndless ? 99 : 12,
      brief: isEndless ? '증원이 끝없이 몰려옵니다. 코어가 버티는 한 계속됩니다.' : '오늘의 시드로 구성된 무작위 방어전. 3턴마다 증원이 몰려옵니다. 가능한 오래 버티세요.',
      tip: isEndless ? '2턴마다 증원이 도착합니다. 기록은 버틴 턴 수입니다.' : '12턴을 버티면 완주입니다. 기록은 턴 수와 남은 방어막으로 남습니다.',
      map: map, core: [2, 5], squad: [['ram', 1, 5], ['hook', 4, 5], ['swap', 1, 4], ['nova', 4, 4]],
      enemies: enemies, objective: { kind: 'no_core_damage', need: 1, text: '코어 피해 0 유지' }
    };
    var exist = D.MISSIONS.filter(function (m) { return m.id === mid; })[0];
    if (!exist) D.MISSIONS.push(def);
    else { exist.map = map; exist.enemies = enemies; exist.turns = def.turns; exist.name = def.name; }
    run = {
      v: 2, mode: isEndless ? 'endless' : 'daily', paths: {}, prof: {}, scrap: 0, hpBonus: 0,
      seed: seed, sector: 0, node: 0, gridPower: 12, maxGridPower: 12,
      relics: [], upgrades: {}, squad: ['ram', 'hook', 'swap', 'nova'], cleared: [],
      stats: { kills: 0, collisions: 0, hazardKills: 0, blockSpawn: 0, losses: 0, battles: 0 }, daily: true, endless: isEndless,
      dailyMod: mod ? mod.id : null
    };
    st = E.newBattle(run, mid, { noVariant: true });
    st.wave = isEndless
      ? { every: 2, count: 3, bossEvery: 8, pool: ['needler', 'charger', 'drone', 'buster', 'reaver', 'welder', 'beam', 'shield', 'sniper', 'swarmer', 'turret', 'leech', 'stalker'] }
      : { every: 3, count: 2, pool: ['needler', 'charger', 'drone', 'buster', 'reaver', 'swarmer', 'sniper'] };
    if (mod) {
      if (mod.id === 'surge') st.ascDmg = 1;
      if (mod.id === 'swarm') st.wave.count += 1;
      if (mod.id === 'powercut') { run.gridPower = 10; st.gridPower = 10; st.maxGridPower = 12; }
      if (mod.id === 'conduit' || mod.id === 'steam') {
        var rrM = E.mulberry32(seed + 101), freeM = [];
        for (var my = 0; my < 6; my++) for (var mx = 0; mx < 6; mx++) {
          if (!D.TILES[st.map[my][mx]].pass || st.map[my][mx] === '*') continue;
          if (mx === st.core.x && my === st.core.y) continue;
          freeM.push({ x: mx, y: my });
        }
        freeM.sort(function () { return rrM() - 0.5; });
        for (var mi = 0; mi < freeM.length && mi < 3; mi++) {
          var q = freeM[mi];
          if (E.unitAt(st, q.x, q.y)) continue;
          if (mod.id === 'conduit') { if (D.TILES[st.map[q.y][q.x]].pass) E.setTile(st, q.x, q.y, 'c'); }
          else { if (D.TILES[st.map[q.y][q.x]].pass) E.setTile(st, q.x, q.y, 's'); }
        }
        R.syncTiles && R.syncTiles();
      }
      if (mod.id === 'elite') st.eliteDmg = 1;
      if (mod.id === 'austerity') { run.maxGridPower = 10; st.maxGridPower = 10; st.gridPower = Math.min(st.gridPower, 10); }
      if (mod.id === 'brittle') {
        var rr2 = E.mulberry32(seed + 31);
        var cands = [];
        for (var by = 0; by < 4; by++) for (var bx = 0; bx < 6; bx++) {
          if (st.map[by][bx] !== '.' && st.map[by][bx] !== '=') continue;
          if (st.core.x === bx && st.core.y === by) continue;
          cands.push({ x: bx, y: by });
        }
        cands.sort(function () { return rr2() - 0.5; });
        cands.slice(0, 2).forEach(function (c) { E.setTile(st, c.x, c.y, '_'); });
      }
      st.log.push({ turn: 1, text: '도전 변형 — ' + mod.name + ': ' + mod.desc });
    }
    show('scr-battle');
    mountBattle();
    SS.audio.music('battle');
    banner(isEndless ? '무한 방어' : '오늘의 도전', isEndless ? '증원과 보스가 끝없이 몰려옵니다' : '시드 ' + seed + ' · 12턴 생존 · ' + mod.name, 1600);
    var fd = E.allies(st)[0]; if (fd) selectUnit(fd.uid);
    SS.audio.play('start');
  }

  function dailyOver(win) {
    clearRunSave();
    SS.audio.stopMusic();
    var achBefore = achSnapshot();
    var isEndless = !!run.endless;
    var survived = Math.min(st.turns, st.turn - 1 + (win ? 1 : 0));
    if (win) survived = st.turns;
    if (isEndless) {
      if (survived > (save.endlessBest || 0)) save.endlessBest = survived;
      if (survived >= 15) save.ach.endless15 = true;
      if (survived >= 25) save.ach.endless25 = true;
      if (survived >= 30) save.ach.endless30 = true;
    } else {
      if (survived > (save.dailyBest || 0)) save.dailyBest = survived;
      save.dailyDate = new Date().toISOString().slice(0, 10);
      if (win) save.ach.daily10 = true;
    }
    persist();
    toastAch(achBefore);
    var best = (isEndless ? save.endlessBest : save.dailyBest) || survived;
    setTimeout(function () {
      modal('<div class="big-res ' + (win ? 'win' : 'lose') + '"><div class="bt">' + (isEndless ? '방어 종료' : win ? '도전 완주' : '도전 종료') + '</div>' +
        '<div class="bs">' + (isEndless ? '코어가 무너질 때까지 버텼습니다.' : win ? '12턴을 모두 버텼습니다.' : '코어가 무너졌습니다.') + '</div></div>' +
        '<div class="resline"><span>버틴 턴</span><b>' + survived + '턴</b></div>' +
        '<div class="resline"><span>남은 방어막</span><b>' + st.gridPower + ' / ' + st.maxGridPower + '</b></div>' +
        '<div class="resline"><span>격파</span><b>' + st.stats.kills + '기</b></div>' +
        '<div class="resline"><span>최고 기록</span><b>' + best + '턴</b></div>' +
        '<div class="mfoot"><button class="btn primary" data-x="ok">타이틀로</button></div>',
        { ok: function () { closeModal(); st = null; show('scr-title'); initTitle(); } });
    }, 400);
  }

  /* ---------------- 초기화 ---------------- */
  UI.boot = function () {
    initTitle();
    var ver = $('verLine');
    if (ver && D.VERSION) ver.textContent = 'v' + D.VERSION;
    SS.audio.setEnabled(save.sound);
    SS.audio.setMusicEnabled(save.bgm !== false);
    SS.audio.setVolumes(save.bgmVol == null ? 1 : save.bgmVol, save.sfxVol == null ? 1 : save.sfxVol);
    document.documentElement.classList.toggle('reduce-motion', !!save.reduceMotion);
    window.addEventListener('pagehide', function () { if (run) persistRunNow(); });
    window.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden' && run) persistRunNow();
    });
    // 보드 클릭
    $('board').addEventListener('click', function (ev) {
      var c = ev.target.closest('.cell');
      if (!c) return;
      cellClick(+c.dataset.x, +c.dataset.y);
    });
    $('board').addEventListener('mouseover', function (ev) {
      var c = ev.target.closest('.cell');
      if (!c || !armed || !st || st.phase !== 'player') return;
      var x = +c.dataset.x, y = +c.dataset.y;
      var u = E.byUid(st, sel);
      if (!u) return;
      var okT = armed.sid === 'strike' ? (function () { var t = E.unitAt(st, x, y); return t && t.side === 'enemy' && Math.abs(t.x - u.x) + Math.abs(t.y - u.y) === 1; })() :
        E.skillTargets(st, u, armed.sid).some(function (q) { return q.x === x && q.y === y; });
      if (okT && (!pending || pending.x !== x || pending.y !== y)) {
        if (window.matchMedia('(hover:hover)').matches) setPending(x, y);
      }
    });
    $('btn-undo').onclick = function () {
      if (busy || !st) return;
      if (!E.canUndo(st)) return;
      E.undo(st);
      pending = null; armed = armed; R.clearPreview(); R.sync();
      SS.audio.play('undo');
      renderAll();
    };
    $('btn-end').onclick = endTurn;
    var hs = $('btn-hudset');
    if (hs) hs.onclick = function () { if (st) showSettings(); };
    $('btn-threat').onclick = function () { if (st) showThreats(); };
    $('btn-daily').onclick = function () { SS.audio.play('click'); startDaily(); };
    document.addEventListener('keydown', function (ev) {
      var open = !$('modal').classList.contains('hidden');
      if (ev.key === 'Escape' && open) { closeModal(); return; }
      if (!st || open || !$('scr-battle').classList.contains('active')) return;
      if (ev.key === 'z' || ev.key === 'Z') { if (E.canUndo(st) && !busy) $('btn-undo').click(); }
      if (ev.key === 'm' || ev.key === 'M') {
        save.bgm = !(save.bgm !== false); persist(); SS.audio.setMusicEnabled(save.bgm);
        flash(save.bgm ? '배경 음악 켜짐' : '배경 음악 꺼짐');
      }
      if (ev.key === 'Enter') { if (st.phase === 'player' && !busy) endTurn(); }
      if (ev.key === 'Tab') {
        ev.preventDefault();
        var list = E.allies(st).filter(function (u) { return !u.acted; });
        if (!list.length) return;
        var idx = list.map(function (u) { return u.uid; }).indexOf(sel);
        selectUnit(list[(idx + 1) % list.length].uid);
      }
    });
    show('scr-title');
  };

  UI.startBattle = startBattle;
  UI.openMap = openMap;
  UI.cellClick = cellClick;
  UI.selectUnit = selectUnit;
  UI.endTurn = endTurn;
  UI.tryArm = tryArm;
  UI.fitBoard = fitBoard;
})();
