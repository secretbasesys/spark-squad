/* ============================================================
   스파크 스쿼드 — 데이터 (파일럿 · 스킬 · 적 · 유물 · 섹터 · 임무)
   ============================================================ */
window.SS = window.SS || {};
(function () {
  var D = SS.data = {};
  D.VERSION = '3.4.0';

  D.DIR = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
  D.DIRNAME = ['북쪽', '동쪽', '남쪽', '서쪽'];
  D.DIRARROW = ['↑', '→', '↓', '←'];
  D.SIZE = 6;

  /* ---------------- 지형 ---------------- */
  // pass: 지상 유닛 통과 가능 / heavy: 지형 파괴 / hazard: 밀려 들어가면 효과
  D.TILES = {
    '.': { name: '마른 풀밭', short: '풀', tex: 't_grass', pass: true, tag: 'ground' },
    '=': { name: '철판 바닥', short: '철판', tex: 't_metal', pass: true, tag: 'metal' },
    'i': { name: '빙판', short: '빙판', tex: 't_ice', pass: true, tag: 'ice', slide: true },
    '#': { name: '잔해 벽', short: '벽', tex: 't_wall', pass: false, tag: 'wall' },
    '~': { name: '냉각수', short: '물', tex: 't_water', pass: false, hazard: 'water' },
    '^': { name: '용암', short: '용암', tex: 't_lava', pass: false, hazard: 'lava' },
    '_': { name: '지반 균열', short: '균열', tex: 't_chasm', pass: false, hazard: 'chasm' },
    '*': { name: '소환 균열', short: '소환진', tex: 't_crack', pass: true, tag: 'crack' },
    'c': { name: '전도성 판', short: '전도판', tex: 't_conduit', pass: true, tag: 'conduit' },
    's': { name: '증기 구덩이', short: '증기', tex: 't_steam', pass: false, hazard: 'steam' }
  };

  /* ---------------- 파일럿 ---------------- */
  D.PILOTS = {
    ram: {
      id: 'ram', name: '램', call: 'RAM', role: '돌격 방벽', hp: 7, move: 2, art: 'u_ram',
      tag: '#f0b445', skills: ['slam', 'bulwark'],
      passive: { name: '고정 장갑', desc: '충돌로 받는 피해 -1' },
      line: '두꺼운 장갑과 방패판. 밀치기의 기준을 잡는 선봉.',
      bio: '폐발전소 철거반 출신. "일단 밀면 길이 난다"를 신조로 삼는다.'
    },
    hook: {
      id: 'hook', name: '훅', call: 'HOOK', role: '견인 정비', hp: 5, move: 3, art: 'u_hook',
      tag: '#43cfc0', skills: ['hook', 'storm'],
      passive: { name: '크레인 팔', desc: '사슬 사거리·끌기 거리 +1' },
      line: '긴 크레인 팔로 적을 끌어와 예고선을 흔든다.',
      bio: '철거 크레인 조작 AI. 사거리 밖의 위협을 끌어오는 재주가 있다.'
    },
    swap: {
      id: 'swap', name: '스왑', call: 'SWAP', role: '위상 기동', hp: 5, move: 3, flyer: true, art: 'u_swap',
      tag: '#b07cff', skills: ['swap', 'pulse'],
      passive: { name: '경량 프레임', desc: '이동력 +1' },
      line: '지형을 무시하고 떠다니며 자리를 바꾼다.',
      bio: '구형 순찰 드론의 코어. 자기장으로 두 물체의 좌표를 맞바꾼다.'
    },
    pin: {
      id: 'pin', name: '핀', call: 'PIN', role: '지원 정비', hp: 6, move: 2, art: 'u_pin',
      tag: '#6ee7a0', skills: ['lock', 'repair'],
      passive: { name: '정비반', desc: '분대 최대 체력 +1, 수리량 +1' },
      line: '적을 고정하고 아군을 수리하는 지원 기체.',
      bio: '구급 정비반의 마스코트. 전투보다 봉쇄와 수리를 맡는다.'
    },
    nova: {
      id: 'nova', name: '노바', call: 'NOVA', role: '강습 도약', hp: 6, move: 2, art: 'u_nova',
      tag: '#ffd24a', skills: ['leap', 'drive'],
      passive: { name: '제트 분사', desc: '도약 사거리 +1' },
      line: '제트팩으로 뛰어올라 착지 충격파를 뿌린다.',
      bio: '격납고에서 잠들어 있던 시험기. 1섹터를 넘기면 합류한다.'
    },
    volt: {
      id: 'volt', name: '볼트', call: 'VOLT', role: '전격 연쇄', hp: 5, move: 2, art: 'u_volt',
      tag: '#8f7bff', skills: ['chain', 'arc'],
      passive: { name: '과전류', desc: '연쇄 번개 연쇄 수 +1' },
      line: '번개 사슬로 적을 엮어 연쇄 피해를 넘기고 밀어낸다.',
      bio: '송전탑 수리용 감전 정비기. 등에 진 테슬라 코일이 아직 과충전 상태다.'
    },
    blaze: {
      id: 'blaze', name: '블레이즈', call: 'BLAZE', role: '화염 책략', hp: 6, move: 2, art: 'u_blaze',
      tag: '#ff6a3d', skills: ['ignite', 'flamepush'],
      passive: { name: '발화 코팅', desc: '불길·용암 지형 피해를 받지 않습니다' },
      line: '불을 지르고 밀어 넣는다. 지형을 태워 적의 발을 묶는 화염 책략가.',
      bio: '용광로 협곡의 폐열 회수기. 스스로를 태우지 않는 내열 장갑을 두르고 있다.'
    }
  };

  /* ---------------- 스킬 ---------------- */
  D.SKILLS = {
    slam: {
      id: 'slam', name: '강타', pilot: 'ram', kind: 'push', range: 1, need: 'enemy', dirs: 'adj',
      charges: 3, dmg: 2, push: 1,
      desc: '인접한 적을 강타해 피해를 주고 밀어냅니다.',
      lv: [{ dmg: 2, push: 1, text: '피해 2 · 밀치기 1' }, { dmg: 3, push: 1, text: '피해 3 · 밀치기 1' }, { dmg: 4, push: 2, text: '피해 4 · 밀치기 2' }]
    },
    bulwark: {
      id: 'bulwark', name: '방패벽', pilot: 'ram', kind: 'burst', range: 1, need: 'self', dirs: 'adj',
      charges: 2, dmg: 1, push: 1,
      desc: '방패를 둘러 사방 인접한 모든 적을 1칸 밀어냅니다.',
      lv: [{ dmg: 1, push: 1, text: '피해 1 · 밀치기 1' }, { dmg: 2, push: 1, text: '피해 2 · 밀치기 1' }, { dmg: 2, push: 2, text: '피해 2 · 밀치기 2' }]
    },
    hook: {
      id: 'hook', name: '사슬', pilot: 'hook', kind: 'pull', range: 3, need: 'enemy', dirs: 'line',
      charges: 3, dmg: 1, pull: 2,
      desc: '일직선 안의 적을 끌어옵니다. 벽에 부딪히면 추가 피해.',
      lv: [{ dmg: 1, pull: 2, text: '피해 1 · 끌기 2' }, { dmg: 2, pull: 2, text: '피해 2 · 끌기 2' }, { dmg: 2, pull: 3, text: '피해 2 · 끌기 3' }]
    },
    storm: {
      id: 'storm', name: '자기 폭풍', pilot: 'hook', kind: 'burst', range: 1, need: 'self', dirs: 'adj',
      charges: 2, dmg: 1, push: 1,
      desc: '자기장을 터뜨려 사방 인접한 적을 밀치고 1 피해를 줍니다.',
      lv: [{ dmg: 1, push: 1, text: '피해 1 · 밀치기 1' }, { dmg: 1, push: 2, text: '피해 1 · 밀치기 2' }, { dmg: 2, push: 2, text: '피해 2 · 밀치기 2' }]
    },
    swap: {
      id: 'swap', name: '전이', pilot: 'swap', kind: 'swap', range: 3, need: 'any', dirs: 'free',
      charges: 3, dmg: 1,
      desc: '사거리 안의 아군이나 적과 위치를 맞바꿉니다. 적은 피해를 입습니다.',
      lv: [{ dmg: 1, text: '교환 · 적 피해 1' }, { dmg: 2, text: '교환 · 적 피해 2' }, { dmg: 2, range: 4, text: '교환 · 적 피해 2 · 사거리 4' }]
    },
    pulse: {
      id: 'pulse', name: '파문', pilot: 'swap', kind: 'burst', range: 2, need: 'self', dirs: 'cross',
      charges: 2, dmg: 1, push: 1,
      desc: '십자 모양 안의 모든 적을 바깥으로 밀치고 피해를 줍니다.',
      lv: [{ dmg: 1, push: 1, text: '피해 1 · 밀치기 1' }, { dmg: 2, push: 1, text: '피해 2 · 밀치기 1' }, { dmg: 2, push: 2, text: '피해 2 · 밀치기 2' }]
    },
    lock: {
      id: 'lock', name: '고정핀', pilot: 'pin', kind: 'lock', range: 3, need: 'enemy', dirs: 'free',
      charges: 3, dmg: 1, pinTurns: 2,
      desc: '사거리 3 안의 적을 고정핀으로 묶어 이동을 막습니다.',
      lv: [{ dmg: 1, pinTurns: 2, text: '고정 2턴 · 피해 1' }, { dmg: 2, pinTurns: 2, text: '고정 2턴 · 피해 2' }, { dmg: 2, pinTurns: 3, text: '고정 3턴 · 피해 2' }]
    },
    repair: {
      id: 'repair', name: '수리', pilot: 'pin', kind: 'heal', range: 2, need: 'ally', dirs: 'free',
      charges: 3, heal: 3,
      desc: '사거리 2 안의 아군 기체를 수리합니다.',
      lv: [{ heal: 3, text: '체력 3 회복' }, { heal: 4, text: '체력 4 회복' }, { heal: 5, text: '체력 5 회복' }]
    },
    leap: {
      id: 'leap', name: '도약', pilot: 'nova', kind: 'leap', range: 3, need: 'empty', dirs: 'free',
      charges: 3, dmg: 1, push: 1,
      desc: '빈 칸으로 도약해, 착지 사방의 적을 밀치고 피해를 줍니다.',
      lv: [{ dmg: 1, text: '피해 1 · 밀치기 1' }, { dmg: 2, text: '피해 2 · 밀치기 1' }, { dmg: 2, range: 4, text: '피해 2 · 사거리 4' }]
    },
    drive: {
      id: 'drive', name: '추진 강타', pilot: 'nova', kind: 'charge', range: 3, need: 'enemy', dirs: 'line',
      charges: 2, dmg: 1, push: 1,
      desc: '일직선으로 돌진해 지나치는 적을 모두 밀치고 피해를 줍니다.',
      lv: [{ dmg: 1, text: '피해 1 · 관통 돌진' }, { dmg: 2, text: '피해 2 · 관통 돌진' }, { dmg: 3, range: 4, text: '피해 3 · 사거리 4 돌진' }]
    },
    chain: {
      id: 'chain', name: '연쇄 번개', pilot: 'volt', kind: 'chain', range: 3, need: 'enemy', dirs: 'free',
      charges: 3, dmg: 1, push: 1, links: 2,
      desc: '사거리 안의 적을 감전시키고, 그 적과 가까운 적 2기까지 번개가 연쇄합니다. 연쇄된 적은 밀려납니다.',
      lv: [{ dmg: 1, push: 1, links: 2, text: '피해 1 · 연쇄 2기 · 밀치기 1' },
        { dmg: 2, push: 1, links: 2, text: '피해 2 · 연쇄 2기 · 밀치기 1' },
        { dmg: 2, push: 1, links: 3, range: 4, text: '피해 2 · 연쇄 3기 · 사거리 4' }]
    },
    arc: {
      id: 'arc', name: '감전 파동', pilot: 'volt', kind: 'burst', range: 2, need: 'self', dirs: 'cross',
      charges: 2, dmg: 1, push: 1, pin: 1,
      desc: '십자 2칸 안의 모든 적을 감전시켜 피해와 밀치기, 1턴 이동 불능으로 묶습니다.',
      lv: [{ dmg: 1, push: 1, pin: 1, text: '피해 1 · 밀치기 1 · 감전 1턴' },
        { dmg: 2, push: 1, pin: 1, text: '피해 2 · 밀치기 1 · 감전 1턴' },
        { dmg: 2, push: 2, pin: 2, text: '피해 2 · 밀치기 2 · 감전 2턴' }]
    },
    ignite: {
      id: 'ignite', name: '점화', pilot: 'blaze', kind: 'fire', range: 3, need: 'empty', dirs: 'line',
      charges: 3, dmg: 1, turns: 2,
      desc: '일직선 안의 빈 칸에 불길을 지릅니다. 불길은 2턴 동안 타오르며 그 위의 적을 태웁니다.',
      lv: [{ dmg: 1, turns: 2, text: '불길 2턴' }, { dmg: 1, turns: 3, text: '불길 3턴' }, { dmg: 1, turns: 3, range: 4, text: '불길 3턴 · 사거리 4' }]
    },
    flamepush: {
      id: 'flamepush', name: '점화 밀치기', pilot: 'blaze', kind: 'firepush', range: 1, need: 'self', dirs: 'adj',
      charges: 2, dmg: 1, push: 1, turns: 2,
      desc: '인접한 모든 적을 밀쳐내고, 밀려난 자리에 불길을 붙입니다.',
      lv: [{ dmg: 1, push: 1, turns: 2, text: '피해 1 · 밀치기 1 · 불길 2턴' },
        { dmg: 2, push: 1, turns: 2, text: '피해 2 · 밀치기 1 · 불길 2턴' },
        { dmg: 2, push: 2, turns: 3, text: '피해 2 · 밀치기 2 · 불길 3턴' }]
    }
  };

  /* ---------------- 설치물 ---------------- */
  D.PROPS = {
    barrel: {
      id: 'barrel', name: '폭발 배럴', art: 'p_barrel', hp: 1, bomb: true,
      threat: '밀거나 맞히면 폭발', tip: '적을 배럴 쪽으로 밀면 주변 8칸에 2 피해가 터집니다. 연쇄 폭발도 가능합니다.',
      bio: '폐발전소에 남은 연료통. 충격에 약하다.'
    }
  };

  /* ---------------- 적 ---------------- */
  // shape: line(직선) / cone(부채꼴) / cross(십자) / burst(사방 인접) / none
  D.ENEMIES = {
    needler: {
      id: 'needler', name: '니들러', art: 'e_needler', hp: 2, move: 1, dmg: 1, shape: 'line', len: 3,
      ai: 'advance', range: '원거리', threat: '일직선 3칸 바늘 사격',
      tip: '사거리 밖으로 돌거나, 밀어서 예고선을 적 쪽으로 돌리세요.',
      bio: '녹슨 철근을 바늘처럼 쏘아대는 폐품 곤충. 몸은 약하다.'
    },
    slammer: {
      id: 'slammer', name: '슬래머', art: 'e_slammer', hp: 5, move: 1, dmg: 2, shape: 'line', len: 1, push: 1,
      ai: 'advance', range: '근접', threat: '전방 1칸 강타 · 1칸 밀치기',
      tip: '맷집이 좋습니다. 물이나 용암으로 유인해 처리하세요.',
      bio: '철거용 해머를 두 팔에 단 골렘. 느리지만 한 방이 무겁다.'
    },
    charger: {
      id: 'charger', name: '차저', art: 'e_charger', hp: 3, move: 2, dmg: 1, shape: 'line', len: 2,
      ai: 'advance', range: '돌진', threat: '전방 2칸 돌진',
      tip: '2칸을 달려옵니다. 밀어서 벽에 부딪히게 하면 멈춥니다.',
      bio: '드릴 뿔을 단 사족 기계수. 직선을 비우면 곧장 달려온다.'
    },
    spawner: {
      id: 'spawner', name: '스포너', art: 'e_spawner', hp: 3, move: 0, dmg: 0, shape: 'none',
      ai: 'hold', range: '소환', threat: '2턴 뒤 소환 균열 2곳 생성',
      tip: '균열 위에 유닛을 올려두면 소환이 저지됩니다.',
      bio: '부화 직전의 알주머니 기계. 스스로는 움직이지 못한다.'
    },
    beam: {
      id: 'beam', name: '빔아이', art: 'e_beam', hp: 3, move: 0, dmg: 1, shape: 'cross', len: 1,
      ai: 'hold', range: '광선', threat: '사방 1칸 광선',
      tip: '움직이지 않습니다. 사거리 밖에서 정리하세요.',
      bio: '렌즈를 단 부유 코어. 시선이 닿는 사방으로 열선을 뿜는다.'
    },
    shield: {
      id: 'shield', name: '실더', art: 'e_shield', hp: 4, move: 1, dmg: 1, shape: 'line', len: 1, armor: 1,
      ai: 'advance', range: '근접 방패', threat: '전방 1칸 방패 강타',
      tip: '장갑이 두꺼워 피해가 1 줄어듭니다. 충돌·지형 피해가 유효합니다.',
      bio: '방패 뒤에 숨은 경비 로봇. 정면 화력보다 밀치기가 잘 통한다.'
    },
    reaver: {
      id: 'reaver', name: '리퍼', art: 'e_reaver', hp: 3, move: 1, dmg: 1, shape: 'cross', len: 1,
      ai: 'advance', range: '근접 낫', threat: '사방 1칸 낫베기',
      tip: '붙으면 사방이 위험합니다. 멀리서 끌어오세요.',
      bio: '얼음 낫을 양팔에 단 사신형 기계. 사방을 한 번에 벤다.'
    },
    drone: {
      id: 'drone', name: '드론', art: 'e_drone', hp: 2, move: 3, flyer: true, dmg: 1, shape: 'line', len: 1,
      ai: 'advance', range: '비행', threat: '전방 1칸 급강하',
      tip: '지형을 무시하고 날아옵니다. 물·용암으로는 처리할 수 없습니다.',
      bio: '정찰용으로 풀려난 소형 드론. 빠르지만 부서지기 쉽다.'
    },
    welder: {
      id: 'welder', name: '웰더', art: 'e_welder', hp: 4, move: 1, dmg: 1, shape: 'cone', len: 2,
      ai: 'advance', range: '용접', threat: '전방 부채꼴 2칸 용접 불꽃',
      tip: '부채꼴 범위가 넓습니다. 옆으로 돌아붙으세요.',
      bio: '용광로 잔해를 뒤지던 수리 기계. 토치를 적에게도 쓴다.'
    },
    buster: {
      id: 'buster', name: '버스터', art: 'e_buster', hp: 2, move: 2, dmg: 2, shape: 'burst', len: 1,
      ai: 'advance', selfd: true, range: '자폭', threat: '사방 1칸 자폭 (사용 후 파괴)',
      tip: '한 번만 공격하고 스스로 폭발합니다. 접근 전에 밀어내거나 미리 부수세요.',
      bio: '불안정한 동력핵을 안은 폐품 드론. 목표에 닿으면 스스로 터진다.'
    },
    sniper: {
      id: 'sniper', name: '스나이퍼', art: 'e_sniper', hp: 2, move: 0, dmg: 2, shape: 'line', len: 5,
      ai: 'hold', range: '저격', threat: '일직선 5칸 저격',
      tip: '자리를 지키며 다섯 칸을 꿰뚫습니다. 벽 뒤로 숨거나 밀어서 각도를 흐트러뜨리세요.',
      bio: '무너진 송전탑 위에 앉은 사격형 폐품. 한 발이 무겁다.'
    },
    swarmer: {
      id: 'swarmer', name: '스워머', art: 'e_swarmer', hp: 1, move: 3, dmg: 1, shape: 'burst', len: 1,
      ai: 'advance', range: '무리', threat: '사방 1칸 물어뜯기',
      tip: '세 칸을 달려와 사방을 문습니다. 한 방이면 부숴지므로 먼저 처리하세요.',
      bio: '균열 틈에 새끼를 친 작은 청소 로봇. 무리로 달려든다.'
    },
    turret: {
      id: 'turret', name: '터렛', art: 'e_turret', hp: 6, move: 0, dmg: 1, armor: 1, shape: 'cross', len: 2,
      ai: 'hold', range: '기관포', threat: '십자 2칸 기관포',
      tip: '장갑이 두껍고 움직이지 않습니다. 사거리 밖에서 밀거나 충돌 피해로 부수세요.',
      bio: '바닥에 볼트로 박힌 옛 방어 터릿. 사거리 안에서는 물러서지 않는다.'
    },
    leech: {
      id: 'leech', name: '리처', art: 'e_leech', hp: 3, move: 2, dmg: 1, shape: 'line', len: 2,
      ai: 'kite', range: '흡수', threat: '거리를 벌리며 2칸 흡수 사격',
      tip: '가까이 다가가면 물러납니다. 코너로 몰거나 끌어오세요.',
      bio: '전력선을 빨아먹는 기생 기계. 위험하면 미끄러지듯 빠져나간다.'
    },
    stalker: {
      id: 'stalker', name: '추적자', art: 'e_stalker', hp: 4, move: 2, dmg: 2, shape: 'line', len: 2,
      ai: 'hunt', range: '추적', threat: '가장 가까운 파일럿에게 2칸 베기',
      tip: '코어가 아니라 파일럿을 노립니다. 예고선을 옆으로 돌리거나 고정핀으로 묶으세요.',
      bio: '열원을 좇는 사냥형 폐품. 코어보다 움직이는 먹잇감을 좋아한다.'
    },
    thorn: {
      id: 'thorn', name: '가시 군주', art: 'b_thorn', boss: true, hp: 12, move: 1, dmg: 1,
      shape: 'cross', len: 2, ai: 'advance', range: '덩굴', threat: '십자 2칸 덩굴 + 소환 균열',
      enrage: { shape: 'cross', len: 3, dmg: 2, push: 1 },
      enrageText: '덩굴이 땅을 찢으며 사방 3칸으로 뻗습니다. 소환 균열도 2개로 늘어납니다.',
      tip: '사방 2칸이 위험합니다. 덩굴 사이 빈 칸으로 피하고, 소환 균열을 막으세요.',
      bio: '초원 폐허를 삼킨 덩굴 기계. 트랙터 머리에서 가시 덩굴을 뻗는다.'
    },
    forge: {
      id: 'forge', name: '용광로', art: 'b_forge', boss: true, hp: 15, move: 0, dmg: 1,
      shape: 'cross', len: 2, ai: 'hold', range: '화염', threat: '십자 2칸 화염 분출 + 용암 생성',
      enrage: { shape: 'cross', len: 3, dmg: 2, push: 0 },
      enrageText: '노심이 터져 사방 3칸이 백열로 타오릅니다. 용암도 2곳으로 늘어납니다.',
      tip: '피해가 큽니다. 예고선을 밀어서 벽 쪽으로 돌리고, 용암 길을 활용하세요.',
      bio: '스스로를 다시 불붙인 용광로. 식지 않는 코어가 대지를 태운다.'
    },
    frost: {
      id: 'frost', name: '서리 거인', art: 'b_frost', boss: true, hp: 15, move: 1, dmg: 2,
      shape: 'cone', len: 2, ai: 'advance', range: '빙결', threat: '전방 부채꼴 3칸 빙결 + 얼음벽',
      enrage: { shape: 'cone', len: 3, dmg: 2, push: 1 },
      enrageText: '숨결이 넓어져 부채꼴이 3칸으로 늘고, 밀려난 유닛이 얼음 위로 미끄러집니다.',
      tip: '부채꼴을 옆으로 흘리고, 얼음판 위로 밀어 미끄러뜨리세요.',
      bio: '빙하 폐허의 마지막 방어기. 숨결이 닿는 곳은 얼어붙는다.'
    },
    smog: {
      id: 'smog', name: '매연수', art: 'e_smog', hp: 4, move: 1, dmg: 1, shape: 'cone', len: 2,
      ai: 'advance', range: '부채꼴', threat: '전방 부채꼴 2칸 매연', 
      tip: '부채꼴이라 파일럿이 뭉치면 한 번에 맞습니다. 옆으로 흩어지세요.',
      bio: '녹슨 보일러에 매연을 채운 기계. 뿜는 연기는 지형을 가리지 않고 태운다.'
    },
    shard: {
      id: 'shard', name: '파편충', art: 'e_shard', hp: 2, move: 3, dmg: 1, shape: 'line', len: 1,
      ai: 'hunt', range: '돌진', threat: '3칸 이동 후 근접', 
      tip: '빠르게 파일럿을 사냥합니다. 예고선을 등지고 밀어내세요.',
      bio: '깨진 거울 조각을 다리 삼아 달리는 폐품 곤충. 코어보다 가까운 기체를 노린다.'
    },
    warden: {
      id: 'warden', name: '수문장', art: 'e_warden', hp: 7, move: 1, dmg: 2, armor: 1, shape: 'burst', len: 1, push: 1,
      ai: 'advance', range: '근접 방패', threat: '사방 1칸 방패 강타 · 밀치기', 
      tip: '사방으로 때립니다. 인접을 피하고 물길 쪽으로 밀어내세요.',
      bio: '지하 수문을 지키던 철갑 경비기. 물에 잠겨도 멈추지 않는다.'
    },
    coreEater: {
      id: 'coreEater', name: '코어 이터', art: 'b_eater', boss: true, hp: 30, move: 1, dmg: 2, armor: 1,
      shape: 'cross', len: 2, ai: 'advance', range: '흡수', threat: '십자 2칸 흡수 + 코어 흡혈',
      enrage: { shape: 'cross', len: 3, dmg: 2, push: 1 },
      enrageText: '껍질이 갈라져 사방 3칸으로 뻗고, 코어를 물 때마다 체력을 회복합니다.',
      tip: '코어를 때리면 체력을 회복합니다. 예고선을 코어에서 떼어내고 측면을 노리세요.',
      bio: '도시의 전력을 삼키려는 최종 방어기. 매 턴 전력을 빨아들이며 스스로를 수리한다.'
    },
    abyss: {
      id: 'abyss', name: '심연 수문장', art: 'b_abyss', boss: true, hp: 30, move: 1, dmg: 2, armor: 1,
      shape: 'cross', len: 2, push: 1, ai: 'advance', range: '수문', threat: '십자 2칸 수문 강타 + 물길 개방',
      enrage: { shape: 'cross', len: 3, dmg: 3, push: 1 },
      enrageText: '수문이 모두 열려 사방 3칸을 덮치고, 매 턴 물길이 2곳 열립니다.',
      tip: '수문장이 여는 물길은 밀려나면 즉시 침몰입니다. 벽을 등지고, 예고선을 물길 밖으로 돌리세요.',
      bio: '도시 지하의 마지막 수문을 지키는 거인. 물을 무기로 쓰며, 잠긴 코어의 전력으로 움직인다.'
    }
  };

  /* ---------------- 유물 ----------------
     tier: 1 일반(20) / 2 고급(28) / 3 전설(38) — 상점 진열 가격의 기준
  ------------------------------------------------------------ */
  D.RELICS = {
    plates: { id: 'plates', name: '강화 장갑판', icon: 'plates', tier: 2, desc: '모든 충돌 피해가 1 증가합니다.', tone: 'amber' },
    hydraulic: { id: 'hydraulic', name: '유압 부스터', icon: 'hydraulic', tier: 2, desc: '밀치기 거리가 1칸 늘어납니다.', tone: 'cyan' },
    coolant: { id: 'coolant', name: '냉각 팬', icon: 'coolant', tier: 2, desc: '코어가 받는 피해가 1 줄어듭니다(최소 1).', tone: 'cyan' },
    spares: { id: 'spares', name: '예비 부품', icon: 'spares', tier: 1, desc: '전투 시작 시 모든 파일럿의 최대 체력 +2.', tone: 'green' },
    magboots: { id: 'magboots', name: '자기 장화', icon: 'magboots', tier: 1, desc: '파일럿이 적에게 밀려나지 않습니다.', tone: 'amber' },
    coil: { id: 'coil', name: '스파크 코일', icon: 'coil', tier: 3, desc: '모든 스킬 충전 횟수 +1.', tone: 'violet' },
    scout: { id: 'scout', name: '정찰 드론', icon: 'scout', tier: 1, desc: '첫 턴에 모든 파일럿의 이동력 +1.', tone: 'green' },
    capacitor: { id: 'capacitor', name: '과충전 축전지', icon: 'capacitor', tier: 1, desc: '전투를 마칠 때마다 코어 방어막 +1.', tone: 'cyan' },
    tether: { id: 'tether', name: '강화 사슬', icon: 'tether', tier: 2, desc: '끌어오는 거리가 1칸 늘어납니다.', tone: 'violet' },
    bombkit: { id: 'bombkit', name: '격발 장치', icon: 'bombkit', tier: 1, desc: '배럴 폭발 피해가 1 증가합니다.', tone: 'amber' },
    plating: { id: 'plating', name: '경량 장갑', icon: 'plating', tier: 1, desc: '모든 파일럿의 최대 체력 +1.', tone: 'green' },
    reserve: { id: 'reserve', name: '예비 동력', icon: 'reserve', tier: 1, desc: '전투를 시작할 때 코어 방어막 +1.', tone: 'cyan' },
    dampener: { id: 'dampener', name: '충격 완화기', icon: 'dampener', tier: 1, desc: '파일럿이 충돌로 받는 피해가 1 줄어듭니다.', tone: 'violet' },
    targeting: { id: 'targeting', name: '조준 보정기', icon: 'targeting', tier: 1, desc: '밀려나거나 끌려온 적이 1 피해를 더 받습니다.', tone: 'amber' },
    vane: { id: 'vane', name: '풍향계', icon: 'vane', tier: 3, desc: '밀려난 적이 이동한 칸마다 1 피해를 더 받습니다.', tone: 'cyan' },
    piston: { id: 'piston', name: '유압 피스톤', icon: 'piston', tier: 2, desc: '적이 충돌할 때 충돌 피해가 1 증가합니다.', tone: 'amber' },
    beacon: { id: 'beacon', name: '신호탑', icon: 'beacon', tier: 2, desc: '전투 시작 시 가장 가까운 적 1기를 2턴 고정합니다.', tone: 'violet' },
    sapper: { id: 'sapper', name: '폭발물 설계도', icon: 'sapper', tier: 2, desc: '전투 시작 시 폭발 배럴 2개가 추가 배치됩니다.', tone: 'amber' },
    battery: { id: 'battery', name: '예비 전지', icon: 'battery', tier: 1, desc: '기본 타격 피해가 1 증가합니다(충전 소모 없음).', tone: 'cyan' },
    warden: { id: 'warden', name: '수호 프로토콜', icon: 'warden', tier: 2, desc: '코어가 피해를 받을 때마다 가장 지친 파일럿을 1 회복합니다.', tone: 'green' },
    chill: { id: 'chill', name: '냉각 코어', icon: 'chill', tier: 2, desc: '적의 공격으로 아군이 받는 피해가 1 줄어듭니다(최소 1).', tone: 'cyan' },
    executor: { id: 'executor', name: '집행 장치', icon: 'executor', tier: 3, desc: '공격으로 HP 2 이하인 적을 명중하면 즉시 파괴합니다.', tone: 'violet' },
    magnet: { id: 'magnet', name: '파편 자석', icon: 'magnet', tier: 1, desc: '전투를 마칠 때마다 스크랩을 5 더 받습니다.', tone: 'amber' },
    toolbox: { id: 'toolbox', name: '정비 공구함', icon: 'toolbox', tier: 2, desc: '상점·정비소의 코어 수리량이 2 증가합니다.', tone: 'green' },
    salvage: { id: 'salvage', name: '재활용 장치', icon: 'salvage', tier: 2, desc: '상점의 모든 가격이 20% 내려갑니다.', tone: 'amber' },
    embercore: { id: 'embercore', name: '잔불 코어', icon: 'embercore', tier: 2, desc: '불길·용암 지형에서 아군이 받는 피해가 2 줄어듭니다.', tone: 'amber' },
    sparkplug: { id: 'sparkplug', name: '점화 플러그', icon: 'sparkplug', tier: 3, desc: '아군이 적을 처치하면 그 자리에 2턴 불길이 남습니다.', tone: 'amber' },
    cinder: { id: 'cinder', name: '잿더미 촉매', icon: 'cinder', tier: 2, desc: '불타는 칸 위의 적이 불길 피해를 1 더 받고, 불길이 1턴 더 지속됩니다.', tone: 'amber' },
    sledge: { id: 'sledge', name: '충격 분쇄기', icon: 'sledge', tier: 3, desc: '적을 벽으로 밀어 충돌시키면 그 벽(잔해)이 무너져 통로가 열립니다.', tone: 'violet' },
    gyro: { id: 'gyro', name: '자이로 안정기', icon: 'gyro', tier: 2, desc: '아군이 적에게 밀려날 때 1칸만 밀립니다.', tone: 'cyan' },
    overdrive: { id: 'overdrive', name: '과압 밸브', icon: 'overdrive', tier: 3, desc: '체력 3 이하인 파일럿의 모든 공격 피해가 1 증가합니다.', tone: 'amber' },
    conduit: { id: 'conduit', name: '전도 코일', icon: 'conduit', tier: 2, desc: '전도성 판 위의 적을 연쇄 번개로 맞히면 연쇄가 1기 더 이어집니다.', tone: 'cyan' },
    grounding: { id: 'grounding', name: '접지봉', icon: 'grounding', tier: 2, desc: '연쇄 번개에 맞은 적을 1턴 고정합니다.', tone: 'violet' },
    coilcore: { id: 'coilcore', name: '과전류 코어', icon: 'coilcore', tier: 3, desc: '전도성 판 위의 적이 받는 모든 피해가 1 증가합니다.', tone: 'cyan' }
  };

  D.RELIC_TIER_PRICE = { 1: 20, 2: 28, 3: 38 };

  /* ---------------- 유물 세트 (시너지 5종) ---------------- */
  D.RELIC_SETS = {
    impact: {
      id: 'impact', name: '충격 세트', need: 3, tone: 'amber',
      ids: ['plates', 'hydraulic', 'targeting', 'vane', 'piston', 'sledge'],
      desc: '충격 계열 유물 3종 보유 — 모든 충돌 피해 +1',
      tag: '충돌 +1'
    },
    power: {
      id: 'power', name: '전력 세트', need: 3, tone: 'cyan',
      ids: ['coil', 'capacitor', 'reserve', 'battery'],
      desc: '전력 계열 유물 3종 보유 — 전투 시작 방어막 +2, 스킬 충전 +1',
      tag: '방어막 +2 · 충전 +1'
    },
    repair: {
      id: 'repair', name: '정비 세트', need: 3, tone: 'green',
      ids: ['spares', 'plating', 'dampener', 'warden', 'chill', 'toolbox'],
      desc: '정비 계열 유물 3종 보유 — 모든 파일럿 최대 체력 +2',
      tag: '체력 +2'
    },
    fire: {
      id: 'fire', name: '소이 세트', need: 3, tone: 'amber',
      ids: ['embercore', 'sparkplug', 'cinder'],
      desc: '화염 계열 유물 3종 보유 — 불길 지속 +1턴, 불길 피해 +1',
      tag: '불길 강화'
    },
    mobility: {
      id: 'mobility', name: '기동 세트', need: 3, tone: 'green',
      ids: ['magboots', 'scout', 'gyro'],
      desc: '기동 계열 유물 3종 보유 — 모든 파일럿 이동력 +1',
      tag: '이동력 +1'
    },
    conduct: {
      id: 'conduct', name: '전도 세트', need: 3, tone: 'cyan',
      ids: ['conduit', 'grounding', 'coilcore'],
      desc: '전도 계열 유물 3종 보유 — 연쇄 번개가 1기 더 이어지고 감전 피해 +1',
      tag: '연쇄 +1 · 감전 +1'
    }
  };

  /* ---------------- 사건 노드 ---------------- */
  D.EVENTS = [
    {
      id: 'ev0', name: '뒤집힌 수송차', tone: 'amber',
      text: '송전탑 아래 수송차가 뒤집혀 있습니다. 짐칸에 스크랩 상자가 반쯤 열린 채 굴러다닙니다. 주변에 기계의 눈이 없지는 않지만, 지금이 아니면 다시는 못 볼지도 모릅니다.',
      choices: [
        { label: '상자를 뒤진다', desc: '스크랩 +20 · 35% 확률로 방어막 -2', gain: { scrap: 20 }, risk: { chance: 0.35, fail: { power: -2 }, failText: '상자 아래 압력판이 터졌습니다. 코어가 충격을 받았습니다.' } },
        { label: '그냥 지나간다', desc: '방어막 +3 · 스크랩 +6', gain: { power: 3, scrap: 6 } }
      ]
    },
    {
      id: 'ev1', name: '식지 않은 용광로', tone: 'red',
      text: '식지 않은 용광로가 길을 막고 있습니다. 불길 너머에 유물 하나가 열기에 반짝이고, 옆 통로로는 스크랩이 흘러내립니다.',
      choices: [
        { label: '불길을 뚫고 간다', desc: '유물 1개 · 방어막 -2', gain: { relic: true, power: -2 } },
        { label: '통로의 스크랩을 줍는다', desc: '스크랩 +16', gain: { scrap: 16 } }
      ]
    },
    {
      id: 'ev2', name: '정체불명 신호', tone: 'cyan',
      text: '폐주파 대역에서 반복되는 신호가 잡힙니다. 응답하면 무언가가 좌표를 보내옵니다. 함정일 수도, 보급일 수도 있습니다.',
      choices: [
        { label: '응답한다', desc: '55% 유물 + 스킬 강화 · 45% 방어막 -3', risk: { chance: 0.55, ok: { relic: true, upgrade: 1 }, fail: { power: -3 }, okText: '좌표에서 보급 드론이 내려앉았습니다.', failText: '좌표는 유인용이었습니다. 매복한 포탑이 코어를 노렸습니다.' } },
        { label: '무시한다', desc: '스크랩 +12 · 방어막 +1', gain: { scrap: 12, power: 1 } }
      ]
    },
    {
      id: 'ev3', name: '버려진 정비소', tone: 'green',
      text: '전원이 꺼진 정비소가 있습니다. 기체를 분해하면 부품이 나오고, 공구함에는 아직 쓸 만한 게 남아 있습니다. 다만 동력 코어를 뜯으면 방어막이 약해집니다.',
      choices: [
        { label: '기체를 분해한다', desc: '스크랩 +22 · 최대 방어막 -1', gain: { scrap: 22, maxPower: -1 } },
        { label: '공구함을 챙긴다', desc: '스킬 강화 2회', gain: { upgrade: 2 } }
      ]
    },
    {
      id: 'ev4', name: '살아남은 정비사', tone: 'violet',
      text: '잔해 아래에서 구조 신호가 잡힙니다. 살아남은 정비사가 코어 재가동 신호를 들었다며 도움을 청합니다. 분대에 합류시키면 정비 노하우를 나눠 줄 것입니다.',
      choices: [
        { label: '구조한다', desc: '모든 파일럿 최대 체력 +1 · 방어막 -2', gain: { maxHp: 1, power: -2 } },
        { label: '보급품만 받는다', desc: '스크랩 +18 · 방어막 +2', gain: { scrap: 18, power: 2 } }
      ]
    }
  ];

  /* ---------------- 파일럿 숙련 ---------------- */
  D.PROF = { lv2: 6, lv3: 14, xpWin: 2, xpKill: 1 };

  /* ---------------- 작전 지도 노드 ----------------
     섹터마다 3단계. 각 단계에서 경로를 고릅니다.
  ------------------------------------------------------------ */
  D.NODE_TYPES = {
    battle: { id: 'battle', label: '전투', tag: 'BATTLE', mark: '⚔' },
    elite: { id: 'elite', label: '정예전', tag: 'ELITE', mark: '✦' },
    shop: { id: 'shop', label: '상점', tag: 'SHOP', mark: '₩' },
    rest: { id: 'rest', label: '정비소', tag: 'REST', mark: '✚' },
    event: { id: 'event', label: '사건', tag: 'EVENT', mark: '?' },
    boss: { id: 'boss', label: '보스', tag: 'BOSS', mark: '☠' }
  };

  D.TRACK = function (si) {
    var list = D.MISSIONS.filter(function (m) { return m.sector === si; });
    var a = list[0], b = list[1] || list[0];
    var boss = list.filter(function (m) { return m.boss; })[0] || list[list.length - 1];
    var ev = D.EVENTS[si % D.EVENTS.length];
    return [
      {
        stage: 0, opts: [
          { id: 'a', kind: 'battle', mission: a.id, name: a.name },
          { id: 'ae', kind: 'elite', mission: a.id, name: a.name + ' · 정예' }
        ]
      },
      {
        stage: 1, opts: [
          { id: 'b', kind: 'battle', mission: b.id, name: b.name },
          { id: 'be', kind: 'elite', mission: b.id, name: b.name + ' · 정예' },
          { id: 'ev', kind: 'event', event: ev.id, name: ev.name }
        ]
      },
      {
        stage: 2, opts: [
          { id: 'shop', kind: 'shop', name: '스크랩 상점' },
          { id: 'rest', kind: 'rest', name: '정비소' }
        ]
      },
      {
        stage: 3, opts: [
          { id: 'boss', kind: 'boss', mission: boss.id, name: boss.name }
        ]
      }
    ];
  };

  D.nodeById = function (si, id) {
    var tr = D.TRACK(si);
    for (var i = 0; i < tr.length; i++) for (var j = 0; j < tr[i].opts.length; j++) if (tr[i].opts[j].id === id) return tr[i].opts[j];
    return null;
  };

  /* ---------------- 스크랩 상점 ---------------- */
  D.SHOP = {
    relic: { base: 0 },
    repair: { scrap: 12, amount: 2, name: '코어 수리', desc: '방어막 +2' },
    upgrade: { scrap: 18, name: '스킬 강화', desc: '무작위 스킬 1단계 강화' },
    maxcore: { scrap: 34, name: '동력 증설', desc: '최대 방어막 +1' }
  };
  D.SCRAP = { win: 8, elite: 16, boss: 20, obj: 4, magnet: 5 };

  /* ---------------- 메타 진행 (코어 파편) ---------------- */
  D.META = [
    { id: 'core', name: '예비 동력', desc: '작전 시작 방어막 +1', max: 3, cost: [8, 16, 28], icon: '◈' },
    { id: 'scrap', name: '재활용 라인', desc: '작전 시작 스크랩 +12', max: 3, cost: [6, 12, 22], icon: '⛭' },
    { id: 'hull', name: '보강 프레임', desc: '모든 파일럿 최대 체력 +1', max: 3, cost: [10, 20, 34], icon: '▣' },
    { id: 'trade', name: '거래망', desc: '상점 가격 -8%', max: 2, cost: [12, 24], icon: '₩' },
    { id: 'relic', name: '선물 보급', desc: '작전 시작 시 유물 1개', max: 1, cost: [30], icon: '✦' },
    { id: 'rush', name: '러시 훈련', desc: '보스 러시 시작 방어막 +2', max: 2, cost: [14, 26], icon: '☠' }
  ];
  D.SHARDS = { win: 1, elite: 2, boss: 3, clear: 15, rushClear: 10, rushRound: 1 };

  /* 정예 부대 특성 — 기본(체력 +1)에 하나가 더 붙는다 */
  D.ELITE = [
    { id: 'encircle', name: '포위망', desc: '적 1기 추가 배치' },
    { id: 'overcharge', name: '과충전', desc: '적 예고선 피해 +1' },
    { id: 'swarm', name: '증식', desc: '전투 시작 시 스크랩 미트 2기' }
  ];

  /* ---------------- 보스 러시 ---------------- */
  D.RUSH = ['s1c', 's2c', 's3c', 's4c'];

  /* ---------------- 섹터 ---------------- */
  D.SECTORS = [
    {
      id: 0, name: '초원 폐허', sub: 'SECTOR 1', bg: 'bg_field',
      desc: '송전탑이 무너지고 덩굴이 뒤덮은 옛 발전 단지. 야생 스크랩 기계들이 코어를 노린다.',
      tint: '#5d7f4a'
    },
    {
      id: 1, name: '용광로 협곡', sub: 'SECTOR 2', bg: 'bg_volcano',
      desc: '식지 않은 용광로가 대지를 갈라놓은 협곡. 열을 먹고 자란 기계들이 몰려온다.',
      tint: '#a8502c'
    },
    {
      id: 2, name: '빙하 폐허', sub: 'SECTOR 3', bg: 'bg_glacier',
      desc: '모든 것이 얼어붙은 마지막 도시. 얼음 아래에서 코어 이터의 신호가 울린다.',
      tint: '#4f7f9c'
    },
    {
      id: 3, name: '궤도 정거장', sub: 'SECTOR 4', bg: 'bg_orbit',
      desc: '대기권 위에 떠 있는 폐 정거장. 코어 이터가 도시의 전력을 빨아들이며 깨어난다.',
      tint: '#3f6f8f'
    },
    {
      id: 4, name: '심연 발전로', sub: 'SECTOR 5', bg: 'bg_abyss',
      desc: '궤도에서 떨어진 잔해가 가라앉은 지하 발전로. 물에 잠긴 수문 뒤에서 마지막 전력원이 숨을 쉰다.',
      tint: '#2f6f6a'
    }
  ];

  /* ---------------- 임무 ----------------
     map: 6행 문자열. . 풀 / = 철판 / i 빙판 / # 벽 / ~ 물 / ^ 용암 / _ 균열 / * 소환균열
     core: [x,y] / squad: [[파일럿,x,y],...] / enemies: [[종류,x,y],...]
  ------------------------------------------- */
  D.MISSIONS = [
    {
      id: 's1a', sector: 0, idx: 0, name: '재시동', turns: 3,
      brief: '코어가 다시 깨어났다. 첫 무리가 몰려오기 전에 전력을 안정시키세요.',
      tip: '적의 붉은 예고선을 확인하고, 밀치기로 선을 돌려보세요. 되돌리기는 무제한입니다.',
      map: [
        '......',
        '.~~...',
        '....#.',
        '..#...',
        '.=...=',
        '..C...'
      ],
      core: [2, 5],
      squad: [['ram', 1, 5], ['hook', 3, 5], ['swap', 2, 4]],
      enemies: [['needler', 5, 1], ['slammer', 4, 3]],
      objective: { kind: 'collisions', need: 1, text: '충돌 1회 일으키기' },
      alts: [{
        map: [
          '......',
          '..~~..',
          '.#..#.',
          '......',
          '.=...=',
          '..C...'
        ],
        enemies: [['needler', 4, 1], ['slammer', 3, 3]]
      }]
    },
    {
      id: 's1b', sector: 0, idx: 1, name: '녹슨 무리', turns: 4,
      brief: '소환 균열이 열렸다. 균열 위를 막지 않으면 무리가 끝없이 늘어납니다.',
      tip: '균열(*) 위에 유닛을 올려두면 소환이 저지됩니다. 폭발 배럴(B)을 적에게 밀면 주변 8칸이 터집니다.',
      map: [
        '..#...',
        '.~B.~.',
        '......',
        '..*...',
        '.#..=.',
        '..C...'
      ],
      core: [2, 5],
      squad: [['ram', 1, 5], ['hook', 4, 5], ['swap', 0, 4]],
      enemies: [['needler', 5, 0], ['charger', 3, 1], ['slammer', 0, 2], ['spawner', 4, 2], ['needler', 0, 0], ['swarmer', 5, 3]],
      objective: { kind: 'block_spawn', need: 1, text: '소환 1회 저지하기' },
      alts: [{
        map: [
          '..#...',
          '.~..~.',
          '..B...',
          '...*..',
          '.#..=.',
          '..C...'
        ],
        enemies: [['needler', 5, 0], ['charger', 2, 1], ['slammer', 0, 2], ['spawner', 3, 2], ['buster', 4, 0]]
      }]
    },
    {
      id: 's1c', sector: 0, idx: 2, name: '가시 군주', turns: 5, boss: true,
      brief: '덩굴에 잠식된 거대 기계가 코어를 향해 걸어온다. 쓰러뜨리지 않아도 버티면 이깁니다.',
      tip: '보스는 매 턴 사방 2칸을 공격합니다. 보스 옆 칸에 붙지 말고 덩굴 사이로 피하세요.',
      map: [
        '..~~..',
        '.~~.~.',
        '..#...',
        '......',
        '.=...=',
        '..C...'
      ],
      core: [2, 5],
      squad: [['ram', 1, 5], ['hook', 4, 5], ['swap', 2, 4]],
      enemies: [['thorn', 3, 1], ['needler', 5, 4], ['slammer', 0, 3], ['reaver', 5, 1]],
      objective: { kind: 'no_loss', need: 1, text: '파일럿 손실 없이 클리어' },
      alts: [{
        map: [
          '.~~.~.',
          '..~...',
          '......',
          '..#...',
          '.=...=',
          '..C...'
        ],
        enemies: [['thorn', 3, 1], ['needler', 5, 3], ['slammer', 0, 2], ['reaver', 5, 0]]
      }]
    },
    {
      id: 's2a', sector: 1, idx: 0, name: '불똥', turns: 4,
      brief: '용광로 협곡에 진입했다. 웰더의 불꽃이 부채꼴로 쏟아진다.',
      tip: '부채꼴은 옆으로 빠지면 빗나갑니다. 배럴을 적 쪽으로 밀어 연쇄 폭발을 노리세요.',
      map: [
        '^.B..^',
        '......',
        '.^..^.',
        '...B..',
        '.#..=.',
        '..C...'
      ],
      core: [2, 5],
      squad: [['ram', 1, 5], ['hook', 4, 5], ['swap', 2, 4], ['nova', 4, 4]],
      enemies: [['welder', 4, 1], ['beam', 1, 3], ['slammer', 3, 4], ['needler', 5, 1], ['welder', 0, 3], ['buster', 3, 0]],
      objective: { kind: 'collisions', need: 2, text: '충돌 2회 일으키기' },
      alts: [{
        map: [
          '......',
          '.^.B^.',
          '..^...',
          '.B..^.',
          '.#..=.',
          '..C...'
        ],
        enemies: [['welder', 4, 1], ['beam', 1, 2], ['slammer', 4, 4], ['needler', 5, 0], ['welder', 0, 4], ['buster', 3, 1], ['sniper', 2, 0]]
      }]
    },
    {
      id: 's2b', sector: 1, idx: 1, name: '소환진', turns: 4,
      brief: '두 개의 스포너가 균열을 열고 있다. 이번엔 균열이 두 곳이다.',
      tip: '스포너를 먼저 부수거나, 균열 위를 몸으로 막으세요. 소환 저지 시 보스 피해도 노릴 수 있습니다.',
      map: [
        '......',
        '..**..',
        '.^..^.',
        '......',
        '.=..=.',
        '..C...'
      ],
      core: [2, 5],
      squad: [['ram', 1, 5], ['hook', 4, 5], ['swap', 1, 4], ['nova', 4, 4]],
      enemies: [['spawner', 2, 0], ['spawner', 3, 0], ['beam', 0, 2], ['charger', 5, 3], ['welder', 0, 3], ['slammer', 5, 1]],
      objective: { kind: 'block_spawn', need: 2, text: '소환 2회 저지하기' },
      alts: [{
        map: [
          '......',
          '.*..*.',
          '.^..^.',
          '..B...',
          '.=..=.',
          '..C...'
        ],
        enemies: [['spawner', 1, 0], ['spawner', 4, 0], ['beam', 2, 2], ['charger', 5, 2], ['welder', 0, 3], ['buster', 3, 0], ['sniper', 0, 1]]
      }]
    },
    {
      id: 's2c', sector: 1, idx: 2, name: '용광로', turns: 5, boss: true,
      brief: '협곡의 주인이 모습을 드러냈다. 용광로가 숨 쉴 때마다 대지가 갈라진다.',
      tip: '보스는 움직이지 않지만 사방 2칸을 태웁니다. 밀치기로 예고선을 벽에 묶어두세요.',
      map: [
        '^..^.^',
        '..=...',
        '.^..^.',
        '..=...',
        '.#..=.',
        '..C...'
      ],
      core: [2, 5],
      squad: [['ram', 1, 5], ['hook', 4, 5], ['swap', 2, 4], ['nova', 4, 4]],
      enemies: [['forge', 2, 1], ['turret', 0, 4], ['beam', 5, 2], ['slammer', 4, 3]],
      objective: { kind: 'hazard_kills', need: 1, text: '지형으로 적 1기 처치' },
      alts: [{
        map: [
          '.^.^..',
          '......',
          '^.=..^',
          '......',
          '.#..=.',
          '..C...'
        ],
        enemies: [['forge', 2, 1], ['welder', 5, 4], ['beam', 0, 2], ['slammer', 4, 2]]
      }]
    },
    {
      id: 's3a', sector: 2, idx: 0, name: '서리 바람', turns: 4,
      brief: '빙하 폐허. 얼음판 위에서는 밀린 유닛이 한 칸 더 미끄러집니다.',
      tip: '빙판 위 적을 밀면 더 멀리 미끄러져 물이나 균열로 떨어질 수 있습니다.',
      map: [
        '......',
        '.i..i.',
        '..~~..',
        '._..#.',
        '.=..=.',
        '..C...'
      ],
      core: [2, 5],
      squad: [['ram', 1, 5], ['hook', 4, 5], ['swap', 1, 4], ['nova', 4, 4]],
      enemies: [['reaver', 4, 1], ['leech', 0, 2], ['shield', 5, 4], ['needler', 3, 0], ['reaver', 0, 3], ['buster', 5, 0]],
      objective: { kind: 'no_loss', need: 1, text: '파일럿 손실 없이 클리어' },
      alts: [{
        map: [
          '......',
          '..ii..',
          '._.._.',
          '..~~..',
          '.=..=.',
          '..C...'
        ],
        enemies: [['reaver', 3, 0], ['drone', 0, 0], ['shield', 5, 2], ['needler', 2, 2], ['buster', 5, 1]]
      }]
    },
    {
      id: 's3b', sector: 2, idx: 1, name: '얼음 우리', turns: 4,
      brief: '균열과 얼음벽이 뒤엉킨 협소한 지형. 버틸 자리를 먼저 확보하세요.',
      tip: '실더는 피해가 1 줄어듭니다. 충돌과 지형 피해는 그대로 들어갑니다.',
      map: [
        '#..B.#',
        '.i..i.',
        '..**..',
        '.~..~.',
        '.=..=.',
        '..C...'
      ],
      core: [2, 5],
      squad: [['ram', 1, 5], ['hook', 4, 5], ['swap', 1, 4], ['nova', 4, 4]],
      enemies: [['shield', 2, 1], ['reaver', 1, 2], ['drone', 4, 0], ['needler', 5, 4], ['spawner', 2, 2], ['shield', 4, 2], ['buster', 3, 3], ['stalker', 5, 3]],
      objective: { kind: 'hazard_kills', need: 2, text: '지형으로 적 2기 처치' },
      alts: [{
        map: [
          '#....#',
          '.i..i.',
          '.~**~.',
          '..B...',
          '.=..=.',
          '..C...'
        ],
        enemies: [['shield', 2, 1], ['reaver', 4, 3], ['drone', 4, 0], ['needler', 5, 4], ['spawner', 3, 1], ['shield', 0, 2], ['buster', 3, 3], ['turret', 0, 3], ['stalker', 5, 3]]
      }]
    },
    {
      id: 's3c', sector: 2, idx: 2, name: '서리 거인', turns: 6, boss: true,
      brief: '빙하 폐허의 주인이 길을 막아섰다. 서리 거인을 6턴 버티면 궤도 정거장으로 가는 길이 열린다.',
      tip: '부채꼴 3칸이 넓습니다. 거인을 옆으로 밀어 예고선을 허공으로 돌리세요.',
      map: [
        '..._..',
        '.i..i.',
        '..##..',
        '.~..~.',
        '.=..=.',
        '..C...'
      ],
      core: [2, 5],
      squad: [['ram', 1, 5], ['hook', 4, 5], ['swap', 1, 4], ['nova', 4, 4]],
      enemies: [['frost', 3, 1], ['reaver', 0, 3], ['beam', 5, 3], ['shield', 2, 3], ['drone', 5, 0], ['reaver', 0, 4]],
      objective: { kind: 'low_core_damage', need: 3, text: '코어 피해 3 이하로 클리어' },
      alts: [{
        map: [
          '.i..i.',
          '.._...',
          '.#..#.',
          '.~..~.',
          '.=..=.',
          '..C...'
        ],
        enemies: [['frost', 3, 0], ['reaver', 0, 3], ['beam', 4, 3], ['shield', 2, 2], ['drone', 5, 0], ['reaver', 0, 4], ['swarmer', 3, 2]]
      }]
    },
    {
      id: 's4a', sector: 3, idx: 0, name: '도킹 베이', turns: 4,
      brief: '궤도 정거장의 도킹 베이가 열렸다. 진공에 가까운 정거장에서 발판은 철판밖에 없다.',
      tip: '균열(_)은 진공이다. 밀려나면 즉시 파괴되고, 적도 마찬가지입니다.',
      floor: '=',
      map: [
        '#==#==#',
        '==.=.==',
        '==__===',
        '==.=.==',
        '#==#==#',
        '==C==='
      ],
      core: [2, 5],
      squad: [['ram', 1, 5], ['hook', 4, 5], ['swap', 2, 4]],
      enemies: [['turret', 4, 0], ['sniper', 0, 1], ['swarmer', 5, 3], ['shield', 3, 1], ['stalker', 1, 2]],
      objective: { kind: 'hazard_kills', need: 1, text: '진공으로 적 1기 밀어내기' },
      alts: [{
        map: [
          '==#==#=',
          '=..=..=',
          '==__===',
          '=..=.==',
          '#==#==#',
          '==C==='
        ],
        enemies: [['turret', 4, 0], ['sniper', 0, 1], ['swarmer', 5, 3], ['shield', 3, 1], ['stalker', 1, 2]]
      }]
    },
    {
      id: 's4b', sector: 3, idx: 1, name: '반응로', turns: 5,
      brief: '정거장의 반응로가 아직 살아 있다. 소환 균열이 철판 위로 번진다.',
      tip: '스포너는 움직이지 않습니다. 균열 위를 막거나 본체를 먼저 부수세요.',
      floor: '=',
      map: [
        '=*=*==',
        '==__==',
        '===.==',
        '==*==.',
        '#==#==#',
        '==C==='
      ],
      core: [2, 5],
      squad: [['ram', 1, 5], ['hook', 4, 5], ['swap', 2, 4]],
      enemies: [['spawner', 1, 0], ['spawner', 4, 0], ['welder', 5, 2], ['leech', 0, 3], ['shield', 3, 3], ['buster', 4, 2]],
      objective: { kind: 'block_spawn', need: 2, text: '소환 2회 저지하기' },
      alts: [{
        map: [
          '==*==*',
          '=__===',
          '==.===',
          '=*==.=',
          '#==#==#',
          '==C==='
        ],
        enemies: [['spawner', 1, 0], ['spawner', 4, 0], ['welder', 5, 2], ['leech', 0, 3], ['shield', 3, 3], ['buster', 3, 2]]
      }]
    },
    {
      id: 's4c', sector: 3, idx: 2, name: '코어 이터', turns: 7, boss: true,
      brief: '도시의 전력을 삼키던 코어 이터가 마지막 모습을 드러났다. 이것을 쓰러뜨리면 모든 코어가 깨어난다.',
      tip: '매 턴 전력을 흡수해 체력을 1 회복하고, 코어를 물면 그 피해만큼 더 회복합니다. 코어 앞을 비우고 예고선을 돌리세요.',
      floor: '=',
      map: [
        '=_.==_',
        '===.==',
        '=_===_',
        '===.==',
        '#==#==#',
        '==C==='
      ],
      core: [2, 5],
      squad: [['ram', 1, 5], ['hook', 4, 5], ['swap', 2, 4]],
      enemies: [['coreEater', 3, 1], ['turret', 0, 2], ['reaver', 5, 1], ['sniper', 1, 1], ['shield', 4, 3], ['drone', 5, 3], ['beam', 1, 3]],
      objective: { kind: 'low_core_damage', need: 4, text: '코어 피해 4 이하로 클리어' },
      alts: [{
        map: [
          '==_==_',
          '==.===',
          '=_===_',
          '===.==',
          '#==#==#',
          '==C==='
        ],
        enemies: [['coreEater', 3, 1], ['turret', 0, 2], ['reaver', 5, 1], ['sniper', 1, 1], ['shield', 4, 3], ['drone', 5, 3], ['beam', 1, 3]]
      }]
    },
    {
      id: 's5a', sector: 4, idx: 0, name: '지하 수문', turns: 4,
      brief: '궤도 잔해가 뚫고 내려온 지하 발전로다. 물에 잠긴 수문이 열리고, 매연이 길을 막아선다.',
      tip: '물은 밀려나면 즉시 침몰입니다. 매연수는 부채꼴로 쏘니 옆으로 퍼지세요.',
      map: [
        '..c...',
        '.~~#..',
        '..#..c',
        '......',
        '.=..=.',
        '..C...'
      ],
      core: [2, 5],
      squad: [['ram', 1, 5], ['hook', 4, 5], ['swap', 2, 4]],
      enemies: [['smog', 5, 1], ['shard', 4, 2], ['leech', 0, 2], ['welder', 3, 3]],
      objective: { kind: 'collisions', need: 1, text: '충돌 1회 일으키기' },
      alts: [{
        map: [
          '...c..',
          '.#~~.c',
          '...#..',
          '......',
          '.=..=.',
          '..C...'
        ],
        enemies: [['smog', 4, 1], ['shard', 5, 2], ['leech', 1, 2], ['welder', 2, 3]]
      }]
    },
    {
      id: 's5b', sector: 4, idx: 1, name: '폐전선 미로', turns: 5,
      brief: '물에 잠긴 전선이 발목을 노린다. 수문장이 부리는 경비기들이 미로를 지킨다.',
      tip: '소환 균열(*) 위에 올라서면 소환이 막힙니다. 수문장은 사방을 때리니 인접을 피하세요.',
      map: [
        '.#..#.',
        '.._..s',
        '.=..=.',
        '...#s.',
        '..*...',
        '..C...'
      ],
      core: [2, 5],
      squad: [['ram', 1, 5], ['hook', 4, 5], ['swap', 2, 4]],
      enemies: [['shard', 5, 0], ['warden', 3, 1], ['stalker', 0, 2], ['smog', 4, 4], ['spawner', 1, 1], ['shard', 5, 3]],
      objective: { kind: 'block_spawn', need: 1, text: '소환 1회 저지하기' },
      alts: [{
        map: [
          '..#..#',
          '.._..s',
          '.=..=.',
          '.#..s.',
          '...*..',
          '..C...'
        ],
        enemies: [['shard', 5, 0], ['warden', 2, 1], ['stalker', 0, 2], ['smog', 3, 3], ['spawner', 4, 1], ['shard', 4, 4]]
      }]
    },
    {
      id: 's5c', sector: 4, idx: 2, name: '심연 수문장', turns: 7, boss: true,
      brief: '물에 잠긴 수문 앞에 거인이 서 있다. 이 수문을 넘으면 도시 전력의 마지막 노드가 열린다.',
      tip: '수문장은 매 턴 물길을 엽니다. 물길은 밀려나면 즉시 침몰하니 벽을 등지고 싸우세요.',
      floor: '=',
      map: [
        '==..==',
        '.~.c#.',
        '......',
        '..#c..',
        '.~..~.',
        '==C==='
      ],
      core: [2, 5],
      squad: [['ram', 1, 5], ['hook', 4, 5], ['swap', 2, 4]],
      enemies: [['abyss', 3, 1], ['warden', 0, 2], ['smog', 5, 1], ['shard', 5, 3]],
      objective: { kind: 'low_core_damage', need: 5, text: '코어 피해 5 이하로 클리어' },
      alts: [{
        map: [
          '==..==',
          '..#~c.',
          '......',
          '...#.c',
          '.~..~.',
          '==C==='
        ],
        enemies: [['abyss', 3, 1], ['warden', 5, 2], ['smog', 0, 1], ['shard', 0, 3]]
      }]
    }
  ];

  /* ---------------- 업적 ---------------- */
  D.ACHIEVEMENTS = [
    { id: 'first', name: '첫 재시동', desc: '첫 전투를 클리어했습니다.' },
    { id: 'combo3', name: '당구 삼중주', desc: '한 턴에 충돌 3회를 일으켰습니다.' },
    { id: 'hazard5', name: '지형이 무기', desc: '누적 5기를 지형으로 처치했습니다.' },
    { id: 'flawless', name: '무결점 방어', desc: '코어 피해 0으로 섹터를 마쳤습니다.' },
    { id: 'nova', name: '노바 합류', desc: '1섹터를 돌파해 노바를 깨웠습니다.' },
    { id: 'clear', name: '도시 재가동', desc: '전 섹터를 클리어했습니다.' },
    { id: 'noundo', name: '무결점 지휘', desc: '되돌리기 없이 전투를 클리어했습니다.' },
    { id: 'relic4', name: '수집가', desc: '유물 4종을 보유한 채 전투를 마쳤습니다.' },
    { id: 'daily10', name: '일일 근무', desc: '오늘의 도전에서 10턴을 버텼습니다.' },
    { id: 'block2', name: '소환 봉쇄', desc: '한 전투에서 소환 2회를 저지했습니다.' },
    { id: 'boom3', name: '연쇄 폭발', desc: '배럴 폭발로 적 2기를 한 번에 처치했습니다.' },
    { id: 'noCore3', name: '철벽 방어', desc: '코어 피해 0으로 전투 3회를 마쳤습니다.' },
    { id: 'hazard10', name: '지형 학살', desc: '누적 10기를 지형으로 처치했습니다.' },
    { id: 'upgrade8', name: '풀 튜닝', desc: '스킬 강화를 8회 누적했습니다.' },
    { id: 'relic8', name: '유물 수집가', desc: '유물 8종을 보유한 채 전투를 마쳤습니다.' },
    { id: 'clear2', name: '두 번째 재가동', desc: '작전을 두 번 완주했습니다.' },
    { id: 'endless15', name: '끝없는 방어', desc: '무한 방어에서 15턴을 버텼습니다.' },
    { id: 'asc1', name: '위험한 하루', desc: '위험도 1 이상으로 작전을 완주했습니다.' },
    { id: 'asc3', name: '강철 의지', desc: '위험도 3 이상으로 작전을 완주했습니다.' },
    { id: 'asc5', name: '재가동의 신', desc: '위험도 5로 작전을 완주했습니다.' },
    { id: 'chain3', name: '연쇄 뇌격', desc: '연쇄 번개로 적 3기를 한 번에 감전시켰습니다.' },
    { id: 'setone', name: '세트 완성', desc: '유물 세트 1종을 활성화했습니다.' },
    { id: 'voltwin', name: '전격 지휘', desc: '볼트를 편성해 전투를 클리어했습니다.' },
    { id: 'codex14', name: '적 도감 완성', desc: '14종 이상의 적을 조우했습니다.' },
    { id: 'endless25', name: '무한 방어 25턴', desc: '무한 방어에서 25턴을 버텼습니다.' },
    { id: 'endless30', name: '끝없는 새벽', desc: '무한 방어에서 30턴을 버텼습니다.' },
    { id: 'clear4', name: '궤도 탈환', desc: '궤도 정거장의 코어 이터를 넘고 모든 코어를 되살렸습니다.' },
    { id: 'elite1', name: '정예 사냥', desc: '정예 전투를 클리어했습니다.' },
    { id: 'shop1', name: '첫 거래', desc: '스크랩 상점에서 처음으로 물건을 샀습니다.' },
    { id: 'blaze1', name: '발화 지휘', desc: '블레이즈를 편성해 전투를 클리어했습니다.' },
    { id: 'firehunt', name: '소이 작전', desc: '한 전투에서 불길로 적 3기를 태웠습니다.' },
    { id: 'rush4', name: '보스 러시 정복', desc: '보스 러시 4연전을 모두 넘겼습니다.' },
    { id: 'scrap120', name: '고물 재벌', desc: '작전 중 스크랩 120을 모았습니다.' },
    { id: 'abyss', name: '수문 개방', desc: '심연 수문장을 넘어 마지막 전력 노드를 열었습니다.' },
    { id: 'event3', name: '선택의 연속', desc: '사건 노드를 3번 해결했습니다.' },
    { id: 'prof3', name: '베테랑', desc: '파일럿 한 명을 숙련 3단계까지 키웠습니다.' },
    { id: 'meta1', name: '첫 강화', desc: '코어 파편으로 영구 강화를 처음 구매했습니다.' },
    { id: 'shards30', name: '파편 수집가', desc: '코어 파편을 30개 모았습니다.' },
    { id: 'allprof', name: '노련한 분대', desc: '분대 전원을 숙련 2단계까지 키웠습니다.' },
    { id: 'event5', name: '사건 해결사', desc: '한 작전에서 사건 노드를 5번 해결했습니다.' }
  ];

  /* ---------------- 오늘의 도전 변형 ---------------- */
  D.DAILY_MODS = [
    { id: 'surge', name: '과부하', desc: '적 예고선 피해 +1' },
    { id: 'swarm', name: '증원 소집', desc: '증원 웨이브마다 1기 추가' },
    { id: 'brittle', name: '균열 지대', desc: '지형 2칸이 균열로 바뀜' },
    { id: 'powercut', name: '전력 부족', desc: '시작 방어막 -2' },
    { id: 'conduit', name: '전도 구역', desc: '전도성 판 3칸이 깔림' },
    { id: 'steam', name: '증기 지대', desc: '증기 구덩이 3칸이 열림' },
    { id: 'elite', name: '정예 습격', desc: '적 예고선 피해 +1' },
    { id: 'austerity', name: '부품 부족', desc: '최대 방어막 -2' }
  ];

  /* ---------------- 위험도(상승) ---------------- */  D.ASC = [
    { lv: 0, name: '표준', desc: '기본 난이도. 처음이라면 여기서 시작하세요.' },
    { lv: 1, name: '위험도 1', desc: '모든 적의 체력 +1' },
    { lv: 2, name: '위험도 2', desc: '시작·최대 코어 방어막 -2' },
    { lv: 3, name: '위험도 3', desc: '적 예고선 피해 +1' },
    { lv: 4, name: '위험도 4', desc: '임무마다 적 1기 추가 배치' },
    { lv: 5, name: '위험도 5', desc: '보스 체력 +3, 보너스 목표 방어막 회복 없음' }
  ];

  /* ---------------- 설정 ---------------- */
  D.TIPS = [
    '적의 예고선은 적을 밀거나 당기면 그 자리에서 함께 움직입니다. 아군 오사도 가능합니다.',
    '벽이나 다른 유닛에 부딪히면 충돌 피해가 들어갑니다. 충돌 피해는 장갑을 무시합니다.',
    '물·용암·균열로 밀려난 기계는 파괴됩니다. 단, 비행 유닛은 지형을 무시합니다.',
    '빙판 위에서 밀린 유닛은 한 칸 더 미끄러집니다.',
    '소환 균열 위에 유닛을 올려두면 소환을 저지할 수 있습니다.',
    '되돌리기는 무제한입니다. 마음껏 실험하고 최선의 수를 찾으세요.',
    '작전 지도에서는 매 단계마다 경로를 고릅니다. 정예전은 위험하지만 스크랩과 유물이 두둑합니다.',
    '스크랩 상점과 정비소는 전투 없이 지나가는 노드입니다. 모은 스크랩으로 유물·수리·강화를 사세요.',
    '불길은 지나갈 수 없는 지형입니다. 블레이즈로 적의 퇴로를 태워 가두세요.',
    '전도성 판 위의 적은 감전에 취약합니다. 연쇄 번개로 판 위로 몰아넣으세요.',
    '증기 구덩이는 밀려나면 2 피해만 입고 멈춥니다. 물·균열처럼 즉사하지는 않습니다.'
  ];
})();
