/* ============================================================
   스파크 스쿼드 — 사운드 (WebAudio 합성 · 6비트 칩튠 BGM + 효과음)
   ============================================================ */
(function () {
  var ctx = null, master = null, sfxBus = null, musicBus = null;
  var sfxOn = true, musicOn = true;
  var VOL = { master: 0.85, sfx: 0.62, music: 0.34 };
  var VLEVEL = [0.5, 1, 1.5];
  var bgmStep = 1, sfxStep = 1;

  function ac() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
      if (ctx) {
        master = ctx.createGain(); master.gain.value = VOL.master; master.connect(ctx.destination);
        sfxBus = ctx.createGain(); sfxBus.gain.value = VOL.sfx * VLEVEL[sfxStep]; sfxBus.connect(master);
        musicBus = ctx.createGain(); musicBus.gain.value = VOL.music * VLEVEL[bgmStep]; musicBus.connect(master);
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    var c = ac(); if (!c || !sfxOn) return;
    var t0 = c.currentTime + (delay || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.06, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(sfxBus);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, hp, delay) {
    var c = ac(); if (!c || !sfxOn) return;
    var t0 = c.currentTime + (delay || 0);
    var len = Math.max(1, Math.floor(c.sampleRate * dur));
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource(); src.buffer = buf;
    var f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = hp || 900; f.Q.value = 0.9;
    var g = c.createGain(); g.gain.value = vol || 0.06;
    src.connect(f); f.connect(g); g.connect(sfxBus);
    src.start(t0);
  }

  var bank = {
    click: function () { tone(520, 0.06, 'square', 0.05); },
    select: function () { tone(680, 0.07, 'square', 0.05); tone(920, 0.06, 'square', 0.03, null, 0.05); },
    arm: function () { tone(420, 0.08, 'triangle', 0.05, 640); },
    hover: function () { tone(880, 0.035, 'square', 0.025); },
    step: function () { noise(0.09, 0.05, 500); tone(220, 0.06, 'triangle', 0.03, 160); },
    skill: function () { tone(300, 0.1, 'sawtooth', 0.05, 760); noise(0.12, 0.045, 1400); },
    hit: function () { noise(0.1, 0.08, 700); tone(160, 0.1, 'square', 0.05, 90); },
    push: function () { tone(240, 0.09, 'triangle', 0.04, 120); },
    kill: function () { noise(0.22, 0.09, 400); tone(180, 0.2, 'sawtooth', 0.04, 60); },
    core: function () { tone(120, 0.4, 'sine', 0.1, 60); noise(0.3, 0.05, 300); },
    alarm: function () { tone(440, 0.12, 'square', 0.045); tone(330, 0.14, 'square', 0.045, null, 0.13); },
    enemy: function () { tone(300, 0.16, 'sawtooth', 0.035, 200); },
    start: function () { tone(392, 0.1, 'square', 0.05); tone(523, 0.1, 'square', 0.05, null, 0.1); tone(659, 0.16, 'square', 0.05, null, 0.2); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.18, 'square', 0.055, null, i * 0.12); }); },
    lose: function () { [330, 262, 196, 147].forEach(function (f, i) { tone(f, 0.26, 'triangle', 0.06, null, i * 0.16); }); },
    undo: function () { tone(500, 0.06, 'triangle', 0.04, 300); },
    coin: function () { tone(880, 0.07, 'square', 0.05); tone(1320, 0.1, 'square', 0.04, null, 0.07); },
    block: function () { tone(700, 0.1, 'square', 0.05, 900); },
    spawn: function () { tone(180, 0.2, 'sawtooth', 0.04, 400); },
    bossIn: function () {
      tone(98, 0.7, 'sawtooth', 0.07, 62);
      tone(147, 0.55, 'square', 0.035, null, 0.14);
      noise(0.5, 0.05, 260, 0.02);
    },
    enrage: function () {
      tone(70, 0.5, 'sawtooth', 0.08, 44);
      tone(220, 0.22, 'square', 0.05, 660, 0.04);
      noise(0.4, 0.06, 520, 0.02);
    },
    zap: function () { tone(1200, 0.05, 'square', 0.04, 400); noise(0.08, 0.05, 2600); },
    chain: function () { [1400, 1100, 850].forEach(function (f, i) { tone(f, 0.05, 'square', 0.035, f * 0.6, i * 0.055); }); },
    ignite: function () { noise(0.3, 0.05, 900, 0.01); tone(180, 0.22, 'sawtooth', 0.035, 320); },
    splash: function () { noise(0.24, 0.05, 1600, 0.01); tone(320, 0.14, 'sine', 0.04, 120); },
    break: function () { noise(0.3, 0.09, 480); tone(90, 0.22, 'square', 0.05, 45); }
  };

  /* ---------------- 칩튠 BGM ---------------- */
  // 8분음표 1스텝 기준. MIDI 번호, 0은 쉼표.
  var TRACKS = {
    battle: {
      bpm: 140, loop: true,
      lead: [69, 0, 72, 0, 76, 0, 74, 72, 65, 0, 67, 0, 69, 0, 67, 65,
        62, 0, 65, 0, 69, 0, 67, 65, 67, 0, 71, 0, 74, 0, 76, 79],
      bass: [45, 0, 45, 0, 52, 0, 45, 0, 41, 0, 41, 0, 48, 0, 41, 0,
        38, 0, 38, 0, 45, 0, 38, 0, 43, 0, 43, 0, 50, 0, 43, 0],
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
      hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1]
    },
    boss: {
      bpm: 154, loop: true,
      lead: [69, 68, 69, 71, 72, 71, 69, 68, 64, 0, 64, 0, 67, 0, 64, 0,
        65, 64, 65, 67, 69, 67, 65, 64, 62, 0, 65, 0, 68, 0, 70, 68],
      bass: [33, 33, 0, 33, 33, 0, 33, 0, 31, 31, 0, 31, 31, 0, 31, 0,
        29, 29, 0, 29, 29, 0, 29, 0, 31, 31, 0, 31, 34, 0, 31, 0],
      kick: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0],
      hat: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1]
    },
    victory: {
      bpm: 150, loop: false,
      lead: [69, 72, 76, 79, 81, 0, 79, 76, 81, 84, 88, 0, 0, 0, 0, 0],
      bass: [45, 0, 45, 0, 41, 0, 43, 0, 45, 0, 45, 0, 0, 0, 0, 0],
      kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hat: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 0, 0, 0, 0]
    },
    frost: {
      bpm: 104, loop: true,
      lead: [81, 0, 0, 79, 0, 0, 76, 0, 74, 0, 0, 72, 0, 0, 69, 0,
        72, 0, 0, 74, 0, 0, 76, 0, 79, 0, 0, 81, 0, 0, 84, 0],
      bass: [33, 0, 0, 0, 33, 0, 0, 0, 29, 0, 0, 0, 29, 0, 0, 0, 26, 0, 0, 0, 26, 0, 0, 0, 31, 0, 0, 0, 31, 0, 0, 0],
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    },
    orbit: {
      bpm: 118, loop: true,
      lead: [69, 76, 81, 76, 72, 79, 84, 79, 65, 72, 77, 72, 67, 74, 79, 74,
        69, 76, 81, 76, 72, 79, 84, 79, 67, 74, 79, 74, 69, 76, 81, 84],
      bass: [33, 0, 33, 0, 36, 0, 36, 0, 29, 0, 29, 0, 31, 0, 31, 0, 33, 0, 33, 0, 36, 0, 36, 0, 31, 0, 31, 0, 33, 0, 33, 0],
      kick: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hat: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1]
    },
    abyss: {
      bpm: 96, loop: true,
      lead: [62, 0, 0, 65, 0, 67, 0, 0, 70, 0, 67, 0, 65, 0, 0, 0,
        60, 0, 0, 63, 0, 65, 0, 0, 68, 0, 65, 0, 63, 0, 0, 0],
      bass: [26, 0, 0, 0, 26, 0, 0, 0, 28, 0, 0, 0, 28, 0, 0, 0, 25, 0, 0, 0, 25, 0, 0, 0, 27, 0, 0, 0, 27, 0, 0, 0],
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hat: [0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 0]
    },
    map: {
      bpm: 92, loop: true,
      lead: [0, 0, 69, 0, 0, 0, 72, 0, 0, 0, 76, 0, 72, 0, 0, 0,
        0, 0, 67, 0, 0, 0, 71, 0, 0, 0, 74, 0, 71, 0, 0, 0],
      bass: [45, 0, 0, 0, 45, 0, 0, 0, 41, 0, 0, 0, 41, 0, 0, 0, 38, 0, 0, 0, 38, 0, 0, 0, 43, 0, 0, 0, 43, 0, 0, 0],
      kick: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snare: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
      hat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0]
    }
  };

  var current = null, step = 0, nextTime = 0, ticker = null, rate = 1, lastTrack = null;

  function mfreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function mnote(m, t, dur, type, vol) {
    if (!ctx || !musicOn || !m) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(mfreq(m), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.setValueAtTime(vol, t + dur * 0.62);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function mdrum(kind, t) {
    if (!ctx || !musicOn) return;
    if (kind === 'k') {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(140, t);
      o.frequency.exponentialRampToValueAtTime(46, t + 0.11);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.16);
    } else {
      var len = Math.max(1, Math.floor(ctx.sampleRate * (kind === 's' ? 0.11 : 0.035)));
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var src = ctx.createBufferSource(); src.buffer = buf;
      var f = ctx.createBiquadFilter();
      f.type = 'highpass'; f.frequency.value = kind === 's' ? 1200 : 5200;
      var g2 = ctx.createGain(); g2.gain.value = kind === 's' ? 0.16 : 0.055;
      src.connect(f); f.connect(g2); g2.connect(musicBus);
      src.start(t);
    }
  }

  function stepDur(tr) { return 60 / (tr.bpm * rate) / 2; }

  function pump() {
    if (!ctx || !current || !musicOn) return;
    var tr = TRACKS[current];
    if (!tr) return;
    var spb = stepDur(tr);
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.02;
    while (nextTime < ctx.currentTime + 0.28) {
      var i = step, t = nextTime;
      mnote(tr.lead[i], t, spb * 0.9, 'square', 0.13);
      mnote(tr.bass[i], t, spb * 1.85, 'triangle', 0.24);
      if (tr.kick[i]) mdrum('k', t);
      if (tr.snare[i]) mdrum('s', t);
      if (tr.hat[i]) mdrum('h', t);
      step++;
      nextTime += spb;
      if (step >= tr.lead.length) {
        if (!tr.loop) { stopMusic(); return; }
        step = 0;
      }
    }
  }

  function startLoop() {
    if (ticker) clearInterval(ticker);
    ticker = setInterval(pump, 80);
    pump();
  }

  function stopMusic() {
    current = null;
    if (ticker) { clearInterval(ticker); ticker = null; }
  }

  function music(name, opts) {
    opts = opts || {};
    var c = ac();
    if (!c) return;
    rate = opts.rate || 1;
    if (!name) { stopMusic(); return; }
    if (!TRACKS[name]) return;
    if (current === name && !opts.restart) return;
    lastTrack = name;
    current = name; step = 0; nextTime = c.currentTime + 0.08;
    if (!musicOn) return;              // 음소거 상태에서도 곡 이름은 기억
    startLoop();
  }

  function applyMusicMute() {
    if (!ctx) return;
    if (!musicOn) stopMusic();
  }

  document.addEventListener('visibilitychange', function () {
    if (!ctx) return;
    if (document.visibilityState === 'hidden') { try { ctx.suspend(); } catch (e) { } }
    else {
      try { ctx.resume(); } catch (e) { }
      if (current && musicOn && !ticker) { nextTime = ctx.currentTime + 0.05; startLoop(); }
    }
  });

  SS.audio = {
    play: function (k) { try { if (bank[k]) bank[k](); } catch (e) { } },
    setEnabled: function (v) { sfxOn = !!v; },
    enabled: function () { return sfxOn; },
    setMusicEnabled: function (v) {
      musicOn = !!v;
      if (!musicOn) stopMusic();
      else if (lastTrack) { current = null; music(lastTrack, { restart: true }); }
    },
    musicEnabled: function () { return musicOn; },
    music: music,
    stopMusic: stopMusic,
    setVolumes: function (bgm, sfx) {
      if (bgm !== undefined && bgm !== null) bgmStep = Math.max(0, Math.min(2, bgm | 0));
      if (sfx !== undefined && sfx !== null) sfxStep = Math.max(0, Math.min(2, sfx | 0));
      if (ctx && musicBus && sfxBus) {
        musicBus.gain.value = VOL.music * VLEVEL[bgmStep];
        sfxBus.gain.value = VOL.sfx * VLEVEL[sfxStep];
      }
    },
    volumes: function () { return { bgm: bgmStep, sfx: sfxStep }; },
    currentMusic: function () { return current; },
    unlock: function () { ac(); }
  };
})();
